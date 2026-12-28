'use client';

import { useState } from 'react';
import { addToast, apiFetch } from '@/lib/api';
import { COMMON_COMMANDS, type CommonCommand } from '@/lib/desktop-keys';
import {
  KebabMenu,
  KebabMenuItem,
  KebabMenuSeparator,
} from '@/app/app/KebabMenu';
import { NewSessionModal } from '@/app/app/NewSessionModal';
import {
  claudeSessionId,
  type DesktopSession,
  type WindowView,
} from './ClaudeView';
import { SendTextModal } from './DesktopSendModals';
import { ContextUsage } from './ContextUsage';
import { projectApiPath } from '@/lib/project-paths';

export function DesktopSessions({
  projectId,
  canonicalId,
  sessions,
  workspaces,
  error,
  onRetry,
  onOpenWindow,
  onOpenSearch,
}: {
  projectId: string;
  canonicalId: string;
  sessions: DesktopSession[] | null;
  workspaces: string[];
  error: string | null;
  onRetry: () => void;
  onOpenWindow: (windowId: string, view: WindowView) => void;
  onOpenSearch: () => void;
}) {
  const [speakingTo, setSpeakingTo] = useState<DesktopSession | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  const sendCommand = async (windowId: string, command: CommonCommand) => {
    const res = await apiFetch(`${projectApiPath(projectId)}/desktop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ windowId, action: 'command', command }),
    });
    if (res.ok) addToast(`Sent ${command}`, 'success');
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs uppercase tracking-wide text-foreground/40">
          Desktop
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSearch}
            className="px-3 py-1.5 text-xs rounded-lg bg-foreground/10 border border-foreground/15 active:opacity-80"
          >
            Search
          </button>
          <button
            onClick={() => setNewOpen(true)}
            className="px-3 py-1.5 text-xs rounded-lg bg-blue-500/15 text-blue-500 border border-blue-500/20 active:opacity-80"
          >
            New
          </button>
        </div>
      </div>

      {error && (
        <div className="space-y-2">
          <pre className="p-2 text-xs bg-foreground/5 border border-foreground/10 rounded overflow-x-auto whitespace-pre-wrap text-red-500">
            {error}
          </pre>
          <button
            onClick={onRetry}
            className="px-3 py-1.5 text-xs bg-foreground/10 border border-foreground/15 rounded active:opacity-80"
          >
            Retry
          </button>
        </div>
      )}

      {!error && sessions === null && (
        <div className="text-sm text-foreground/40">Loading...</div>
      )}

      {!error && sessions && workspaces.length === 0 && (
        <div className="text-sm text-foreground/40">
          <code className="px-1 bg-foreground/10 rounded">{projectId}</code> is
          not open on the desktop.
        </div>
      )}

      {!error && sessions?.length === 0 && workspaces.length > 0 && (
        <div className="text-sm text-foreground/40">
          No Claude or Codex windows on this project&apos;s workspaces.
        </div>
      )}

      {newOpen && (
        <NewSessionModal
          projectId={projectId}
          canonicalId={canonicalId}
          onClose={() => setNewOpen(false)}
          onLaunched={onRetry}
        />
      )}

      {speakingTo && (
        <SendTextModal
          projectId={projectId}
          canonicalId={canonicalId}
          windowId={speakingTo.windowId}
          title={speakingTo.title}
          startSpeaking
          onClose={() => setSpeakingTo(null)}
        />
      )}

      {sessions?.map((session) => (
        <div
          key={session.windowId}
          className="flex items-center justify-between gap-2 p-3 bg-foreground/5 border border-foreground/10 rounded-lg"
        >
          <button
            onClick={() => onOpenWindow(session.windowId, 'terminal')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left active:opacity-80"
          >
            <div
              className={`w-2.5 h-2.5 shrink-0 rounded-full ${
                session.focused ? 'bg-green-500' : 'bg-foreground/30'
              }`}
            />
            <div className="min-w-0">
              <div className="font-medium truncate">{session.title}</div>
              <div className="text-xs truncate tabular-nums">
                <ContextUsage context={session.context} />
              </div>
            </div>
          </button>

          <KebabMenu
            label={`Actions for ${session.title}`}
            onLongPress={() => setSpeakingTo(session)}
          >
            <KebabMenuItem
              onSelect={() => onOpenWindow(session.windowId, 'terminal')}
            >
              Terminal
            </KebabMenuItem>
            {claudeSessionId(session) && (
              <>
                <KebabMenuItem
                  onSelect={() => onOpenWindow(session.windowId, 'transcript')}
                >
                  Transcript
                </KebabMenuItem>
                <KebabMenuItem
                  onSelect={() => onOpenWindow(session.windowId, 'agenda')}
                  disabled={!session.hasAgenda}
                >
                  Agenda
                </KebabMenuItem>
                <KebabMenuItem
                  onSelect={() => onOpenWindow(session.windowId, 'plan')}
                >
                  Plan
                </KebabMenuItem>
              </>
            )}
            <KebabMenuSeparator />
            {COMMON_COMMANDS.map((command) => (
              <KebabMenuItem
                key={command}
                onSelect={() => sendCommand(session.windowId, command)}
              >
                {command}
              </KebabMenuItem>
            ))}
          </KebabMenu>
        </div>
      ))}
    </div>
  );
}
