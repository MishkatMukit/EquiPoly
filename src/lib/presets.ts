import { applyNoiseDisturbance, type ReferenceSample } from "@/core";
import type { DataPoint, MethodId } from "@/core/types";

export interface DemoPreset {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly points: readonly DataPoint[];
  readonly referenceExpr?: string;
  readonly heldOutSamples?: readonly ReferenceSample[];
  readonly defaultQueryX: number;
  readonly recommendedMethods: readonly MethodId[];
  readonly lessonNote: string;
}

const rungeFn = (x: number) => 1 / (1 + 25 * x * x);

const sin9Nodes: DataPoint[] = Array.from({ length: 9 }, (_, i) => {
  const x = (i * Math.PI) / 8;
  return { x, y: Math.sin(x) };
});

// 10-second temperature sensor demo: T_true(t) = 22 + 4.5*sin(t/25) + 0.03*t
// Sampled every 10s (t = 0..80s) with realistic +/- 0.25 C sensor jitter, plus held-back midpoints.
const sensorTrue = (t: number) => 22 + 4.5 * Math.sin(t / 25) + 0.03 * t;
const sensorNoise = [0.21, -0.18, 0.24, -0.15, 0.19, -0.22, 0.14, -0.2, 0.17];
const sensorNodes: DataPoint[] = Array.from({ length: 9 }, (_, i) => {
  const t = i * 10;
  return { x: t, y: Number((sensorTrue(t) + (sensorNoise[i] ?? 0)).toFixed(3)) };
});
const sensorHeldOut: ReferenceSample[] = Array.from({ length: 8 }, (_, i) => {
  const t = i * 10 + 5;
  return { t, trueY: Number(sensorTrue(t).toFixed(4)) };
});

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: "linear",
    name: "Test 1 · Linear (2x + 1)",
    summary: "f(x) = 2x + 1 on [0, 1, 2, 3]; exact with zero second differences",
    points: [
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ],
    referenceExpr: "2*x + 1",
    defaultQueryX: 0.5,
    recommendedMethods: ["newtonForward", "newtonBackward"],
    lessonNote:
      "Second and higher finite differences vanish identically; any degree >= 1 matches f(x) exactly.",
  },
  {
    id: "cubic",
    name: "Test 2 · Cubic (x³ - 2x + 1)",
    summary: "5 symmetric nodes on [-2, 2]; exact for degree >= 3",
    points: [-2, -1, 0, 1, 2].map((x) => ({ x, y: x ** 3 - 2 * x + 1 })),
    referenceExpr: "x^3 - 2*x + 1",
    defaultQueryX: 0.2,
    recommendedMethods: ["stirling", "gaussForward", "gaussBackward"],
    lessonNote:
      "Fourth differences are identically zero. On the full 5-node stencil at degree >= 3, all valid formulas yield the exact polynomial.",
  },
  {
    id: "sine-9",
    name: "Test 3 · Sine (9 nodes on [0, π])",
    summary: "Compare Newton near ends vs Stirling near center",
    points: sin9Nodes,
    referenceExpr: "sin(x)",
    defaultQueryX: Math.PI / 2 + 0.08,
    recommendedMethods: ["stirling", "newtonForward", "newtonBackward"],
    lessonNote:
      "Use Newton Forward near x = 0, Newton Backward near x = π, and Stirling near the center (|u| <= 0.25).",
  },
  {
    id: "exp-6",
    name: "Test 4 · Exponential (6 nodes on [0, 1])",
    summary: "Compare Bessel vs Gauss Forward/Backward near x = 0.5",
    points: Array.from({ length: 6 }, (_, i) => {
      const x = Number((i * 0.2).toFixed(6));
      return { x, y: Math.exp(x) };
    }),
    referenceExpr: "exp(x)",
    defaultQueryX: 0.5,
    recommendedMethods: ["bessel", "gaussForward", "gaussBackward"],
    lessonNote:
      "With 6 nodes (even count), Bessel centers on [0.4, 0.6] where u = 0.5 and odd-order terms cancel.",
  },
  {
    id: "runge-11",
    name: "Test 5 · Runge (11 nodes on [-1, 1])",
    summary: "1 / (1 + 25x²) showing edge oscillation vs local stencils",
    points: Array.from({ length: 11 }, (_, i) => {
      const x = Number((-1 + i * 0.2).toFixed(6));
      return { x, y: rungeFn(x) };
    }),
    referenceExpr: "1 / (1 + 25 * x^2)",
    defaultQueryX: 0.9,
    recommendedMethods: ["newtonBackward", "stirling"],
    lessonNote:
      "High-degree global interpolation oscillates sharply near -1 and +1. Try narrowing the active stencil to local nodes near x = 0.9.",
  },
  {
    id: "runge-21",
    name: "Test 5b · Runge (21 nodes on [-1, 1])",
    summary: "Severe boundary oscillation at degree 20",
    points: Array.from({ length: 21 }, (_, i) => {
      const x = Number((-1 + i * 0.1).toFixed(6));
      return { x, y: rungeFn(x) };
    }),
    referenceExpr: "1 / (1 + 25 * x^2)",
    defaultQueryX: 0.95,
    recommendedMethods: ["newtonBackward", "stirling"],
    lessonNote:
      "Increasing equally spaced nodes from 11 to 21 worsens Runge edge oscillation dramatically for global degree 20.",
  },
  {
    id: "noisy-sine",
    name: "Test 6 · Noisy Sine (±0.001)",
    summary: "sin(x) with alternating ±0.001 perturbation across 9 nodes",
    points: applyNoiseDisturbance(sin9Nodes, 0.001, "alternating"),
    referenceExpr: "sin(x)",
    defaultQueryX: 1.5,
    recommendedMethods: ["stirling", "newtonForward"],
    lessonNote:
      "Inspect the difference table: alternating ±0.001 noise grows by roughly 2^k in order-k finite differences.",
  },
  {
    id: "sensor-10s",
    name: "Demo · 10s Temperature Sensor",
    summary: "Readings every 10s (0–80s) with sensor jitter & held-out midpoints",
    points: sensorNodes,
    heldOutSamples: sensorHeldOut,
    defaultQueryX: 35,
    recommendedMethods: ["stirling", "gaussForward", "newtonForward"],
    lessonNote:
      "Interpolation passes through every noisy reading (zero node residual) without filtering noise, and degrades near or beyond t = 0s / 80s.",
  },
];
