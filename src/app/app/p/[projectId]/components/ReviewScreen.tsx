'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { apiFetch } from '@/lib/api';
import { useLoad } from '@/lib/use-load';
import type {
  Review,
  ReviewFile,
  ReviewScope,
  ReviewSide,
  SkipReason,
} from '@/lib/review';
import { Modal } from '@/app/app/Modal';
import { useLeaveProject } from '@/app/app/p/[projectId]/LeaveProject';
import { DiffLines } from '@/app/app/p/[projectId]/components/DiffLines';
import { HighlightedCode } from '@/app/app/p/[projectId]/components/HighlightedCode';
import { WrapToggle } from '@/app/app/p/[projectId]/components/WrapToggle';
import { projectApiPath } from '@/lib/project-paths';

const KIND_TAGS: Record<Exclude<ReviewFile['kind'], 'skipped'>, string> = {
  added: 'text-green-400 bg-green-400/10',
  modified: 'text-yellow-400 bg-yellow-400/10',
  deleted: 'text-red-400 bg-red-400/10',
  renamed: 'text-blue-400 bg-blue-400/10',
  copied: 'text-blue-400 bg-blue-400/10',
};

function Tag({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={`shrink-0 text-[11px] leading-none px-1.5 py-1 rounded ${className}`}
    >
      {label}
    </span>
  );
}

function SkippedRow({ path, reason }: { path: string; reason: SkipReason }) {
  return (
    <div className="px-4 py-2 flex items-center gap-2 border-b border-foreground/10 bg-foreground/5">
      <span className="flex-1 min-w-0 text-sm font-mono break-all text-foreground/40">
        {path}
      </span>
      <Tag label={reason} className="text-foreground/50 bg-foreground/10" />
    </div>
  );
}

type ShownFile = Exclude<ReviewFile, { kind: 'skipped' }>;

function lineChanges(file: ShownFile): { added: number; deleted: number } {
  if (file.kind === 'added') return { added: file.lineCount, deleted: 0 };
  let added = 0;
  let deleted = 0;
  for (const line of file.diff.split('\n')) {
    if (line.startsWith('+')) added++;
    else if (line.startsWith('-')) deleted++;
  }
  return { added, deleted };
}

function LineChanges({ added, deleted }: { added: number; deleted: number }) {
  return (
    <span className="shrink-0 text-xs font-mono">
      <span className="text-green-400">+{added}</span>{' '}
      <span className="text-red-400">-{deleted}</span>
    </span>
  );
}

function StatsSection({ files }: { files: ShownFile[] }) {
  const rows = files.map((file) => ({ path: file.path, ...lineChanges(file) }));
  return (
    <section className="border-b border-foreground/10">
      <div className="px-4 py-2 flex items-center gap-2 border-b border-foreground/10">
        <div className="flex-1 min-w-0 text-sm">Stats</div>
        <LineChanges
          added={rows.reduce((sum, row) => sum + row.added, 0)}
          deleted={rows.reduce((sum, row) => sum + row.deleted, 0)}
        />
      </div>
      <div className="px-4 py-2">
        {rows.map((row) => (
          <div key={row.path} className="py-0.5 flex items-start gap-2">
            <span className="flex-1 min-w-0 text-xs font-mono break-all text-foreground/70">
              {row.path}
            </span>
            <LineChanges added={row.added} deleted={row.deleted} />
          </div>
        ))}
      </div>
    </section>
  );
}

function FileSection({
  file,
  wordWrap,
}: {
  file: ShownFile;
  wordWrap: boolean;
}) {
  return (
    <section className="border-b border-foreground/10">
      <div className="sticky top-0 z-[1] px-4 py-2 flex items-center gap-2 border-b border-foreground/10 bg-background">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-mono break-all">{file.path}</div>
          {(file.kind === 'renamed' || file.kind === 'copied') && (
            <div className="text-xs font-mono break-all text-foreground/50">
              from {file.from}
            </div>
          )}
        </div>
        <Tag label={file.kind} className={KIND_TAGS[file.kind]} />
      </div>
      {file.kind === 'added' ? (
        file.lineCount === 0 ? (
          <div className="px-4 py-3 text-xs text-foreground/30">Empty file</div>
        ) : (
          <HighlightedCode html={file.highlighted} wordWrap={wordWrap} />
        )
      ) : file.diff === '' ? (
        <div className="px-4 py-3 text-xs text-foreground/30">
          No content changes
        </div>
      ) : (
        <div className="p-4 overflow-x-auto text-xs font-mono">
          <DiffLines diff={file.diff} wordWrap={wordWrap} />
        </div>
      )}
    </section>
  );
}

function scopeLabel(scope: ReviewScope, commit: string | null): string {
  if (scope === 'staged') return 'staged';
  else if (scope === 'all') return 'all changes';
  else if (scope === 'unstaged') return 'unstaged';
  else if (scope === 'untracked') return 'untracked';
  else if (scope === 'commit' && commit !== null) return commit.slice(0, 7);
  else throw new Error(`Unexpected review scope: ${scope}`);
}

/**
 * Every change on one page, or with `path` the change to that one file alone. What the caller
 * can do with what is shown — stage it, step to the next file — goes in `actions`.
 */
export function ReviewScreen({
  projectId,
  commit,
  side = null,
  path,
  full = false,
  actions,
  onBack,
}: {
  projectId: string;
  commit: string | null;
  side?: ReviewSide | null;
  path: string | null;
  full?: boolean;
  actions?: ReactNode;
  onBack: () => void;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [failed, setFailed] = useState(false);
  const [wordWrap, setWordWrap] = useState(false);

  // Past the line limit, the first answer is only that; Continue asks again with force.
  const [force, setForce] = useState(false);

  const leaveProject = useLeaveProject();

  const load = useCallback(async () => {
    const query = new URLSearchParams();
    if (commit !== null) query.set('commit', commit);
    if (side !== null) query.set('side', side);
    if (path !== null) query.set('path', path);
    if (full) query.set('full', '1');
    if (force) query.set('force', '1');
    const res = await apiFetch(`${projectApiPath(projectId)}/review?${query}`);
    if (res.status === 404) return leaveProject();
    if (!res.ok) {
      setFailed(true);
      return;
    }
    setReview(await res.json());
  }, [projectId, commit, side, path, full, force, leaveProject]);

  useLoad(load);

  const fileCount =
    path === null && review && !review.tooLarge ? review.files.length : null;
  const shownFiles =
    review && !review.tooLarge
      ? review.files.filter(
          (file): file is ShownFile => file.kind !== 'skipped'
        )
      : [];

  return (
    <div className="h-dvh bg-background flex flex-col">
      <header className="relative z-10 border-b border-foreground/10 bg-background/95 backdrop-blur">
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label={commit === null ? 'Back to Changes' : 'Back to Commit'}
            className="text-foreground/50 hover:text-foreground transition-colors cursor-pointer"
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
            <h1 className="text-lg font-semibold truncate">Review</h1>
            <div className="text-sm text-foreground/50 truncate">
              {projectId}
              {review && ` · ${scopeLabel(review.scope, commit)}`}
              {fileCount !== null &&
                ` · ${fileCount} file${fileCount === 1 ? '' : 's'}`}
            </div>
          </div>
          <WrapToggle wordWrap={wordWrap} setWordWrap={setWordWrap} />
          {actions}
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-auto">
        {failed ? (
          <div className="p-8 text-center text-foreground/50">
            Failed to load the changes
          </div>
        ) : review === null ? (
          <div className="p-8 text-center text-foreground/50">Loading...</div>
        ) : review.tooLarge ? null : review.files.length === 0 ? (
          <div className="p-8 text-center text-foreground/50">
            {commit === null ? 'Working tree clean' : 'No file changes'}
          </div>
        ) : (
          <>
            {path === null && shownFiles.length > 0 && (
              <StatsSection files={shownFiles} />
            )}
            {review.files.map((file) =>
              file.kind === 'skipped' ? (
                <SkippedRow
                  key={file.path}
                  path={file.path}
                  reason={file.reason}
                />
              ) : (
                <FileSection key={file.path} file={file} wordWrap={wordWrap} />
              )
            )}
          </>
        )}
      </main>

      {review?.tooLarge && (
        <Modal heading="Large diff" subtitle={projectId} onClose={onBack}>
          <p className="px-4 py-3 text-sm text-foreground/70">
            These changes run past {review.limit.toLocaleString('en-US')} lines.
            Showing them all on one page may slow the browser down or hang it.
          </p>
          <div className="px-4 py-3 border-t border-foreground/10 flex justify-end gap-2">
            <button
              onClick={onBack}
              className="px-3 py-1.5 text-sm rounded-lg hover:bg-foreground/10"
            >
              Back
            </button>
            <button
              onClick={() => {
                setReview(null);
                setForce(true);
              }}
              className="px-3 py-1.5 text-sm rounded-lg bg-foreground text-background active:opacity-80"
            >
              Continue
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
