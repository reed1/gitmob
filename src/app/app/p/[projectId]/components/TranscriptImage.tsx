'use client';

import { useState } from 'react';
import { Lightbox } from '@/components/Lightbox';
import { projectApiPath } from '@/lib/project-paths';

/** Where an image a session's message names on this machine is served from. */
export function sessionImageUrl(
  projectId: string,
  sessionId: string,
  src: string
): string {
  return `${projectApiPath(projectId)}/recall/image?session=${encodeURIComponent(sessionId)}&src=${encodeURIComponent(src)}`;
}

/**
 * An image a message shows, opening full screen when tapped. One whose file has gone — a
 * scratchpad does not outlive a reboot — leaves its alt text and where it was.
 */
export function TranscriptImage({
  src,
  alt,
  written,
}: {
  src: string;
  alt: string;
  /** The source as the message wrote it. */
  written: string;
}) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);

  if (missing) {
    return (
      <span className="inline-block px-2 py-1 rounded border border-dashed border-foreground/25 text-xs text-foreground/50 break-all">
        {alt ? `${alt}: ` : ''}
        {written} is gone
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={alt ? `Open ${alt}` : 'Open image'}
        className="block my-1 active:opacity-80"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setMissing(true)}
          className="max-w-full max-h-96 rounded border border-foreground/10"
        />
      </button>
      {open && (
        <Lightbox
          src={src}
          alt={alt}
          caption={alt}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
