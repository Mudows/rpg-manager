import type { WsClientMessage, WsServerMessage } from '../types';

type Listener = (msg: WsServerMessage) => void;
type StatusListener = (status: 'connecting' | 'connected' | 'disconnected') => void;

export class LocalWsClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private reconnectTimer: number | null = null;
  private manualClose = false;
  private currentUrl = '';
  public status: 'connecting' | 'connected' | 'disconnected' = 'disconnected';

  private setStatus(s: 'connecting' | 'connected' | 'disconnected') {
    this.status = s;
    for (const fn of this.statusListeners) fn(s);
  }

  public getDefaultWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public connect(customUrl?: string) {
    this.manualClose = false;
    this.currentUrl = customUrl || this.getDefaultWsUrl();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus('connecting');
    try {
      const ws = new WebSocket(this.currentUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.setStatus('connected');
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as WsServerMessage;
          for (const fn of this.listeners) fn(parsed);
        } catch {
          // ignore malformed
        }
      };

      ws.onclose = () => {
        this.setStatus('disconnected');
        this.ws = null;
        if (!this.manualClose) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose will trigger reconnect
      };
    } catch {
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) {
        this.connect(this.currentUrl);
      }
    }, 2500);
  }

  public disconnect() {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  public send(msg: WsClientMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  public onMessage(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public onStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }
}

export const wsClient = new LocalWsClient();
