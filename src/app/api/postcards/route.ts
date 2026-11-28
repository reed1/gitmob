import { NextRequest, NextResponse } from 'next/server';
import { errorResponse } from '@/lib/error-response';
import { listPostcards, markPostcardsSeen } from '@/lib/claudex-postcards';
import { isPostcardId } from '@/lib/postcards';

/**
 * Every postcard, newest first; `?session=` narrows them to one session's, and `?limit=` takes a
 * page of them, after the postcard `?after=` names.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const after = params.get('after');
  const limitParam = params.get('limit');
  const limit = limitParam === null ? null : Number(limitParam);
  if (
    (after !== null && !isPostcardId(after)) ||
    (limit !== null && !(Number.isInteger(limit) && limit > 0))
  ) {
    return NextResponse.json({ error: 'Unexpected page' }, { status: 400 });
  }

  try {
    return NextResponse.json(
      await listPostcards({ session: params.get('session'), after, limit })
    );
  } catch (err) {
    return errorResponse(request, err, 'claudex postcard failed');
  }
}

export async function POST(request: NextRequest) {
  const { seen } = await request.json();
  if (!Array.isArray(seen) || seen.length === 0 || !seen.every(isPostcardId)) {
    return NextResponse.json(
      { error: 'Unexpected postcards' },
      { status: 400 }
    );
  }

  try {
    await markPostcardsSeen(seen);
    return NextResponse.json({ success: true });
  } catch (err) {
    return errorResponse(request, err, 'claudex postcard failed');
  }
}
