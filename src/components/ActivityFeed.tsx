import React, { useMemo, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, ExternalLink, Filter, Clock } from 'lucide-react';
import ConvictionBar from './ConvictionBar';
import { formatUsd, truncateAddress, formatTimestamp, formatFullTimestamp } from '@/lib/formatters';
import { BIRDEYE_BASE, DEXSCREENER_BASE, TIMEFRAME_MS } from '@/lib/constants';
import type { ActivityEntry, TimeframeFilter, FeedFilters } from '@/lib/types';

interface ActivityFeedProps {
  activities: ActivityEntry[];
  loading: boolean;
  lastUpdated: number | null;
}

export default function ActivityFeed({
  activities,
  loading,
  lastUpdated,
}: ActivityFeedProps) {
  const [filters, setFilters] = useState<FeedFilters>({
    timeframe: '24h',
    minBuyUsd: 0,
  });

  const timeframeOptions: TimeframeFilter[] = ['1h', '6h', '24h', '7d'];

  const filteredActivities = useMemo(() => {
    const cutoff = Date.now() - TIMEFRAME_MS[filters.timeframe];
    return activities.filter((a) => {
      if (a.timestamp < cutoff) return false;
      if (filters.minBuyUsd > 0 && a.action === 'BUY' && a.amountUsd < filters.minBuyUsd) return false;
      return true;
    });
  }, [activities, filters]);

return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header with filters */}
      <div className="flex items-center justify-between gap-3 px-1 mb-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-foreground" />
          <h2 className="text-xs font-bold tracking-wide text-foreground">
            ACTIVITY FEED
          </h2>
          <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {filteredActivities.length}
          </span>
          {loading && (
            <div className="w-3 h-3 border border-primary border-t-transparent rounded-full animate-spin" />
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Timeframe Buttons */}
          <div className="flex items-center gap-0.5 surface-2 rounded-md p-0.5 border border-border">
            {timeframeOptions.map((tf) => (
              <button
                key={tf}
                onClick={() => setFilters((f) => ({ ...f, timeframe: tf }))}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all ${
                  filters.timeframe === tf
                    ? 'gradient-primary text-primary-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Min Buy USD */}
          <div className="flex items-center gap-1 surface-2 rounded-md px-2 py-0.5 border border-border">
            <Filter className="w-3 h-3 text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground font-mono">Min $</span>
            <input
              type="number"
              value={filters.minBuyUsd || ''}
              onChange={(e) =>
                setFilters((f) => ({ ...f, minBuyUsd: Number(e.target.value) || 0 }))
              }
              placeholder="0"
              className="w-14 bg-transparent text-[10px] font-mono text-foreground outline-none"
            />
          </div>

          {/* Last updated */}
          {lastUpdated && (
            <div className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground">
              <Clock className="w-3 h-3" />
              {formatTimestamp(lastUpdated)}
            </div>
          )}
        </div>
      </div>

      {/* Feed List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {filteredActivities.length === 0 ? (
          <EmptyState loading={loading} />
        ) : (
          <div className="space-y-0.5">
            {filteredActivities.map((entry) => (
              <ActivityRow key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const isBuy = entry.action === 'BUY';

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-md hover:surface-2 transition-colors fade-in-up group">
      {/* Action Icon → links to Solscan tx */}
      <a
        href={`https://solscan.io/tx/${entry.signature}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 hover:ring-2 hover:ring-primary/30 transition-all ${
          isBuy ? 'bg-primary/15' : 'bg-destructive/15'
        }`}
        title="View on Solscan"
      >
        {isBuy ? (
          <ArrowDownLeft className="w-3.5 h-3.5 text-buy" />
        ) : (
          <ArrowUpRight className="w-3.5 h-3.5 text-sell" />
        )}
      </a>

      {/* Wallet Label */}
      <div className="w-[70px] shrink-0">
        <span className="text-[11px] font-semibold text-foreground truncate block">
          {entry.walletLabel}
        </span>
        <span className={`text-[9px] font-mono font-bold ${isBuy ? 'text-buy' : 'text-sell'}`}>
          {entry.action}
        </span>
      </div>

      {/* Token Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-foreground truncate">
            {entry.tokenSymbol}
          </span>
          <span className="text-[10px] text-muted-foreground truncate hidden sm:inline">
            {entry.tokenName}
          </span>
        </div>
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-[9px] font-mono text-muted-foreground/60">
            {truncateAddress(entry.tokenMint, 4)}
          </span>
          <a
            href={`${DEXSCREENER_BASE}/${entry.tokenMint}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground/40 hover:text-info transition-colors opacity-0 group-hover:opacity-100"
          >
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>

      {/* Amount USD */}
      <div className="text-right shrink-0 w-[80px]">
        <span className={`text-xs font-mono font-semibold ${isBuy ? 'text-buy' : 'text-sell'}`}>
          {formatUsd(entry.amountUsd)}
        </span>
      </div>

      {/* Conviction */}
      <div className="shrink-0 w-[72px] hidden md:block">
        <ConvictionBar percent={entry.convictionPercent} />
      </div>

      {/* Timestamp */}
      <div className="text-right shrink-0 w-[56px]">
        <span className="text-[10px] font-mono text-muted-foreground" title={formatFullTimestamp(entry.timestamp)}>
          {formatTimestamp(entry.timestamp)}
        </span>
      </div>
    </div>
  );
}

function EmptyState({ loading }: { loading: boolean }) {
  if (loading) {
    return (
      <div className="space-y-2 p-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full shimmer" />
            <div className="h-4 w-16 shimmer rounded" />
            <div className="h-4 flex-1 shimmer rounded" />
            <div className="h-4 w-16 shimmer rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Activity className="w-8 h-8 text-muted-foreground/30 mb-3" />
      <p className="text-sm text-muted-foreground">No activity yet</p>
      <p className="text-xs text-muted-foreground/60 mt-1 max-w-[260px]">
        Add wallets to your watchlist and enter your Helius API key to start tracking
      </p>
    </div>
  );
}