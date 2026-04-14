import { useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '@/lib/constants';
import type { TrackedWallet } from '@/lib/types';

export function useWatchlist() {
  const [wallets, setWallets] = useLocalStorage<TrackedWallet[]>(
    STORAGE_KEYS.WATCHLIST,
    []
  );

  const addWallet = useCallback(
    (address: string, label: string) => {
      const trimmedAddress = address.trim();
      const trimmedLabel = label.trim() || truncateAddress(trimmedAddress);

      // Validate Solana address (base58, 32-44 chars)
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmedAddress)) {
        return { success: false, error: 'Invalid Solana address' };
      }

      // Check for duplicates
      if (wallets.some((w) => w.address === trimmedAddress)) {
        return { success: false, error: 'Wallet already tracked' };
      }

      setWallets((prev) => [
        ...prev,
        { address: trimmedAddress, label: trimmedLabel, addedAt: Date.now() },
      ]);

      return { success: true, error: null };
    },
    [wallets, setWallets]
  );

  const removeWallet = useCallback(
    (address: string) => {
      setWallets((prev) => prev.filter((w) => w.address !== address));
    },
    [setWallets]
  );

  const updateLabel = useCallback(
    (address: string, newLabel: string) => {
      setWallets((prev) =>
        prev.map((w) =>
          w.address === address ? { ...w, label: newLabel.trim() } : w
        )
      );
    },
    [setWallets]
  );

  return { wallets, addWallet, removeWallet, updateLabel };
}

function truncateAddress(addr: string): string {
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}