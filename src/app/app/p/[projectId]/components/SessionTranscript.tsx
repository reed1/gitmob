'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { RecallMessage } from './RecallSearch';
import { TranscriptMessage } from './TranscriptMessage';
import { sessionImageUrl } from './TranscriptImage';
import type { SessionContext, WindowView } from './ClaudeView';
import { ContextUsage } from './ContextUsage';
import { SendTextModal } from './DesktopSendModals';
import {
  KebabMenu,
  KebabMenuItem,
  KebabMenuSeparator,
} from '@/app/app/KebabMenu';
import { projectApiPath } from '@/lib/project-paths';

/** How close to the end still counts as reading the end, so a refresh keeps following it. */
const FOLLOW_SLACK_PX = 80;

/** An open window's conversation, read back through `recall`, which indexes it on the way. */
export function SessionTranscript({
  projectId,
  canonicalId,
  windowId,
  sessionId,
  lookingUp,
  title,
  hasAgenda,
  context,
  onBack,
  onOpenView,
  onRefreshContext,
}: {
  projectId: string;
  canonicalId: string;
  windowId: string;
  sessionId: string | null;
  /** The window's session is not known yet, so neither is whether it has one. */
  lookingUp: boolean;
  title: string;
  hasAgenda: boolean;
  context: SessionContext | null;
  onBack: () => void;
  onOpenView: (view: WindowView) => void;
  onRefreshContext: () => void;
}) {
  const [messages, setMessages] = useState<RecallMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendText, setSendText] = useState<'type' | 'speak' | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followEnd = useRef(true);

  const load = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${projectApiPath(projectId)}/recall?session=${encodeURIComponent(sessionId)}`
      );
      const data = await res.json();
      if (res.ok) {
        setMessages(data.session.messages);
        setError(null);
      } else {
        setError(data.error || 'Could not read the session');
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (scroller && followEnd.current)
      scroller.scrollTop = scroller.scrollHeight;
  }, [messages]);

  const trackFollow = () => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    followEnd.current =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <
      FOLLOW_SLACK_PX;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="shrink-0 flex items-center gap-2 px-3 py-2 border-b border-foreground/10 bg-background">
        <button
          onClick={onBack}
          className="p-1 text-foreground/50 active:opacity-80"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{title}</div>
          <div className="text-xs text-foreground/40 truncate tabular-nums">
            {loading
              ? 'Loading...'
              : messages
                ? `${messages.length} messages`
                : sessionId}
          </div>
        </div>
        <KebabMenu
          label="Transcript actions"
          onLongPress={() => setSendText('speak')}
        >
          <KebabMenuItem onSelect={() => onOpenView('terminal')}>
            Terminal
          </KebabMenuItem>
          <KebabMenuItem
            onSelect={() => onOpenView('agenda')}
            disabled={!hasAgenda}
          >
            Agenda
          </KebabMenuItem>
          <KebabMenuItem onSelect={() => onOpenView('plan')}>
            Plan
          </KebabMenuItem>
          <KebabMenuSeparator />
          <KebabMenuItem
            onSelect={() => {
              load();
              onRefreshContext();
            }}
            disabled={loading || !sessionId}
          >
            Refresh
          </KebabMenuItem>
          <KebabMenuItem
            onSelect={() => setSendText('type')}
            ariaLabel="Send text"
          >
            <span className="flex items-center gap-1.5">
              Send
              <svg
                className="w-5 h-5 text-foreground/70"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 7V5h14v2M12 5v14M9 19h6"
                />
              </svg>
            </span>
          </KebabMenuItem>
        </KebabMenu>
      </div>

      <div
        ref={scrollRef}
        onScroll={trackFollow}
        className="flex-1 min-h-0 overflow-auto sm:p-3 sm:space-y-2"
      >
        {error && (
          <pre className="m-3 sm:m-0 p-2 text-xs bg-foreground/5 border border-foreground/10 rounded overflow-x-auto whitespace-pre-wrap text-red-500">
            {error}
          </pre>
        )}

        {!lookingUp && !sessionId && (
          <div className="p-3 sm:p-0 text-sm text-foreground/40">
            This window holds no Claude session to read.
          </div>
        )}

        {!error && messages === null && (lookingUp || sessionId) && (
          <div className="p-3 sm:p-0 text-sm text-foreground/40">
            Loading...
          </div>
        )}

        {messages?.length === 0 && (
          <div className="p-3 sm:p-0 text-sm text-foreground/40">
            This session has no messages yet.
          </div>
        )}

        {sessionId &&
          messages?.map((message, index) => (
            <TranscriptMessage
              key={index}
              message={message}
              localImage={(src) => sessionImageUrl(projectId, sessionId, src)}
            />
          ))}

        {messages && (
          <div className="px-3 py-2 sm:p-0 text-xs text-center tabular-nums">
            <ContextUsage context={context} />
          </div>
        )}
      </div>

      {sendText && (
        <SendTextModal
          projectId={projectId}
          canonicalId={canonicalId}
          windowId={windowId}
          title={title}
          startSpeaking={sendText === 'speak'}
          onClose={() => setSendText(null)}
        />
      )}
    </div>
  );
}
