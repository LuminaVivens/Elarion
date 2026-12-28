'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { CORE_QUESTS, QuestContext } from '@/config/quests';

const MOBILE_QUEST_PANEL_QUERY = '(max-width: 639px)';

function subscribeToMobileQuestPanel(onChange: () => void) {
  const media = window.matchMedia(MOBILE_QUEST_PANEL_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getMobileQuestPanelSnapshot() {
  return window.matchMedia(MOBILE_QUEST_PANEL_QUERY).matches;
}

function getServerQuestPanelSnapshot() {
  return false;
}

interface CoreQuestsProps {
  context: QuestContext;
  claimedQuestIds: string[];
  disabled?: boolean;
  onClaimReward: (questId: string) => void;
}

export default function CoreQuests({
  context,
  claimedQuestIds,
  disabled = false,
  onClaimReward,
}: CoreQuestsProps) {
  const isMobile = useSyncExternalStore(
    subscribeToMobileQuestPanel,
    getMobileQuestPanelSnapshot,
    getServerQuestPanelSnapshot,
  );
  const [minimizedByUser, setMinimizedByUser] = useState<boolean | null>(null);
  const currentQuest = CORE_QUESTS.find((quest) => !claimedQuestIds.includes(quest.id));
  const completedCount = claimedQuestIds.length;
  const isVoidQuest = currentQuest?.id.startsWith('q_void_') ?? false;
  const minimized = minimizedByUser ?? (isMobile || isVoidQuest);

  if (!currentQuest) {
    return (
      <div className="fixed bottom-24 left-5 z-30 rounded-xl border border-violet-400/35 bg-slate-950/85 px-4 py-2 text-xs text-violet-200 shadow-xl backdrop-blur-md">
        ✦ Wszystkie zadania ukończone ({completedCount}/{CORE_QUESTS.length})
      </div>
    );
  }

  const isReady = currentQuest.checkCompleted(context);

  if (minimized) {
    return (
      <button
        onClick={() => setMinimizedByUser(false)}
        className={`fixed bottom-24 left-5 z-30 flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs shadow-xl backdrop-blur-md transition ${
          isReady
            ? 'border-sky-400 bg-sky-950/90 text-sky-200 shadow-[0_0_15px_rgba(56,189,248,0.35)]'
            : 'border-amber-500/35 bg-slate-950/85 text-amber-200'
        }`}
      >
        <span className={`h-2 w-2 rounded-full ${isReady ? 'bg-sky-400 animate-ping' : 'bg-amber-400'}`} />
        Zadania ({completedCount}/{CORE_QUESTS.length})
      </button>
    );
  }

  return (
    <div className="fixed bottom-24 left-5 z-30 w-72 rounded-2xl border border-amber-500/40 bg-slate-950/90 p-3.5 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between">
        <span className={`text-[10px] uppercase tracking-widest ${isVoidQuest ? 'text-violet-300/90' : 'text-amber-400/80'}`}>
          {isVoidQuest ? 'Rezonans Pustki' : 'Zadanie Rdzenia'} ({completedCount + 1}/{CORE_QUESTS.length})
        </span>
        <button
          onClick={() => setMinimizedByUser(true)}
          className="min-h-11 min-w-11 text-slate-400 hover:text-white sm:min-h-8 sm:min-w-8"
          title="Zwiń panel zadań"
          aria-label="Zwiń panel zadań"
        >
          —
        </button>
      </div>

      <h4 className="mt-1 font-semibold text-amber-200">{currentQuest.title}</h4>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{currentQuest.description}</p>

      <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2">
        <span className="text-[10px] text-slate-400">
          Nagroda:{' '}
          <strong className="text-amber-300">
            {Object.entries(currentQuest.reward)
              .map(([resource, value]) => `+${value} ${resource}`)
              .join(', ')}
          </strong>
        </span>
      </div>

      {isReady ? (
        <button
          disabled={disabled}
          onClick={() => onClaimReward(currentQuest.id)}
          className="mt-2.5 min-h-11 w-full rounded-lg border border-sky-400/70 bg-sky-500/25 py-1.5 font-semibold text-sky-100 shadow-[0_0_15px_rgba(56,189,248,0.3)] transition hover:bg-sky-500/35 disabled:cursor-wait disabled:opacity-60"
        >
          ✦ Odbierz nagrodę
        </button>
      ) : (
        <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-900/60 py-1 text-center text-[10px] text-slate-400">
          W toku...
        </div>
      )}
    </div>
  );
}
