import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TopBar from '@/components/TopBar';
import WatchlistSidebar from '@/components/WatchlistSidebar';
import ConvergencePanel from '@/components/ConvergencePanel';
import ActivityFeed from '@/components/ActivityFeed';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useWatchlist } from '@/hooks/useWatchlist';
import { useBalances } from '@/hooks/useBalances';
import { useActivityFeed } from '@/hooks/useActivityFeed';
import { useHeliusWebSocket } from '@/hooks/useHeliusWebSocket';
import { useConvergence } from '@/hooks/useConvergence';
import { STORAGE_KEYS, DEFAULT_CONVERGENCE_WINDOW_HOURS } from '@/lib/constants';

const Index = () => {
  const [apiKey, setApiKey] = useLocalStorage<string>(STORAGE_KEYS.API_KEY, '');
  const [audioEnabled, setAudioEnabled] = useLocalStorage<boolean>('kol-audio', true);
  const [convergenceWindowHours, setConvergenceWindowHours] = useLocalStorage<number>(
    'kol-conv-window',
    DEFAULT_CONVERGENCE_WINDOW_HOURS
  );

  const [feedPaused, setFeedPaused] = useState(false);

  const { wallets, addWallet, removeWallet } = useWatchlist();

  const walletAddresses = useMemo(
    () => wallets.map((w) => w.address),
    [wallets]
  );

  const { balances, loading: balancesLoading, refreshAll, getPortfolioUsd } = useBalances(
    walletAddresses,
    apiKey
  );

  const {
    activities,
    loading: feedLoading,
    lastUpdated,
    loadInitialHistory,
    processNewTransaction,
  } = useActivityFeed(apiKey);

  // Handle new transaction from WebSocket
  const handleWebSocketTransaction = useCallback(
    (signature: string, mentionedAddress: string) => {
      if (feedPaused) return;
      const wallet = wallets.find((w) => w.address === mentionedAddress);
      if (!wallet) return;
      const portfolioUsd = getPortfolioUsd(mentionedAddress);
      processNewTransaction(signature, mentionedAddress, wallet.label, portfolioUsd);
    },
    [wallets, getPortfolioUsd, processNewTransaction, feedPaused]
  );

  const { status: connectionStatus } = useHeliusWebSocket({
    apiKey,
    walletAddresses,
    onTransaction: handleWebSocketTransaction,
  });

  // Convergence detection
  const { alerts, flashingAlertId } = useConvergence(activities, {
    windowHours: convergenceWindowHours,
    audioEnabled,
  });

  // Load initial history when wallets or API key change
  useEffect(() => {
    if (apiKey && wallets.length > 0) {
      loadInitialHistory(wallets, getPortfolioUsd);
    }
  }, [apiKey, wallets.length]);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <TopBar
        apiKey={apiKey}
        onApiKeyChange={setApiKey}
        connectionStatus={connectionStatus}
        onRefreshBalances={() => refreshAll(true)}
        balancesLoading={balancesLoading}
        feedPaused={feedPaused}
        onTogglePause={() => setFeedPaused(!feedPaused)}
        lastUpdated={lastUpdated}
        audioEnabled={audioEnabled}
        onToggleAudio={() => setAudioEnabled(!audioEnabled)}
        convergenceWindowHours={convergenceWindowHours}
        onConvergenceWindowChange={setConvergenceWindowHours}
      />

      <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
        <WatchlistSidebar
          wallets={wallets}
          balances={balances}
          onAddWallet={addWallet}
          onRemoveWallet={removeWallet}
        />

        <main className="flex-1 overflow-y-auto p-4 scrollbar-thin">
          <ConvergencePanel alerts={alerts} flashingAlertId={flashingAlertId} />
          <ActivityFeed
            activities={activities}
            loading={feedLoading}
            lastUpdated={lastUpdated}
          />
        </main>
      </div>
    </div>
  );
};

export default Index;