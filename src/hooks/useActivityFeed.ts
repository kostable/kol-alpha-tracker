import { useState, useCallback, useRef } from 'react';
import { fetchRecentTransactions, fetchParsedTransaction, parseTransaction, fetchTokenMeta } from '@/lib/helius';
import type { ActivityEntry, TrackedWallet } from '@/lib/types';

export function useActivityFeed(apiKey: string) {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const seenSignaturesRef = useRef<Set<string>>(new Set());

  // Load initial history for all wallets
  const loadInitialHistory = useCallback(
    async (wallets: TrackedWallet[], getPortfolioUsd: (addr: string) => number) => {
      if (!apiKey || wallets.length === 0) return;
      setLoading(true);

      try {
        const allEntries: ActivityEntry[] = [];

        await Promise.allSettled(
          wallets.map(async (wallet) => {
            try {
              const txs = await fetchRecentTransactions(wallet.address, apiKey, 15);
              const portfolioUsd = getPortfolioUsd(wallet.address);

              for (const tx of txs) {
                const entry = parseTransaction(tx, wallet.address, wallet.label, portfolioUsd);
                if (entry && !seenSignaturesRef.current.has(entry.signature)) {
                  seenSignaturesRef.current.add(entry.signature);
                  if (
                    entry.tokenMint &&
                    (entry.tokenName === 'Unknown' || entry.tokenSymbol === '???')
                  ) {
                    const meta = await fetchTokenMeta(entry.tokenMint, apiKey);
                    if (meta.name !== 'Unknown') entry.tokenName = meta.name;
                    if (meta.symbol !== '???') entry.tokenSymbol = meta.symbol;
                  }
                  allEntries.push(entry);
                }
              }
            } catch (error) {
              console.error(`Failed to load history for ${wallet.label}:`, error);
            }
          })
        );

        // Sort by timestamp descending
        allEntries.sort((a, b) => b.timestamp - a.timestamp);
        setActivities(allEntries);
        setLastUpdated(Date.now());
      } finally {
        setLoading(false);
      }
    },
    [apiKey]
  );

  // Process a new transaction from WebSocket
  const processNewTransaction = useCallback(
    async (
      signature: string,
      walletAddress: string,
      walletLabel: string,
      portfolioUsd: number
    ): Promise<ActivityEntry | null> => {
      if (!apiKey || seenSignaturesRef.current.has(signature)) return null;
      seenSignaturesRef.current.add(signature);

      try {
        // Small delay to let the transaction finalize
        await new Promise((r) => setTimeout(r, 2000));

        const parsed = await fetchParsedTransaction(signature, apiKey);
        if (!parsed) return null;

        const entry = parseTransaction(parsed, walletAddress, walletLabel, portfolioUsd);
        if (!entry) return null;

        // Resolve missing token metadata from DAS API
        if (
          entry.tokenMint &&
          (entry.tokenName === 'Unknown' || entry.tokenSymbol === '???')
        ) {
          const meta = await fetchTokenMeta(entry.tokenMint, apiKey);
          if (meta.name !== 'Unknown') entry.tokenName = meta.name;
          if (meta.symbol !== '???') entry.tokenSymbol = meta.symbol;
        }

        setActivities((prev) => {
          const updated = [entry, ...prev];
          // Keep max 500 entries
          return updated.slice(0, 500);
        });
        setLastUpdated(Date.now());

        return entry;
      } catch (error) {
        console.error(`Failed to process tx ${signature}:`, error);
        return null;
      }
    },
    [apiKey]
  );

  const clearActivities = useCallback(() => {
    setActivities([]);
    seenSignaturesRef.current.clear();
    setLastUpdated(null);
  }, []);

  return {
    activities,
    loading,
    lastUpdated,
    loadInitialHistory,
    processNewTransaction,
    clearActivities,
  };
}
