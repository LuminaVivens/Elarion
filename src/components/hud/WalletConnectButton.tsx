'use client';

import React, { useState } from 'react';

interface WalletConnectButtonProps {
  walletAddress: string | null;
  onConnect: (address: string) => void;
  onDisconnect: () => void;
}

interface EthereumProvider {
  request: (args: { method: string }) => Promise<string[]>;
}

export default function WalletConnectButton({
  walletAddress,
  onConnect,
  onDisconnect,
}: WalletConnectButtonProps) {
  const [error, setError] = useState<string | null>(null);

  const handleConnectClick = async () => {
    setError(null);
    const ethereum = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
    if (!ethereum) {
      setError('Nie wykryto portfela EVM. Możesz grać bez niego; połączenie będzie potrzebne dopiero do mintu.');
      return;
    }

    try {
      const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts[0]) onConnect(accounts[0]);
    } catch {
      setError('Połączenie z portfelem zostało anulowane.');
    }
  };

  if (walletAddress) {
    const shortAddress = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
    return (
      <button
        onClick={onDisconnect}
        title="Rozłącz portfel"
        className="flex min-h-11 items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-950/60 px-3 text-[11px] font-medium text-sky-200 hover:border-rose-400/50 hover:text-rose-200 sm:min-h-8"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
        {shortAddress}
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => void handleConnectClick()}
        className="min-h-11 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25 sm:min-h-8"
      >
        Portfel
      </button>
      {error && (
        <div
          role="status"
          className="fixed left-4 right-4 top-[7.5rem] z-50 flex items-start justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-[11px] leading-relaxed text-slate-300 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-9 sm:w-64"
        >
          <span>{error}</span>
          <button
            type="button"
            aria-label="Zamknij komunikat portfela"
            onClick={() => setError(null)}
            className="-mr-1 -mt-1 min-h-7 min-w-7 shrink-0 text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
