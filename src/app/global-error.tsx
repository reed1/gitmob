'use client';

import './globals.css';
import { CrashScreen } from '@/components/CrashScreen';

/** Stands in for the root layout itself, so it brings its own document and styles. */
export default function GlobalError({ error }: { error: Error }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <CrashScreen error={error} />
      </body>
    </html>
  );
}
