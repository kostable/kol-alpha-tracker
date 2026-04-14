import { useState, useCallback, useEffect, useRef } from 'react';
import { fetchWalletBalances } from '@/lib/helius';
import { BALANCE_CACHE_MS, BALANCE_REFRESH_INTERVAL_MS } from '@/lib/constants';
import type { WalletBalance } from '@/lib/types';

export function useBalances(walletAddresses: string[], apiKey: string) {
  const [balances, setBalances] = useState<Map<string, WalletBalance>>(new Map());
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  const fetchBalance = useCallback(
    async (address: string, force = false) => {
      if (!apiKey) return;

      const existing = balances.get(address);
      if (!force && existing && Date.now() - existing.fetchedAt < BALANCE_CACHE_MS) {
        return existing;
      }

      try {
        const balance = await fetchWalletBalances(address, apiKey);
        setBalances((prev) => {
          const next = new Map(prev);
          next.set(address, balance);
          return next;
        });
        return balance;
      } catch (error) {
        console.error(`Failed to fetch balance for ${address}:`, error);
        return null;
      }
    },
    [apiKey, balances]
  );

  const refreshAll = useCallback(
    async (force = false) => {
      if (!apiKey || walletAddresses.length === 0) return;
      setLoading(true);
      try {
        await Promise.allSettled(
          walletAddresses.map((addr) => fetchBalance(addr, force))
        );
      } finally {
        setLoading(false);
      }
    },
    [apiKey, walletAddresses, fetchBalance]
  );

  // Initial fetch
  useEffect(() => {
    if (apiKey && walletAddresses.length > 0) {
      refreshAll();
    }
  }, [apiKey, walletAddresses.join(',')]);

  // Auto-refresh interval
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    if (apiKey && walletAddresses.length > 0) {
      intervalRef.current = setInterval(() => {
        refreshAll(true);
      }, BALANCE_REFRESH_INTERVAL_MS);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [apiKey, walletAddresses.join(',')]);

  const getPortfolioUsd = useCallback(
    (address: string): number => {
      return balances.get(address)?.totalUsdValue ?? 0;
    },
    [balances]
  );

  return { balances, loading, refreshAll, getPortfolioUsd };
}
