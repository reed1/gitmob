import { NextRequest, NextResponse } from 'next/server';
import { errorResponse } from '@/lib/error-response';
import { getProject } from '@/lib/projects';
import { sessionTranscriptPath } from '@/lib/desktop';

/** Where the Claude session in a window keeps its transcript on the desktop. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const windowId = request.nextUrl.searchParams.get('window');

  if (!windowId) {
    return NextResponse.json({ error: 'Missing window' }, { status: 400 });
  }

  try {
    return NextResponse.json({
      transcriptPath: await sessionTranscriptPath(windowId),
    });
  } catch (err) {
    return errorResponse(request, err, 'claudex session failed');
  }
}
