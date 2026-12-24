import { NextRequest, NextResponse } from 'next/server';
import { errorResponse } from '@/lib/error-response';
import { getProject } from '@/lib/projects';
import { pressSessionKeys } from '@/lib/desktop';

/**
 * A key press has a URL of its own so the duplicate guard can let it through by path. Send Keys
 * is a keyboard, and a keyboard repeats: pressing Down twice is one request sent twice, with
 * nothing in it to tell the second press from a resend of the first. Everything else the desktop
 * endpoint does — launching a session above all, where a repeat is a second Claude window — has
 * to stay guarded, and could not be while the two shared a URL.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const { windowId, keys } = await request.json();

  if (typeof windowId !== 'string' || !windowId) {
    return NextResponse.json({ error: 'Missing window' }, { status: 400 });
  }
  if (
    !Array.isArray(keys) ||
    !keys.length ||
    !keys.every((key) => typeof key === 'string' && key)
  ) {
    return NextResponse.json({ error: 'Missing keys' }, { status: 400 });
  }

  try {
    await pressSessionKeys(windowId, keys);
    return NextResponse.json({ success: true });
  } catch (err) {
    return errorResponse(request, err, 'claudex desktop failed');
  }
}
