import React, { useState } from 'react';
import { Plus, X, Wallet, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { formatUsd, formatSol, truncateAddress } from '@/lib/formatters';
import type { TrackedWallet, WalletBalance } from '@/lib/types';

interface WatchlistSidebarProps {
  wallets: TrackedWallet[];
  balances: Map<string, WalletBalance>;
  onAddWallet: (address: string, label: string) => { success: boolean; error: string | null };
  onRemoveWallet: (address: string) => void;
}

export default function WatchlistSidebar({
  wallets,
  balances,
  onAddWallet,
  onRemoveWallet,
}: WatchlistSidebarProps) {
  const [address, setAddress] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState<string | null>(null);

  const handleAdd = () => {
    setError(null);
    const result = onAddWallet(address, label);
    if (result.success) {
      setAddress('');
      setLabel('');
    } else {
      setError(result.error);
    }
  };

  const handleCopy = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedAddr(addr);
    setTimeout(() => setCopiedAddr(null), 1500);
  };

  return (
    <aside className="w-full lg:w-[280px] surface-1 border-r border-border flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
        <div className="flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-primary" />
          <h2 className="text-xs font-bold tracking-wide text-foreground">
            WATCHLIST
          </h2>
          <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {wallets.length}
          </span>
        </div>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-muted-foreground hover:text-foreground lg:hidden"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      <div className={`flex flex-col flex-1 overflow-hidden ${collapsed ? 'hidden lg:flex' : 'flex'}`}>
        {/* Add Form */}
        <div className="p-3 border-b border-border space-y-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. ansem)"
            className="w-full bg-transparent surface-2 border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-foreground outline-none focus:border-primary/40 placeholder:text-muted-foreground/50 transition-colors"
          />
          <input
            type="text"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setError(null);
            }}
            placeholder="Solana wallet address..."
            className="w-full bg-transparent surface-2 border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-foreground outline-none focus:border-primary/40 placeholder:text-muted-foreground/50 transition-colors"
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          {error && (
            <p className="text-[10px] text-destructive font-mono">{error}</p>
          )}
          <button
            onClick={handleAdd}
            disabled={!address.trim()}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold gradient-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            Track Wallet
          </button>
        </div>

        {/* Wallet List */}
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {wallets.length === 0 ? (
            <div className="p-4 text-center">
              <p className="text-xs text-muted-foreground">No wallets tracked yet</p>
              <p className="text-[10px] text-muted-foreground/70 mt-1">
                Add a wallet above to start monitoring
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {wallets.map((wallet) => {
                const balance = balances.get(wallet.address);
                return (
                  <div
                    key={wallet.address}
                    className="px-3 py-2.5 hover:surface-2 transition-colors group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-foreground truncate max-w-[160px]">
                        {wallet.label}
                      </span>
                      <button
                        onClick={() => onRemoveWallet(wallet.address)}
                        className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 mb-1.5">
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {truncateAddress(wallet.address, 6)}
                      </span>
                      <button
                        onClick={() => handleCopy(wallet.address)}
                        className="text-muted-foreground/50 hover:text-foreground transition-colors"
                      >
                        {copiedAddr === wallet.address ? (
                          <Check className="w-3 h-3 text-primary" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    {balance ? (
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {formatSol(balance.solBalance)}
                        </span>
                        <span className="text-[10px] font-mono text-primary font-semibold">
                          {formatUsd(balance.totalUsdValue)}
                        </span>
                      </div>
                    ) : (
                      <div className="h-3 w-20 shimmer rounded" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
