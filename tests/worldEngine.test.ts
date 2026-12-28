import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyWorldAction,
  createInitialWorld,
  GameRuleError,
  getWorldStats,
  normalizeWorld,
  settleWorld,
  VOID_EXPEDITION_DURATION_MS,
} from '@/lib/worldEngine';
import { ACT_I_QUEST_IDS } from '@/config/quests';
import type { LegacyWorldStateV1, WorldState } from '@/lib/gameTypes';

const fixedUid = () => 'test-module-1';

function withCompletedActOne(world: WorldState): WorldState {
  world.claimedQuestIds = [...ACT_I_QUEST_IDS];
  return world;
}

test('nowy świat ma jeden sektor, Rdzeń i spójną wersję', () => {
  const world = createInitialWorld(1000);
  assert.equal(world.unlockedPlates.length, 1);
  assert.equal(world.placedModules.length, 3);
  assert.equal(world.version, 0);
  assert.equal(world.lastSettledAt, 1000);
});

test('serwer odejmuje koszt budowy i nadaje identyfikator egzemplarza', () => {
  const world = createInitialWorld();
  const result = applyWorldAction(
    world,
    { type: 'place', moduleId: 'gold_trace', x: 10, y: 9 },
    Date.now(),
    fixedUid,
  );
  assert.equal(result.world.resources.lumina, 485);
  assert.equal(result.world.placedModules.at(-1)?.uid, 'test-module-1');
  assert.equal(result.world.version, 1);
  assert.equal(result.world.placedModules.at(-1)?.isPowered, true);
});

test('nie można budować na zajętym gnieździe', () => {
  const world = createInitialWorld();
  assert.throws(
    () => applyWorldAction(world, { type: 'place', moduleId: 'gold_trace', x: 10, y: 10 }),
    GameRuleError,
  );
});

test('zasilona produkcja jest naliczana po czasie, a odłączony moduł nie produkuje', () => {
  const now = 100_000;
  const initial = createInitialWorld(now);
  const unpowered = settleWorld(initial, now + 3_600_000);
  assert.equal(unpowered.gained.lumina, undefined);

  const connected = applyWorldAction(
    initial,
    { type: 'place', moduleId: 'gold_trace', x: 10, y: 9 },
    now,
    fixedUid,
  ).world;
  const settled = settleWorld(connected, now + 3_600_000);
  assert.equal(settled.gained.lumina, 1200);
  assert.equal(settled.world.resources.lumina, 1685);
});

test('nagroda zadania wymaga spełnienia warunku i jest jednorazowa', () => {
  const now = 100_000;
  const initial = createInitialWorld(now);
  assert.throws(() => applyWorldAction(initial, { type: 'claim', questId: 'q_first_circuit' }), GameRuleError);

  const connected = applyWorldAction(
    initial,
    { type: 'place', moduleId: 'gold_trace', x: 10, y: 9 },
    now,
    fixedUid,
  ).world;
  const claimed = applyWorldAction(connected, { type: 'claim', questId: 'q_first_circuit' }, now).world;
  assert.equal(claimed.resources.lumina, 635);
  assert.equal(claimed.resources.essence, 300);
  assert.throws(() => applyWorldAction(claimed, { type: 'claim', questId: 'q_first_circuit' }), GameRuleError);
});

test('rozszerzenie musi sąsiadować z istniejącą płytą', () => {
  const world = createInitialWorld();
  assert.throws(() => applyWorldAction(world, { type: 'unlock', px: 0, py: 0 }), GameRuleError);
  const expanded = applyWorldAction(world, { type: 'unlock', px: 1, py: 0 }, Date.now()).world;
  assert.equal(expanded.unlockedPlates.length, 2);
  assert.equal(expanded.resources.lumina, 300);
  assert.equal(expanded.resources.graphite, 40);
});

test('ulepszenie respektuje maksymalną liczbę warstw', () => {
  let world = createInitialWorld();
  world.resources.lumina = 100_000;
  for (let layer = 1; layer < 3; layer += 1) {
    world = applyWorldAction(world, { type: 'upgrade', uid: 'tr-1' }, Date.now()).world;
  }
  assert.equal(world.placedModules.find((module) => module.uid === 'tr-1')?.layer, 3);
  assert.throws(() => applyWorldAction(world, { type: 'upgrade', uid: 'tr-1' }), GameRuleError);
});

test('nowy cykl zachowuje monotoniczność wersji', () => {
  const world = createInitialWorld(1000);
  const built = applyWorldAction(
    world,
    { type: 'place', moduleId: 'gold_trace', x: 10, y: 9 },
    2000,
    fixedUid,
  ).world;
  const reset = applyWorldAction(built, { type: 'reset' }, 3000).world;
  assert.equal(reset.version, 2);
  assert.equal(reset.createdAt, 1000);
  assert.equal(reset.placedModules.length, 3);
});


test('Rezonans Pustki wymaga odebrania wszystkich nagród Aktu I', () => {
  const world = createInitialWorld(1000);
  assert.throws(
    () => applyWorldAction(world, { type: 'start_expedition' }, 1000, fixedUid),
    GameRuleError,
  );

  world.claimedQuestIds = [...ACT_I_QUEST_IDS.slice(0, 5)];
  assert.throws(
    () => applyWorldAction(world, { type: 'start_expedition' }, 1000, fixedUid),
    GameRuleError,
  );
});

test('wyprawa rezerwuje Strażników, pobiera Esencję i nie kończy się przed czasem', () => {
  const now = 100_000;
  const world = withCompletedActOne(createInitialWorld(now));
  const started = applyWorldAction(
    world,
    { type: 'start_expedition' },
    now,
    fixedUid,
  ).world;

  assert.equal(started.resources.essence, 200);
  assert.equal(started.startedExpeditions, 1);
  assert.equal(started.activeExpedition?.guardianCount, 25);
  assert.equal(getWorldStats(started).availableGuardians, 50);
  assert.throws(
    () => applyWorldAction(started, { type: 'start_expedition' }, now, fixedUid),
    GameRuleError,
  );
  assert.throws(
    () => applyWorldAction(started, { type: 'complete_expedition' }, now + 1000, fixedUid),
    GameRuleError,
  );
});

test('powrót wyprawy odsłania Archiwum i nadaje jeden unikalny Kompas', () => {
  const now = 100_000;
  const initial = withCompletedActOne(createInitialWorld(now));
  const baseResonance = getWorldStats(initial).totalResonance;
  const started = applyWorldAction(
    initial,
    { type: 'start_expedition' },
    now,
    fixedUid,
  ).world;
  const completed = applyWorldAction(
    started,
    { type: 'complete_expedition' },
    now + VOID_EXPEDITION_DURATION_MS,
    fixedUid,
  ).world;

  assert.equal(completed.activeExpedition, null);
  assert.equal(completed.completedExpeditions, 1);
  assert.equal(completed.unlockedPlates.length, 2);
  assert.ok(completed.voidArchivePlateKey);
  assert.equal(completed.artifacts.length, 1);
  assert.equal(completed.artifacts[0]?.uid, 'test-module-1');
  assert.equal(completed.resources.lumina, 680);
  assert.equal(completed.resources.graphite, 140);
  assert.equal(completed.resources.crystal, 5);
  assert.equal(getWorldStats(completed).totalResonance, baseResonance + 120);

  const repeated = applyWorldAction(
    completed,
    { type: 'start_expedition' },
    now + VOID_EXPEDITION_DURATION_MS,
    fixedUid,
  ).world;
  const completedAgain = applyWorldAction(
    repeated,
    { type: 'complete_expedition' },
    now + VOID_EXPEDITION_DURATION_MS * 2,
    fixedUid,
  ).world;
  assert.equal(completedAgain.artifacts.length, 1);
  assert.equal(completedAgain.completedExpeditions, 2);
});

test('nowe zadania prowadzą od wyprawy do budowy na Archiwum', () => {
  const now = 100_000;
  let world = withCompletedActOne(createInitialWorld(now));
  world = applyWorldAction(world, { type: 'start_expedition' }, now, fixedUid).world;
  world = applyWorldAction(world, { type: 'claim', questId: 'q_void_signal' }, now).world;
  assert.equal(world.resources.essence, 275);

  world = applyWorldAction(
    world,
    { type: 'complete_expedition' },
    now + VOID_EXPEDITION_DURATION_MS,
    fixedUid,
  ).world;
  world = applyWorldAction(
    world,
    { type: 'claim', questId: 'q_void_archive' },
    now + VOID_EXPEDITION_DURATION_MS,
  ).world;
  assert.ok(world.claimedQuestIds.includes('q_void_archive'));

  const [px, py] = world.voidArchivePlateKey!.split(',').map(Number);
  world = applyWorldAction(
    world,
    { type: 'place', moduleId: 'resonance_arch', x: px * 8, y: py * 8 },
    now + VOID_EXPEDITION_DURATION_MS,
    fixedUid,
  ).world;
  world = applyWorldAction(
    world,
    { type: 'claim', questId: 'q_void_resonance' },
    now + VOID_EXPEDITION_DURATION_MS,
  ).world;
  assert.equal(world.resources.crystal, 30);
  assert.equal(world.resources.ether, 20);
});

test('migracja zapisu Aktu I zachowuje świat i dodaje puste dane Aktu II', () => {
  const current = createInitialWorld(1000);
  const legacy: LegacyWorldStateV1 = {
    schemaVersion: 1,
    resources: current.resources,
    unlockedPlates: current.unlockedPlates,
    placedModules: current.placedModules,
    claimedQuestIds: current.claimedQuestIds,
    lastSettledAt: current.lastSettledAt,
    createdAt: current.createdAt,
    updatedAt: current.updatedAt,
    version: current.version,
  };
  const migrated = normalizeWorld(legacy);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.activeExpedition, null);
  assert.equal(migrated.startedExpeditions, 0);
  assert.equal(migrated.completedExpeditions, 0);
  assert.deepEqual(migrated.artifacts, []);
  assert.equal(migrated.voidArchivePlateKey, null);
  assert.equal(migrated.placedModules.length, 3);
  assert.equal(migrated.resources.lumina, 500);
});


test('przeniesienie modułu jest darmowe i zachowuje UID oraz warstwy', () => {
  const now = 100_000;
  const initial = createInitialWorld(now);
  const moved = applyWorldAction(
    initial,
    { type: 'move', uid: 'tr-1', x: 14, y: 14 },
    now,
  ).world;

  assert.equal(moved.resources.lumina, initial.resources.lumina);
  assert.equal(moved.resources.essence, initial.resources.essence);
  const trace = moved.placedModules.find((module) => module.uid === 'tr-1');
  assert.equal(trace?.x, 14);
  assert.equal(trace?.y, 14);
  assert.equal(trace?.layer, 1);
  assert.equal(trace?.isPowered, false);
  assert.throws(
    () => applyWorldAction(moved, { type: 'move', uid: 'tr-1', x: 10, y: 10 }, now),
    GameRuleError,
  );
  assert.throws(
    () => applyWorldAction(moved, { type: 'move', uid: 'core-1', x: 14, y: 14 }, now),
    GameRuleError,
  );
});

test('usunięcie zwraca połowę podstawowego kosztu modułu', () => {
  const world = createInitialWorld(1000);
  const removed = applyWorldAction(world, { type: 'remove', uid: 'sock-1' }, 1000).world;
  assert.equal(removed.resources.lumina, 530);
  assert.equal(removed.resources.essence, 260);
  assert.equal(removed.placedModules.length, 2);
});

test('zwrot przy usunięciu obejmuje również połowę kosztu ulepszeń', () => {
  const now = 1000;
  const initial = createInitialWorld(now);
  const upgraded = applyWorldAction(initial, { type: 'upgrade', uid: 'tr-1' }, now).world;
  assert.equal(upgraded.resources.lumina, 450);
  const removed = applyWorldAction(upgraded, { type: 'remove', uid: 'tr-1' }, now).world;
  assert.equal(removed.resources.lumina, 482.5);
  assert.equal(removed.placedModules.some((module) => module.uid === 'tr-1'), false);
});
