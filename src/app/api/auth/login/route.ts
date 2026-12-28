import { NextResponse } from 'next/server';
import { attachSession } from '@/server/auth';
import { verifyAccount } from '@/server/database';
import { loginSchema } from '@/server/validation';

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Podaj nazwę i hasło.' }, { status: 400 });
  }

  const user = verifyAccount(parsed.data.username, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: 'Nieprawidłowa nazwa lub hasło.' }, { status: 401 });
  }

  const response = NextResponse.json({ user });
  attachSession(response, user.id);
  return response;
}
