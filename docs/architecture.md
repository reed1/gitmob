# Architecture

## What it does

**GitMob** (`/app`), for each project:

- Browse files, review changes, commit, push and deploy
- Start, stop and watch the project's run commands; toggle sudo
- Run CLI commands as detached jobs that notify when they finish
- Start, watch, type into and resume Claude and Codex sessions; search past ones. A session's
  screen draws the images Claude Code shows inline, each opening full screen to pinch and zoom.
  Holding a session's ⋮ button opens Send text already dictating
- Manage worktrees, todos and pinboard notes
- See when `gg hold` is holding its autopush and auto-pull, and release it

and across projects, from the front page:

- See every project's state at a glance
- Read and launch handoffs, and accept commits, parked from the desktop
- Answer the questions Claude asks while I am away from the desktop, or deny them
- Edit a session's input box handed over from the desk (`claudex edit-remote`), then submit or
  save it back
- Keep a scratchpad on the device
- Replay the last five dictated recordings, kept on the device, and send them to be transcribed
  again once the STT server can be reached
- Drive a project's agent Chrome by hand (`/app/browser`)
- Keep GitMob itself in shape (`/app/internals`): notifications, scanning closed projects for
  uncommitted work, refreshing checks and models, restarting the service

**Pinboard** (`/pinboard`) — every project's notes on one page.
**Checklist** (`/checklist`) — lists of what to bring.

## Layout

- `src/lib` — core logic, one module per concern
- `src/app/api` — API routes
- `src/app/app`, `src/app/pinboard`, `src/app/checklist` — the three PWAs; a project's tabs are in
  `src/app/app/p/[projectId]/components`
- `src/components` — UI shared across the PWAs
- `src/proxy.ts` — host routing between the PWAs and the guard against resent requests

## Rules

- Per-project state belongs to the CLI that owns it. Shell out and surface its failures; never read
  its caches or redo its lookups here. See [cli-integrations.md](cli-integrations.md).
- The project list is reopened all day: keep process spawns off the per-project path and the
  network off the request path (`src/lib/background-cache.ts`).
- Work that outlives a request runs as a detached job (`src/lib/cli-jobs.ts`). A tab's job has
  one id per project (`cli-`, `push-`, `clone-`), so a reload finds it again and the next run
  replaces its log rather than adding one.
- A route that catches an error answers through `errorResponse` (`src/lib/error-response.ts`):
  the client gets the message to show, the journal gets the request and the stack. Errors a route
  leaves uncaught are printed by Next, and `src/instrumentation.ts` adds the request they came from.
- A worktree is a project only while it is open on the desktop, so any request about one can come
  back 404. A request whose 404 can mean only that calls `useLeaveProject`
  (`src/app/app/p/[projectId]/LeaveProject.tsx`), which goes to the front page and says why in a
  toast.
- Check `res.ok` before storing a reply as data: an error body rendered as data throws. Anything a
  page does throw while rendering lands on `CrashScreen` (`src/components/CrashScreen.tsx`), which
  shows the message and reports it to the journal.
- A project id is plain text everywhere — worktree ids hold `::` — and is encoded only where a
  URL is built, through `src/lib/project-paths.ts`. The `[projectId]` pages decode the route
  param on read.
- Every way into a new session goes through the one session modal (`src/app/app/NewSessionModal.tsx`).
- A diff opened from a list is laid over that list, keyed by the URL, rather than navigated to:
  the list stays mounted, so back finds it scrolled and expanded as it was. Both the Commit tab's
  cards and the Changes tab open `ReviewScreen` this way, each passing its own actions.
