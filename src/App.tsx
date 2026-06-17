/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import BubbleShooterGame from "./components/BubbleShooterGame.tsx";

import { Disc, Gamepad2, Layers } from "lucide-react";

export default function App() {
  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f1f5f9] flex flex-col justify-between font-sans">
      {/* Sleek Top Banner */}
      <header className="w-full bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-cyan-400 via-indigo-500 to-rose-500 flex items-center justify-center shadow-[0_0_15px_rgba(99,102,241,0.3)]" id="logo">
            <Gamepad2 className="text-slate-950 w-5 h-5 font-bold" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-md font-bold tracking-tight text-white flex items-center gap-1.5 font-sans uppercase">
              BUBBLE SHOOTER <span className="text-[10px] bg-sky-500/10 text-sky-400 border border-sky-500/20 px-1.5 py-0.5 rounded font-mono font-bold tracking-normal uppercase">ARCADE</span>
            </h1>
            <span className="text-[10px] text-slate-400 font-mono">EST. 2026 • 60 FPS Engine</span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-5 text-xs text-slate-400 font-mono">
          <div className="flex items-center gap-1.5">
            <Disc size={13} className="text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Synth Audio: <strong className="text-slate-200">ACTIVE</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Layers size={13} className="text-emerald-400" />
            <span>Grid Physics: <strong className="text-slate-200">HEXAGONAL</strong></span>
          </div>
        </div>
      </header>

      {/* Main Game Container */}
      <main className="flex-1 w-full flex items-center justify-center py-6 px-4">
        <BubbleShooterGame />
      </main>

      {/* Retro Arcade Footer */}
      <footer className="w-full bg-slate-900/40 border-t border-slate-800/60 py-4 px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500 font-mono">
        <div>
          &copy; 2026 Bubble Shooter Retro Arcade. Playable on Mobile &amp; Desktop.
        </div>
        <div className="flex gap-4">
          <a href="#rules" className="hover:text-slate-300 transition" onClick={(e) => { e.preventDefault(); alert("Move cursor to aim shooter nozzle. Click to release bullet. Connect 3 equivalent colors to clear from grid. Keep tiles from filling beyond target warning threshold line!"); }}>RULES</a>
          <span>•</span>
          <span className="text-indigo-400/80">CRAFTED IN AI STUDIO BUILD</span>
        </div>
      </footer>
    </div>
  );
}
