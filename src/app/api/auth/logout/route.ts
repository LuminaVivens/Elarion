import { NextResponse, type NextRequest } from 'next/server';
import { clearSession } from '@/server/auth';

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ ok: true });
  clearSession(request, response);
  return response;
}
