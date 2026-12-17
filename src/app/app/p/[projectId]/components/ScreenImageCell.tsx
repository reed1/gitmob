'use client';

import type { ScreenImage } from '@/lib/screen-images';

/**
 * An image drawn back over the blank cells it covers on the screen, anchored at its first cell
 * on screen so it moves with the text around it. Measured in the screen's own characters and
 * lines, the box is the one the terminal gave it, and the image fits inside it the way kitty
 * fits it. One scrolled partly off the top shows only its rows still on screen.
 */
export function ScreenImageCell({
  image,
  src,
  onOpen,
}: {
  image: ScreenImage;
  src: string | null;
  onOpen: () => void;
}) {
  return (
    <span className="relative inline-block w-0 h-[1lh] align-top">
      {src === null ? (
        <span
          style={{
            width: `${image.columns}ch`,
            height: `${image.rows - image.firstRow}lh`,
          }}
          className="absolute left-0 top-0 flex items-center justify-center rounded border border-dashed border-foreground/25 text-foreground/40"
        >
          image
        </span>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open image"
          style={{
            width: `${image.columns}ch`,
            height: `${image.rows - image.firstRow}lh`,
          }}
          className="absolute left-0 top-0 overflow-hidden active:opacity-80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            draggable={false}
            style={{
              top: `-${image.firstRow}lh`,
              height: `${image.rows}lh`,
            }}
            className="absolute left-0 w-full object-contain"
          />
        </button>
      )}
    </span>
  );
}
