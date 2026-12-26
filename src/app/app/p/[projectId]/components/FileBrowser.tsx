'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLeaveProject } from '@/app/app/p/[projectId]/LeaveProject';
import { apiFetch, failureMessage } from '@/lib/api';
import { imageTypeFor } from '@/lib/image-types';
import { ImagePreview } from '@/components/ImagePreview';
import { HighlightedCode } from './HighlightedCode';
import { projectApiPath, projectPagePath } from '@/lib/project-paths';

interface FileContent {
  content: string;
  highlighted: string;
  language: string;
  lineCount: number;
}

function ViewerHeader({
  filePath,
  subtitle,
  onClose,
  children,
}: {
  filePath: string;
  subtitle: React.ReactNode;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const fileName = filePath.split('/').pop() || filePath;

  return (
    <div className="sticky top-0 bg-background border-b border-foreground/10 px-4 py-3">
      <div className="flex items-center gap-3">
        <button
          onClick={onClose}
          className="text-foreground/50 hover:text-foreground transition-colors"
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
          <h2 className="text-base font-medium truncate">{fileName}</h2>
          {subtitle && (
            <div className="text-xs text-foreground/50">{subtitle}</div>
          )}
        </div>
        {children}
      </div>
      <div className="mt-1 text-xs text-foreground/40 truncate">{filePath}</div>
    </div>
  );
}

function ImageViewer({
  projectId,
  filePath,
  onClose,
}: {
  projectId: string;
  filePath: string;
  onClose: () => void;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null
  );

  return (
    <div className="flex flex-col h-full">
      <ViewerHeader
        filePath={filePath}
        subtitle={size && `${size.width} × ${size.height}`}
        onClose={onClose}
      />
      <div className="flex-1 min-h-0">
        <ImagePreview
          src={`${projectApiPath(projectId)}/files/image?path=${encodeURIComponent(filePath)}`}
          alt={filePath}
          onSize={setSize}
        />
      </div>
    </div>
  );
}

function FileViewer({
  projectId,
  filePath,
  wordWrap,
  onClose,
}: {
  projectId: string;
  filePath: string;
  wordWrap: boolean;
  onClose: () => void;
}) {
  const [content, setContent] = useState<FileContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const editing = draft !== null;

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const res = await fetch(
        `${projectApiPath(projectId)}/files/content?path=${encodeURIComponent(filePath)}`
      );
      if (res.ok) {
        setContent(await res.json());
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to load file');
      }
      setLoading(false);
    }
    load();
  }, [projectId, filePath]);

  const save = async () => {
    if (draft === null) return;
    setSaving(true);
    try {
      const res = await apiFetch(
        `${projectApiPath(projectId)}/files/content?path=${encodeURIComponent(filePath)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: draft }),
        }
      );
      if (!res.ok) return;
      setContent(await res.json());
      setDraft(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <ViewerHeader
        filePath={filePath}
        subtitle={content && `${content.language} · ${content.lineCount} lines`}
        onClose={onClose}
      >
        {content &&
          (editing ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setDraft(null)}
                disabled={saving}
                className="px-3 py-1 text-xs bg-foreground/10 hover:bg-foreground/20 rounded disabled:opacity-30"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="px-3 py-1 text-xs bg-foreground text-background rounded disabled:opacity-30"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setDraft(content.content)}
              className="px-3 py-1 text-xs bg-foreground/10 hover:bg-foreground/20 rounded shrink-0"
            >
              Edit
            </button>
          ))}
      </ViewerHeader>

      <div className="flex-1 min-h-0 overflow-auto">
        {loading ? (
          <div className="p-4 text-center text-foreground/50">Loading...</div>
        ) : editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            wrap={wordWrap ? 'soft' : 'off'}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="w-full h-full p-4 text-xs font-mono bg-transparent resize-none outline-none"
          />
        ) : content ? (
          content.lineCount === 0 ? (
            <div className="p-4 text-center text-foreground/30">Empty file</div>
          ) : (
            <HighlightedCode html={content.highlighted} wordWrap={wordWrap} />
          )
        ) : error ? (
          <div className="p-4 text-center text-foreground/50">{error}</div>
        ) : (
          <div className="p-4 text-center text-foreground/50">
            Failed to load file
          </div>
        )}
      </div>
    </div>
  );
}

export function FileBrowser({
  projectId,
  wordWrap,
  goBack,
}: {
  projectId: string;
  wordWrap: boolean;
  goBack: (fallback: string) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedFile = searchParams.get('file');
  const path = searchParams.get('path') ?? '';
  const [entries, setEntries] = useState<
    { name: string; path: string; isDirectory: boolean }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const leaveProject = useLeaveProject();

  const urlFor = (dir: string, file?: string) => {
    const params = new URLSearchParams({ tab: 'files' });
    if (dir) params.set('path', dir);
    if (file) params.set('file', file);
    return `${projectPagePath(projectId)}?${params}`;
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await fetch(
        `${projectApiPath(projectId)}/files?path=${encodeURIComponent(path)}`
      );
      if (res.status === 404) return leaveProject();
      if (res.ok) {
        setEntries(await res.json());
        setError(null);
      } else {
        setError(await failureMessage(res));
      }
      setLoading(false);
    }
    load();
  }, [projectId, path, leaveProject]);

  // Each folder drilled into is its own history entry, so the phone's back gesture walks back up
  // the tree the same way the ".." row does.
  const navigateTo = (entry: { path: string; isDirectory: boolean }) => {
    router.push(
      entry.isDirectory ? urlFor(entry.path) : urlFor(path, entry.path)
    );
  };

  const goUp = () => {
    const parts = path.split('/').filter(Boolean);
    parts.pop();
    goBack(urlFor(parts.join('/')));
  };

  if (selectedFile && imageTypeFor(selectedFile)) {
    return (
      <ImageViewer
        projectId={projectId}
        filePath={selectedFile}
        onClose={() => goBack(urlFor(path))}
      />
    );
  }

  if (selectedFile) {
    return (
      <FileViewer
        projectId={projectId}
        filePath={selectedFile}
        wordWrap={wordWrap}
        onClose={() => goBack(urlFor(path))}
      />
    );
  }

  return (
    <div className="divide-y divide-foreground/10">
      {path && (
        <button
          onClick={goUp}
          className="w-full px-4 py-3 text-left flex items-center gap-3 active:bg-foreground/5"
        >
          <svg
            className="w-5 h-5 shrink-0 text-foreground/50"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 17l-5-5m0 0l5-5m-5 5h12"
            />
          </svg>
          <span className="text-foreground/70">..</span>
        </button>
      )}

      {loading ? (
        <div className="p-4 text-center text-foreground/50">Loading...</div>
      ) : error ? (
        <div className="p-4 text-center text-red-500">{error}</div>
      ) : (
        entries.map((entry) => (
          <button
            key={entry.path}
            onClick={() => navigateTo(entry)}
            className="w-full px-4 py-3 text-left flex items-center gap-3 active:bg-foreground/5"
          >
            {entry.isDirectory ? (
              <svg
                className="w-5 h-5 shrink-0 text-blue-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
            ) : imageTypeFor(entry.name) ? (
              <svg
                className="w-5 h-5 shrink-0 text-emerald-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 shrink-0 text-foreground/40"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            )}
            <span className="min-w-0 truncate">{entry.name}</span>
          </button>
        ))
      )}
    </div>
  );
}
