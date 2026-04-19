import { useEffect, useRef, useCallback } from 'react';
import { WsEvent } from '../types';

type EventHandler = (event: WsEvent) => void;

const WS_URL = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;
const RECONNECT_DELAY_MS = 2000;

export function useWebSocket(onEvent: EventHandler): void {
  const wsRef = useRef<WebSocket | null>(null);
  const handlerRef = useRef<EventHandler>(onEvent);
  handlerRef.current = onEvent;

  const connect = useCallback(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as WsEvent;
        handlerRef.current(event);
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      // Auto-reconnect after delay
      setTimeout(connect, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => {
      ws.close();
    };

    return ws;
  }, []);

  useEffect(() => {
    const ws = connect();
    return () => {
      ws.close();
    };
  }, [connect]);
}
