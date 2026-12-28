'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import IsoMotherboard from '@/components/board/IsoMotherboard';
import ScenicBackdrop from '@/components/board/ScenicBackdrop';
import AmbienceController from '@/components/hud/AmbienceController';
import AuthPanel from '@/components/hud/AuthPanel';
import CoreQuests from '@/components/hud/CoreQuests';
import VoidExpeditionPanel from '@/components/hud/VoidExpeditionPanel';
import WalletConnectButton from '@/components/hud/WalletConnectButton';
import { MODULES, type ResourceType } from '@/config/modules';
import type {
  ApiErrorResponse,
  GameAction,
  GameActionResponse,
  GameStateResponse,
  PublicUser,
  WorldState,
} from '@/lib/gameTypes';
import { getNextPlateCost, getWorldStats, isVoidResonanceUnlocked, previewResources } from '@/lib/worldEngine';

const RESOURCE_LABELS: Record<ResourceType, string> = {
  lumina: 'Lumina',
  essence: 'Esencja',
  graphite: 'Grafit',
  crystal: 'Kryształ',
  ether: 'Eter',
};

function formatGains(gains: GameStateResponse['gained']) {
  return Object.entries(gains)
    .filter(([, amount]) => (amount ?? 0) >= 1)
    .map(([resource, amount]) => `+${Math.floor(amount ?? 0)} ${RESOURCE_LABELS[resource as ResourceType]}`)
    .join(', ');
}

export default function ElarionGamePage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [world, setWorld] = useState<WorldState | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offlineBanner, setOfflineBanner] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [boardEpoch, setBoardEpoch] = useState(0);
  const [resetOpen, setResetOpen] = useState(false);
  const [clockOffset, setClockOffset] = useState(0);
  const [displayNow, setDisplayNow] = useState(0);
  const pendingRef = useRef(false);

  const applyServerState = useCallback((data: GameStateResponse) => {
    setUser(data.user);
    setWorld(data.world);
    setClockOffset(data.serverTime - Date.now());
    setDisplayNow(Date.now());
    const summary = formatGains(data.gained);
    if (summary) setOfflineBanner(`Podczas nieobecności Rdzeń wygenerował: ${summary}`);
  }, []);

  const fetchState = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const response = await fetch('/api/game/state', { cache: 'no-store' });
        if (response.status === 401) {
          setUser(null);
          setWorld(null);
          return;
        }
        const data = (await response.json()) as Partial<GameStateResponse> & ApiErrorResponse;
        if (!response.ok) throw new Error(data.error ?? 'Nie udało się odczytać świata.');
        if (!data.user || !data.world || !data.serverTime) {
          setUser(null);
          setWorld(null);
          return;
        }
        applyServerState(data as GameStateResponse);
        setError(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Brak połączenia z serwerem gry.');
      } finally {
        setLoading(false);
      }
    },
    [applyServerState],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchState(false), 0);
    return () => window.clearTimeout(timer);
  }, [fetchState]);

  useEffect(() => {
    if (!world) return;
    const displayTimer = window.setInterval(() => setDisplayNow(Date.now()), 1000);
    const syncTimer = window.setInterval(() => {
      if (!pendingRef.current && document.visibilityState === 'visible') void fetchState(false);
    }, 30_000);
    return () => {
      window.clearInterval(displayTimer);
      window.clearInterval(syncTimer);
    };
  }, [world, fetchState]);

  useEffect(() => {
    if (!offlineBanner) return;
    const timer = window.setTimeout(() => setOfflineBanner(null), 8000);
    return () => window.clearTimeout(timer);
  }, [offlineBanner]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const performAction = async (action: GameAction) => {
    if (!world || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/game/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...action, version: world.version }),
      });
      const data = (await response.json()) as GameActionResponse & ApiErrorResponse;
      if (response.status === 401) {
        setUser(null);
        setWorld(null);
        return;
      }
      if (data.world) {
        setWorld(data.world);
        if (data.serverTime) setClockOffset(data.serverTime - Date.now());
      }
      if (!response.ok) throw new Error(data.error ?? 'Operacja nie została wykonana.');
      setNotice(data.message);
      if (action.type === 'place' && action.moduleId !== 'gold_trace') setSelectedModuleId(null);
      if (action.type === 'reset') {
        setSelectedModuleId(null);
        setBoardEpoch((epoch) => epoch + 1);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Rdzeń odrzucił operację.');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setWorld(null);
    setWalletAddress(null);
    setSelectedModuleId(null);
  };

  useEffect(() => {
    if (!resetOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResetOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [resetOpen]);

  const stats = useMemo(
    () =>
      world
        ? getWorldStats(world)
        : { totalResonance: 0, totalGuardians: 0, reservedGuardians: 0, availableGuardians: 0 },
    [world],
  );
  const resources = useMemo(
    () => (world ? previewResources(world, displayNow + clockOffset) : null),
    [world, displayNow, clockOffset],
  );

  if (loading) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden text-slate-100">
        <ScenicBackdrop />
        <div className="relative z-10 text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border border-amber-300/20 border-t-amber-300" />
          <p className="mt-5 text-xs uppercase tracking-[0.35em] text-amber-200">Przywracanie Rdzenia</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-dvh overflow-hidden bg-slate-950">
        <ScenicBackdrop />
        <AuthPanel
          onAuthenticated={(authenticatedUser) => {
            setUser(authenticatedUser);
            void fetchState(true);
          }}
        />
      </div>
    );
  }

  if (!world || !resources) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 text-slate-100">
        <ScenicBackdrop />
        <section className="relative z-10 max-w-md rounded-2xl border border-rose-400/30 bg-slate-950/90 p-6 text-center">
          <h1 className="font-serif text-xl tracking-[0.2em] text-amber-200">RDZEŃ MILCZY</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{error ?? 'Nie udało się przywrócić świata.'}</p>
          <button
            onClick={() => void fetchState(true)}
            className="mt-5 min-h-11 rounded-xl border border-amber-400/50 bg-amber-400/15 px-5 text-sm text-amber-100 hover:bg-amber-400/25"
          >
            Spróbuj ponownie
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden text-slate-100">
      <ScenicBackdrop />
      <AmbienceController />

      <CoreQuests
        context={{
          placedModules: world.placedModules,
          unlockedPlates: world.unlockedPlates,
          startedExpeditions: world.startedExpeditions,
          completedExpeditions: world.completedExpeditions,
          artifacts: world.artifacts,
          voidArchivePlateKey: world.voidArchivePlateKey,
          ...stats,
        }}
        claimedQuestIds={world.claimedQuestIds}
        disabled={pending}
        onClaimReward={(questId) => void performAction({ type: 'claim', questId })}
      />

      <VoidExpeditionPanel
        world={world}
        now={displayNow + clockOffset}
        essence={resources.essence}
        availableGuardians={stats.availableGuardians}
        disabled={pending}
        onStart={() => void performAction({ type: 'start_expedition' })}
        onComplete={() => void performAction({ type: 'complete_expedition' })}
      />

      <header className="fixed left-1/2 top-3 z-30 flex w-[96%] max-w-7xl -translate-x-1/2 items-center justify-between rounded-2xl border border-amber-500/35 bg-slate-950/85 px-4 py-2.5 shadow-xl backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3 text-xs sm:gap-5">
          <div>
            <span className="hidden text-slate-400 sm:inline">Lumina: </span>
            <span className="font-semibold text-amber-300">{Math.floor(resources.lumina)}</span>
          </div>
          <div>
            <span className="hidden text-slate-400 sm:inline">Esencja: </span>
            <span className="font-semibold text-sky-300">{Math.floor(resources.essence)}</span>
          </div>
          <div>
            <span className="hidden text-slate-400 sm:inline">Grafit: </span>
            <span className="font-semibold text-slate-200">{Math.floor(resources.graphite)}</span>
          </div>
        </div>

        <div className="text-center">
          <h1 className="font-serif text-lg tracking-[0.28em] text-amber-300">ELARION</h1>
          <p className="mt-0.5 hidden text-[9px] uppercase tracking-[0.2em] text-slate-500 sm:block">
            {isVoidResonanceUnlocked(world) ? 'Era II · Rezonans Pustki' : 'Era I · Zapis online'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs sm:gap-4">
          <div>
            <span className="hidden text-slate-400 sm:inline">Płyty: </span>
            <span className="font-semibold text-amber-200">{world.unlockedPlates.length}/9</span>
          </div>
          <div>
            <span className="hidden text-slate-400 sm:inline">Rezonans: </span>
            <span className="font-semibold text-amber-300">{stats.totalResonance}</span>
          </div>
          <div className="hidden sm:block">
            <span className="text-slate-400">Stróżowie: </span>
            <span className="font-semibold text-emerald-300">
              {stats.reservedGuardians > 0
                ? `${stats.availableGuardians}/${stats.totalGuardians}`
                : stats.totalGuardians}
            </span>
          </div>
        </div>
      </header>

      <div className="fixed right-4 top-[4.6rem] z-30 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-950/80 px-2.5 py-1.5 text-[11px] shadow-lg backdrop-blur-md">
        <span className="flex items-center gap-1.5 text-emerald-300" title="Stan świata jest zapisywany na serwerze">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {pending ? 'Zapisywanie' : 'Online'}
        </span>
        <span className="max-w-28 truncate text-slate-300" title={user.displayName}>{user.displayName}</span>
        <WalletConnectButton walletAddress={walletAddress} onConnect={setWalletAddress} onDisconnect={() => setWalletAddress(null)} />
        <button onClick={() => setResetOpen(true)} className="min-h-11 rounded-md px-2 text-slate-400 hover:bg-rose-950/50 hover:text-rose-300 sm:min-h-8">Nowy cykl</button>
        <button onClick={() => void logout()} className="min-h-11 rounded-md px-2 text-slate-400 hover:bg-slate-800 hover:text-white sm:min-h-8">Wyjdź</button>
      </div>

      {(offlineBanner || notice || error) && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-40 flex w-full max-w-xl -translate-x-1/2 flex-col items-center gap-2 px-4 text-center text-xs">
          {offlineBanner && <div className="rounded-full border border-sky-400/40 bg-slate-900/95 px-5 py-2 text-sky-200 shadow-lg">{offlineBanner}</div>}
          {notice && <div className="rounded-full border border-emerald-400/40 bg-slate-900/95 px-5 py-2 text-emerald-200 shadow-lg">{notice}</div>}
          {error && <div className="rounded-full border border-rose-400/40 bg-slate-900/95 px-5 py-2 text-rose-200 shadow-lg">{error}</div>}
        </div>
      )}

      <section className="relative z-10 flex h-full w-full items-center justify-center pb-20 pt-14">
        <IsoMotherboard
          key={boardEpoch}
          unlockedPlates={world.unlockedPlates}
          nextPlateCost={getNextPlateCost(world)}
          placedModules={world.placedModules}
          voidArchivePlateKey={world.voidArchivePlateKey}
          selectedModuleId={selectedModuleId}
          walletAddress={walletAddress}
          onPlaceModule={(x, y) => {
            if (selectedModuleId) void performAction({ type: 'place', moduleId: selectedModuleId, x, y });
          }}
          onUpgradeModule={(uid) => void performAction({ type: 'upgrade', uid })}
          onRemoveModule={(uid) => void performAction({ type: 'remove', uid })}
          onUnlockPlate={(px, py) => void performAction({ type: 'unlock', px, py })}
        />
      </section>

      <footer className="fixed bottom-3 left-1/2 z-30 flex w-[96%] max-w-7xl -translate-x-1/2 items-center justify-start gap-2.5 overflow-x-auto rounded-2xl border border-amber-500/35 bg-slate-950/90 px-4 py-2.5 shadow-2xl backdrop-blur-md xl:justify-center">
        {Object.values(MODULES)
          .filter((module) => module.id !== 'cpu_core')
          .map((module) => {
            const isSelected = selectedModuleId === module.id;
            return (
              <button
                key={module.id}
                disabled={pending}
                onClick={() => setSelectedModuleId(isSelected ? null : module.id)}
                className={`flex min-h-12 shrink-0 flex-col items-start rounded-xl border px-3.5 py-2 text-left transition disabled:cursor-wait disabled:opacity-60 ${
                  isSelected
                    ? 'border-sky-400 bg-sky-950/60 shadow-[0_0_15px_rgba(56,189,248,0.3)]'
                    : 'border-amber-500/25 bg-slate-900/70 hover:border-amber-400/60'
                }`}
              >
                <span className="text-xs font-medium text-amber-200">{module.name}</span>
                <span className="mt-0.5 text-[10px] text-slate-400">
                  {module.size.w}x{module.size.h} ·{' '}
                  {Object.entries(module.cost)
                    .map(([resource, amount]) => `${amount} ${RESOURCE_LABELS[resource as ResourceType]}`)
                    .join(', ')}
                </span>
              </button>
            );
          })}
      </footer>

      {resetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm"
          onClick={() => setResetOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-slate-950 p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="reset-title" className="font-serif text-lg tracking-[0.12em] text-amber-200">Rozpocząć nowy cykl?</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Obecna płyta, zasoby i postęp zadań zostaną zastąpione światem początkowym. Konto pozostanie bez zmian.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                autoFocus
                onClick={() => setResetOpen(false)}
                className="min-h-11 rounded-xl border border-slate-700 px-4 text-sm text-slate-300 hover:bg-slate-900"
              >
                Zachowaj świat
              </button>
              <button
                disabled={pending}
                onClick={() => {
                  setResetOpen(false);
                  void performAction({ type: 'reset' });
                }}
                className="min-h-11 rounded-xl border border-rose-400/45 bg-rose-950/50 px-4 text-sm text-rose-200 hover:bg-rose-900/50 disabled:opacity-60"
              >
                Nowy cykl
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
