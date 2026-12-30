import type { WSEvent } from '../types';

const WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) || 'ws://localhost:8001/ws';

type Listener = (event: WSEvent) => void;

export class ChatSocket {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private manuallyClosed = false;

  connect(token: string) {
    this.token = token;
    this.manuallyClosed = false;
    this.openSocket();
  }

  private openSocket() {
    if (!this.token || this.manuallyClosed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const url = `${WS_URL}?token=${encodeURIComponent(this.token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.emit({ type: 'ws:connected' });
    };

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as WSEvent;
        this.emit(data);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.emit({ type: 'ws:disconnected' });
      if (!this.manuallyClosed && this.token) {
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempt), 15000);
        this.reconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  disconnect() {
    this.manuallyClosed = true;
    this.token = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  send(payload: WSEvent) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: WSEvent) {
    this.listeners.forEach((fn) => fn(event));
  }
}

export const chatSocket = new ChatSocket();
