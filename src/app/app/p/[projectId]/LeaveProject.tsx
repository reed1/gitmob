'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { addToast } from '@/lib/api';
import { goHome } from '@/lib/app-depth';

const LeaveProjectContext = createContext<(() => void) | null>(null);

/**
 * A worktree is a project only while it is open on the desktop, so any page of one can find it
 * gone. There is nothing left to show then, and nothing to ask: whichever request notices calls
 * this, and the app is back at the front page.
 *
 * One provider for all of a project's pages, because several requests can notice at once and
 * going home unwinds the history, which must happen only once. An answer that lands after the
 * project was left is ignored, or it would close whatever was opened next.
 */
export function LeaveProjectProvider({
  projectId,
  children,
}: {
  projectId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const showing = useRef(false);

  useEffect(() => {
    showing.current = true;
    return () => {
      showing.current = false;
    };
  }, []);

  const leave = useCallback(() => {
    if (!showing.current) return;
    showing.current = false;
    addToast(`${projectId} is no longer open`, 'warning', 4000);
    goHome(router);
  }, [projectId, router]);

  return <LeaveProjectContext value={leave}>{children}</LeaveProjectContext>;
}

/** For a request whose 404 can only mean that the project itself was not found. */
export function useLeaveProject(): () => void {
  const leave = useContext(LeaveProjectContext);
  if (leave === null) {
    throw new Error('useLeaveProject called outside a LeaveProjectProvider');
  }
  return leave;
}
