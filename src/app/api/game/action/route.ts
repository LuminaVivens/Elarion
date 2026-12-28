import { NextResponse, type NextRequest } from 'next/server';
import type { GameAction } from '@/lib/gameTypes';
import { GameRuleError } from '@/lib/worldEngine';
import { getRequestUser } from '@/server/auth';
import { executeGameAction, readGameState, WorldVersionConflict } from '@/server/game';
import { actionSchema } from '@/server/validation';

export async function POST(request: NextRequest) {
  const user = getRequestUser(request);
  if (!user) return NextResponse.json({ error: 'Wymagane logowanie.' }, { status: 401 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe polecenie dla Rdzenia.' }, { status: 400 });
  }

  const { version: expectedVersion, ...action } = parsed.data;
  try {
    return NextResponse.json(executeGameAction(user, action as GameAction, expectedVersion));
  } catch (error) {
    if (error instanceof WorldVersionConflict) {
      return NextResponse.json(
        {
          error: 'Świat zmienił się na innym urządzeniu. Przywrócono najnowszy zapis.',
          ...readGameState(user),
        },
        { status: 409 },
      );
    }
    if (error instanceof GameRuleError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Błąd akcji gry:', error);
    return NextResponse.json({ error: 'Rdzeń nie mógł wykonać tej operacji.' }, { status: 500 });
  }
}
