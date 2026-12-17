import { NextRequest, NextResponse } from 'next/server';
import { errorResponse } from '@/lib/error-response';
import { imageResponse } from '@/lib/image-response';
import { getProject } from '@/lib/projects';
import { sessionImagePath } from '@/lib/desktop';

/** One of the images a window's Claude session holds, which its screen draws inline. */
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
  const position = request.nextUrl.searchParams.get('position') ?? '';

  if (!windowId) {
    return NextResponse.json({ error: 'Missing window' }, { status: 400 });
  }
  if (!/^\d+$/.test(position)) {
    return NextResponse.json(
      { error: 'Unexpected image position' },
      { status: 400 }
    );
  }

  try {
    return imageResponse(await sessionImagePath(windowId, Number(position)));
  } catch (err) {
    return errorResponse(request, err, 'claudex desktop failed');
  }
}
