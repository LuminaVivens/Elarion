'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { MODULES, type ResourceType } from '@/config/modules';

const MOBILE_CATALOG_QUERY = '(max-width: 639px)';

const RESOURCE_LABELS: Record<ResourceType, string> = {
  lumina: 'Lumina',
  essence: 'Esencja',
  graphite: 'Grafit',
  crystal: 'Kryształ',
  ether: 'Eter',
};

type CatalogCategory = 'all' | 'trace' | 'production' | 'capacitor' | 'artifact';

const CATEGORIES: Array<{ id: CatalogCategory; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'trace', label: 'Magistrale' },
  { id: 'production', label: 'Produkcja' },
  { id: 'capacitor', label: 'Rezonans' },
  { id: 'artifact', label: 'Artefakty' },
];

function subscribeToMobileCatalog(onChange: () => void) {
  const media = window.matchMedia(MOBILE_CATALOG_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getMobileCatalogSnapshot() {
  return window.matchMedia(MOBILE_CATALOG_QUERY).matches;
}

function getServerCatalogSnapshot() {
  return false;
}

function ModuleGlyph({ moduleId }: { moduleId: string }) {
  const base = <polygon points="60,9 108,33 60,57 12,33" fill="#141b27" stroke="#9c7a35" strokeWidth="1.2" />;

  return (
    <svg viewBox="0 0 120 72" className="h-16 w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`cube-${moduleId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#354155" />
          <stop offset="1" stopColor="#151c28" />
        </linearGradient>
      </defs>
      {moduleId === 'gold_trace' && (
        <>
          {base}
          <path d="M27 33 L60 16 L94 34" fill="none" stroke="#d5a942" strokeWidth="4" strokeLinecap="round" />
          <path d="M27 33 L60 16 L94 34" fill="none" stroke="#7dd3fc" strokeWidth="1.4" strokeDasharray="3 4" />
          {[27, 60, 94].map((x, index) => <circle key={x} cx={x} cy={index === 1 ? 16 : index === 2 ? 34 : 33} r="3.5" fill="#38bdf8" />)}
        </>
      )}
      {moduleId === 'light_socket' && (
        <>
          {base}
          <polygon points="42,28 76,28 76,50 42,50" fill={`url(#cube-${moduleId})`} stroke="#c99e44" />
          <polygon points="42,28 59,18 93,18 76,28" fill="#2b3545" stroke="#c99e44" />
          <polygon points="76,28 93,18 93,40 76,50" fill="#1b2432" stroke="#c99e44" />
          <ellipse cx="67" cy="24" rx="10" ry="4.5" fill="#38bdf8" opacity="0.85" />
        </>
      )}
      {moduleId === 'living_field_bus' && (
        <>
          <polygon points="60,9 108,33 60,57 12,33" fill="#12312f" stroke="#4fae91" strokeWidth="1.2" />
          {[43, 59, 75].map((x, index) => <circle key={x} cx={x} cy={31 + (index % 2) * 6} r="4" fill="#34d399" />)}
          <path d="M27 40 Q60 56 95 38" fill="none" stroke="#7dd3fc" strokeWidth="1.3" opacity="0.6" />
        </>
      )}
      {moduleId === 'graphite_foundry' && (
        <>
          {base}
          <polygon points="39,22 77,22 77,51 39,51" fill={`url(#cube-${moduleId})`} stroke="#c99e44" />
          <polygon points="39,22 57,12 95,12 77,12" fill="#303a49" stroke="#c99e44" />
          <polygon points="77,22 95,12 95,41 77,51" fill="#1a222e" stroke="#c99e44" />
          <path d="M48 18 L83 18" stroke="#e6bd5e" strokeWidth="2" />
        </>
      )}
      {moduleId === 'resonance_arch' && (
        <>
          {base}
          <path d="M31 43 Q60 -4 91 43" fill="none" stroke="#d8ad4e" strokeWidth="7" strokeLinecap="round" />
          <path d="M31 43 Q60 -4 91 43" fill="none" stroke="#7dd3fc" strokeWidth="1.3" strokeDasharray="3 4" />
        </>
      )}
      {moduleId === 'vehn_esar_monolith' && (
        <>
          <ellipse cx="60" cy="48" rx="30" ry="11" fill="#251f39" stroke="#a78bfa" />
          <polygon points="60,2 43,39 60,48" fill="#242a3a" stroke="#e0bc60" />
          <polygon points="60,2 77,39 60,48" fill="#3b4255" stroke="#e0bc60" />
          <circle cx="60" cy="4" r="4" fill="#7dd3fc" />
        </>
      )}
    </svg>
  );
}

interface BuildCatalogProps {
  selectedModuleId: string | null;
  disabled: boolean;
  onSelect: (moduleId: string | null) => void;
}

export default function BuildCatalog({ selectedModuleId, disabled, onSelect }: BuildCatalogProps) {
  const isMobile = useSyncExternalStore(subscribeToMobileCatalog, getMobileCatalogSnapshot, getServerCatalogSnapshot);
  const [minimizedByUser, setMinimizedByUser] = useState<boolean | null>(null);
  const [category, setCategory] = useState<CatalogCategory>('all');
  const [query, setQuery] = useState('');
  const minimized = minimizedByUser ?? isMobile;

  const modules = Object.values(MODULES).filter((module) => {
    if (module.id === 'cpu_core') return false;
    const matchesQuery = module.name.toLocaleLowerCase('pl').includes(query.trim().toLocaleLowerCase('pl'));
    const matchesCategory =
      category === 'all' ||
      (category === 'trace' && module.category === 'trace') ||
      (category === 'production' && ['generator', 'manufactory'].includes(module.category)) ||
      (category === 'capacitor' && module.category === 'capacitor') ||
      (category === 'artifact' && module.category === 'artifact');
    return matchesQuery && matchesCategory;
  });

  if (minimized) {
    return (
      <button
        onClick={() => setMinimizedByUser(false)}
        className="fixed bottom-3 left-1/2 z-30 flex min-h-12 -translate-x-1/2 items-center gap-3 rounded-2xl border border-amber-500/40 bg-slate-950/92 px-5 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
      >
        <span className="text-lg leading-none text-amber-300">▦</span>
        Katalog budowy
        <span className="text-[10px] text-slate-500">6 modułów</span>
      </button>
    );
  }

  return (
    <section className="fixed bottom-3 left-1/2 z-30 max-h-[52dvh] w-[96%] max-w-6xl -translate-x-1/2 overflow-y-auto rounded-2xl border border-amber-500/35 bg-slate-950/93 shadow-2xl backdrop-blur-md" aria-label="Katalog budowy">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2 sm:flex-nowrap">
        <div className="mr-auto flex items-center gap-2">
          <span className="text-lg text-amber-300">▦</span>
          <div>
            <h2 className="text-xs font-semibold tracking-wide text-amber-100">Katalog budowy</h2>
            <p className="text-[9px] text-slate-500">Wybierz moduł, a potem gniazdo na płycie</p>
          </div>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Szukaj modułu…"
          aria-label="Szukaj modułu"
          className="min-h-9 w-36 rounded-lg border border-slate-700 bg-slate-900 px-3 text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-sky-400 sm:w-44"
        />
        <button
          onClick={() => setMinimizedByUser(true)}
          className="min-h-9 min-w-9 rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Zwiń katalog budowy"
          title="Zwiń katalog"
        >
          —
        </button>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-800/80 px-3 py-1.5" aria-label="Kategorie modułów">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            onClick={() => setCategory(item.id)}
            className={`min-h-8 shrink-0 rounded-lg px-3 text-[10px] transition ${
              category === item.id ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {modules.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto p-2.5">
          {modules.map((module) => {
            const selected = selectedModuleId === module.id;
            return (
              <button
                key={module.id}
                data-module-id={module.id}
                disabled={disabled}
                onClick={() => onSelect(selected ? null : module.id)}
                className={`w-[148px] shrink-0 rounded-xl border p-2 text-left transition disabled:cursor-wait disabled:opacity-50 ${
                  selected ? 'border-sky-400 bg-sky-950/55 shadow-[0_0_16px_rgba(56,189,248,0.22)]' : 'border-slate-700/80 bg-slate-900/65 hover:border-amber-400/55 hover:bg-slate-900'
                }`}
              >
                <div className="rounded-lg bg-slate-950/55 px-1">
                  <ModuleGlyph moduleId={module.id} />
                </div>
                <div className="mt-1.5 flex items-start justify-between gap-1">
                  <span className="line-clamp-2 text-[10px] font-medium leading-tight text-amber-100">{module.name}</span>
                  <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 text-[8px] text-slate-400">{module.size.w}×{module.size.h}</span>
                </div>
                <p className="mt-1 text-[9px] leading-relaxed text-slate-400">
                  {Object.entries(module.cost).map(([resource, amount]) => `${amount} ${RESOURCE_LABELS[resource as ResourceType]}`).join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="p-6 text-center text-xs text-slate-500">Brak modułów dla tych filtrów.</div>
      )}
    </section>
  );
}
