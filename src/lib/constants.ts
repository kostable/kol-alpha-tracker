export const HELIUS_REST_BASE = 'https://api.helius.xyz';
export const HELIUS_RPC_BASE = 'https://mainnet.helius-rpc.com';
export const HELIUS_WS_BASE = 'wss://mainnet.helius-rpc.com';

export const BALANCE_CACHE_MS = 5 * 60 * 1000; // 5 minutes
export const BALANCE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export const DEFAULT_CONVERGENCE_WINDOW_HOURS = 24;
export const DEFAULT_MIN_BUY_USD = 0;

export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

export const STORAGE_KEYS = {
  WATCHLIST: 'kol-tracker-watchlist',
  API_KEY: 'kol-tracker-api-key',
  SETTINGS: 'kol-tracker-settings',
  BALANCES: 'kol-tracker-balances',
} as const;

export const TIMEFRAME_MS: Record<string, number> = {
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export const BIRDEYE_BASE = 'https://birdeye.so/token';
export const DEXSCREENER_BASE = 'https://dexscreener.com/solana';