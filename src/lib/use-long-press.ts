'use client';

import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type TouchEvent,
} from 'react';

const LONG_PRESS_MS = 500;

/** How far a finger may wander and still be holding rather than scrolling. */
const MOVE_TOLERANCE_PX = 10;

/**
 * Handlers for a button that does something else when held. It fires while the finger is still
 * down, and the release that follows is swallowed: it would otherwise click the button, or
 * whatever the long press just opened under the finger.
 */
export function useLongPress(onLongPress: (() => void) | undefined) {
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const fired = useRef(false);

  const cancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  useEffect(() => cancel, []);

  return {
    onPointerDown: (event: PointerEvent) => {
      cancel();
      fired.current = false;
      if (!onLongPress || !event.isPrimary || event.button !== 0) return;
      const timer = window.setTimeout(() => {
        press.current = null;
        fired.current = true;
        // Safari has no vibration.
        if ('vibrate' in navigator) navigator.vibrate(15);
        onLongPress();
      }, LONG_PRESS_MS);
      press.current = { timer, x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: PointerEvent) => {
      if (!press.current) return;
      const { x, y } = press.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > MOVE_TOLERANCE_PX)
        cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onTouchEnd: (event: TouchEvent) => {
      if (fired.current) event.preventDefault();
    },
    // Android asks for a context menu at about the same moment, which would end the touch.
    onContextMenu: (event: MouseEvent) => {
      if (press.current || fired.current) event.preventDefault();
    },
    onClickCapture: (event: MouseEvent) => {
      if (!fired.current) return;
      fired.current = false;
      event.stopPropagation();
    },
  };
}
