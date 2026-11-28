import { execFile } from 'child_process';
import { getProjectsWithWorktrees, projectHolding } from './projects';
import type { Postcard } from './postcards';

interface ClaudexPostcard {
  id: string;
  session_id: string;
  cwd: string;
  created_at: string;
  caption: string;
  images: { file: string; path: string }[];
  seen_at: string | null;
}

function runClaudexPostcard(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'claudex',
      ['postcard', ...args],
      { timeout: 30000, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || error.message));
          return;
        }
        resolve(stdout);
      }
    );
  });
}

/**
 * Newest first, `session` narrowing them to one session's. A page is `limit` of them, following
 * the postcard `after` when given, so postcards sent meanwhile do not shift it.
 */
export async function listPostcards({
  session,
  after,
  limit,
}: {
  session: string | null;
  after: string | null;
  limit: number | null;
}): Promise<{ postcards: Postcard[]; more: boolean }> {
  const all: ClaudexPostcard[] = JSON.parse(await runClaudexPostcard(['list']));
  const rows = session ? all.filter((row) => row.session_id === session) : all;
  const start =
    after === null ? 0 : rows.findIndex((row) => row.id === after) + 1;
  if (start === 0 && after !== null) {
    throw new Error(`No postcard ${after}`);
  }
  const end = limit === null ? rows.length : start + limit;
  const page = rows.slice(start, end);
  const more = end < rows.length;
  if (page.length === 0) return { postcards: [], more };

  const { projects } = await getProjectsWithWorktrees();
  return {
    postcards: page.map((row) => {
      const project = projectHolding(projects, row.cwd);
      return {
        id: row.id,
        sessionId: row.session_id,
        cwd: row.cwd,
        projectId: project?.id ?? null,
        canonicalProjectId: project?.canonicalId ?? null,
        worktreeName: project?.worktreeName ?? null,
        createdAt: row.created_at,
        caption: row.caption,
        images: row.images.map((image) => image.file),
        seen: row.seen_at !== null,
      };
    }),
    more,
  };
}

/** Where claudex keeps one of the postcard's images; null for a file it does not have. */
export async function postcardImagePath(
  id: string,
  file: string
): Promise<string | null> {
  const postcard: ClaudexPostcard = JSON.parse(
    await runClaudexPostcard(['show', id])
  );
  return postcard.images.find((image) => image.file === file)?.path ?? null;
}

export async function markPostcardsSeen(ids: string[]): Promise<void> {
  await runClaudexPostcard(['seen', ...ids]);
}
