import { connection, NextResponse } from 'next/server';
import { getDb, getStorageInfo } from '@/server/database';

export async function GET() {
  await connection();

  try {
    getDb().prepare('SELECT 1 AS ready').get();
    const storage = getStorageInfo();
    return NextResponse.json({
      ok: true,
      service: 'elarion',
      storage: storage.mode,
    });
  } catch (error) {
    const reason =
      typeof error === 'object' && error && 'code' in error
        ? String(error.code)
        : error instanceof Error
          ? error.name
          : 'STORAGE_ERROR';
    console.error('Błąd magazynu Elarion:', error);
    return NextResponse.json(
      { ok: false, service: 'elarion', storage: 'unavailable', reason },
      { status: 503 },
    );
  }
}
