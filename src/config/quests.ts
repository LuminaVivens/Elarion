import { ResourceType } from './modules';
import { PlacedModule } from '@/lib/circuitSolver';
import type { ArtifactInstance } from '@/lib/gameTypes';

export interface QuestContext {
  placedModules: PlacedModule[];
  unlockedPlates: string[];
  totalResonance: number;
  totalGuardians: number;
  startedExpeditions: number;
  completedExpeditions: number;
  artifacts: ArtifactInstance[];
  voidArchivePlateKey: string | null;
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  reward: Partial<Record<ResourceType, number>>;
  checkCompleted: (ctx: QuestContext) => boolean;
}

export const CORE_QUESTS: QuestDefinition[] = [
  {
    id: 'q_first_circuit',
    title: 'I. Pierwszy Impuls',
    description: 'Upewnij się, że Gniazdo Sanktuarium jest zasilane przez Rdzeń Procesora.',
    reward: { lumina: 150, essence: 50 },
    checkCompleted: ({ placedModules }) =>
      placedModules.some((m) => m.moduleId === 'light_socket' && m.isPowered),
  },
  {
    id: 'q_second_layer',
    title: 'II. Architektura Warstwowa',
    description: 'Kliknij dowolny moduł na płycie i nałóż na niego 2. warstwę ulepszeń.',
    reward: { lumina: 200, graphite: 40 },
    checkCompleted: ({ placedModules }) => placedModules.some((m) => m.layer >= 2),
  },
  {
    id: 'q_plate_expansion',
    title: 'III. Płyta do Płyty',
    description: 'Dołącz sąsiednią płytę rozszerzeń przez złote złącza krawędziowe.',
    reward: { lumina: 300, essence: 100 },
    checkCompleted: ({ unlockedPlates }) => unlockedPlates.length >= 2,
  },
  {
    id: 'q_living_field',
    title: 'IV. Matryca Życia',
    description: 'Postaw Matrycę Żyjącego Pola i doprowadź do niej Magistralę Przepływu.',
    reward: { lumina: 250, graphite: 80 },
    checkCompleted: ({ placedModules }) =>
      placedModules.some((m) => m.moduleId === 'living_field_bus' && m.isPowered),
  },
  {
    id: 'q_resonance_250',
    title: 'V. Złota Harmonia',
    description: 'Osiągnij łączny poziom Rezonansu królestwa wynoszący minimum 250.',
    reward: { lumina: 500, graphite: 120 },
    checkCompleted: ({ totalResonance }) => totalResonance >= 250,
  },
  {
    id: 'q_vehn_esar',
    title: "VI. Artefakt Vehn'Esar",
    description: "Wznieś Koprocesor Vehn'Esar i zabezpiecz jego unikalny egzemplarz w świecie.",
    reward: { lumina: 1000, essence: 300 },
    checkCompleted: ({ placedModules }) =>
      placedModules.some((m) => m.moduleId === 'vehn_esar_monolith'),
  },
  {
    id: 'q_void_signal',
    title: 'VII. Sygnał spoza Obwodu',
    description: 'Rozpocznij wyprawę Strażników do Pustki. Potrzebujesz 25 wolnych Strażników i 50 Esencji.',
    reward: { essence: 75 },
    checkCompleted: ({ startedExpeditions }) => startedExpeditions >= 1,
  },
  {
    id: 'q_void_archive',
    title: 'VIII. Archiwum Pustki',
    description: 'Przywołaj Strażników po zakończeniu wyprawy i odzyskaj Kompas Pustki.',
    reward: { lumina: 250, graphite: 80 },
    checkCompleted: ({ completedExpeditions, artifacts, voidArchivePlateKey }) =>
      completedExpeditions >= 1 &&
      artifacts.some((artifact) => artifact.definitionId === 'void_compass') &&
      voidArchivePlateKey !== null,
  },
  {
    id: 'q_void_resonance',
    title: 'IX. Nowy Rezonans',
    description: 'Wznieś na płycie Archiwum Pustki dowolny moduł, który nie jest magistralą.',
    reward: { crystal: 25, ether: 20 },
    checkCompleted: ({ placedModules, voidArchivePlateKey }) => {
      if (!voidArchivePlateKey) return false;
      return placedModules.some((module) => {
        if (module.moduleId === 'gold_trace') return false;
        const plateKey = `${Math.floor(module.x / 8)},${Math.floor(module.y / 8)}`;
        return plateKey === voidArchivePlateKey;
      });
    },
  },
];

export const ACT_I_QUEST_IDS = [
  'q_first_circuit',
  'q_second_layer',
  'q_plate_expansion',
  'q_living_field',
  'q_resonance_250',
  'q_vehn_esar',
] as const;