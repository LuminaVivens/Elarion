import type { ResourceType } from '@/config/modules';
import type { PlacedModule } from '@/lib/circuitSolver';

export type Resources = Record<ResourceType, number>;

export interface ExpeditionState {
  id: string;
  kind: 'void_signal';
  startedAt: number;
  completesAt: number;
  guardianCount: number;
}

export interface ArtifactInstance {
  uid: string;
  definitionId: 'void_compass';
  name: string;
  acquiredAt: number;
  nftTokenId: null;
}

export interface WorldState {
  schemaVersion: 2;
  resources: Resources;
  unlockedPlates: string[];
  placedModules: PlacedModule[];
  claimedQuestIds: string[];
  activeExpedition: ExpeditionState | null;
  startedExpeditions: number;
  completedExpeditions: number;
  artifacts: ArtifactInstance[];
  voidArchivePlateKey: string | null;
  lastSettledAt: number;
  createdAt: number;
  updatedAt: number;
  version: number;
}

export type LegacyWorldStateV1 = Omit<
  WorldState,
  | 'schemaVersion'
  | 'activeExpedition'
  | 'startedExpeditions'
  | 'completedExpeditions'
  | 'artifacts'
  | 'voidArchivePlateKey'
> & { schemaVersion: 1 };

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
}

export type GameAction =
  | { type: 'place'; moduleId: string; x: number; y: number }
  | { type: 'upgrade'; uid: string }
  | { type: 'move'; uid: string; x: number; y: number }
  | { type: 'remove'; uid: string }
  | { type: 'unlock'; px: number; py: number }
  | { type: 'claim'; questId: string }
  | { type: 'start_expedition' }
  | { type: 'complete_expedition' }
  | { type: 'reset' };

export interface GameStateResponse {
  user: PublicUser;
  world: WorldState;
  serverTime: number;
  gained: Partial<Record<ResourceType, number>>;
}

export interface GameActionResponse extends GameStateResponse {
  message: string;
}

export interface ApiErrorResponse {
  error: string;
  world?: WorldState;
  serverTime?: number;
}
