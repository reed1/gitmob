'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

const MAX_SCALE = 8;
const TAP_MS = 300;
const TAP_SLOP = 10;
const DISMISS_PX = 90;
// Thins out as a swipe carries the image away.
const VEIL = 'rgb(0 0 0 / calc(0.93 - var(--dismissing, 0) * 0.6))';

interface Point {
  x: number;
  y: number;
}

interface Pinch extends Point {
  distance: number;
}

/**
 * An image filling the screen above everything else, where it pinches, drags, double-taps and
 * wheels to zoom. At full view a vertical swipe, a tap beside the image or Escape closes it.
 */
export function Lightbox({
  src,
  alt,
  caption,
  onClose,
}: {
  src: string;
  alt: string;
  caption?: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const dialog = dialogRef.current!;
    const image = imageRef.current!;
    const closer = closeRef.current!;
    const pointers = new Map<number, Point>();
    let scale = 1;
    let tx = 0;
    let ty = 0;
    let dragX = 0;
    let dragY = 0;
    let base: DOMRect | null = null;
    let pinch: Pinch | null = null;
    let target: EventTarget | null = null;
    let travel = 0;
    let pinched = false;
    let lastTap = 0;
    let easing = 0;
    let resting = 0;

    // A layer that will change keeps the bitmap it was first drawn at, so zooming in stretches
    // that bitmap. Holding the layer only while the image moves lets it redraw sharp at rest.
    function hold() {
      clearTimeout(resting);
      image.style.willChange = 'transform';
    }

    function release() {
      clearTimeout(resting);
      resting = window.setTimeout(() => (image.style.willChange = ''), 250);
    }

    function apply() {
      image.style.transform = `translate(${tx + dragX}px,${ty + dragY}px) scale(${scale})`;
      image.style.cursor = scale > 1 ? 'grab' : 'zoom-in';
      dialog.style.setProperty(
        '--dismissing',
        String(Math.min(1, Math.abs(dragY) / 300))
      );
    }

    // Only around a jump the finger is not driving: a measurement taken mid-transition reads the
    // animated value, not the resting one.
    function eased(change: () => void) {
      image.style.transition = 'transform .2s ease-out';
      change();
      clearTimeout(easing);
      easing = window.setTimeout(() => (image.style.transition = ''), 220);
    }

    function measure() {
      clearTimeout(easing);
      image.style.transition = '';
      scale = 1;
      tx = ty = dragX = dragY = 0;
      image.style.transform = 'none';
      base = image.getBoundingClientRect();
      apply();
    }

    function axis(offset: number, start: number, size: number, view: number) {
      const span = size * scale;
      if (span <= view) return (view - span) / 2 - start;
      return Math.min(-start, Math.max(view - start - span, offset));
    }

    function clamp() {
      if (!base) return;
      tx = axis(tx, base.left, base.width, window.innerWidth);
      ty = axis(ty, base.top, base.height, window.innerHeight);
    }

    function zoomAt(factor: number, x: number, y: number) {
      if (!base) return;
      const next = Math.min(MAX_SCALE, Math.max(1, scale * factor));
      const ratio = next / scale;
      tx = x - base.left - ratio * (x - base.left - tx);
      ty = y - base.top - ratio * (y - base.top - ty);
      scale = next;
      clamp();
      apply();
    }

    function toggleZoom(x: number, y: number) {
      if (scale > 1) {
        scale = 1;
        clamp();
        apply();
      } else {
        zoomAt(2.5, x, y);
      }
    }

    function midpoint(): Pinch {
      const [a, b] = [...pointers.values()];
      return {
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
      };
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      hold();
      zoomAt(Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY);
      release();
    }

    function onPointerDown(event: PointerEvent) {
      if (closer.contains(event.target as Node)) return;
      if (pointers.size === 0) {
        // Capture retargets later events to the dialog, so remember what was actually touched.
        target = event.target;
        travel = 0;
        pinched = false;
      }
      hold();
      dialog.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      pinch = null;
    }

    function onPointerMove(event: PointerEvent) {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.size >= 2) {
        pinched = true;
        const now = midpoint();
        if (pinch) {
          zoomAt(now.distance / pinch.distance, now.x, now.y);
          tx += now.x - pinch.x;
          ty += now.y - pinch.y;
          clamp();
          apply();
        }
        pinch = now;
        return;
      }

      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      travel += Math.hypot(dx, dy);
      if (scale > 1) {
        tx += dx;
        ty += dy;
        clamp();
      } else {
        // Nothing to pan at full view, so the drag becomes a swipe away instead.
        dragX += dx;
        dragY += dy;
      }
      apply();
    }

    function onPointerUp(event: PointerEvent) {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size > 0) return;
      release();

      if (Math.abs(dragY) > DISMISS_PX) {
        close();
        return;
      }
      if (dragX || dragY) {
        eased(() => {
          dragX = dragY = 0;
          apply();
        });
      }
      if (event.type !== 'pointerup' || pinched || travel > TAP_SLOP) return;
      if (target !== image) {
        close();
        return;
      }
      const tapped = Date.now();
      if (tapped - lastTap < TAP_MS) {
        eased(() => toggleZoom(event.clientX, event.clientY));
        lastTap = 0;
      } else {
        lastTap = tapped;
      }
    }

    // Escape closes a dialog on its own, behind the back of whoever holds it open.
    function onCancel(event: Event) {
      event.preventDefault();
      close();
    }

    dialog.addEventListener('wheel', onWheel, { passive: false });
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointermove', onPointerMove);
    dialog.addEventListener('pointerup', onPointerUp);
    dialog.addEventListener('pointercancel', onPointerUp);
    dialog.addEventListener('cancel', onCancel);
    image.addEventListener('load', measure);
    window.addEventListener('resize', measure);

    // A modal dialog leaves the page behind it inert, but still scrollable.
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    dialog.showModal();
    if (image.complete) measure();

    return () => {
      clearTimeout(easing);
      clearTimeout(resting);
      dialog.removeEventListener('wheel', onWheel);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointermove', onPointerMove);
      dialog.removeEventListener('pointerup', onPointerUp);
      dialog.removeEventListener('pointercancel', onPointerUp);
      dialog.removeEventListener('cancel', onCancel);
      image.removeEventListener('load', measure);
      window.removeEventListener('resize', measure);
      dialog.close();
      root.style.overflow = overflow;
    };
  }, [src]);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Image viewer"
      style={{ background: VEIL }}
      className="fixed inset-0 m-0 p-0 w-full h-full max-w-none max-h-none border-0 hidden open:flex items-center justify-center backdrop:bg-transparent touch-none overscroll-contain select-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        draggable={false}
        className="max-w-[94vw] max-h-[88dvh] origin-top-left bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)] bg-[length:16px_16px]"
      />
      {caption && (
        <p className="absolute inset-x-0 bottom-4 px-5 text-center text-sm text-white/75 line-clamp-3 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
          {caption}
        </p>
      )}
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        autoFocus
        aria-label="Close"
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 w-9 h-9 flex items-center justify-center rounded-full bg-black/40 text-white/80 active:bg-black/60 outline-none"
      >
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          viewBox="0 0 24 24"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </dialog>
  );
}
