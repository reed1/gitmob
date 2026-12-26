'use client';

import { useEffect } from 'react';
import { appForPath, homePath } from '@/lib/hosts';

function reportCrash(error: Error) {
  fetch('/api/client-errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      page: window.location.href,
      message: `${error.name}: ${error.message}`,
      stack: error.stack ?? null,
    }),
    // Outlives the page, which Reload or Home may be about to leave.
    keepalive: true,
  }).catch(() => {
    // With no network there is nowhere to report to, and the screen already shows the error.
  });
}

/**
 * What stands in for a page that threw while rendering. Both ways out load a fresh document
 * rather than navigating inside this one, whose state or build may be what broke.
 */
export function CrashScreen({ error }: { error: Error }) {
  useEffect(() => reportCrash(error), [error]);

  return (
    <div className="min-h-dvh bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-lg font-semibold">Something broke</h1>
        <pre className="max-h-60 overflow-auto p-3 text-xs text-left whitespace-pre-wrap break-words rounded-lg bg-foreground/5 border border-foreground/10 text-red-500">
          {error.message}
        </pre>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-sm rounded-lg bg-foreground/10 border border-foreground/15 active:opacity-80"
          >
            Reload
          </button>
          <button
            onClick={() =>
              window.location.replace(
                homePath(appForPath(window.location.pathname))
              )
            }
            className="px-4 py-2 text-sm rounded-lg bg-foreground text-background active:opacity-80"
          >
            Home
          </button>
        </div>
      </div>
    </div>
  );
}
