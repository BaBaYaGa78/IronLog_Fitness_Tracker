import { initializeApp, getApps, getApp, FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  Auth,
  User,
} from 'firebase/auth';

// STRICT least-privilege scope: ONLY access files created or explicitly opened by this app.
export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

// Load local AI Studio config optionally via glob so builds still succeed when
// firebase-applet-config.json is gitignored in a public repository.
const localConfigModules = import.meta.glob<{ default: Partial<FirebaseOptions> }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const localConfig: Partial<FirebaseOptions> =
  Object.values(localConfigModules)[0]?.default ?? {};

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || localConfig.apiKey || undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || localConfig.authDomain || undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || localConfig.projectId || undefined,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || localConfig.storageBucket || undefined,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || localConfig.messagingSenderId || undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || localConfig.appId || undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let authInstance: Auth | null = null;
function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (!authInstance) {
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
  }
  return authInstance;
}

let isSigningIn = false;
// In-memory access token cache ONLY — never persisted in localStorage or sessionStorage.
let cachedAccessToken: string | null = null;

export async function verifyDriveFileScope(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!res.ok) return true; // Do not false-block if tokeninfo is unreachable
    const data = (await res.json()) as { scope?: string };
    if (!data.scope) return false;
    const scopes = data.scope.split(/\s+/);
    return (
      scopes.includes('https://www.googleapis.com/auth/drive.file') ||
      scopes.includes('https://www.googleapis.com/auth/drive')
    );
  } catch {
    return true;
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void
) => {
  const auth = getFirebaseAuth();
  if (!auth) {
    cachedAccessToken = null;
    onAuthCleared?.();
    return () => {};
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthCleared?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthCleared?.();
    }
  });
};

export const googleSignIn = async (
  forceConsent = false
): Promise<{
  user: User;
  accessToken: string;
  hasDriveScope: boolean;
}> => {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      'Google Sign-In is not configured. Add your VITE_FIREBASE_* variables in Vercel or .env to enable Google Drive sync.'
    );
  }
  try {
    isSigningIn = true;
    const activeProvider = new GoogleAuthProvider();
    for (const scope of SCOPES) {
      activeProvider.addScope(scope);
    }
    activeProvider.setCustomParameters({
      prompt: forceConsent ? 'consent select_account' : 'select_account',
      include_granted_scopes: 'true',
    });

    const result = await signInWithPopup(auth, activeProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an access token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    const hasDriveScope = await verifyDriveFileScope(cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken, hasDriveScope };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  const auth = getFirebaseAuth();
  if (auth) {
    await auth.signOut();
  }
};
