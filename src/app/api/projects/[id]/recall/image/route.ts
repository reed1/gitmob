import { NextRequest, NextResponse } from 'next/server';
import { resolve } from 'path';
import { errorResponse } from '@/lib/error-response';
import { imageResponse } from '@/lib/image-response';
import { getProject } from '@/lib/projects';
import { readSession } from '@/lib/recall';

/**
 * An image a session's message shows in its markdown, which names a file on this machine: a
 * screenshot in its scratchpad, most often. Only a source some message of the session writes
 * is served, so the route reaches no file the session did not point at. A relative one is read
 * from the directory the session ran in.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const sessionId = request.nextUrl.searchParams.get('session');
  const src = request.nextUrl.searchParams.get('src');

  if (!sessionId || !src) {
    return NextResponse.json(
      { error: 'Missing session or image' },
      { status: 400 }
    );
  }

  try {
    const session = await readSession(sessionId);
    const written = session.messages.some((message) =>
      message.content.includes(`](${src}`)
    );
    if (!written) {
      return NextResponse.json(
        { error: 'The session shows no such image' },
        { status: 404 }
      );
    }
    return imageResponse(resolve(session.cwd, src));
  } catch (err) {
    return errorResponse(request, err, 'recall failed');
  }
}
