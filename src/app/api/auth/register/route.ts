import { NextResponse } from 'next/server';
import { attachSession } from '@/server/auth';
import { createAccount } from '@/server/database';
import { credentialsSchema } from '@/server/validation';

export async function POST(request: Request) {
  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Sprawdź dane konta.' },
      { status: 400 },
    );
  }

  const { username, password } = parsed.data;
  const displayName = parsed.data.displayName || username;
  try {
    const user = createAccount(username, displayName, password);
    const response = NextResponse.json({ user }, { status: 201 });
    attachSession(response, user.id);
    return response;
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return NextResponse.json({ error: 'Ta nazwa Strażnika jest już zajęta.' }, { status: 409 });
    }
    console.error('Błąd rejestracji:', error);
    return NextResponse.json({ error: 'Nie udało się utworzyć konta.' }, { status: 500 });
  }
}
