'use client';

import React, { useState } from 'react';
import type { PublicUser } from '@/lib/gameTypes';

type AuthMode = 'login' | 'register';

interface AuthPanelProps {
  onAuthenticated: (user: PublicUser) => void;
}

export default function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get('displayName') ?? '').trim();

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.get('username'),
          displayName: mode === 'register' && displayName ? displayName : undefined,
          password: form.get('password'),
        }),
      });
      const data = (await response.json()) as { user?: PublicUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error ?? 'Nie udało się połączyć z Rdzeniem.');
      onAuthenticated(data.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Nie udało się połączyć z Rdzeniem.');
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-10 text-slate-100">
      <section className="w-full max-w-md rounded-3xl border border-amber-400/30 bg-slate-950/88 p-7 shadow-[0_30px_100px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-9">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-amber-300/45 bg-amber-400/10 shadow-[0_0_35px_rgba(251,191,36,0.18)]">
            <span className="h-7 w-7 rotate-45 border border-sky-300/70 bg-sky-400/15 shadow-[0_0_18px_rgba(125,211,252,0.35)]" />
          </div>
          <p className="text-[10px] uppercase tracking-[0.42em] text-sky-300/75">Lumina Vivens</p>
          <h1 className="mt-2 font-serif text-3xl tracking-[0.22em] text-amber-200">ELARION</h1>
          <p className="mt-3 text-sm text-slate-400">Era I: Przebudzenie Rdzenia</p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          {(['login', 'register'] as AuthMode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setMode(item);
                setError(null);
              }}
              className={`min-h-10 rounded-lg text-xs font-medium transition ${
                mode === item
                  ? 'border border-amber-400/35 bg-amber-400/15 text-amber-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item === 'login' ? 'Powrót do świata' : 'Nowy Strażnik'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs text-slate-300">
            Nazwa Strażnika
            <input
              name="username"
              required
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_]+"
              autoComplete="username"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/15"
              placeholder="VehnEsar"
            />
          </label>

          {mode === 'register' && (
            <label className="block text-xs text-slate-300">
              Imię wyświetlane <span className="text-slate-500">(opcjonalnie)</span>
              <input
                name="displayName"
                maxLength={30}
                autoComplete="nickname"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/15"
                placeholder="Strażnik Światła"
              />
            </label>
          )}

          <label className="block text-xs text-slate-300">
            Hasło
            <input
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/15"
              placeholder="Co najmniej 8 znaków"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/40 px-3 py-2.5 text-xs leading-relaxed text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="min-h-12 w-full rounded-xl border border-amber-300/50 bg-amber-400/20 text-sm font-semibold text-amber-100 shadow-[0_0_25px_rgba(251,191,36,0.1)] transition hover:bg-amber-400/30 disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? 'Łączenie z Rdzeniem...' : mode === 'login' ? 'Wejdź do Elarion' : 'Przebudź swój Rdzeń'}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-500">
          Twoja płyta, zasoby i zadania są zapisywane na serwerze i wracają po zalogowaniu na innym urządzeniu.
        </p>
      </section>
    </main>
  );
}
