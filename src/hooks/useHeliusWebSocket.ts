import { useEffect, useRef, useCallback, useState } from 'react';
import { HELIUS_WS_BASE } from '@/lib/constants';
import type { ConnectionStatus } from '@/lib/types';

interface UseHeliusWebSocketOptions {
  apiKey: string;
  walletAddresses: string[];
  onTransaction: (signature: string, mentionedAddress: string) => void;
}

export function useHeliusWebSocket({
  apiKey,
  walletAddresses,
  onTransaction,
}: UseHeliusWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const subscriptionIdsRef = useRef<Map<string, number>>(new Map());
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const reconnectAttemptsRef = useRef(0);
  const onTransactionRef = useRef(onTransaction);
  const walletAddressesRef = useRef(walletAddresses);
  const apiKeyRef = useRef(apiKey);
  const rpcIdRef = useRef(1);

  const [status, setStatus] = useState<ConnectionStatus>('disconnected');

  onTransactionRef.current = onTransaction;
  walletAddressesRef.current = walletAddresses;
  apiKeyRef.current = apiKey;

  const getNextId = useCallback(() => rpcIdRef.current++, []);

  const subscribeToWallet = useCallback(
    (ws: WebSocket, address: string) => {
      const id = getNextId();
      const msg = {
        jsonrpc: '2.0',
        id,
        method: 'logsSubscribe',
        params: [
          { mentions: [address] },
          { commitment: 'confirmed' },
        ],
      };
      ws.send(JSON.stringify(msg));
      // Store pending subscription ID mapping
      subscriptionIdsRef.current.set(`pending-${id}`, -1);
      // We'll update the actual subscription ID when we get the response
      return id;
    },
    [getNextId]
  );

  const unsubscribeFromWallet = useCallback(
    (ws: WebSocket, address: string) => {
      const subId = subscriptionIdsRef.current.get(address);
      if (subId !== undefined && subId > 0) {
        const id = getNextId();
        ws.send(
          JSON.stringify({
            jsonrpc: '2.0',
            id,
            method: 'logsUnsubscribe',
            params: [subId],
          })
        );
        subscriptionIdsRef.current.delete(address);
      }
    },
    [getNextId]
  );

  const connect = useCallback(() => {
    if (!apiKeyRef.current) {
      setStatus('disconnected');
      return;
    }

    // Close existing
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setStatus('connecting');
    const url = `${HELIUS_WS_BASE}/?api-key=${apiKeyRef.current}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    // Track which rpc IDs map to which addresses
    const pendingSubscriptions = new Map<number, string>();

    ws.onopen = () => {
      setStatus('connected');
      reconnectAttemptsRef.current = 0;
      subscriptionIdsRef.current.clear();

      // Subscribe to all current wallets
      walletAddressesRef.current.forEach((addr) => {
        const rpcId = getNextId();
        pendingSubscriptions.set(rpcId, addr);
        ws.send(
          JSON.stringify({
            jsonrpc: '2.0',
            id: rpcId,
            method: 'logsSubscribe',
            params: [
              { mentions: [addr] },
              { commitment: 'confirmed' },
            ],
          })
        );
      });
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Handle subscription confirmations
        if (data.id && data.result !== undefined) {
          const addr = pendingSubscriptions.get(data.id);
          if (addr) {
            subscriptionIdsRef.current.set(addr, data.result);
            pendingSubscriptions.delete(data.id);
          }
          return;
        }

        // Handle log notifications
        if (data.method === 'logsNotification') {
          const signature = data.params?.result?.value?.signature;
          if (signature) {
            // Determine which tracked wallet was mentioned
            const logs = data.params?.result?.value?.logs ?? [];
            const allText = logs.join(' ') + ' ' + signature;

            // Check which tracked wallet this relates to
            for (const addr of walletAddressesRef.current) {
              // The subscription was for mentions of this address
              const subId = subscriptionIdsRef.current.get(addr);
              if (subId === data.params?.subscription) {
                onTransactionRef.current(signature, addr);
                break;
              }
            }
          }
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.onerror = () => {
      // Will trigger onclose
    };

    ws.onclose = () => {
      setStatus('disconnected');
      wsRef.current = null;
      subscriptionIdsRef.current.clear();

      // Exponential backoff reconnect
      const attempts = reconnectAttemptsRef.current;
      const delay = Math.min(1000 * Math.pow(2, attempts), 30000);
      reconnectAttemptsRef.current = attempts + 1;

      reconnectTimeoutRef.current = setTimeout(() => {
        if (apiKeyRef.current && walletAddressesRef.current.length > 0) {
          connect();
        }
      }, delay);
    };
  }, [getNextId]);

  // Connect when API key or wallet list changes
  useEffect(() => {
    if (apiKey && walletAddresses.length > 0) {
      connect();
    } else {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setStatus('disconnected');
    }

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [apiKey, walletAddresses.join(','), connect]);

  // Update subscriptions when wallet list changes without dropping connection
  const addWalletSubscription = useCallback(
    (address: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        subscribeToWallet(wsRef.current, address);
      }
    },
    [subscribeToWallet]
  );

  const removeWalletSubscription = useCallback(
    (address: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        unsubscribeFromWallet(wsRef.current, address);
      }
    },
    [unsubscribeFromWallet]
  );

  return {
    status,
    addWalletSubscription,
    removeWalletSubscription,
    reconnect: connect,
  };
}