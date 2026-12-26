import { NextRequest, NextResponse } from 'next/server';

/** A page that crashed in the browser, printed where the server's own failures are. */
export async function POST(request: NextRequest) {
  const { page, message, stack } = await request.json();
  console.error(
    `Client crash on ${page}: ${message}\n` +
      `  ${request.headers.get('user-agent')}\n` +
      `${stack ?? '(no stack)'}`
  );
  return NextResponse.json({ success: true });
}
