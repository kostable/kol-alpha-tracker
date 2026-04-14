import React from 'react';
import { Zap, ExternalLink, TrendingUp, Users } from 'lucide-react';
import { formatUsd, truncateAddress, formatTimestamp, getConvictionLevel, getConvictionLabel } from '@/lib/formatters';
import { BIRDEYE_BASE, DEXSCREENER_BASE } from '@/lib/constants';
import type { ConvergenceAlert } from '@/lib/types';

interface ConvergencePanelProps {
  alerts: ConvergenceAlert[];
  flashingAlertId: string | null;
}

export default function ConvergencePanel({
  alerts,
  flashingAlertId,
}: ConvergencePanelProps) {
  if (alerts.length === 0) {
    return (
      <div className="surface-2 border border-border rounded-lg p-4 mb-4">
        <div className="flex items-center gap-2 mb-2">
          <Zap className="w-4 h-4 text-accent" />
          <h2 className="text-xs font-bold tracking-wide text-foreground">
            CONVERGENCE ALERTS
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          No convergence detected yet. When 2+ tracked wallets buy the same token, alerts will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-4 space-y-2">
      <div className="flex items-center gap-2 px-1">
        <Zap className="w-4 h-4 text-accent" />
        <h2 className="text-xs font-bold tracking-wide text-foreground">
          CONVERGENCE ALERTS
        </h2>
        <span className="text-[10px] font-mono bg-accent/20 text-accent px-1.5 py-0.5 rounded">
          {alerts.length}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {alerts.map((alert) => (
          <ConvergenceCard
            key={alert.id}
            alert={alert}
            isFlashing={flashingAlertId === alert.id}
          />
        ))}
      </div>
    </div>
  );
}

function ConvergenceCard({
  alert,
  isFlashing,
}: {
  alert: ConvergenceAlert;
  isFlashing: boolean;
}) {
  const convLevel = getConvictionLevel(alert.avgConviction);
  const convLabel = getConvictionLabel(alert.avgConviction);

  const convBarColors = {
    low: 'conviction-low',
    med: 'conviction-med',
    high: 'conviction-high',
  };

  return (
    <div
      className={`surface-2 border rounded-lg p-3 transition-all ${
        isFlashing
          ? 'flash-convergence border-accent glow-purple'
          : 'border-border hover:border-accent/30'
      }`}
    >
      {/* Token header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full gradient-convergence flex items-center justify-center">
            <span className="text-[10px] font-bold text-foreground">
              {alert.tokenSymbol?.slice(0, 2) ?? '??'}
            </span>
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground leading-tight">
              {alert.tokenSymbol}
            </div>
            <div className="text-[10px] text-muted-foreground leading-tight truncate max-w-[120px]">
              {alert.tokenName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <a
            href={`${BIRDEYE_BASE}/${alert.tokenMint}?chain=solana`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[9px] font-mono text-muted-foreground hover:text-info transition-colors"
          >
            Birdeye
          </a>
          <span className="text-muted-foreground/30">|</span>
          <a
            href={`${DEXSCREENER_BASE}/${alert.tokenMint}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[9px] font-mono text-muted-foreground hover:text-info transition-colors"
          >
            DexS
          </a>
          <ExternalLink className="w-2.5 h-2.5 text-muted-foreground/50" />
        </div>
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-3 mb-2">
        <div className="flex items-center gap-1">
          <Users className="w-3 h-3 text-accent" />
          <span className="text-[11px] font-mono font-semibold text-accent">
            {alert.wallets.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <TrendingUp className="w-3 h-3 text-primary" />
          <span className="text-[11px] font-mono font-semibold text-primary">
            {formatUsd(alert.totalUsdBought)}
          </span>
        </div>
        <div className="flex items-center gap-1 ml-auto">
          <div className="h-1.5 w-12 rounded-full surface-3 overflow-hidden">
            <div
              className={`h-full rounded-full ${convBarColors[convLevel]}`}
              style={{ width: `${Math.min(alert.avgConviction * 10, 100)}%` }}
            />
          </div>
          <span className={`text-[9px] font-mono font-bold ${
            convLevel === 'high' ? 'text-primary' :
            convLevel === 'med' ? 'text-warning' : 'text-muted-foreground'
          }`}>
            {convLabel}
          </span>
        </div>
      </div>

      {/* Wallet breakdown */}
      <div className="space-y-1">
        {alert.wallets.map((w) => (
          <div
            key={w.address}
            className="flex items-center justify-between text-[10px] font-mono"
          >
            <span className="text-foreground font-medium truncate max-w-[80px]">
              {w.label}
            </span>
            <span className="text-muted-foreground">
              {formatTimestamp(w.timestamp)}
            </span>
            <span className="text-primary font-semibold">
              {formatUsd(w.amountUsd)}
            </span>
          </div>
        ))}
      </div>

      {/* Mint address */}
      <div className="mt-2 pt-1.5 border-t border-border">
        <span className="text-[9px] font-mono text-muted-foreground/60">
          {truncateAddress(alert.tokenMint, 8)}
        </span>
      </div>
    </div>
  );
}