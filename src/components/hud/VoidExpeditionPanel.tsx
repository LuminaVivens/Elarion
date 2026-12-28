'use client';

import React, { useState, useSyncExternalStore } from 'react';
import type { WorldState } from '@/lib/gameTypes';
import {
  isVoidResonanceUnlocked,
  VOID_EXPEDITION_ESSENCE_COST,
  VOID_EXPEDITION_GUARDIANS,
} from '@/lib/worldEngine';

const MOBILE_PANEL_QUERY = '(max-width: 639px)';

function subscribeToMobilePanel(onChange: () => void) {
  const media = window.matchMedia(MOBILE_PANEL_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getMobilePanelSnapshot() {
  return window.matchMedia(MOBILE_PANEL_QUERY).matches;
}

function getServerPanelSnapshot() {
  return false;
}

function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

interface VoidExpeditionPanelProps {
  world: WorldState;
  now: number;
  essence: number;
  availableGuardians: number;
  disabled: boolean;
  onStart: () => void;
  onComplete: () => void;
}

export default function VoidExpeditionPanel({
  world,
  now,
  essence,
  availableGuardians,
  disabled,
  onStart,
  onComplete,
}: VoidExpeditionPanelProps) {
  const isMobile = useSyncExternalStore(
    subscribeToMobilePanel,
    getMobilePanelSnapshot,
    getServerPanelSnapshot,
  );
  const [minimizedByUser, setMinimizedByUser] = useState<boolean | null>(null);
  const minimized = minimizedByUser ?? isMobile;

  if (!isVoidResonanceUnlocked(world)) return null;

  const expedition = world.activeExpedition;
  const compass = world.artifacts.find((artifact) => artifact.definitionId === 'void_compass');
  const remaining = expedition ? Math.max(0, expedition.completesAt - now) : 0;
  const isReady = Boolean(expedition && remaining === 0);
  const progress = expedition
    ? Math.min(100, Math.max(0, ((now - expedition.startedAt) / (expedition.completesAt - expedition.startedAt)) * 100))
    : 0;
  const canStart =
    !disabled &&
    !expedition &&
    essence >= VOID_EXPEDITION_ESSENCE_COST &&
    availableGuardians >= VOID_EXPEDITION_GUARDIANS;

  if (minimized) {
    return (
      <button
        onClick={() => setMinimizedByUser(false)}
        className={`fixed left-3 top-[8.5rem] z-20 flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs shadow-xl backdrop-blur-md transition sm:left-5 sm:top-36 ${
          isReady
            ? 'border-violet-300 bg-violet-950/90 text-violet-100 shadow-[0_0_18px_rgba(167,139,250,0.3)]'
            : 'border-violet-400/35 bg-slate-950/88 text-violet-200'
        }`}
      >
        <span className={`h-2 w-2 rounded-full ${isReady ? 'bg-violet-300' : 'bg-violet-500'}`} />
        Rezonans Pustki{expedition && !isReady ? ` · ${formatRemaining(remaining)}` : ''}
      </button>
    );
  }

  return (
    <aside className="fixed left-3 top-[8.5rem] z-20 w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border border-violet-400/35 bg-slate-950/90 p-4 text-xs text-slate-200 shadow-2xl backdrop-blur-md sm:left-5 sm:top-36 sm:w-80">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] uppercase tracking-[0.24em] text-violet-300/75">Akt II</p>
          <h2 className="mt-1 font-serif text-sm tracking-[0.12em] text-violet-200">REZONANS PUSTKI</h2>
        </div>
        <button
          onClick={() => setMinimizedByUser(true)}
          className="min-h-11 min-w-11 text-slate-400 hover:text-white sm:min-h-8 sm:min-w-8"
          title="Zwiń panel wyprawy"
          aria-label="Zwiń panel wyprawy"
        >
          —
        </button>
      </div>

      {expedition ? (
        <div className="mt-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-slate-100">Sygnał z Pustki</span>
            <span className="font-mono text-violet-200">{isReady ? 'POWRÓT' : formatRemaining(remaining)}</span>
          </div>
          <p className="mt-2 leading-relaxed text-slate-400">
            {isReady
              ? 'Strażnicy dotarli do Archiwum. Przywołaj ich, aby odebrać odzyskane artefakty.'
              : `${expedition.guardianCount} Strażników przekroczyło obwód. Wyprawa trwa również po wyjściu z gry.`}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-violet-400 transition-[width] duration-1000"
              style={{ width: `${progress}%` }}
            />
          </div>
          {isReady && (
            <button
              disabled={disabled}
              onClick={onComplete}
              className="mt-3 min-h-11 w-full rounded-xl border border-violet-300/60 bg-violet-500/20 px-3 font-semibold text-violet-100 hover:bg-violet-500/30 disabled:cursor-wait disabled:opacity-60"
            >
              Przywołaj Strażników
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3">
          <p className="leading-relaxed text-slate-400">
            Wyślij Strażników poza płyty. Pierwszy powrót odsłoni Archiwum Pustki i Kompas o trwałym UID.
          </p>
          <div className="mt-3 flex items-center justify-between border-y border-slate-800 py-2 text-[11px]">
            <span className="text-slate-400">Koszt wyprawy</span>
            <span className="text-right text-slate-200">
              {VOID_EXPEDITION_GUARDIANS} Strażników · {VOID_EXPEDITION_ESSENCE_COST} Esencji
            </span>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Wolni Strażnicy: {availableGuardians} · Czas: 2 minuty
          </p>
          <button
            disabled={!canStart}
            onClick={onStart}
            className="mt-3 min-h-11 w-full rounded-xl border border-violet-400/50 bg-violet-500/15 px-3 font-semibold text-violet-100 hover:bg-violet-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {world.completedExpeditions > 0 ? 'Ponów wyprawę' : 'Rozpocznij pierwszą wyprawę'}
          </button>
        </div>
      )}

      {compass && !expedition && (
        <div className="mt-3 rounded-xl border border-violet-400/25 bg-gradient-to-br from-violet-950/25 via-slate-950 to-sky-950/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-violet-200">{compass.name}</span>
            <span className="text-[10px] text-violet-300">+120 Rezonansu</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">Unikalny artefakt gry · minting opcjonalny w przyszłości</p>
          <p className="mt-2 break-all font-mono text-[9px] text-slate-500">UID: {compass.uid}</p>
        </div>
      )}
    </aside>
  );
}
