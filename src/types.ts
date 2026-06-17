/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Bubble {
  id: string;
  colorCode: string;
  colorName: string;
  row: number;
  col: number;
  x: number;
  y: number;
  isPopping?: boolean;
  popTime?: number;
}

export interface FallingBubble {
  id: string;
  colorCode: string;
  colorName: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  rotationSpeed: number;
  alpha: number;
}

export interface FlyingBubble {
  colorCode: string;
  colorName: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  alpha: number;
  decay: number;
}

export interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  alpha: number;
  vy: number;
}

export type GameState = "MENU" | "PLAYING" | "PAUSED" | "GAMEOVER" | "VICTORY";

export interface GameStats {
  score: number;
  highScore: number;
  shotsFired: number;
  popsCount: number;
  level: number;
}

export const COLOR_PALETTE = [
  { name: "neon-red", code: "#ff3366", glow: "rgba(255, 51, 102, 0.4)", light: "#ff668c", dark: "#990026" },
  { name: "neon-blue", code: "#33ccff", glow: "rgba(51, 204, 255, 0.4)", light: "#66d9ff", dark: "#007799" },
  { name: "neon-green", code: "#39ff14", glow: "rgba(57, 255, 20, 0.4)", light: "#70ff56", dark: "#187700" },
  { name: "neon-yellow", code: "#fff700", glow: "rgba(255, 247, 0, 0.4)", light: "#ffff66", dark: "#999400" },
  { name: "neon-purple", code: "#b026ff", glow: "rgba(176, 38, 255, 0.4)", light: "#cc66ff", dark: "#5d0099" },
  { name: "neon-orange", code: "#ff9933", glow: "rgba(255, 153, 51, 0.4)", light: "#ffbb77", dark: "#994c00" }
];
