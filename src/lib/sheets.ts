import {
  EXERCISE_HEADERS,
  ExerciseDef,
  LOG_HEADERS,
  MUSCLE_GROUPS,
  MuscleGroup,
  SET_TYPES,
  SetType,
  WorkoutLog,
} from '../types';
import { calcE1rm, calcVolume, getIsoWeek, getTodayDateString, makeId } from './math';

export const SPREADSHEET_NAME = 'Workout_Tracker_DB';
const LOGS_TAB = 'logs';
const EXERCISES_TAB = 'exercises';

export class AuthExpiredError extends Error {
  constructor(message = 'Your Google session expired. Please sign in again to sync.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export interface SpreadsheetInfo {
  id: string;
  name: string;
  sheetTitles: string[];
}

declare global {
  interface Window {
    gapi?: {
      load: (api: string, cb: () => void) => void;
    };
    google?: {
      picker?: {
        ViewId: {
          DOCS: string;
          SPREADSHEETS: string;
        };
        Action: {
          PICKED: string;
          CANCEL: string;
        };
        DocsView: new (viewId?: string) => {
          setMimeTypes: (mimeTypes: string) => unknown;
          setIncludeFolders: (include: boolean) => unknown;
          setSelectFolderEnabled: (enabled: boolean) => unknown;
        };
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string }> }) => void) => unknown;
          setOrigin: (origin: string) => unknown;
          setTitle: (title: string) => unknown;
          build: () => { setVisible: (visible: boolean) => void };
        };
      };
    };
  }
}

async function apiFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }
  return res;
}

async function parseGoogleError(res: Response, fallback: string): Promise<string> {
  try {
    const json = (await res.json()) as {
      error?: { message?: string; status?: string };
    };
    if (json?.error?.message) {
      if (
        res.status === 403 &&
        /insufficient authentication scopes|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(
          `${json.error.message} ${json.error.status ?? ''}`
        )
      ) {
        return 'Insufficient Google Drive permission. Click "Reconnect with Google" and make sure the Google Drive checkbox is checked on the permission screen.';
      }
      if (
        res.status === 403 &&
        /has not been used in project|is disabled/i.test(json.error.message)
      ) {
        return `${json.error.message} (Enable this API in your Google Cloud project and retry.)`;
      }
      return json.error.message;
    }
  } catch {
    // Fallback below
  }
  return `${fallback} (${res.status})`;
}

export async function findAppSpreadsheet(
  accessToken: string
): Promise<{ id: string; name: string } | null> {
  const q = encodeURIComponent(
    `name='${SPREADSHEET_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  );
  const res = await apiFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=5`,
    accessToken
  );
  if (!res.ok) {
    throw new Error(await parseGoogleError(res, 'Drive search failed'));
  }
  const data = (await res.json()) as { files?: Array<{ id: string; name: string }> };
  if (data.files && data.files.length > 0) {
    return { id: data.files[0].id, name: data.files[0].name };
  }
  return null;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInfo> {
  const res = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,sheets.properties.title`,
    accessToken
  );
  if (!res.ok) {
    throw new Error(await parseGoogleError(res, 'Unable to read spreadsheet metadata'));
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  return {
    id: data.spreadsheetId,
    name: data.properties?.title ?? SPREADSHEET_NAME,
    sheetTitles: (data.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
  };
}

export async function createWorkoutSpreadsheet(
  accessToken: string,
  logs: WorkoutLog[],
  exercises: ExerciseDef[]
): Promise<SpreadsheetInfo> {
  // Primary: Sheets API v4 creation (one-step with custom tabs)
  const sheetsRes = await apiFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SPREADSHEET_NAME },
      sheets: [
        {
          properties: {
            title: LOGS_TAB,
            index: 0,
            gridProperties: { frozenRowCount: 1, rowCount: 1000, columnCount: LOG_HEADERS.length },
          },
        },
        {
          properties: {
            title: EXERCISES_TAB,
            index: 1,
            gridProperties: {
              frozenRowCount: 1,
              rowCount: 200,
              columnCount: EXERCISE_HEADERS.length,
            },
          },
        },
      ],
    }),
  });

  let info: SpreadsheetInfo | null = null;

  if (sheetsRes.ok) {
    const created = (await sheetsRes.json()) as {
      spreadsheetId: string;
      properties?: { title?: string };
    };
    info = {
      id: created.spreadsheetId,
      name: created.properties?.title ?? SPREADSHEET_NAME,
      sheetTitles: [LOGS_TAB, EXERCISES_TAB],
    };
  } else if (sheetsRes.status === 403) {
    // Fallback: create empty Google Spreadsheet via Drive API v3 (works strictly with drive.file)
    const driveRes = await apiFetch(
      'https://www.googleapis.com/drive/v3/files?fields=id,name',
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          name: SPREADSHEET_NAME,
          mimeType: 'application/vnd.google-apps.spreadsheet',
        }),
      }
    );
    if (!driveRes.ok) {
      const sheetsMsg = await parseGoogleError(sheetsRes, 'Failed to create spreadsheet');
      const driveMsg = await parseGoogleError(driveRes, 'Drive creation failed');
      throw new Error(driveMsg || sheetsMsg);
    }
    const createdFile = (await driveRes.json()) as { id: string; name?: string };
    info = {
      id: createdFile.id,
      name: createdFile.name ?? SPREADSHEET_NAME,
      sheetTitles: [],
    };
  } else {
    throw new Error(await parseGoogleError(sheetsRes, 'Failed to create spreadsheet'));
  }

  await writeWorkoutSpreadsheet(accessToken, info.id, logs, exercises);
  return info;
}

async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string,
  existingTitles: string[]
): Promise<void> {
  const requests: Array<{ addSheet: { properties: { title: string; gridProperties: { frozenRowCount: number } } } }> = [];
  if (!existingTitles.includes(LOGS_TAB)) {
    requests.push({
      addSheet: {
        properties: { title: LOGS_TAB, gridProperties: { frozenRowCount: 1 } },
      },
    });
  }
  if (!existingTitles.includes(EXERCISES_TAB)) {
    requests.push({
      addSheet: {
        properties: { title: EXERCISES_TAB, gridProperties: { frozenRowCount: 1 } },
      },
    });
  }
  if (requests.length === 0) return;

  const res = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseGoogleError(res, 'Could not initialize tabs'));
  }
}

export async function writeWorkoutSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  logs: WorkoutLog[],
  exercises: ExerciseDef[]
): Promise<void> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  await ensureRequiredTabs(accessToken, spreadsheetId, meta.sheetTitles);

  // Sort flat logs chronologically
  const sortedLogs = [...logs].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.timestamp !== b.timestamp) return a.timestamp < b.timestamp ? -1 : 1;
    return a.set_number - b.set_number;
  });

  const logRows: Array<Array<string | number>> = [
    [...LOG_HEADERS],
    ...sortedLogs.map((l) => [
      l.timestamp,
      l.date,
      l.iso_week,
      l.exercise,
      l.muscle_group,
      l.set_number,
      l.set_type,
      l.weight_lbs,
      l.reps,
      l.rir === null ? '' : l.rir,
      l.volume,
      l.e1rm,
      l.notes ?? '',
    ]),
  ];

  const exerciseRows: Array<Array<string | number | boolean>> = [
    [...EXERCISE_HEADERS],
    ...exercises.map((e) => [
      e.exercise,
      e.muscle_group,
      e.rep_range_low,
      e.rep_range_high,
      e.is_compound,
    ]),
  ];

  // Clear existing ranges first so deleted rows never linger
  const clearRes = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [`${LOGS_TAB}!A:M`, `${EXERCISES_TAB}!A:E`],
      }),
    }
  );
  if (!clearRes.ok) {
    throw new Error(await parseGoogleError(clearRes, 'Failed clearing sheet ranges'));
  }

  // Write tidy flat rows using RAW so ISO weeks/strings never get coerced or turned into formulas
  const updateRes = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `${LOGS_TAB}!A1`, values: logRows },
          { range: `${EXERCISES_TAB}!A1`, values: exerciseRows },
        ],
      }),
    }
  );
  if (!updateRes.ok) {
    throw new Error(await parseGoogleError(updateRes, 'Failed updating spreadsheet'));
  }
}

function normalizeMuscleGroup(val: unknown): MuscleGroup {
  const s = String(val ?? '').trim();
  const match = MUSCLE_GROUPS.find((m) => m.toLowerCase() === s.toLowerCase());
  return match ?? 'Chest';
}

function normalizeSetType(val: unknown): SetType {
  const s = String(val ?? '').trim().toLowerCase();
  const match = SET_TYPES.find((t) => t === s);
  return match ?? 'working';
}

function parseBoolean(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

export async function readWorkoutSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{ info: SpreadsheetInfo; logs: WorkoutLog[]; exercises: ExerciseDef[] }> {
  const info = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const ranges: string[] = [];
  if (info.sheetTitles.includes(LOGS_TAB)) ranges.push(`${LOGS_TAB}!A:M`);
  if (info.sheetTitles.includes(EXERCISES_TAB)) ranges.push(`${EXERCISES_TAB}!A:E`);

  if (ranges.length === 0) {
    return { info, logs: [], exercises: [] };
  }

  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE`,
    accessToken
  );

  if (!res.ok) {
    throw new Error(await parseGoogleError(res, 'Failed reading spreadsheet'));
  }

  const data = (await res.json()) as {
    valueRanges?: Array<{ range?: string; values?: unknown[][] }>;
  };

  let logs: WorkoutLog[] = [];
  let exercises: ExerciseDef[] = [];

  for (const vr of data.valueRanges ?? []) {
    const rows = vr.values ?? [];
    if (rows.length <= 1) continue;
    const rangeName = (vr.range ?? '').toLowerCase();

    if (rangeName.startsWith(`${LOGS_TAB}!`) || rangeName.startsWith(`'${LOGS_TAB}'!`)) {
      logs = rows
        .slice(1)
        .filter((r) => r && r.length > 0 && String(r[3] ?? '').trim().length > 0)
        .map((r, idx) => {
          const rawDate = String(r[1] ?? '').trim() || getTodayDateString();
          const weight = Number(r[7]) || 0;
          const reps = Math.max(0, Math.round(Number(r[8]) || 0));
          const rirRaw = r[9];
          const rir =
            rirRaw === '' || rirRaw === null || rirRaw === undefined
              ? null
              : Math.min(5, Math.max(0, Math.round(Number(rirRaw))));
          const setNumber = Math.max(1, Math.round(Number(r[5]) || idx + 1));

          return {
            id: makeId(),
            timestamp: String(r[0] ?? '').trim() || new Date().toISOString(),
            date: rawDate,
            iso_week: String(r[2] ?? '').trim() || getIsoWeek(rawDate),
            exercise: String(r[3] ?? '').trim(),
            muscle_group: normalizeMuscleGroup(r[4]),
            set_number: setNumber,
            set_type: normalizeSetType(r[6]),
            weight_lbs: weight,
            reps,
            rir: Number.isNaN(rir) ? null : rir,
            volume: calcVolume(weight, reps),
            e1rm: calcE1rm(weight, reps),
            notes: String(r[12] ?? ''),
          };
        });
    } else if (
      rangeName.startsWith(`${EXERCISES_TAB}!`) ||
      rangeName.startsWith(`'${EXERCISES_TAB}'!`)
    ) {
      exercises = rows
        .slice(1)
        .filter((r) => r && String(r[0] ?? '').trim().length > 0)
        .map((r) => ({
          exercise: String(r[0] ?? '').trim(),
          muscle_group: normalizeMuscleGroup(r[1]),
          rep_range_low: Math.max(1, Math.round(Number(r[2]) || 8)),
          rep_range_high: Math.max(1, Math.round(Number(r[3]) || 12)),
          is_compound: parseBoolean(r[4]),
        }));
    }
  }

  return { info, logs, exercises };
}

function loadPickerLibrary(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.picker) {
      resolve();
      return;
    }
    const waitForGapi = (attempts = 0) => {
      if (window.gapi && typeof window.gapi.load === 'function') {
        let settled = false;
        const loadTimer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('Google Picker timed out while loading. Try disabling popup/cookie blockers or use "Create / Reconnect DB" instead.'));
          }
        }, 10000);

        (window.gapi.load as (api: string, cfg: unknown) => void)('picker', {
          callback: () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(loadTimer);
            if (window.google?.picker) resolve();
            else reject(new Error('Google Picker failed to initialize.'));
          },
          onerror: () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(loadTimer);
            reject(new Error('Google Picker failed to load. Check your connection or cookie blocker.'));
          },
          timeout: 10000,
          ontimeout: () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(loadTimer);
            reject(new Error('Google Picker timed out. Please try again.'));
          },
        });
        return;
      }
      if (attempts > 30) {
        reject(new Error('Google Picker script could not be loaded. Check your connection or ad blocker.'));
        return;
      }
      window.setTimeout(() => waitForGapi(attempts + 1), 150);
    };
    waitForGapi();
  });
}

function elevatePickerZIndex(): () => void {
  const apply = () => {
    const dialogs = document.getElementsByClassName('picker-dialog');
    for (let i = 0; i < dialogs.length; i += 1) {
      (dialogs[i] as HTMLElement).style.zIndex = '99999';
    }
    const bgs = document.getElementsByClassName('picker-dialog-bg');
    for (let i = 0; i < bgs.length; i += 1) {
      (bgs[i] as HTMLElement).style.zIndex = '99998';
    }
  };
  apply();
  const interval = window.setInterval(apply, 100);
  const stopAfter = window.setTimeout(() => window.clearInterval(interval), 4000);
  return () => {
    window.clearInterval(interval);
    window.clearTimeout(stopAfter);
  };
}

export async function openSpreadsheetPicker(
  accessToken: string
): Promise<{ id: string; name: string } | null> {
  await loadPickerLibrary();
  const pickerNs = window.google?.picker;
  if (!pickerNs) {
    throw new Error('Google Picker is unavailable.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise((resolve, reject) => {
    let settled = false;
    let stopElevate = () => {};

    const finish = (value: { id: string; name: string } | null) => {
      if (settled) return;
      settled = true;
      stopElevate();
      resolve(value);
    };

    try {
      const view = new pickerNs.DocsView(pickerNs.ViewId.DOCS);
      view.setMimeTypes('application/vnd.google-apps.spreadsheet');

      const builder = new pickerNs.PickerBuilder();
      builder.addView(view);
      builder.setOAuthToken(accessToken);
      builder.setTitle('Select your Workout Tracker spreadsheet');
      builder.setOrigin(pickerOrigin);
      builder.setCallback((data) => {
        if (data.action === pickerNs.Action.PICKED && data.docs && data.docs.length > 0) {
          finish({ id: data.docs[0].id, name: data.docs[0].name });
        } else if (data.action === pickerNs.Action.CANCEL) {
          finish(null);
        }
      });
      const picker = builder.build();
      picker.setVisible(true);
      stopElevate = elevatePickerZIndex();
    } catch (err) {
      stopElevate();
      reject(
        err instanceof Error
          ? err
          : new Error('Unable to open Google Picker inside this browser context.')
      );
    }
  });
}
