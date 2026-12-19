# IronLog

A mobile-first workout logging and Double Progression tracker built with React, Vite, and Tailwind CSS. Logs work offline in your browser via `localStorage` and optionally sync to your own Google Sheet (`Workout_Tracker_DB`) with strict least-privilege Google Drive access.

**Live Demo:** [iron-log-fitness-tracker.vercel.app](https://iron-log-fitness-tracker.vercel.app)

## Using the App

- **Try it locally (no account needed):** Every workout, exercise, chart, target, and CSV export works right away in your browser using `localStorage`.
- **Google Drive / Sheets sync:** If you are visiting a hosted copy, Google Sign-In may be restricted to approved test users unless the host published their Google OAuth consent screen. If you want your own Google Drive sync, fork this repo and follow the **Self-Hosting** steps below with your own free Firebase project.

## Features

- **Fast Workout Logging** — Add exercises with a keyboard-friendly mobile search picker, create custom movements inline, collapse/expand individual exercises (or all at once), duplicate the last set, or load your previous session. Newly added exercises appear at the top so you never lose your place.
- **Double Progression Targets** — Configurable rep progression styles (`first_set`, `extra_set` backoff, or `all_sets`), weight bump presets (`standard`, `small`, `micro`), routine-by-day view, and optional deload toggle (`-10% weight` / `-1 set`).
- **Weekly Comparison & Trends** — 8-week volume and e1RM trend charts, per-muscle-group volume tracking across 10 muscle groups (flagging groups under 6 working sets), cumulative totals table, and sortable per-exercise breakdowns. Warmup sets are strictly excluded from scoring.
- **History & CSV Export** — Filter past sets, edit or delete entries inline, and export full or filtered logs as RFC-4180 CSV for external analysis.
- **30 Pre-Seeded Exercises** — Ready out of the box across `Biceps`, `Triceps`, `Rear Delts`, `Chest`, `Front Delts`, `Side Delts`, `Abs`, `Quads`, `Glutes/Hamstrings`, and `Back`, with full inline CRUD.

## Privacy & Google Drive Access

- **Least-privilege OAuth (`drive.file`)** — When you enable Google Sheets sync, IronLog only requests `https://www.googleapis.com/auth/drive.file`. It can only access the `Workout_Tracker_DB` spreadsheet it creates or opens for **your** account—never any other file in your Google Drive.
- **In-memory tokens only** — Google access tokens are kept strictly in memory and cleared on sign-out or page refresh; they are never saved to `localStorage` or `sessionStorage`.
- **Your own data, always** — No personal credentials, emails, or spreadsheet IDs are stored in this repository. Every user who signs in connects to their own Google Drive.
- **Local-only mode** — If Firebase/Google Sign-In is not configured, the app still runs cleanly using browser `localStorage` with CSV export.

## Local Development

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```

## Self-Hosting (Vercel + Optional Google Sheets Sync)

1. **Fork or import this repository** into [Vercel](https://vercel.com) (framework preset: **Vite**).
2. **Optional — Enable Google Drive / Sheets sync:**
   - Create a free project in the [Firebase Console](https://console.firebase.google.com) and enable **Google** under **Authentication → Sign-in method**.
   - Register a **Web app** in Firebase **Project Settings** and copy its config values.
   - In [Google Cloud Console](https://console.cloud.google.com/apis/library) for that same project, enable **Google Sheets API**, **Google Drive API**, and **Google Picker API**.
   - Configure the **OAuth consent screen** with the `https://www.googleapis.com/auth/drive.file` scope (keep it in Testing mode with your email as a test user for personal use, or publish for general users).
   - Add these environment variables in **Vercel → Settings → Environment Variables** (also listed in `.env.example`):
     ```env
     VITE_FIREBASE_API_KEY=your_api_key
     VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
     VITE_FIREBASE_PROJECT_ID=your_project_id
     VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
     VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
     VITE_FIREBASE_APP_ID=your_app_id
     ```
   - For local development, place the same values in a `.env` file (already gitignored).
3. **Deploy** — Once Vercel assigns your URL, add that hostname (without `https://`) under **Firebase Console → Authentication → Settings → Authorized domains**.

## Google Sheet Schema (`Workout_Tracker_DB`)

When connected, IronLog creates and manages two flat tabs:

- **`logs`** — Individual set records with `timestamp`, `date`, `iso_week`, `exercise`, `muscle_group`, `set_number`, `set_type`, `weight_lbs`, `reps`, `rir`, `volume`, `e1rm`, and `notes`.
- **`exercises`** — Exercise definitions with `exercise`, `muscle_group`, `rep_range_low`, `rep_range_high`, and `is_compound`.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Recharts & Lucide Icons
- Firebase Auth (Google Sign-In) + Google Sheets API v4 / Drive API v3 / Picker
