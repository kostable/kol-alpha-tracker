import { useState, useCallback, useRef, useEffect } from 'react';
import type { ActivityEntry, ConvergenceAlert, ConvergenceWalletEntry } from '@/lib/types';

interface UseConvergenceOptions {
  windowHours: number;
  audioEnabled: boolean;
}

export function useConvergence(
  activities: ActivityEntry[],
  options: UseConvergenceOptions
) {
  const [alerts, setAlerts] = useState<ConvergenceAlert[]>([]);
  const [flashingAlertId, setFlashingAlertId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prevAlertCountRef = useRef(0);

  // Create audio element for ping
  useEffect(() => {
    // Use a simple oscillator-based ping via AudioContext
    audioRef.current = null; // We'll use AudioContext instead
  }, []);

  const playPing = useCallback(() => {
    if (!options.audioEnabled) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
      setTimeout(() => ctx.close(), 600);
    } catch {
      // Audio not available
    }
  }, [options.audioEnabled]);

  // Detect convergence from activity list
  const detectConvergence = useCallback(() => {
    const windowMs = options.windowHours * 60 * 60 * 1000;
    const now = Date.now();
    const cutoff = now - windowMs;

    // Filter buys within the window
    const recentBuys = activities.filter(
      (a) => a.action === 'BUY' && a.timestamp >= cutoff
    );

    // Group by tokenMint
    const tokenBuys = new Map<string, ActivityEntry[]>();
    for (const buy of recentBuys) {
      if (!buy.tokenMint) continue;
      const existing = tokenBuys.get(buy.tokenMint) ?? [];
      existing.push(buy);
      tokenBuys.set(buy.tokenMint, existing);
    }

    // Find tokens bought by 2+ different wallets
    const newAlerts: ConvergenceAlert[] = [];

    for (const [mint, buys] of tokenBuys.entries()) {
      // Deduplicate by wallet address
      const uniqueWallets = new Map<string, ActivityEntry>();
      for (const buy of buys) {
        const existing = uniqueWallets.get(buy.walletAddress);
        if (!existing || buy.amountUsd > existing.amountUsd) {
          uniqueWallets.set(buy.walletAddress, buy);
        }
      }

      if (uniqueWallets.size >= 2) {
        const walletEntries: ConvergenceWalletEntry[] = [];
        let totalUsd = 0;
        let totalConviction = 0;

        for (const [addr, buy] of uniqueWallets.entries()) {
          walletEntries.push({
            address: addr,
            label: buy.walletLabel,
            amountUsd: buy.amountUsd,
            conviction: buy.convictionPercent,
            timestamp: buy.timestamp,
          });
          totalUsd += buy.amountUsd;
          totalConviction += buy.convictionPercent;
        }

        const firstBuy = buys[0];
        newAlerts.push({
          id: `conv-${mint}`,
          tokenMint: mint,
          tokenName: firstBuy.tokenName,
          tokenSymbol: firstBuy.tokenSymbol,
          wallets: walletEntries.sort((a, b) => b.timestamp - a.timestamp),
          totalUsdBought: totalUsd,
          avgConviction: totalConviction / walletEntries.length,
          detectedAt: Math.max(...walletEntries.map((w) => w.timestamp)),
          isNew: false,
        });
      }
    }

    // Sort by number of converging wallets desc, then by total USD
    newAlerts.sort((a, b) => {
      if (b.wallets.length !== a.wallets.length) {
        return b.wallets.length - a.wallets.length;
      }
      return b.totalUsdBought - a.totalUsdBought;
    });

    // Check for NEW alerts
    if (newAlerts.length > prevAlertCountRef.current && prevAlertCountRef.current > 0) {
      // Mark new ones
      const prevIds = new Set(alerts.map((a) => a.id));
      for (const alert of newAlerts) {
        if (!prevIds.has(alert.id)) {
          alert.isNew = true;
          setFlashingAlertId(alert.id);
          playPing();
          setTimeout(() => setFlashingAlertId(null), 2000);
        }
      }
    }

    prevAlertCountRef.current = newAlerts.length;
    setAlerts(newAlerts);
  }, [activities, options.windowHours, alerts, playPing]);

  // Recompute convergence when activities change
  useEffect(() => {
    detectConvergence();
  }, [activities.length, options.windowHours]);

  return { alerts, flashingAlertId };
}
