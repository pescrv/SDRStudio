import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Flame,
  History,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ColormapId, FftFrame, StudioState, VfoState } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import type { ResolvedBand } from '@/rf/types';

interface SpectrumWaterfallProps {
  state: StudioState;
  latestFrame: FftFrame | null;
  seedFrames?: FftFrame[];
  compact?: boolean;
  canUseReplay?: boolean;
  activeBands: ResolvedBand[];
  onTuneVfo: (vfoId: string, freqHz: number) => void;
  onSetVfoBandwidth: (vfoId: string, bwHz: number) => void;
  onSelectVfo: (vfoId: string) => void;
  onSelectBand: (band: ResolvedBand) => void;
  onSetViewSpan: (viewBandwidthHz: number, viewOffsetHz: number) => void;
  onSetColormap: (cmap: ColormapId) => void;
  onTogglePhosphor: () => void;
  onTogglePeakHold: () => void;
  onSetFftRange: (minDb: number, maxDb: number) => void;
  onToggleReplayView?: () => void;
}

const WF_WIDTH = 1024;
const WF_ROWS = 260;

function buildColormapLut(cmap: ColormapId): Uint8Array {
  const lut = new Uint8Array(256 * 4);
  const stops: Record<ColormapId, Array<[number, number, number, number]>> = {
    inferno: [
      [0.0, 7, 8, 13],
      [0.25, 38, 18, 86],
      [0.5, 160, 38, 96],
      [0.75, 240, 128, 34],
      [0.92, 252, 222, 94],
      [1.0, 255, 255, 238],
    ],
    phosphor: [
      [0.0, 7, 9, 14],
      [0.3, 12, 54, 96],
      [0.6, 24, 148, 214],
      [0.85, 108, 232, 250],
      [1.0, 240, 252, 255],
    ],
    viridis: [
      [0.0, 11, 10, 36],
      [0.3, 56, 82, 136],
      [0.6, 33, 144, 140],
      [0.85, 94, 200, 98],
      [1.0, 252, 230, 38],
    ],
    classic: [
      [0.0, 4, 6, 22],
      [0.35, 10, 62, 188],
      [0.65, 16, 200, 215],
      [0.85, 242, 214, 42],
      [1.0, 255, 56, 34],
    ],
  };

  const s = stops[cmap];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let a = s[0];
    let b = s[s.length - 1];
    for (let j = 0; j < s.length - 1; j++) {
      if (t >= s[j][0] && t <= s[j + 1][0]) {
        a = s[j];
        b = s[j + 1];
        break;
      }
    }
    const span = Math.max(1e-6, b[0] - a[0]);
    const k = Math.max(0, Math.min(1, (t - a[0]) / span));
    lut[i * 4 + 0] = Math.round(a[1] + (b[1] - a[1]) * k);
    lut[i * 4 + 1] = Math.round(a[2] + (b[2] - a[2]) * k);
    lut[i * 4 + 2] = Math.round(a[3] + (b[3] - a[3]) * k);
    lut[i * 4 + 3] = 255;
  }
  return lut;
}

interface WebGlWaterfallRenderer {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  dataTex: WebGLTexture;
  lutTex: WebGLTexture;
  vao: WebGLVertexArrayObject;
  headLoc: WebGLUniformLocation | null;
  cropLoc: WebGLUniformLocation | null;
}

function initWebGlWaterfall(canvas: HTMLCanvasElement, cmap: ColormapId): WebGlWaterfallRenderer | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;

  const vsSrc = `#version 300 es
    in vec2 aPos;
    out vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`;

  const fsSrc = `#version 300 es
    precision mediump float;
    uniform sampler2D uData;
    uniform sampler2D uLut;
    uniform float uHead;
    uniform vec2 uCrop;
    in vec2 vUv;
    out vec4 fragColor;
    void main() {
      float x = mix(uCrop.x, uCrop.y, vUv.x);
      float rowFromTop = 1.0 - vUv.y;
      float y = fract(uHead - rowFromTop + 1.0);
      float v = texture(uData, vec2(x, y)).r;
      fragColor = texture(uLut, vec2(v, 0.5));
    }`;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  if (!vao || !vbo) return null;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const dataTex = gl.createTexture();
  const lutTex = gl.createTexture();
  if (!dataTex || !lutTex) return null;

  gl.bindTexture(gl.TEXTURE_2D, dataTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, WF_WIDTH, WF_ROWS, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(WF_WIDTH * WF_ROWS));

  gl.bindTexture(gl.TEXTURE_2D, lutTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildColormapLut(cmap));

  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'uData'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'uLut'), 1);

  return {
    gl,
    program,
    dataTex,
    lutTex,
    vao,
    headLoc: gl.getUniformLocation(program, 'uHead'),
    cropLoc: gl.getUniformLocation(program, 'uCrop'),
  };
}

export const SpectrumWaterfall: React.FC<SpectrumWaterfallProps> = ({
  state,
  latestFrame,
  seedFrames,
  compact = false,
  canUseReplay = true,
  activeBands,
  onTuneVfo,
  onSetVfoBandwidth,
  onSelectVfo,
  onSelectBand,
  onSetViewSpan,
  onSetColormap,
  onTogglePhosphor,
  onTogglePeakHold,
  onSetFftRange,
  onToggleReplayView,
}) => {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const fftCanvasRef = useRef<HTMLCanvasElement>(null);
  const wfCanvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGlWaterfallRenderer | null>(null);

  const wfHeadRowRef = useRef(0);
  const rowScratchRef = useRef(new Uint8Array(WF_WIDTH));
  const peakHoldRef = useRef<Float32Array | null>(null);
  const phosphorRef = useRef<Float32Array | null>(null);
  const historyRef = useRef<FftFrame[]>([]);

  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [showReplay, setShowReplay] = useState(false);
  const [hoverFreqHz, setHoverFreqHz] = useState<number | null>(null);
  const [hoverDb, setHoverDb] = useState<number | null>(null);
  const [rendererKind, setRendererKind] = useState<'GPU' | '2D'>('GPU');

  const dragRef = useRef<{
    kind: 'move-vfo' | 'resize-left' | 'resize-right' | 'pan-view' | null;
    vfoId: string;
    startX: number;
    origOffsetHz: number;
    origBwHz: number;
    origViewOffsetHz: number;
  }>({ kind: null, vfoId: '', startX: 0, origOffsetHz: 0, origBwHz: 0, origViewOffsetHz: 0 });

  const viewLowHz = state.centerFreqHz + state.viewOffsetHz - state.viewBandwidthHz / 2;
  const viewHighHz = state.centerFreqHz + state.viewOffsetHz + state.viewBandwidthHz / 2;

  // Visible bands packed into 2 non-overlapping lanes inside current view span
  const packedBands = useMemo(() => {
    const overlapping = activeBands.filter((b) => b.endHz >= viewLowHz && b.startHz <= viewHighHz);
    const sorted = [...overlapping].sort((a, b) => {
      const spanDiff = a.endHz - a.startHz - (b.endHz - b.startHz);
      if (spanDiff !== 0) return spanDiff;
      return a.packKind === 'theme' ? -1 : 1;
    });

    const lanes: Array<Array<{ start: number; end: number }>> = [[], []];
    const result: Array<{ band: ResolvedBand; leftPct: number; widthPct: number; lane: number }> = [];

    for (const band of sorted) {
      const leftPct = Math.max(0, ((band.startHz - viewLowHz) / state.viewBandwidthHz) * 100);
      const rawRightPct = Math.min(100, ((band.endHz - viewLowHz) / state.viewBandwidthHz) * 100);
      const widthPct = Math.max(5.5, rawRightPct - leftPct);
      const visualEnd = Math.min(100, leftPct + widthPct);

      let chosenLane = -1;
      for (let l = 0; l < 2; l++) {
        const collides = lanes[l].some((seg) => !(visualEnd <= seg.start + 0.4 || leftPct >= seg.end - 0.4));
        if (!collides) {
          chosenLane = l;
          break;
        }
      }

      if (chosenLane >= 0) {
        lanes[chosenLane].push({ start: leftPct, end: visualEnd });
        result.push({ band, leftPct, widthPct, lane: chosenLane });
      }
    }
    return result;
  }, [activeBands, state.viewBandwidthHz, viewHighHz, viewLowHz]);

  useEffect(() => {
    const canvas = wfCanvasRef.current;
    if (!canvas) return;
    const renderer = initWebGlWaterfall(canvas, state.colormap);
    if (renderer) {
      glRef.current = renderer;
      setRendererKind('GPU');
    } else {
      setRendererKind('2D');
    }
    return () => {
      glRef.current = null;
    };
  }, []);

  useEffect(() => {
    const renderer = glRef.current;
    if (!renderer) return;
    const { gl, lutTex } = renderer;
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildColormapLut(state.colormap));
  }, [state.colormap]);

  useEffect(() => {
    if (!seedFrames || seedFrames.length === 0) return;

    const padded: FftFrame[] = [];
    for (let r = 0; r < WF_ROWS; r++) {
      padded.push(seedFrames[r % seedFrames.length]);
    }
    historyRef.current = padded;

    const spanDb = Math.max(10, state.fftMaxDb - state.fftMinDb);
    const fullTex = new Uint8Array(WF_WIDTH * WF_ROWS);
    for (let r = 0; r < WF_ROWS; r++) {
      const bins = padded[r].bins;
      const rowOff = r * WF_WIDTH;
      for (let x = 0; x < WF_WIDTH; x++) {
        const idx = Math.floor((x / WF_WIDTH) * bins.length);
        const norm = (bins[idx] - state.fftMinDb) / spanDb;
        fullTex[rowOff + x] = Math.max(0, Math.min(255, Math.round(norm * 255)));
      }
    }

    const renderer = glRef.current;
    const canvas = wfCanvasRef.current;
    if (renderer && canvas) {
      const { gl, dataTex } = renderer;
      gl.bindTexture(gl.TEXTURE_2D, dataTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, WF_WIDTH, WF_ROWS, 0, gl.RED, gl.UNSIGNED_BYTE, fullTex);
      wfHeadRowRef.current = 0;
    } else if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
          canvas.width = Math.max(320, canvas.clientWidth);
          canvas.height = Math.max(120, canvas.clientHeight);
        }
        const lut = buildColormapLut(state.colormap);
        const img = ctx.createImageData(canvas.width, canvas.height);
        for (let y = 0; y < canvas.height; y++) {
          const srcRow = Math.floor((y / canvas.height) * WF_ROWS) * WF_WIDTH;
          for (let x = 0; x < canvas.width; x++) {
            const val = fullTex[srcRow + Math.floor((x / canvas.width) * WF_WIDTH)];
            const p = (y * canvas.width + x) * 4;
            img.data[p + 0] = lut[val * 4 + 0];
            img.data[p + 1] = lut[val * 4 + 1];
            img.data[p + 2] = lut[val * 4 + 2];
            img.data[p + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
    }
  }, [seedFrames]);

  useEffect(() => {
    if (!latestFrame) return;

    if (replayIndex === null) {
      historyRef.current.push(latestFrame);
      if (historyRef.current.length > WF_ROWS) {
        historyRef.current.shift();
      }
    }

    const rowBytes = rowScratchRef.current;
    const src = latestFrame.bins;
    const spanDb = Math.max(10, state.fftMaxDb - state.fftMinDb);
    for (let x = 0; x < WF_WIDTH; x++) {
      const idx = Math.floor((x / WF_WIDTH) * src.length);
      const norm = (src[idx] - state.fftMinDb) / spanDb;
      rowBytes[x] = Math.max(0, Math.min(255, Math.round(norm * 255)));
    }

    const renderer = glRef.current;
    const canvas = wfCanvasRef.current;
    if (renderer && canvas) {
      const { gl, program, dataTex, lutTex, vao, headLoc, cropLoc } = renderer;
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = Math.max(320, canvas.clientWidth);
        canvas.height = Math.max(120, canvas.clientHeight);
      }

      const row = wfHeadRowRef.current;
      gl.bindTexture(gl.TEXTURE_2D, dataTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, WF_WIDTH, 1, gl.RED, gl.UNSIGNED_BYTE, rowBytes);
      wfHeadRowRef.current = (row + 1) % WF_ROWS;

      const srHalf = Math.max(1, latestFrame.sampleRateHz / 2);
      const cropMin = Math.max(0, Math.min(0.99, (viewLowHz - (latestFrame.centerFreqHz - srHalf)) / latestFrame.sampleRateHz));
      const cropMax = Math.max(cropMin + 0.01, Math.min(1, (viewHighHz - (latestFrame.centerFreqHz - srHalf)) / latestFrame.sampleRateHz));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dataTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lutTex);
      gl.uniform1f(headLoc, wfHeadRowRef.current / WF_ROWS);
      gl.uniform2f(cropLoc, cropMin, cropMax);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
          canvas.width = Math.max(320, canvas.clientWidth);
          canvas.height = Math.max(120, canvas.clientHeight);
        }
        ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height - 1, 0, 1, canvas.width, canvas.height - 1);
        const lut = buildColormapLut(state.colormap);
        const img = ctx.createImageData(canvas.width, 1);
        for (let x = 0; x < canvas.width; x++) {
          const val = rowBytes[Math.floor((x / canvas.width) * WF_WIDTH)];
          img.data[x * 4 + 0] = lut[val * 4 + 0];
          img.data[x * 4 + 1] = lut[val * 4 + 1];
          img.data[x * 4 + 2] = lut[val * 4 + 2];
          img.data[x * 4 + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      }
    }
  }, [latestFrame, replayIndex, state.colormap, state.fftMaxDb, state.fftMinDb, viewHighHz, viewLowHz]);

  useEffect(() => {
    const canvas = fftCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(320, canvas.clientWidth);
    const h = Math.max(120, canvas.clientHeight);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#111315';
    ctx.fillRect(0, 0, w, h);

    const spanDb = Math.max(10, state.fftMaxDb - state.fftMinDb);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.fillStyle = 'rgba(150, 156, 168, 0.72)';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.lineWidth = 1;

    for (let db = Math.ceil(state.fftMinDb / 20) * 20; db <= state.fftMaxDb; db += 20) {
      const y = h - ((db - state.fftMinDb) / spanDb) * (h - 20);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      if (y < h - 26 && y > 14) {
        ctx.fillText(`${db} dB`, 6, y - 3);
      }
    }

    const numFreqTicks = 8;
    for (let i = 1; i < numFreqTicks; i++) {
      const x = (i / numFreqTicks) * w;
      const f = viewLowHz + (i / numFreqTicks) * state.viewBandwidthHz;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      const label = f >= 1e6 ? `${(f / 1e6).toFixed(3)} MHz` : `${(f / 1e3).toFixed(1)} kHz`;
      ctx.fillText(label, x + 4, h - 6);
    }

    const displayFrame =
      replayIndex !== null && historyRef.current[replayIndex] ? historyRef.current[replayIndex] : latestFrame;

    if (displayFrame && displayFrame.bins.length > 0) {
      const bins = displayFrame.bins;
      const srStart = displayFrame.centerFreqHz - displayFrame.sampleRateHz / 2;
      const srSpan = Math.max(1, displayFrame.sampleRateHz);

      if (!phosphorRef.current || phosphorRef.current.length !== bins.length) {
        phosphorRef.current = new Float32Array(bins);
      } else if (state.phosphorPersistence) {
        for (let i = 0; i < bins.length; i++) {
          phosphorRef.current[i] = Math.max(bins[i], phosphorRef.current[i] * 0.96 + bins[i] * 0.04 - 0.35);
        }
      }

      if (!peakHoldRef.current || peakHoldRef.current.length !== bins.length) {
        peakHoldRef.current = new Float32Array(bins);
      } else if (state.peakHold) {
        for (let i = 0; i < bins.length; i++) {
          if (bins[i] > peakHoldRef.current[i]) peakHoldRef.current[i] = bins[i];
          else peakHoldRef.current[i] -= 0.05;
        }
      }

      const binForX = (px: number) => {
        const freq = viewLowHz + (px / w) * state.viewBandwidthHz;
        const norm = (freq - srStart) / srSpan;
        return Math.max(0, Math.min(bins.length - 1, Math.round(norm * (bins.length - 1))));
      };

      const yForDb = (db: number) => {
        const norm = (db - state.fftMinDb) / spanDb;
        return Math.max(2, Math.min(h - 18, h - norm * (h - 20)));
      };

      if (state.phosphorPersistence && phosphorRef.current) {
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const idx = binForX(x);
          const y = yForDb(phosphorRef.current[idx]);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (state.peakHold && peakHoldRef.current) {
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const idx = binForX(x);
          const y = yForDb(peakHoldRef.current[idx]);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.72)';
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }

      ctx.beginPath();
      for (let x = 0; x < w; x += 2) {
        const idx = binForX(x);
        const y = yForDb(bins[idx]);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.lineTo(w, h - 18);
      ctx.lineTo(0, h - 18);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(229, 231, 235, 0.18)');
      grad.addColorStop(1, 'rgba(229, 231, 235, 0.01)');
      ctx.fillStyle = grad;
      ctx.fill();
    }

    for (const vfo of state.vfos) {
      const fCenter = state.centerFreqHz + vfo.offsetHz;
      const xCenter = ((fCenter - viewLowHz) / state.viewBandwidthHz) * w;
      const bwPx = Math.max(8, (vfo.bandwidthHz / state.viewBandwidthHz) * w);
      const xLeft = xCenter - bwPx / 2;
      const isSelected = vfo.id === state.selectedVfoId;

      ctx.fillStyle = isSelected ? 'rgba(59, 158, 255, 0.14)' : 'rgba(148, 163, 184, 0.09)';
      ctx.fillRect(xLeft, 0, bwPx, h);

      ctx.strokeStyle = vfo.color;
      ctx.lineWidth = isSelected ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(xCenter, 0);
      ctx.lineTo(xCenter, h);
      ctx.stroke();

      ctx.strokeStyle = isSelected ? 'rgba(59, 158, 255, 0.55)' : 'rgba(148, 163, 184, 0.35)';
      ctx.strokeRect(xLeft, 0, bwPx, h);

      const label = `${vfo.name} · ${vfo.mode}`;
      ctx.fillStyle = '#111216';
      const pillW = ctx.measureText(label).width + 10;
      const pillX = Math.max(4, Math.min(w - pillW - 4, xCenter - pillW / 2));
      ctx.fillRect(pillX, 6, pillW, 17);
      ctx.strokeStyle = vfo.color;
      ctx.strokeRect(pillX, 6, pillW, 17);
      ctx.fillStyle = '#F1F3F5';
      ctx.fillText(label, pillX + 5, 17.5);
    }

    if (hoverFreqHz !== null && hoverFreqHz >= viewLowHz && hoverFreqHz <= viewHighHz) {
      const hx = ((hoverFreqHz - viewLowHz) / state.viewBandwidthHz) * w;
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [
    hoverFreqHz,
    latestFrame,
    replayIndex,
    state.centerFreqHz,
    state.fftMaxDb,
    state.fftMinDb,
    state.peakHold,
    state.phosphorPersistence,
    state.selectedVfoId,
    state.vfos,
    state.viewBandwidthHz,
    viewHighHz,
    viewLowHz,
  ]);

  const freqFromClientX = (clientX: number, el: HTMLElement): number => {
    const rect = el.getBoundingClientRect();
    const norm = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return viewLowHz + norm * state.viewBandwidthHz;
  };

  const findHitVfo = (clientX: number, el: HTMLElement): { vfo: VfoState; edge: 'left' | 'right' | 'body' } | null => {
    const rect = el.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const w = Math.max(1, rect.width);

    for (const vfo of state.vfos) {
      const fCenter = state.centerFreqHz + vfo.offsetHz;
      const xCenter = ((fCenter - viewLowHz) / state.viewBandwidthHz) * w;
      const bwPx = Math.max(10, (vfo.bandwidthHz / state.viewBandwidthHz) * w);
      const xLeft = xCenter - bwPx / 2;
      const xRight = xCenter + bwPx / 2;
      if (Math.abs(clickX - xLeft) <= 6) return { vfo, edge: 'left' };
      if (Math.abs(clickX - xRight) <= 6) return { vfo, edge: 'right' };
      if (clickX >= xLeft && clickX <= xRight) return { vfo, edge: 'body' };
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    if (e.button === 1 || e.shiftKey) {
      dragRef.current = {
        kind: 'pan-view',
        vfoId: '',
        startX: e.clientX,
        origOffsetHz: 0,
        origBwHz: 0,
        origViewOffsetHz: state.viewOffsetHz,
      };
      return;
    }

    const hit = findHitVfo(e.clientX, el);
    if (hit) {
      onSelectVfo(hit.vfo.id);
      dragRef.current = {
        kind: hit.edge === 'left' ? 'resize-left' : hit.edge === 'right' ? 'resize-right' : 'move-vfo',
        vfoId: hit.vfo.id,
        startX: e.clientX,
        origOffsetHz: hit.vfo.offsetHz,
        origBwHz: hit.vfo.bandwidthHz,
        origViewOffsetHz: state.viewOffsetHz,
      };
      return;
    }

    const clickedFreq = freqFromClientX(e.clientX, el);
    const snapped = Math.round(clickedFreq / Math.max(1, state.stepHz)) * Math.max(1, state.stepHz);
    onTuneVfo(state.selectedVfoId, snapped);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const f = freqFromClientX(e.clientX, el);
    setHoverFreqHz(f);

    if (latestFrame && latestFrame.bins.length > 0) {
      const srStart = latestFrame.centerFreqHz - latestFrame.sampleRateHz / 2;
      const binIdx = Math.max(
        0,
        Math.min(latestFrame.bins.length - 1, Math.round(((f - srStart) / latestFrame.sampleRateHz) * latestFrame.bins.length))
      );
      setHoverDb(latestFrame.bins[binIdx]);
    }

    const drag = dragRef.current;
    if (!drag.kind) return;
    const dx = e.clientX - drag.startX;
    const df = (dx / Math.max(1, rect.width)) * state.viewBandwidthHz;

    if (drag.kind === 'move-vfo') {
      onTuneVfo(drag.vfoId, state.centerFreqHz + drag.origOffsetHz + df);
    } else if (drag.kind === 'resize-right') {
      onSetVfoBandwidth(drag.vfoId, Math.max(300, Math.min(2_400_000, drag.origBwHz + df * 2)));
    } else if (drag.kind === 'resize-left') {
      onSetVfoBandwidth(drag.vfoId, Math.max(300, Math.min(2_400_000, drag.origBwHz - df * 2)));
    } else if (drag.kind === 'pan-view') {
      onSetViewSpan(state.viewBandwidthHz, drag.origViewOffsetHz - df);
    }
  };

  const handlePointerUp = () => {
    dragRef.current.kind = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 0.78 : 1.28;
    const nextSpan = Math.max(25_000, Math.min(state.sampleRateHz, state.viewBandwidthHz * factor));
    onSetViewSpan(nextSpan, state.viewOffsetHz);
  };

  const replayMax = Math.max(0, historyRef.current.length - 1);

  return (
    <section className="flex flex-1 min-h-0 flex-col bg-[var(--bg-chassis)]">
      {/* Slim 32px Instrument Toolbar */}
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-[11px] select-none">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {rendererKind}
          </span>
          <span className="font-mono-tabular text-[var(--ink-secondary)] truncate">
            {t.spectrum.span} {(state.viewBandwidthHz / 1e6).toFixed(2)} MHz · {t.spectrum.center}{' '}
            {(state.centerFreqHz / 1e6).toFixed(3)} MHz
          </span>
          {hoverFreqHz !== null && (
            <span className="font-mono-tabular hidden sm:inline text-[var(--ink-primary)] font-medium">
              {(hoverFreqHz / 1e6).toFixed(4)} MHz {hoverDb !== null ? `${hoverDb.toFixed(1)} dB` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={state.colormap}
            onChange={(e) => onSetColormap(e.target.value as ColormapId)}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 text-[11px] text-[var(--ink-primary)] outline-none"
            title={t.spectrum.colormapTitle}
          >
            <option value="inferno">Inferno</option>
            <option value="phosphor">Phosphor</option>
            <option value="viridis">Viridis</option>
            <option value="classic">Classic</option>
          </select>

          <button
            type="button"
            onClick={onTogglePhosphor}
            className={`flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium transition ${
              state.phosphorPersistence
                ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
            title={t.spectrum.phosphorTitle}
          >
            <Flame className="h-3 w-3" />
            <span>{t.spectrum.phosphor}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePeakHold}
            className={`flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium transition ${
              state.peakHold
                ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
            title={t.spectrum.peakTitle}
          >
            <Activity className="h-3 w-3" />
            <span>{t.spectrum.peak}</span>
          </button>

          {canUseReplay && (
            <button
              type="button"
              onClick={() => {
                if (showReplay) {
                  setShowReplay(false);
                  setReplayIndex(null);
                } else {
                  setShowReplay(true);
                  if (onToggleReplayView) onToggleReplayView();
                }
              }}
              className={`flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium transition ${
                showReplay || replayIndex !== null
                  ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
              title={t.spectrum.replayTitle}
            >
              <History className="h-3 w-3" />
              <span>{t.spectrum.replay}</span>
            </button>
          )}

          <div className="h-3.5 w-px bg-[var(--border-subtle)] mx-0.5" />

          <button
            type="button"
            onClick={() => onSetViewSpan(Math.max(25_000, state.viewBandwidthHz * 0.6), state.viewOffsetHz)}
            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            title={t.spectrum.zoomIn}
          >
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onSetViewSpan(Math.min(state.sampleRateHz, state.viewBandwidthHz * 1.5), state.viewOffsetHz)}
            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            title={t.spectrum.zoomOut}
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onSetViewSpan(state.sampleRateHz, 0)}
            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            title={t.spectrum.resetZoom}
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onSetFftRange(-115, -15)}
            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            title={t.spectrum.autoRange}
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* FFT + Bandplan Ribbon + WebGL2 Waterfall inside Recessed Scope Frame */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          handlePointerUp();
          setHoverFreqHz(null);
        }}
        onWheel={handleWheel}
        className="relative flex flex-1 min-h-0 cursor-crosshair flex-col select-none bg-[var(--scope-bg)]"
      >
        <div className={`relative w-full shrink-0 ${compact ? 'h-32' : 'h-44'}`}>
          <canvas ref={fftCanvasRef} className="block h-full w-full" />
        </div>

        {/* Matte 2-lane Non-Overlapping Bandplan Ribbon */}
        <div className="relative h-10 shrink-0 border-y border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
          {packedBands.map(({ band, leftPct, widthPct, lane }) => (
            <button
              key={`${band.packId}-${band.id}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectBand(band);
              }}
              style={{
                left: `${leftPct}%`,
                width: `${widthPct}%`,
                top: lane === 0 ? '2px' : '20px',
                height: '17px',
                borderLeftColor: band.packColor,
              }}
              title={`${band.name} (${band.packName}) · ${t.spectrum.tuneBandHint}`}
              className="absolute flex items-center overflow-hidden rounded-r border border-[var(--border-subtle)] border-l-2 bg-[var(--bg-chassis)] px-1.5 text-[10px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
            >
              <span className="truncate">{band.shortLabel}</span>
            </button>
          ))}
          {packedBands.length === 0 && (
            <div className="flex h-full items-center justify-center text-[10px] text-[var(--ink-muted)]">
              {t.spectrum.noBandsInSpan}
            </div>
          )}
        </div>

        {/* GPU Waterfall */}
        <div className={`relative w-full flex-1 bg-[#0B0C0E] ${compact ? 'min-h-[120px]' : 'min-h-[160px]'}`}>
          <canvas ref={wfCanvasRef} className="block h-full w-full" />
        </div>
      </div>

      {/* Collapsible Instant Replay Scrubber */}
      {canUseReplay && (showReplay || replayIndex !== null) && (
        <div className="flex h-8 shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-[11px]">
          <span className="font-medium text-[var(--ink-secondary)]">{t.spectrum.instantReplay}</span>
          <div className="flex flex-1 items-center gap-2 max-w-lg">
            <input
              type="range"
              min={0}
              max={Math.max(1, replayMax)}
              value={replayIndex ?? replayMax}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setReplayIndex(v >= replayMax ? null : v);
              }}
              className="flex-1"
            />
            {replayIndex !== null ? (
              <button
                type="button"
                onClick={() => setReplayIndex(null)}
                className="rounded border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-ink)]"
              >
                {t.common.live}
              </button>
            ) : (
              <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">LIVE</span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
