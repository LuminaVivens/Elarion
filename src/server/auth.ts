import 'server-only';

import type { NextRequest, NextResponse } from 'next/server';
import { createSession, deleteSession, getUserForSession } from '@/server/database';

export const SESSION_COOKIE = 'elarion_session';

export function getRequestUser(request: NextRequest) {
  return getUserForSession(request.cookies.get(SESSION_COOKIE)?.value);
}

export function attachSession(response: NextResponse, userId: string) {
  const session = createSession(userId);
  response.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(session.expiresAt),
    path: '/',
  });
}

export function clearSession(request: NextRequest, response: NextResponse) {
  deleteSession(request.cookies.get(SESSION_COOKIE)?.value);
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(0),
    path: '/',
  });
}
