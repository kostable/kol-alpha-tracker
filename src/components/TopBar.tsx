import React, { useState } from 'react';
import { Eye, EyeOff, Pause, Play, RefreshCw, Wifi, WifiOff, Radio, Settings } from 'lucide-react';
import type { ConnectionStatus } from '@/lib/types';

interface TopBarProps {
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  connectionStatus: ConnectionStatus;
  onRefreshBalances: () => void;
  balancesLoading: boolean;
  feedPaused: boolean;
  onTogglePause: () => void;
  lastUpdated: number | null;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  convergenceWindowHours: number;
  onConvergenceWindowChange: (hours: number) => void;
}

export default function TopBar({
  apiKey,
  onApiKeyChange,
  connectionStatus,
  onRefreshBalances,
  balancesLoading,
  feedPaused,
  onTogglePause,
  lastUpdated,
  audioEnabled,
  onToggleAudio,
  convergenceWindowHours,
  onConvergenceWindowChange,
}: TopBarProps) {
  const [showKey, setShowKey] = useState(false);
  const [keyInput, setKeyInput] = useState(apiKey);
  const [showSettings, setShowSettings] = useState(false);

  const handleKeySubmit = () => {
    onApiKeyChange(keyInput.trim());
  };

  const statusColors: Record<ConnectionStatus, string> = {
    connected: 'bg-primary',
    disconnected: 'bg-destructive',
    connecting: 'bg-warning',
  };

  const statusLabels: Record<ConnectionStatus, string> = {
    connected: 'Live',
    disconnected: 'Offline',
    connecting: 'Connecting...',
  };

  return (
    <header className="surface-1 border-b border-border px-4 py-2.5 flex items-center gap-4 flex-wrap">
      {/* Logo / Title */}
      <div className="flex items-center gap-2 mr-2">
        <Radio className="w-5 h-5 text-primary" />
        <h1 className="text-sm font-bold tracking-tight text-foreground">
          KOL ALPHA TRACKER
        </h1>
      </div>

      {/* API Key Input */}
      <div className="flex items-center gap-1.5 flex-1 min-w-[240px] max-w-[400px]">
        <label className="text-[11px] text-muted-foreground font-mono whitespace-nowrap">
          API KEY
        </label>
        <div className="flex items-center gap-1 flex-1 surface-2 rounded-md border border-border px-2 py-1">
          <input
            type={showKey ? 'text' : 'password'}
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            onBlur={handleKeySubmit}
            onKeyDown={(e) => e.key === 'Enter' && handleKeySubmit()}
            placeholder="helius-api-key..."
            className="bg-transparent text-xs font-mono text-foreground outline-none flex-1 placeholder:text-muted-foreground/50"
          />
          <button
            onClick={() => setShowKey(!showKey)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Connection Status */}
      <div className="flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full pulse-dot ${statusColors[connectionStatus]}`} />
        <span className="text-[11px] font-mono text-muted-foreground">
          {statusLabels[connectionStatus]}
        </span>
        {connectionStatus === 'connected' ? (
          <Wifi className="w-3.5 h-3.5 text-primary" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-destructive" />
        )}
      </div>

      {/* Last Updated */}
      {lastUpdated && (
        <span className="text-[10px] font-mono text-muted-foreground hidden sm:block">
          Updated {new Date(lastUpdated).toLocaleTimeString()}
        </span>
      )}

      {/* Refresh Button */}
      <button
        onClick={onRefreshBalances}
        disabled={balancesLoading}
        className="flex items-center gap-1 px-2 py-1 rounded-md surface-2 border border-border text-[11px] font-mono text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all disabled:opacity-50"
      >
        <RefreshCw className={`w-3 h-3 ${balancesLoading ? 'animate-spin' : ''}`} />
        <span className="hidden sm:inline">Refresh</span>
      </button>

      {/* Pause/Resume Feed Button */}
      <button
        onClick={onTogglePause}
        className={`flex items-center gap-1 px-2 py-1 rounded-md surface-2 border text-[11px] font-mono transition-all ${
          feedPaused
            ? 'border-warning/50 text-warning hover:border-warning'
            : 'border-border text-muted-foreground hover:text-foreground hover:border-primary/30'
        }`}
      >
        {feedPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        <span className="hidden sm:inline">{feedPaused ? 'Resume' : 'Pause'}</span>
      </button>

      {/* Settings Toggle */}
      <div className="relative">
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="flex items-center gap-1 px-2 py-1 rounded-md surface-2 border border-border text-[11px] font-mono text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all"
        >
          <Settings className="w-3 h-3" />
        </button>

        {showSettings && (
          <div className="absolute right-0 top-full mt-1 surface-2 border border-border rounded-lg p-3 z-50 min-w-[220px] shadow-lg">
            <div className="text-[11px] font-mono text-muted-foreground mb-2">SETTINGS</div>

            <div className="flex items-center justify-between gap-3 mb-2">
              <span className="text-xs text-foreground">Audio Alerts</span>
              <button
                onClick={onToggleAudio}
                className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                  audioEnabled
                    ? 'bg-primary/20 text-primary border border-primary/30'
                    : 'surface-3 text-muted-foreground border border-border'
                }`}
              >
                {audioEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-foreground">Conv. Window</span>
              <select
                value={convergenceWindowHours}
                onChange={(e) => onConvergenceWindowChange(Number(e.target.value))}
                className="bg-transparent surface-3 border border-border rounded text-[10px] font-mono text-foreground px-1.5 py-0.5 outline-none"
              >
                <option value={1}>1h</option>
                <option value={6}>6h</option>
                <option value={12}>12h</option>
                <option value={24}>24h</option>
                <option value={48}>48h</option>
                <option value={168}>7d</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
