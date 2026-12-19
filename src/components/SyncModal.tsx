import { User } from 'firebase/auth';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  FileSpreadsheet,
  FolderSearch,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SheetMeta } from '../types';
import { SPREADSHEET_NAME } from '../lib/sheets';

interface SyncModalProps {
  open: boolean;
  user: User | null;
  hasToken: boolean;
  authNotice: string | null;
  syncError: string | null;
  isSigningIn: boolean;
  isSyncing: boolean;
  sheetMeta: SheetMeta;
  localLogsCount: number;
  localExercisesCount: number;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onFindOrCreate: () => void;
  onPickSheet: () => void;
  onRequestPush: () => void;
  onRequestPull: () => void;
}

export function SyncModal({
  open,
  user,
  hasToken,
  authNotice,
  syncError,
  isSigningIn,
  isSyncing,
  sheetMeta,
  localLogsCount,
  localExercisesCount,
  onClose,
  onSignIn,
  onSignOut,
  onFindOrCreate,
  onPickSheet,
  onRequestPush,
  onRequestPull,
}: SyncModalProps) {
  if (!open) return null;

  const formattedLastSync = sheetMeta.lastSyncedAt
    ? new Date(sheetMeta.lastSyncedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Not synced yet';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google Sheets Sync"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-[#2A2A33] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#24242B]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Google Sheets Sync
            </h2>
            <p className="text-xs text-[#71717A]">
              Backed by <span className="font-mono">{SPREADSHEET_NAME}</span> (flat two-tab DB)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync dialog"
            className="flex h-10 w-10 -mr-2 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#1B1B22] hover:text-[#F4F4F5] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Privacy commitment */}
          <div className="flex items-start gap-3 rounded-xl bg-[#0C0C0F] border border-[#24242B] p-3.5 text-xs text-[#A1A1AA] leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-[#E4E4E7] font-medium">Least-privilege access:</span>{' '}
              IronLog requests only <span className="font-mono text-[#D4D4D8]">drive.file</span>. It can never browse or modify any other spreadsheet or file in your Google Drive. Tokens live strictly in memory and are cleared on sign-out.
            </div>
          </div>

          {authNotice && (
            <div className="rounded-xl border border-amber-500/30 bg-[#1D160B] px-3.5 py-2.5 text-xs text-amber-200">
              {authNotice}
            </div>
          )}

          {syncError && (
            <div className="rounded-xl border border-rose-500/30 bg-[#201012] px-3.5 py-2.5 text-xs text-rose-200 space-y-2">
              <p>{syncError}</p>
              {/Google Sheets API has not been used|sheets\.googleapis\.com/i.test(syncError) && (
                <a
                  href="https://console.cloud.google.com/apis/library/sheets.googleapis.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-amber-500 text-[#09090B] font-semibold hover:bg-amber-400 transition-colors"
                >
                  Enable Google Sheets API
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {hasToken && /Insufficient Google Drive permission|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(syncError) && (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center min-h-[34px] px-3 rounded-lg bg-amber-500 text-[#09090B] font-semibold hover:bg-amber-400 transition-colors"
                >
                  Reconnect &amp; Grant Drive Access
                </button>
              )}
            </div>
          )}

          {!hasToken ? (
            <div className="rounded-2xl border border-[#24242B] bg-[#0F0F13] p-5 text-center space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  {user ? 'Session expired — reconnect to sync' : 'Sign in to connect Google Sheets'}
                </h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Your local browser currently holds{' '}
                  <span className="font-mono text-[#E4E4E7]">{localLogsCount}</span> set
                  {localLogsCount === 1 ? '' : 's'} and{' '}
                  <span className="font-mono text-[#E4E4E7]">{localExercisesCount}</span> exercises.
                </p>
              </div>

              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button mx-auto"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Signing in…' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          ) : (
            <>
              {/* Account Row */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0C0C0F] border border-[#24242B] px-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F4F4F5] truncate">
                    {user?.displayName || 'Google Account'}
                  </div>
                  <div className="text-xs text-[#71717A] truncate">
                    {user?.email || 'Connected via Google Drive'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[38px] px-3 rounded-lg border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#D4D4D8] hover:text-rose-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>

              {/* Linked Spreadsheet Status */}
              <div className="rounded-xl border border-[#24242B] bg-[#0F0F13] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileSpreadsheet className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {sheetMeta.spreadsheetTitle || 'No spreadsheet linked yet'}
                      </div>
                      <div className="mt-0.5 text-xs text-[#A1A1AA]">
                        Last synced: {formattedLastSync}
                        {sheetMeta.dirtyCount > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-amber-400 font-mono tabular-nums">
                              {sheetMeta.dirtyCount} unsynced change{sheetMeta.dirtyCount === 1 ? '' : 's'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  {sheetMeta.spreadsheetId && (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${sheetMeta.spreadsheetId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-amber-400 hover:bg-[#1B1B22] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onFindOrCreate}
                    disabled={isSyncing}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#F4F4F5] hover:border-amber-500/50 transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isSyncing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    {sheetMeta.spreadsheetId ? 'Reconnect DB' : `Create ${SPREADSHEET_NAME}`}
                  </button>
                  <button
                    type="button"
                    onClick={onPickSheet}
                    disabled={isSyncing}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#F4F4F5] hover:border-amber-500/50 transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <FolderSearch className="h-3.5 w-3.5" />
                    Pick via Google Picker
                  </button>
                </div>
              </div>

              {/* Push / Pull Actions */}
              {sheetMeta.spreadsheetId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onRequestPush}
                    disabled={isSyncing}
                    className="min-h-[48px] px-4 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <ArrowUpFromLine className="h-4 w-4" />
                    Push Local → Sheet
                  </button>
                  <button
                    type="button"
                    onClick={onRequestPull}
                    disabled={isSyncing}
                    className="min-h-[48px] px-4 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-sm font-medium text-[#F4F4F5] hover:border-[#3A3A46] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    Pull Sheet → Local
                  </button>
                </div>
              )}

              <p className="text-[11px] text-[#71717A] leading-relaxed">
                Both push and pull ask for confirmation before modifying your Google Sheet or replacing local entries. The <span className="font-mono">logs</span> ({localLogsCount} rows) and <span className="font-mono">exercises</span> ({localExercisesCount} rows) tabs are kept completely flat with no merged cells.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
