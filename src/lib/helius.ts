import { HELIUS_REST_BASE, HELIUS_RPC_BASE, SOL_MINT } from './constants';
import type { WalletBalance, TokenBalance, ActivityEntry } from './types';

// ---- REST: Fetch wallet balances ----
export async function fetchWalletBalances(
  address: string,
  apiKey: string
): Promise<WalletBalance> {
  const url = `${HELIUS_REST_BASE}/v0/addresses/${address}/balances?api-key=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Balance fetch failed: ${res.status}`);
  const data = await res.json();

  const solBalance = (data.nativeBalance ?? 0) / 1e9;
  const tokens: TokenBalance[] = (data.tokens ?? []).map((t: any) => ({
    mint: t.mint,
    name: t.tokenName ?? 'Unknown',
    symbol: t.symbol ?? '???',
    amount: t.amount / Math.pow(10, t.decimals ?? 0),
    usdValue: t.usdValue ?? 0,
    decimals: t.decimals ?? 0,
  }));

  // Estimate SOL USD (use a rough estimate or fetch from token prices)
  const solUsd = await fetchSolPrice(apiKey);
  const solUsdValue = solBalance * solUsd;
  const totalUsdValue = solUsdValue + tokens.reduce((sum, t) => sum + t.usdValue, 0);

  return {
    address,
    solBalance,
    totalUsdValue,
    tokens,
    fetchedAt: Date.now(),
  };
}

// ---- REST: Fetch SOL price ----
let cachedSolPrice = 150;
let solPriceFetchedAt = 0;

export async function fetchSolPrice(apiKey: string): Promise<number> {
  if (Date.now() - solPriceFetchedAt < 60_000) return cachedSolPrice;
  try {
    const url = `${HELIUS_REST_BASE}/v0/token-metadata?api-key=${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mintAccounts: [SOL_MINT],
        includeOffChain: true,
        disableCache: false,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.[0]?.offChainMetadata?.metadata?.price) {
        cachedSolPrice = data[0].offChainMetadata.metadata.price;
        solPriceFetchedAt = Date.now();
      }
    }
  } catch {
    // Use cached value
  }
  return cachedSolPrice;
}

// ---- REST: Fetch recent transactions (enhanced/parsed) ----
export async function fetchRecentTransactions(
  address: string,
  apiKey: string,
  limit = 20
): Promise<any[]> {
  const url = `${HELIUS_REST_BASE}/v0/addresses/${address}/transactions?api-key=${apiKey}&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`TX fetch failed: ${res.status}`);
  return res.json();
}

// ---- REST: Fetch single parsed transaction ----
export async function fetchParsedTransaction(
  signature: string,
  apiKey: string
): Promise<any> {
  const url = `${HELIUS_REST_BASE}/v0/transactions/?api-key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transactions: [signature] }),
  });
  if (!res.ok) throw new Error(`Parsed TX fetch failed: ${res.status}`);
  const data = await res.json();
  return data?.[0] ?? null;
}

// ---- Parse Helius enhanced transaction into ActivityEntry ----
export function parseTransaction(
  tx: any,
  walletAddress: string,
  walletLabel: string,
  portfolioUsd: number
): ActivityEntry | null {
  if (!tx) return null;

  const sig = tx.signature ?? tx.txHash ?? '';
  const timestamp = (tx.timestamp ?? Math.floor(Date.now() / 1000)) * 1000;
  const type = tx.type ?? '';
  const desc = tx.description ?? '';

  // Try to extract swap info from tokenTransfers and accountData
  const tokenTransfers: any[] = tx.tokenTransfers ?? [];
  const swapEvent = tx.events?.swap ?? null;

  // Net SOL balance change for the wallet (from accountData — always present, covers
  // native transfers, wSOL unwraps, Pump.fun payouts, etc.)
  const accountChanges: any[] = tx.accountData ?? [];
  const walletAccount = accountChanges.find((a: any) => a.account === walletAddress);
  const nativeBalanceChange: number = Number(walletAccount?.nativeBalanceChange ?? 0);

  // Look for SWAP type transactions
  if (type === 'SWAP' || type === 'TOKEN_MINT' || tokenTransfers.length > 0) {
    // Find tokens sent FROM and TO the wallet
    const sent = tokenTransfers.filter(
      (t: any) => t.fromUserAccount === walletAddress
    );
    const received = tokenTransfers.filter(
      (t: any) => t.toUserAccount === walletAddress
    );

    // BUY: wallet received a non-SOL/USDC token
    const stablecoins = [SOL_MINT, 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'];

    // Find the interesting token (not SOL/USDC/USDT)
    const receivedInteresting = received.filter(
      (t: any) => !stablecoins.includes(t.mint)
    );
    const sentInteresting = sent.filter(
      (t: any) => !stablecoins.includes(t.mint)
    );

    if (receivedInteresting.length > 0) {
      const token = receivedInteresting[0];
      const amountRaw = token.tokenAmount ?? 0;
      // Estimate USD from what was sent: stablecoins/wSOL token transfers + net SOL spent
      const usdFromTokens = sent.reduce((s: number, t: any) => {
        if (isStable(t.mint)) return s + (t.tokenAmount ?? 0);
        if (t.mint === SOL_MINT) return s + (t.tokenAmount ?? 0) * cachedSolPrice;
        return s;
      }, 0);
      // Wallet's SOL balance decreased → spent SOL (negative change = SOL sent)
      const solSpentUsd = nativeBalanceChange < 0 ? Math.abs(nativeBalanceChange) / 1e9 * cachedSolPrice : 0;
      const usdSent = usdFromTokens > 0 ? usdFromTokens : solSpentUsd;

      const amountUsd = usdSent > 0 ? usdSent : usdFromSwapEvent(swapEvent, 'input');
      const conviction = portfolioUsd > 0 ? (amountUsd / portfolioUsd) * 100 : 0;

      return {
        id: `${sig}-buy`,
        walletAddress,
        walletLabel,
        action: 'BUY',
        tokenMint: token.mint ?? '',
        tokenName: token.tokenName ?? extractTokenName(desc) ?? 'Unknown',
        tokenSymbol: token.tokenSymbol ?? extractTokenSymbol(desc) ?? '???',
        amountUsd: Math.abs(amountUsd),
        tokenAmount: amountRaw,
        timestamp,
        signature: sig,
        convictionPercent: Math.min(conviction, 100),
      };
    }

    if (sentInteresting.length > 0) {
      const token = sentInteresting[0];
      const amountRaw = token.tokenAmount ?? 0;
      // Estimate USD from what was received: stablecoins/wSOL token transfers + net SOL received
      const usdFromTokens = received.reduce((s: number, t: any) => {
        if (isStable(t.mint)) return s + (t.tokenAmount ?? 0);
        if (t.mint === SOL_MINT) return s + (t.tokenAmount ?? 0) * cachedSolPrice;
        return s;
      }, 0);
      // Wallet's SOL balance increased → received SOL (positive change = SOL received)
      const solReceivedUsd = nativeBalanceChange > 0 ? nativeBalanceChange / 1e9 * cachedSolPrice : 0;
      const usdReceived = usdFromTokens > 0 ? usdFromTokens : solReceivedUsd;

      const amountUsd = usdReceived > 0 ? usdReceived : usdFromSwapEvent(swapEvent, 'output');
      const conviction = portfolioUsd > 0 ? (amountUsd / portfolioUsd) * 100 : 0;

      return {
        id: `${sig}-sell`,
        walletAddress,
        walletLabel,
        action: 'SELL',
        tokenMint: token.mint ?? '',
        tokenName: token.tokenName ?? extractTokenName(desc) ?? 'Unknown',
        tokenSymbol: token.tokenSymbol ?? extractTokenSymbol(desc) ?? '???',
        amountUsd: Math.abs(amountUsd),
        tokenAmount: amountRaw,
        timestamp,
        signature: sig,
        convictionPercent: Math.min(conviction, 100),
      };
    }
  }

  return null;
}

// ---- Token metadata cache + fetcher ----
const tokenMetaCache = new Map<string, { name: string; symbol: string }>();

export async function fetchTokenMeta(
  mint: string,
  apiKey: string
): Promise<{ name: string; symbol: string }> {
  const cached = tokenMetaCache.get(mint);
  if (cached) return cached;

  try {
    const url = `${HELIUS_RPC_BASE}/?api-key=${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getAsset',
        params: { id: mint },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const content = data?.result?.content;
      const meta = content?.metadata;
      const name = meta?.name || content?.json_uri?.split('/').pop() || 'Unknown';
      const symbol = meta?.symbol || '???';
      const entry = { name, symbol };
      tokenMetaCache.set(mint, entry);
      return entry;
    }
  } catch {
    // fall through
  }
  return { name: 'Unknown', symbol: '???' };
}

// Extract USD value from Helius swap event for the "payment" side of a trade
function usdFromSwapEvent(
  swapEvent: any,
  side: 'input' | 'output'
): number {
  if (!swapEvent) return 0;

  let usd = 0;

  // Check native SOL (lamports)
  const nativeField = side === 'input' ? swapEvent.nativeInput : swapEvent.nativeOutput;
  if (nativeField?.amount) {
    usd += (Number(nativeField.amount) / 1e9) * cachedSolPrice;
  }

  // Check token inputs/outputs
  const tokenField: any[] = side === 'input' ? (swapEvent.tokenInputs ?? []) : (swapEvent.tokenOutputs ?? []);
  for (const t of tokenField) {
    const mint = t.mint ?? t.rawTokenAmount?.mint ?? '';
    const raw = Number(t.rawTokenAmount?.tokenAmount ?? 0);
    const decimals = Number(t.rawTokenAmount?.decimals ?? 0);
    const amount = decimals > 0 ? raw / Math.pow(10, decimals) : raw;

    if (isStable(mint)) {
      usd += amount;
    } else if (mint === SOL_MINT) {
      usd += amount * cachedSolPrice;
    }
  }

  return usd;
}

function isStable(mint: string): boolean {
  return [
    'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  ].includes(mint);
}

function extractTokenName(desc: string): string | null {
  const match = desc?.match(/swapped .+ for .+ (\w+)/i);
  return match?.[1] ?? null;
}

function extractTokenSymbol(desc: string): string | null {
  const match = desc?.match(/\$(\w+)/);
  return match?.[1] ?? null;
}

// ---- RPC: Get transaction signature for parsing ----
export async function fetchTransactionSignature(
  signature: string,
  apiKey: string
): Promise<any> {
  const url = `${HELIUS_RPC_BASE}/?api-key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }],
    }),
  });
  if (!res.ok) throw new Error(`RPC fetch failed: ${res.status}`);
  const data = await res.json();
  return data?.result ?? null;
}