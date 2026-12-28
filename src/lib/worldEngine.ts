import { MODULES, type ResourceType } from '@/config/modules';
import { ACT_I_QUEST_IDS, CORE_QUESTS, type QuestContext } from '@/config/quests';
import {
  isTileUnlocked,
  PLATE_SIZE,
  recalculateCircuitPower,
  SECTOR_COUNT,
  type PlacedModule,
} from '@/lib/circuitSolver';
import type {
  GameAction,
  LegacyWorldStateV1,
  Resources,
  WorldState,
} from '@/lib/gameTypes';

export const MAX_OFFLINE_SECONDS = 86_400;
export const PRODUCTION_TIME_SCALE = 10;
export const VOID_EXPEDITION_DURATION_MS = 120_000;
export const VOID_EXPEDITION_GUARDIANS = 25;
export const VOID_EXPEDITION_ESSENCE_COST = 50;
export const VOID_COMPASS_RESONANCE = 120;

export const INITIAL_RESOURCES: Resources = {
  lumina: 500,
  essence: 250,
  graphite: 80,
  crystal: 0,
  ether: 0,
};

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}

function cloneWorld(world: WorldState): WorldState {
  return structuredClone(world);
}

export function normalizeWorld(current: WorldState | LegacyWorldStateV1): WorldState {
  const world = structuredClone(current) as WorldState;
  world.schemaVersion = 2;
  world.activeExpedition ??= null;
  world.startedExpeditions ??= 0;
  world.completedExpeditions ??= 0;
  world.artifacts ??= [];
  world.voidArchivePlateKey ??= null;
  return world;
}

export function isVoidResonanceUnlocked(world: WorldState): boolean {
  return ACT_I_QUEST_IDS.every((questId) => world.claimedQuestIds.includes(questId));
}

function round(value: number): number {
  return Number(value.toFixed(2));
}

function emptyGains(): Partial<Record<ResourceType, number>> {
  return {};
}

export function getRemovalRefund(placed: PlacedModule): Partial<Record<ResourceType, number>> {
  const config = MODULES[placed.moduleId];
  if (!config) return {};

  const invested: Partial<Record<ResourceType, number>> = { ...config.cost };
  invested.lumina =
    (invested.lumina ?? 0) + (50 * (placed.layer - 1) * placed.layer) / 2;

  return Object.fromEntries(
    Object.entries(invested).map(([resource, amount]) => [resource, round((amount ?? 0) * 0.5)]),
  );
}

export function createInitialWorld(now = Date.now()): WorldState {
  const unlockedPlates = ['1,1'];
  const initialModules: PlacedModule[] = [
    { uid: 'core-1', moduleId: 'cpu_core', x: 10, y: 10, w: 4, h: 4, layer: 1, isPowered: true },
    { uid: 'tr-1', moduleId: 'gold_trace', x: 11, y: 9, w: 1, h: 1, layer: 1, isPowered: true },
    { uid: 'sock-1', moduleId: 'light_socket', x: 8, y: 8, w: 2, h: 2, layer: 1, isPowered: true },
  ];

  return {
    schemaVersion: 2,
    resources: { ...INITIAL_RESOURCES },
    unlockedPlates,
    placedModules: recalculateCircuitPower(initialModules, unlockedPlates),
    claimedQuestIds: [],
    activeExpedition: null,
    startedExpeditions: 0,
    completedExpeditions: 0,
    artifacts: [],
    voidArchivePlateKey: null,
    lastSettledAt: now,
    createdAt: now,
    updatedAt: now,
    version: 0,
  };
}

export function getWorldStats(world: WorldState) {
  let totalResonance = world.artifacts.some(
    (artifact) => artifact.definitionId === 'void_compass',
  )
    ? VOID_COMPASS_RESONANCE
    : 0;
  let totalGuardians = 0;

  for (const placed of world.placedModules) {
    const config = MODULES[placed.moduleId];
    if (!config) continue;
    totalResonance += (config.provides.resonance ?? 0) * placed.layer;
    totalGuardians += (config.provides.guardians ?? 0) * placed.layer;
  }

  const reservedGuardians = world.activeExpedition?.guardianCount ?? 0;
  return {
    totalResonance,
    totalGuardians,
    reservedGuardians,
    availableGuardians: Math.max(0, totalGuardians - reservedGuardians),
  };
}

function getQuestContext(world: WorldState): QuestContext {
  return {
    placedModules: world.placedModules,
    unlockedPlates: world.unlockedPlates,
    startedExpeditions: world.startedExpeditions,
    completedExpeditions: world.completedExpeditions,
    artifacts: world.artifacts,
    voidArchivePlateKey: world.voidArchivePlateKey,
    ...getWorldStats(world),
  };
}

export function getNextPlateCost(world: WorldState) {
  const count = world.unlockedPlates.length;
  return { lumina: 200 * count, graphite: 40 * count };
}

export function settleWorld(world: WorldState, now = Date.now()) {
  const next = normalizeWorld(world);
  const safeNow = Math.max(now, world.lastSettledAt);
  const elapsedSeconds = Math.min(
    MAX_OFFLINE_SECONDS,
    Math.max(0, Math.floor((safeNow - world.lastSettledAt) / 1000)),
  );
  const gained = emptyGains();

  next.placedModules = recalculateCircuitPower(next.placedModules, next.unlockedPlates);

  if (elapsedSeconds > 0) {
    for (const placed of next.placedModules) {
      const config = MODULES[placed.moduleId];
      const production = config?.provides.productionPerHour;
      if (!config || !production || (config.requiresCircuit && !placed.isPowered)) continue;

      const amount =
        (production.amount * placed.layer * PRODUCTION_TIME_SCALE * elapsedSeconds) / 3600;
      next.resources[production.resource] = round(next.resources[production.resource] + amount);
      gained[production.resource] = round((gained[production.resource] ?? 0) + amount);
    }
  }

  next.lastSettledAt = safeNow;
  return { world: next, gained, elapsedSeconds };
}

export function previewResources(world: WorldState, now = Date.now()): Resources {
  return settleWorld(world, now).world.resources;
}

function spendResources(world: WorldState, cost: Partial<Record<ResourceType, number>>) {
  for (const [resource, amount] of Object.entries(cost)) {
    const key = resource as ResourceType;
    if (world.resources[key] < (amount ?? 0)) {
      throw new GameRuleError('Rdzeń nie ma wystarczających zasobów dla tej operacji.');
    }
  }

  for (const [resource, amount] of Object.entries(cost)) {
    const key = resource as ResourceType;
    world.resources[key] = round(world.resources[key] - (amount ?? 0));
  }
}

function assertFootprint(world: WorldState, moduleId: string, x: number, y: number, ignoreUid?: string) {
  const config = MODULES[moduleId];
  if (!config || moduleId === 'cpu_core') {
    throw new GameRuleError('Nieznany moduł lub moduł niedostępny do budowy.');
  }

  for (let dx = 0; dx < config.size.w; dx += 1) {
    for (let dy = 0; dy < config.size.h; dy += 1) {
      const tx = x + dx;
      const ty = y + dy;
      if (!isTileUnlocked(tx, ty, world.unlockedPlates)) {
        throw new GameRuleError('Cały moduł musi zmieścić się na odblokowanej płycie.');
      }
      const occupied = world.placedModules.some(
        (placed) =>
          placed.uid !== ignoreUid &&
          tx >= placed.x && tx < placed.x + placed.w && ty >= placed.y && ty < placed.y + placed.h,
      );
      if (occupied) throw new GameRuleError('To gniazdo jest już zajęte.');
    }
  }
}

function assertAdjacentPlate(world: WorldState, px: number, py: number) {
  if (px < 0 || py < 0 || px >= SECTOR_COUNT || py >= SECTOR_COUNT) {
    throw new GameRuleError('Ten sektor znajduje się poza architekturą świata.');
  }
  if (world.unlockedPlates.includes(`${px},${py}`)) {
    throw new GameRuleError('Ta płyta jest już połączona z Rdzeniem.');
  }

  const adjacent = [
    `${px - 1},${py}`,
    `${px + 1},${py}`,
    `${px},${py - 1}`,
    `${px},${py + 1}`,
  ];
  if (!adjacent.some((key) => world.unlockedPlates.includes(key))) {
    throw new GameRuleError('Nowa płyta musi sąsiadować z już zasilonym sektorem.');
  }
}

function findArchivePlateTarget(world: WorldState): string {
  for (let px = 0; px < SECTOR_COUNT; px += 1) {
    for (let py = 0; py < SECTOR_COUNT; py += 1) {
      const key = `${px},${py}`;
      if (world.unlockedPlates.includes(key)) continue;
      const adjacent = [
        `${px - 1},${py}`,
        `${px + 1},${py}`,
        `${px},${py - 1}`,
        `${px},${py + 1}`,
      ];
      if (adjacent.some((candidate) => world.unlockedPlates.includes(candidate))) return key;
    }
  }

  // Światy z dziewięcioma płytami również zachowują pełną ścieżkę Aktu II.
  return world.unlockedPlates.at(-1) ?? '1,1';
}

export function applyWorldAction(
  current: WorldState,
  action: GameAction,
  now = Date.now(),
  createUid = () => crypto.randomUUID(),
): { world: WorldState; message: string } {
  const world = cloneWorld(current);
  let message = 'Stan Rdzenia został zaktualizowany.';

  switch (action.type) {
    case 'place': {
      assertFootprint(world, action.moduleId, action.x, action.y);
      const config = MODULES[action.moduleId];
      spendResources(world, config.cost);
      world.placedModules.push({
        uid: createUid(),
        moduleId: config.id,
        x: action.x,
        y: action.y,
        w: config.size.w,
        h: config.size.h,
        layer: 1,
        isPowered: false,
        nftTokenId: null,
      });
      world.placedModules = recalculateCircuitPower(world.placedModules, world.unlockedPlates);
      message = `${config.name} został umieszczony na płycie.`;
      break;
    }

    case 'upgrade': {
      const target = world.placedModules.find((placed) => placed.uid === action.uid);
      if (!target) throw new GameRuleError('Nie odnaleziono wskazanego modułu.');
      const config = MODULES[target.moduleId];
      if (!config || target.layer >= config.maxLayers) {
        throw new GameRuleError('Ten moduł osiągnął maksymalną liczbę warstw.');
      }
      const cost = { lumina: 50 * target.layer };
      spendResources(world, cost);
      target.layer += 1;
      message = `${config.name} otrzymał warstwę ${target.layer}.`;
      break;
    }

    case 'move': {
      const target = world.placedModules.find((placed) => placed.uid === action.uid);
      if (!target) throw new GameRuleError('Nie odnaleziono wskazanego modułu.');
      if (target.moduleId === 'cpu_core') {
        throw new GameRuleError('Rdzeń Procesora pozostaje kotwicą świata i nie może zostać przeniesiony.');
      }

      assertFootprint(world, target.moduleId, action.x, action.y, target.uid);
      target.x = action.x;
      target.y = action.y;
      world.placedModules = recalculateCircuitPower(world.placedModules, world.unlockedPlates);
      message = `${MODULES[target.moduleId].name} został przeniesiony bez utraty warstw i zasobów.`;
      break;
    }

    case 'remove': {
      const target = world.placedModules.find((placed) => placed.uid === action.uid);
      if (!target) throw new GameRuleError('Nie odnaleziono wskazanego modułu.');
      if (target.moduleId === 'cpu_core') {
        throw new GameRuleError('Rdzeń Procesora nie może zostać usunięty.');
      }
      const refund = getRemovalRefund(target);
      for (const [resource, amount] of Object.entries(refund)) {
        const key = resource as ResourceType;
        world.resources[key] = round(world.resources[key] + (amount ?? 0));
      }
      world.placedModules = world.placedModules.filter((placed) => placed.uid !== action.uid);
      world.placedModules = recalculateCircuitPower(world.placedModules, world.unlockedPlates);
      message = `${MODULES[target.moduleId].name} został odłączony. Odzyskano 50% zainwestowanych zasobów.`;
      break;
    }

    case 'unlock': {
      assertAdjacentPlate(world, action.px, action.py);
      spendResources(world, getNextPlateCost(world));
      world.unlockedPlates.push(`${action.px},${action.py}`);
      world.placedModules = recalculateCircuitPower(world.placedModules, world.unlockedPlates);
      message = `Sektor ${action.px + 1}:${action.py + 1} połączono z magistralą.`;
      break;
    }

    case 'start_expedition': {
      if (!isVoidResonanceUnlocked(world)) {
        throw new GameRuleError('Najpierw ukończ i odbierz nagrody za sześć Zadań Rdzenia.');
      }
      if (world.activeExpedition) {
        throw new GameRuleError('Strażnicy są już na wyprawie w Pustce.');
      }
      if (getWorldStats(world).availableGuardians < VOID_EXPEDITION_GUARDIANS) {
        throw new GameRuleError('Potrzebujesz co najmniej 25 wolnych Strażników.');
      }

      spendResources(world, { essence: VOID_EXPEDITION_ESSENCE_COST });
      world.activeExpedition = {
        id: createUid(),
        kind: 'void_signal',
        startedAt: now,
        completesAt: now + VOID_EXPEDITION_DURATION_MS,
        guardianCount: VOID_EXPEDITION_GUARDIANS,
      };
      world.startedExpeditions += 1;
      message = 'Strażnicy przekroczyli obwód. Sygnał Pustki odpowie za 2 minuty.';
      break;
    }

    case 'complete_expedition': {
      const expedition = world.activeExpedition;
      if (!expedition) throw new GameRuleError('Żadna wyprawa nie oczekuje na przywołanie.');
      if (now < expedition.completesAt) {
        const seconds = Math.ceil((expedition.completesAt - now) / 1000);
        throw new GameRuleError(`Strażnicy wrócą za ${seconds} s.`);
      }

      world.resources.lumina = round(world.resources.lumina + 180);
      world.resources.graphite = round(world.resources.graphite + 60);
      world.resources.crystal = round(world.resources.crystal + 5);
      world.completedExpeditions += 1;
      world.activeExpedition = null;

      if (!world.voidArchivePlateKey) {
        const archiveKey = findArchivePlateTarget(world);
        if (!world.unlockedPlates.includes(archiveKey)) world.unlockedPlates.push(archiveKey);
        world.voidArchivePlateKey = archiveKey;
      }

      if (!world.artifacts.some((artifact) => artifact.definitionId === 'void_compass')) {
        world.artifacts.push({
          uid: createUid(),
          definitionId: 'void_compass',
          name: 'Kompas Pustki',
          acquiredAt: now,
          nftTokenId: null,
        });
      }

      world.placedModules = recalculateCircuitPower(world.placedModules, world.unlockedPlates);
      message = 'Strażnicy wrócili: Archiwum Pustki i Kompas Pustki są już częścią świata.';
      break;
    }

    case 'claim': {
      const quest = CORE_QUESTS.find((item) => item.id === action.questId);
      if (!quest) throw new GameRuleError('Nieznane zadanie Rdzenia.');
      if (world.claimedQuestIds.includes(quest.id)) {
        throw new GameRuleError('Nagroda za to zadanie została już odebrana.');
      }
      if (!quest.checkCompleted(getQuestContext(world))) {
        throw new GameRuleError('Warunki tego zadania nie zostały jeszcze spełnione.');
      }
      for (const [resource, amount] of Object.entries(quest.reward)) {
        const key = resource as ResourceType;
        world.resources[key] = round(world.resources[key] + (amount ?? 0));
      }
      world.claimedQuestIds.push(quest.id);
      message = `Odebrano nagrodę: ${quest.title}.`;
      break;
    }

    case 'reset': {
      const fresh = createInitialWorld(now);
      fresh.createdAt = current.createdAt;
      fresh.version = current.version + 1;
      return { world: fresh, message: 'Rdzeń rozpoczął nowy cykl rozbudowy.' };
    }
  }

  world.updatedAt = now;
  world.version += 1;
  return { world, message };
}

export function isPlateInsideWorld(px: number, py: number): boolean {
  return px >= 0 && py >= 0 && px < PLATE_SIZE * SECTOR_COUNT && py < PLATE_SIZE * SECTOR_COUNT;
}
