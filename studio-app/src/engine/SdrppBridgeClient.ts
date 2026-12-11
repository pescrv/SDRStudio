import type { DemodMode } from '@/rf/types';
import type { BridgeStatus, FftFrame } from './types';

export interface BridgeRemoteState {
  running: boolean;
  centerFreq: number;
  sampleRate: number;
  viewBandwidth: number;
  viewOffset: number;
  fftMin: number;
  fftMax: number;
  selectedVfo: string;
  sources: string[];
  vfos: Array<{
    name: string;
    offset: number;
    bandwidth: number;
    reference: number;
  }>;
  radio: {
    available: boolean;
    instance?: string;
    mode?: DemodMode;
    bandwidth?: number;
    squelchLevel?: number;
  };
  decoders?: Array<{
    instance: string;
    module: string;
    enabled: boolean;
  }>;
}

interface PendingRpc {
  resolve: (value: BridgeRemoteState) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function parseSfftPacket(buffer: ArrayBuffer): FftFrame | null {
  if (buffer.byteLength < 32) return null;
  const view = new DataView(buffer);
  const magic =
    String.fromCharCode(view.getUint8(0)) +
    String.fromCharCode(view.getUint8(1)) +
    String.fromCharCode(view.getUint8(2)) +
    String.fromCharCode(view.getUint8(3));
  if (magic !== 'SFFT') return null;

  const binCount = view.getUint32(4, true);
  if (binCount === 0 || buffer.byteLength < 32 + binCount * 4) return null;

  const centerFreqHz = view.getFloat64(8, true);
  const sampleRateHz = view.getFloat64(16, true);
  const minDb = view.getFloat32(24, true);
  const maxDb = view.getFloat32(28, true);

  const bins = new Float32Array(binCount);
  for (let i = 0; i < binCount; i++) {
    bins[i] = view.getFloat32(32 + i * 4, true);
  }

  return {
    timestampMs: Date.now(),
    centerFreqHz,
    sampleRateHz,
    minDb,
    maxDb,
    bins,
  };
}

export class SdrppBridgeClient {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private pending = new Map<number, PendingRpc>();

  private onStatus: (status: BridgeStatus, error: string | null) => void;
  private onFft: (frame: FftFrame) => void;
  private onState: (state: BridgeRemoteState) => void;

  constructor(callbacks: {
    onStatus: (status: BridgeStatus, error: string | null) => void;
    onFft: (frame: FftFrame) => void;
    onState: (state: BridgeRemoteState) => void;
  }) {
    this.onStatus = callbacks.onStatus;
    this.onFft = callbacks.onFft;
    this.onState = callbacks.onState;
  }

  connect(url: string): void {
    this.disconnect();
    this.onStatus('connecting', null);

    try {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';

      ws.onopen = () => {
        this.onStatus('connected', null);
        void this.call('engine.getState').then((st) => this.onState(st)).catch(() => {});
      };

      ws.onmessage = (evt) => {
        if (evt.data instanceof ArrayBuffer) {
          const frame = parseSfftPacket(evt.data);
          if (frame) this.onFft(frame);
          return;
        }
        if (typeof evt.data === 'string') {
          try {
            const msg = JSON.parse(evt.data) as {
              id?: number | null;
              ok?: boolean;
              result?: BridgeRemoteState;
              error?: string;
            };
            if (typeof msg.id === 'number') {
              const p = this.pending.get(msg.id);
              if (p) {
                clearTimeout(p.timer);
                this.pending.delete(msg.id);
                if (msg.ok && msg.result) {
                  p.resolve(msg.result);
                } else {
                  p.reject(new Error(msg.error ?? 'Error RPC en studio_bridge'));
                }
              }
            }
          } catch {
            // ignore malformed JSON frames
          }
        }
      };

      ws.onerror = () => {
        this.onStatus('error', `No se pudo conectar con studio_bridge en ${url}`);
      };

      ws.onclose = () => {
        this.clearPending(new Error('Conexión WebSocket cerrada'));
        this.onStatus('disconnected', null);
      };

      this.ws = ws;
    } catch (err) {
      this.onStatus('error', err instanceof Error ? err.message : 'Error WebSocket');
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.clearPending(new Error('Bridge desconectado'));
    this.onStatus('disconnected', null);
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  call(method: string, params: Record<string, unknown> = {}): Promise<BridgeRemoteState> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Bridge no conectado'));
    }

    const id = this.reqId++;
    return new Promise<BridgeRemoteState>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout RPC en ${method}`));
      }, 3000);

      this.pending.set(id, { resolve, reject, timer });
      this.ws!.send(JSON.stringify({ id, method, params }));
    });
  }

  private clearPending(err: Error): void {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }
}
