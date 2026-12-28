import 'server-only';

import { randomUUID } from 'node:crypto';
import type { GameAction, PublicUser } from '@/lib/gameTypes';
import { applyWorldAction, GameRuleError, settleWorld } from '@/lib/worldEngine';
import { getDb, loadWorld, saveWorld } from '@/server/database';

export class WorldVersionConflict extends Error {
  constructor() {
    super('Wersja świata nie jest aktualna.');
    this.name = 'WorldVersionConflict';
  }
}

export function readGameState(user: PublicUser) {
  const current = loadWorld(user.id);
  const settled = settleWorld(current);
  saveWorld(user.id, settled.world);
  return {
    user,
    world: settled.world,
    serverTime: Date.now(),
    gained: settled.gained,
  };
}

export function executeGameAction(user: PublicUser, action: GameAction, expectedVersion: number) {
  const db = getDb();
  const execute = db.transaction(() => {
    const current = loadWorld(user.id);
    const settled = settleWorld(current);
    if (settled.world.version !== expectedVersion) {
      saveWorld(user.id, settled.world);
      throw new WorldVersionConflict();
    }

    const result = applyWorldAction(settled.world, action, Date.now(), randomUUID);
    saveWorld(user.id, result.world);
    return {
      user,
      world: result.world,
      serverTime: Date.now(),
      gained: settled.gained,
      message: result.message,
    };
  });

  try {
    return execute();
  } catch (error) {
    if (error instanceof GameRuleError || error instanceof WorldVersionConflict) throw error;
    throw error;
  }
}
