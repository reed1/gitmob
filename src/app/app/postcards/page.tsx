'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lightbox } from '@/components/Lightbox';
import { apiFetch } from '@/lib/api';
import { postcardImageUrl, type Postcard } from '@/lib/postcards';
import { relativeTime } from '@/lib/relative-time';
import { useBackToDismiss } from '@/lib/use-back-to-dismiss';
import { postcardLabel } from '@/app/app/NewPostcards';

const PAGE_SIZE = 5;

interface SessionGroup {
  sessionId: string;
  postcards: Postcard[];
}

interface OpenImage {
  postcard: Postcard;
  file: string;
}

/**
 * Postcards come newest first, and a session's run of them shares one heading, so a page loaded
 * below only ever adds beneath what is already shown.
 */
function groupBySession(postcards: Postcard[]): SessionGroup[] {
  const groups: SessionGroup[] = [];
  for (const postcard of postcards) {
    const last = groups.at(-1);
    if (last?.sessionId === postcard.sessionId) {
      last.postcards.push(postcard);
    } else {
      groups.push({ sessionId: postcard.sessionId, postcards: [postcard] });
    }
  }
  return groups;
}

function checkoutLabel(postcard: Postcard): string {
  const project = postcard.canonicalProjectId ?? postcardLabel(postcard);
  return postcard.worktreeName
    ? `${project} › ${postcard.worktreeName}`
    : project;
}

export default function PostcardsPage() {
  // useSearchParams opts a static route out of prerendering only inside a boundary.
  return (
    <Suspense>
      <SessionPostcards />
    </Suspense>
  );
}

function SessionPostcards() {
  const session = useSearchParams().get('session');
  return <Postcards key={session} session={session} />;
}

/**
 * Every postcard sessions sent with `claudex postcard`, or one session's with `?session=`, under
 * the project and worktree the session works in: the newest few, and a few more each time the
 * bottom of the list is reached. The ones not seen before are marked new for this visit, and
 * seen from the next.
 */
function Postcards({ session }: { session: string | null }) {
  const router = useRouter();
  const [postcards, setPostcards] = useState<Postcard[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<OpenImage | null>(null);
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);

  const loadPage = useCallback(
    async (after: string | null) => {
      if (loading.current) return;
      loading.current = true;
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
        if (session) params.set('session', session);
        if (after) params.set('after', after);
        const res = await fetch(`/api/postcards?${params}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not read the postcards');
          return;
        }
        const page: Postcard[] = data.postcards;
        setPostcards((shown) => (after ? [...(shown ?? []), ...page] : page));
        setMore(data.more);
        setError(null);
        const unseen = page.filter((p) => !p.seen).map((p) => p.id);
        if (unseen.length > 0) {
          await apiFetch('/api/postcards', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ seen: unseen }),
          });
        }
      } finally {
        loading.current = false;
      }
    },
    [session]
  );

  useEffect(() => {
    loadPage(null);
  }, [loadPage]);

  const lastId = postcards?.at(-1)?.id ?? null;

  useEffect(() => {
    const target = sentinel.current;
    const list = listRef.current;
    if (!target || !list || !more || lastId === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadPage(lastId);
      },
      { rootMargin: '200px 0px' }
    );
    // Until its images arrive the list is too short to scroll, and its bottom would already be in
    // view. An image that fails to load still counts as arrived.
    let cancelled = false;
    Promise.all(
      [...list.querySelectorAll('img')].map((img) =>
        img.decode().catch(() => {})
      )
    ).then(() => {
      if (!cancelled) observer.observe(target);
    });
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [more, lastId, loadPage]);

  useBackToDismiss(open !== null, () => setOpen(null));

  const groups = postcards ? groupBySession(postcards) : [];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-foreground/10 bg-background/95 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            aria-label="Back"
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
            <h1 className="text-lg font-semibold">Postcards</h1>
            {session && (
              <div className="text-xs text-foreground/50 truncate">
                {postcards?.[0] ? `${checkoutLabel(postcards[0])} · ` : ''}
                session {session.slice(0, 8)}
              </div>
            )}
          </div>
        </div>
      </header>

      <main ref={listRef} className="p-4 space-y-6">
        {error ? (
          <div className="p-4 rounded-lg border border-red-500/50 bg-red-500/10">
            <div className="text-sm font-medium text-red-500 mb-1">
              Could not read the postcards
            </div>
            <pre className="text-xs text-foreground/70 whitespace-pre-wrap break-words">
              {error}
            </pre>
          </div>
        ) : postcards === null ? (
          <div className="text-center text-foreground/50 py-8">Loading...</div>
        ) : postcards.length === 0 ? (
          <div className="text-center text-foreground/50 py-8">
            No postcards
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.sessionId} className="space-y-3">
              {!session && (
                <h2 className="flex items-baseline gap-2 text-sm">
                  <span className="font-medium text-violet-400 truncate">
                    {checkoutLabel(group.postcards[0])}
                  </span>
                  <span className="shrink-0 text-xs text-foreground/40">
                    session {group.sessionId.slice(0, 8)}
                  </span>
                </h2>
              )}
              {group.postcards.map((postcard) => (
                <PostcardCard
                  key={postcard.id}
                  postcard={postcard}
                  onOpen={(file) => setOpen({ postcard, file })}
                />
              ))}
            </section>
          ))
        )}
        {more && (
          <div
            ref={sentinel}
            className="text-center text-sm text-foreground/50 py-4"
          >
            Loading more...
          </div>
        )}
      </main>

      {open && (
        <Lightbox
          src={postcardImageUrl(open.postcard.id, open.file)}
          alt={open.postcard.caption}
          caption={open.postcard.caption}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function PostcardCard({
  postcard,
  onOpen,
}: {
  postcard: Postcard;
  onOpen: (file: string) => void;
}) {
  return (
    <article
      className={`rounded-lg border overflow-hidden ${
        postcard.seen
          ? 'border-foreground/10 bg-foreground/5'
          : 'border-violet-500/40 bg-violet-500/10'
      }`}
    >
      <div className="space-y-px">
        {postcard.images.map((file) => (
          <button
            key={file}
            onClick={() => onOpen(file)}
            className="block w-full bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)] bg-[length:16px_16px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={postcardImageUrl(postcard.id, file)}
              alt={postcard.caption}
              className="mx-auto max-w-full max-h-[70vh] object-contain"
            />
          </button>
        ))}
      </div>
      <div className="p-3 space-y-1">
        <div className="flex items-center gap-2 text-xs text-foreground/50">
          {!postcard.seen && (
            <span className="px-1.5 rounded bg-violet-500 text-white font-medium">
              New
            </span>
          )}
          <span>{relativeTime(postcard.createdAt)}</span>
          {postcard.images.length > 1 && (
            <span>{postcard.images.length} images</span>
          )}
        </div>
        <p className="text-sm whitespace-pre-wrap">{postcard.caption}</p>
      </div>
    </article>
  );
}
