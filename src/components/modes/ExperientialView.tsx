import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import type { SimParameter, SimulationData } from '../../types/learning';

interface ExperientialViewProps {
  data: SimulationData;
}

type ParamValues = Record<'p1' | 'p2' | 'p3' | 'p4', number>;

function getInitialParams(parameters: SimParameter[]): ParamValues {
  const base: ParamValues = { p1: 50, p2: 50, p3: 50, p4: 50 };
  for (const p of parameters) {
    base[p.id] = p.defaultValue;
  }
  return base;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function evaluateCurveY(
  xNorm: number,
  shiftNorm: number,
  curveType: SimulationData['curveConfig']['curveType']
): number {
  const shiftedX = clamp(xNorm - shiftNorm * 0.28, 0.01, 0.99);
  switch (curveType) {
    case 'sigmoid': {
      const k = 7.5;
      const raw = 1 / (1 + Math.exp(-k * (shiftedX - 0.5)));
      return clamp(raw, 0.03, 0.97);
    }
    case 'inverse': {
      const raw = 1 / (1 + 3.2 * shiftedX);
      return clamp(raw, 0.05, 0.95);
    }
    case 'bell': {
      const center = clamp(0.5 + shiftNorm * 0.22, 0.2, 0.8);
      const raw = Math.exp(-Math.pow((xNorm - center) / 0.26, 2));
      return clamp(raw, 0.04, 0.96);
    }
    case 'exponential_decay': {
      const rate = 2.6 + shiftNorm * 1.1;
      const raw = Math.exp(-Math.max(0.5, rate) * xNorm);
      return clamp(raw, 0.04, 0.96);
    }
    case 'linear_saturation':
    default: {
      const k = 2.8 - shiftNorm * 0.8;
      const raw = 1 - Math.exp(-Math.max(0.6, k) * xNorm);
      return clamp(raw, 0.05, 0.95);
    }
  }
}

export function ExperientialView({ data }: ExperientialViewProps) {
  const parameters = data.parameters || [];
  const [params, setParams] = useState<ParamValues>(() => getInitialParams(parameters));
  const [isPlaying, setIsPlaying] = useState(true);
  const [tick, setTick] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    data.nodes?.[0]?.id ?? null
  );
  const [activePresetName, setActivePresetName] = useState<string | null>(null);

  useEffect(() => {
    setParams(getInitialParams(data.parameters || []));
    setSelectedNodeId(data.nodes?.[0]?.id ?? null);
    setActivePresetName(null);
  }, [data]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setTick((prev) => (prev + 1) % 360);
    }, 60);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  const paramMap = useMemo(() => {
    const map: Record<string, SimParameter> = {};
    for (const p of parameters) map[p.id] = p;
    return map;
  }, [parameters]);

  // Normalized deviation from defaultValue in [-1, 1]
  const normalizedShifts = useMemo(() => {
    const shifts: ParamValues = { p1: 0, p2: 0, p3: 0, p4: 0 };
    for (const p of parameters) {
      const span = Math.max(0.0001, p.max - p.min);
      shifts[p.id] = (params[p.id] - p.defaultValue) / span;
    }
    return shifts;
  }, [parameters, params]);

  // Subtle live harmonic pulse when simulation is playing
  const harmonic = isPlaying ? Math.sin((tick * Math.PI) / 45) * 0.03 : 0;

  const computedNodes = useMemo(() => {
    return (data.nodes || []).map((node, index) => {
      const delta =
        normalizedShifts.p1 * node.p1Weight +
        normalizedShifts.p2 * node.p2Weight +
        normalizedShifts.p3 * node.p3Weight +
        normalizedShifts.p4 * node.p4Weight;
      const oscillation = harmonic * Math.max(1, Math.abs(node.baseValue) * 0.25) * (index % 2 === 0 ? 1 : -1);
      const value = Math.max(0, node.baseValue + delta + oscillation);
      return { ...node, value };
    });
  }, [data.nodes, normalizedShifts, harmonic]);

  const nodeById = useMemo(() => {
    const map: Record<string, (typeof computedNodes)[number]> = {};
    for (const n of computedNodes) map[n.id] = n;
    return map;
  }, [computedNodes]);

  const computedMetrics = useMemo(() => {
    return (data.outputMetrics || []).map((m) => {
      const delta =
        normalizedShifts.p1 * m.p1Weight +
        normalizedShifts.p2 * m.p2Weight +
        normalizedShifts.p3 * m.p3Weight +
        normalizedShifts.p4 * m.p4Weight;
      const raw = m.baseValue + delta;
      const value = clamp(raw, m.min, m.max);
      const state: 'low' | 'nominal' | 'high' =
        value < m.nominalLow ? 'low' : value > m.nominalHigh ? 'high' : 'nominal';
      const insight =
        state === 'low' ? m.insightLow : state === 'high' ? m.insightHigh : m.insightNominal;
      const pct = ((value - m.min) / Math.max(0.0001, m.max - m.min)) * 100;
      const nomLowPct = ((m.nominalLow - m.min) / Math.max(0.0001, m.max - m.min)) * 100;
      const nomHighPct = ((m.nominalHigh - m.min) / Math.max(0.0001, m.max - m.min)) * 100;
      return { ...m, value, state, insight, pct, nomLowPct, nomHighPct };
    });
  }, [data.outputMetrics, normalizedShifts]);

  // Curve Plot Points (SVG 440 x 200 viewBox)
  const curveVisual = useMemo(() => {
    const cfg = data.curveConfig;
    const activeP = paramMap[cfg.activeXParameterId] || parameters[0];
    const shiftP = paramMap[cfg.shiftParameterId] || parameters[1] || parameters[0];

    const xNormCurrent = activeP
      ? clamp((params[activeP.id] - activeP.min) / Math.max(0.0001, activeP.max - activeP.min), 0, 1)
      : 0.5;
    const shiftNormCurrent = shiftP
      ? clamp((params[shiftP.id] - shiftP.defaultValue) / Math.max(0.0001, shiftP.max - shiftP.min), -1, 1)
      : 0;

    const padL = 44;
    const padR = 18;
    const padT = 16;
    const padB = 34;
    const w = 440 - padL - padR;
    const h = 200 - padT - padB;

    const baselinePts: string[] = [];
    const livePts: string[] = [];
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const xn = i / steps;
      const xPx = padL + xn * w;
      const yb = evaluateCurveY(xn, 0, cfg.curveType);
      const yl = evaluateCurveY(xn, shiftNormCurrent, cfg.curveType);
      baselinePts.push(`${xPx.toFixed(1)},${(padT + (1 - yb) * h).toFixed(1)}`);
      livePts.push(`${xPx.toFixed(1)},${(padT + (1 - yl) * h).toFixed(1)}`);
    }

    const dotYNorm = evaluateCurveY(xNormCurrent, shiftNormCurrent, cfg.curveType);
    const dotX = padL + xNormCurrent * w;
    const dotY = padT + (1 - dotYNorm) * h;

    return {
      padL,
      padR,
      padT,
      padB,
      w,
      h,
      baselinePolyline: baselinePts.join(' '),
      livePolyline: livePts.join(' '),
      dotX,
      dotY,
      xDisplayValue: activeP ? params[activeP.id] : cfg.xMin,
      yDisplayValue: cfg.yMin + dotYNorm * (cfg.yMax - cfg.yMin),
    };
  }, [data.curveConfig, paramMap, parameters, params]);

  const handleReset = () => {
    setParams(getInitialParams(parameters));
    setActivePresetName(null);
    setTick(0);
  };

  const selectedNode = selectedNodeId ? nodeById[selectedNodeId] : null;

  return (
    <div className="space-y-6">
      {/* Top Simulation Banner & Playback Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-slate-500">
            Experiential System Simulation <span aria-hidden="true">·</span> Interactive Model
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
            {data.systemTitle}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">{data.systemSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setTick((prev) => (prev + 18) % 360);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Step</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout (62% Interactive Stage / 38% Control & Concept Deck) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Live System Canvas + Mathematical Curve */}
        <div className="lg:col-span-7 space-y-6">
          {/* Interactive System Flow Stage */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="text-sm font-semibold text-slate-900">
                System Flow Topology
              </div>
              <div className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-2.5 py-1">
                {data.equationLabel}
              </div>
            </div>

            <div className="relative w-full aspect-[16/10] bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
              {/* Subtle Coordinate Grid SVG + Directed Flow Edges */}
              <svg
                viewBox="0 0 100 62.5"
                className="w-full h-full"
                aria-label="Interactive system flow diagram"
              >
                <defs>
                  <pattern
                    id="simGrid"
                    width="10"
                    height="10"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 10 0 L 0 0 0 10"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="0.25"
                    />
                  </pattern>
                  <marker
                    id="arrowHead"
                    markerWidth="3"
                    markerHeight="3"
                    refX="2.4"
                    refY="1.5"
                    orient="auto"
                  >
                    <path d="M 0 0 L 3 1.5 L 0 3 z" fill="#0284c7" />
                  </marker>
                </defs>

                <rect width="100" height="62.5" fill="url(#simGrid)" />

                {/* Edges & Moving Pulses */}
                {(data.edges || []).map((edge, idx) => {
                  const fromNode = nodeById[edge.from];
                  const toNode = nodeById[edge.to];
                  if (!fromNode || !toNode) return null;

                  const x1 = fromNode.x;
                  const y1 = fromNode.y * 0.625;
                  const x2 = toNode.x;
                  const y2 = toNode.y * 0.625;

                  const driverParam = paramMap[edge.flowDriver];
                  const normDriver = driverParam
                    ? (params[driverParam.id] - driverParam.min) /
                      Math.max(0.0001, driverParam.max - driverParam.min)
                    : 0.5;
                  const intensity = edge.inverse ? 1 - normDriver * 0.75 : 0.25 + normDriver * 0.75;
                  const strokeW = 0.4 + intensity * 0.75;

                  const t = ((tick * (0.012 + intensity * 0.018) + idx * 0.23) % 1);
                  const px = x1 + (x2 - x1) * t;
                  const py = y1 + (y2 - y1) * t;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2 - 2.2;

                  return (
                    <g key={`${edge.from}-${edge.to}-${idx}`}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#0284c7"
                        strokeOpacity={0.35 + intensity * 0.5}
                        strokeWidth={strokeW}
                        markerEnd="url(#arrowHead)"
                      />
                      <circle
                        cx={px}
                        cy={py}
                        r={0.9 + intensity * 0.45}
                        fill="#0284c7"
                      />
                      <text
                        x={midX}
                        y={midY}
                        textAnchor="middle"
                        fontSize="2.3"
                        fill="#475569"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {edge.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Interactive Node Cards Positioned Over SVG */}
              {computedNodes.map((node) => {
                const selected = node.id === selectedNodeId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[116px] max-w-[152px] px-3 py-2 rounded-lg border text-left transition-all ${
                      selected
                        ? 'border-sky-600 bg-white ring-2 ring-sky-200 shadow-sm z-10'
                        : 'border-slate-300 bg-white/95 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-slate-500 truncate">
                      {node.label}
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                      {node.value.toFixed(1)}{' '}
                      <span className="text-[11px] font-normal text-slate-500">{node.unit}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedNode && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Selected Node: {selectedNode.label}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{selectedNode.role}</p>
                </div>
                <div className="font-mono text-xs text-sky-700 tabular-nums">
                  Current Output: {selectedNode.value.toFixed(2)} {selectedNode.unit}
                </div>
              </div>
            )}
          </div>

          {/* Live Coordinate Response Curve */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {data.curveConfig.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Dashed line: baseline reference · Solid blue: live shifted response
                </p>
              </div>
              <div className="font-mono text-xs text-slate-700 tabular-nums">
                ({curveVisual.xDisplayValue.toFixed(1)}, {curveVisual.yDisplayValue.toFixed(1)})
              </div>
            </div>

            <svg
              viewBox="0 0 440 200"
              className="w-full h-auto bg-slate-50 border border-slate-200 rounded-lg"
              aria-label="Live mathematical response curve"
            >
              {/* Grid lines */}
              {[0.25, 0.5, 0.75].map((frac) => {
                const y = curveVisual.padT + frac * curveVisual.h;
                return (
                  <line
                    key={frac}
                    x1={curveVisual.padL}
                    y1={y}
                    x2={curveVisual.padL + curveVisual.w}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Axes */}
              <line
                x1={curveVisual.padL}
                y1={curveVisual.padT}
                x2={curveVisual.padL}
                y2={curveVisual.padT + curveVisual.h}
                stroke="#64748b"
                strokeWidth="1.2"
              />
              <line
                x1={curveVisual.padL}
                y1={curveVisual.padT + curveVisual.h}
                x2={curveVisual.padL + curveVisual.w}
                y2={curveVisual.padT + curveVisual.h}
                stroke="#64748b"
                strokeWidth="1.2"
              />

              {/* Baseline Curve */}
              <polyline
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.75"
                strokeDasharray="4 4"
                points={curveVisual.baselinePolyline}
              />

              {/* Live Shifted Curve */}
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.5"
                points={curveVisual.livePolyline}
              />

              {/* Crosshair & Operating Dot */}
              <line
                x1={curveVisual.dotX}
                y1={curveVisual.padT + curveVisual.h}
                x2={curveVisual.dotX}
                y2={curveVisual.dotY}
                stroke="#0284c7"
                strokeOpacity="0.35"
                strokeDasharray="2 2"
              />
              <circle
                cx={curveVisual.dotX}
                cy={curveVisual.dotY}
                r="5"
                fill="#0284c7"
                stroke="#ffffff"
                strokeWidth="2"
              />

              {/* Axis Labels */}
              <text
                x={curveVisual.padL + curveVisual.w / 2}
                y={192}
                textAnchor="middle"
                fontSize="10"
                fill="#334155"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {data.curveConfig.xAxisLabel}
              </text>
              <text
                x={14}
                y={curveVisual.padT + curveVisual.h / 2}
                textAnchor="middle"
                fontSize="10"
                fill="#334155"
                transform={`rotate(-90 14 ${curveVisual.padT + curveVisual.h / 2})`}
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {data.curveConfig.yAxisLabel}
              </text>

              {/* Min/Max Numeric Ticks */}
              <text x={curveVisual.padL - 5} y={curveVisual.padT + 8} textAnchor="end" fontSize="9" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {data.curveConfig.yMax}
              </text>
              <text x={curveVisual.padL - 5} y={curveVisual.padT + curveVisual.h} textAnchor="end" fontSize="9" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {data.curveConfig.yMin}
              </text>
              <text x={curveVisual.padL} y={curveVisual.padT + curveVisual.h + 13} textAnchor="start" fontSize="9" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {data.curveConfig.xMin}
              </text>
              <text x={curveVisual.padL + curveVisual.w} y={curveVisual.padT + curveVisual.h + 13} textAnchor="end" fontSize="9" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
                {data.curveConfig.xMax}
              </text>
            </svg>
          </div>
        </div>

        {/* Right Zone: Control & Concept Deck */}
        <div className="lg:col-span-5 space-y-6">
          {/* Scenario Presets */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Guided Scenarios
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {(data.presets || []).map((preset) => {
                const active = activePresetName === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setParams({
                        p1: preset.p1,
                        p2: preset.p2,
                        p3: preset.p3,
                        p4: preset.p4,
                      });
                      setActivePresetName(preset.name);
                    }}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      active
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">{preset.name}</div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parameter Sliders */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              System Variables
            </h3>

            <div className="space-y-5">
              {parameters.map((param) => {
                const value = params[param.id];
                return (
                  <div key={param.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`slider-${param.id}`}
                        className="text-xs font-semibold text-slate-800"
                      >
                        {param.label}
                      </label>
                      <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums">
                        {value} {param.unit}
                      </span>
                    </div>
                    <input
                      id={`slider-${param.id}`}
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={value}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        setParams((prev) => ({ ...prev, [param.id]: nextVal }));
                        setActivePresetName(null);
                      }}
                      className="studio-slider"
                    />
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>
                        {param.min} {param.unit}
                      </span>
                      <span>
                        {param.max} {param.unit}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {param.effectDescription}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Output Telemetry & Annotations */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Live System Readout &amp; Insights
            </h3>

            <div className="space-y-4">
              {computedMetrics.map((metric) => {
                const StateIcon =
                  metric.state === 'nominal'
                    ? CheckCircle2
                    : metric.state === 'high'
                      ? AlertTriangle
                      : ArrowDown;
                const stateLabel =
                  metric.state === 'nominal'
                    ? 'NOMINAL'
                    : metric.state === 'high'
                      ? 'ELEVATED'
                      : 'LOW';
                const stateColor =
                  metric.state === 'nominal'
                    ? 'text-emerald-700'
                    : metric.state === 'high'
                      ? 'text-red-700'
                      : 'text-amber-700';
                const barColor =
                  metric.state === 'nominal'
                    ? 'bg-sky-600'
                    : metric.state === 'high'
                      ? 'bg-red-600'
                      : 'bg-amber-500';

                return (
                  <div
                    key={metric.id}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {metric.label}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${stateColor}`}>
                        <StateIcon className="w-3.5 h-3.5" />
                        <span>{stateLabel}</span>
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                        {metric.value.toFixed(1)}{' '}
                        <span className="text-xs font-normal text-slate-500">{metric.unit}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Target: {metric.nominalLow}–{metric.nominalHigh} {metric.unit}
                      </span>
                    </div>

                    <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                      {/* Nominal band indicator */}
                      <div
                        className="absolute top-0 bottom-0 bg-emerald-200/70"
                        style={{
                          left: `${clamp(metric.nomLowPct, 0, 100)}%`,
                          width: `${clamp(metric.nomHighPct - metric.nomLowPct, 2, 100)}%`,
                        }}
                      />
                      <div
                        className={`relative h-full rounded-full transition-all duration-150 ${barColor}`}
                        style={{ width: `${clamp(metric.pct, 2, 100)}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed flex items-start gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{metric.insight}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
