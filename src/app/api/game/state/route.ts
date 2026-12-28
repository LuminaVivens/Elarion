import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/server/auth';
import { readGameState } from '@/server/game';

export async function GET(request: NextRequest) {
  const user = getRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { user: null, world: null, serverTime: Date.now(), gained: {} },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return NextResponse.json(readGameState(user), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
