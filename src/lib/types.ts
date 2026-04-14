export interface TrackedWallet {
  address: string;
  label: string;
  addedAt: number;
}

export interface WalletBalance {
  address: string;
  solBalance: number;
  totalUsdValue: number;
  tokens: TokenBalance[];
  fetchedAt: number;
}

export interface TokenBalance {
  mint: string;
  name: string;
  symbol: string;
  amount: number;
  usdValue: number;
  decimals: number;
}

export interface ActivityEntry {
  id: string;
  walletAddress: string;
  walletLabel: string;
  action: 'BUY' | 'SELL';
  tokenMint: string;
  tokenName: string;
  tokenSymbol: string;
  amountUsd: number;
  tokenAmount: number;
  timestamp: number;
  signature: string;
  convictionPercent: number;
}

export interface ConvergenceAlert {
  id: string;
  tokenMint: string;
  tokenName: string;
  tokenSymbol: string;
  wallets: ConvergenceWalletEntry[];
  totalUsdBought: number;
  avgConviction: number;
  detectedAt: number;
  isNew: boolean;
}

export interface ConvergenceWalletEntry {
  address: string;
  label: string;
  amountUsd: number;
  conviction: number;
  timestamp: number;
}

export type TimeframeFilter = '1h' | '6h' | '24h' | '7d';

export interface FeedFilters {
  timeframe: TimeframeFilter;
  minBuyUsd: number;
}

export interface AppSettings {
  apiKey: string;
  convergenceWindowHours: number;
  audioEnabled: boolean;
}

export type ConnectionStatus = 'connected' | 'disconnected' | 'connecting';