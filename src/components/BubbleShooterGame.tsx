/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState, useCallback } from "react";
import { 
  Bubble, 
  FallingBubble, 
  FlyingBubble, 
  Particle, 
  FloatingText, 
  GameState, 
  GameStats, 
  COLOR_PALETTE 
} from "../types.ts";
import { audio } from "../utils/audio.ts";
import { Play, RotateCcw, Volume2, VolumeX, Pause, HelpCircle, Trophy } from "lucide-react";

// Dimensions
const CANVAS_WIDTH = 540;
const CANVAS_HEIGHT = 640;

// Game Config
const BUBBLE_RADIUS = 18;
const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
const ROW_HEIGHT = 31; // Hexagonal vertical offset
const EVEN_ROW_COLS = 15;
const ODD_ROW_COLS = 14;

// Danger line row index (typically row 15 or 16)
const DANGER_ROW = 15;
const DANGER_Y_LIMIT = DANGER_ROW * ROW_HEIGHT + BUBBLE_RADIUS; // ~483px

// Number of shots before a ceiling shift occurs
const TOTAL_SHOTS_STEPS = 6;

export default function BubbleShooterGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Game States we expose to React for HUD overlay
  const [gameState, setGameState] = useState<GameState>("MENU");
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    highScore: 0,
    shotsFired: 0,
    popsCount: 0,
    level: 1
  });
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [shotsUntilShift, setShotsUntilShift] = useState<number>(TOTAL_SHOTS_STEPS);
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  // References to preserve state across requestAnimationFrame callbacks
  const stateRef = useRef<{
    gameState: GameState;
    grid: (Bubble | null)[][];
    flyingBubble: FlyingBubble | null;
    currentLauncherColor: typeof COLOR_PALETTE[number];
    nextLauncherColor: typeof COLOR_PALETTE[number];
    fallingBubbles: FallingBubble[];
    particles: Particle[];
    floatingTexts: FloatingText[];
    mouseX: number;
    mouseY: number;
    shotsCount: number;
    canShoot: boolean;
    hasCheckedGameOver: boolean;
  }>({
    gameState: "MENU",
    grid: [],
    flyingBubble: null,
    currentLauncherColor: COLOR_PALETTE[0],
    nextLauncherColor: COLOR_PALETTE[1],
    fallingBubbles: [],
    particles: [],
    floatingTexts: [],
    mouseX: CANVAS_WIDTH / 2,
    mouseY: CANVAS_HEIGHT / 2,
    shotsCount: TOTAL_SHOTS_STEPS,
    canShoot: true,
    hasCheckedGameOver: false
  });

  // Get coordinates of column center
  const getBubbleCenter = useCallback((row: number, col: number) => {
    const isOdd = row % 2 === 1;
    const offset = isOdd ? BUBBLE_RADIUS : 0;
    const x = col * BUBBLE_DIAMETER + BUBBLE_RADIUS + offset;
    const y = row * ROW_HEIGHT + BUBBLE_RADIUS;
    return { x, y };
  }, []);

  // Initialize/Reset grid with a clean board
  const initializeGrid = useCallback((level: number) => {
    const newGrid: (Bubble | null)[][] = [];
    const rowsToFill = Math.min(6 + level, 9); // increase rows per level

    for (let r = 0; r < 24; r++) {
      const colsInRow = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      const rowArr: (Bubble | null)[] = [];
      
      for (let c = 0; c < colsInRow; c++) {
        if (r < rowsToFill) {
          // Keep a pattern of random colors
          const colorChoice = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
          const { x, y } = getBubbleCenter(r, c);
          rowArr.push({
            id: `bubble-${r}-${c}-${Math.random()}`,
            colorCode: colorChoice.code,
            colorName: colorChoice.name,
            row: r,
            col: c,
            x,
            y
          });
        } else {
          rowArr.push(null);
        }
      }
      newGrid.push(rowArr);
    }
    return newGrid;
  }, [getBubbleCenter]);

  // Load High Score from localStorage on Mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("bubbleshooter_high_score");
      if (saved) {
        const hsValue = parseInt(saved, 10);
        setStats(prev => ({ ...prev, highScore: hsValue }));
      }
    } catch (e) {
      console.warn("Could not load high score", e);
    }
  }, []);

  // Reset Game
  const resetGame = useCallback((levelReset: boolean = false) => {
    const currentHigh = stats.highScore;
    const nextLevel = levelReset ? 1 : stats.level;
    const initializedStats: GameStats = {
      score: levelReset ? 0 : stats.score,
      highScore: currentHigh,
      shotsFired: 0,
      popsCount: 0,
      level: nextLevel
    };

    setStats(initializedStats);
    setShotsUntilShift(TOTAL_SHOTS_STEPS);
    setGameState("PLAYING");

    // Randomize initial colors
    const colors = [...COLOR_PALETTE];
    const firstColor = colors[Math.floor(Math.random() * colors.length)];
    const secondColor = colors[Math.floor(Math.random() * colors.length)];

    stateRef.current = {
      gameState: "PLAYING",
      grid: initializeGrid(nextLevel),
      flyingBubble: null,
      currentLauncherColor: firstColor,
      nextLauncherColor: secondColor,
      fallingBubbles: [],
      particles: [],
      floatingTexts: [],
      mouseX: CANVAS_WIDTH / 2,
      mouseY: 0,
      shotsCount: TOTAL_SHOTS_STEPS,
      canShoot: true,
      hasCheckedGameOver: false
    };
  }, [initializeGrid, stats.highScore, stats.level, stats.score]);

  // Handle Level Up (Victory Transition)
  const nextLevel = useCallback(() => {
    const currentHigh = stats.highScore;
    const nextLevelNum = stats.level + 1;
    
    setStats(prev => ({
      ...prev,
      level: nextLevelNum
    }));
    setShotsUntilShift(TOTAL_SHOTS_STEPS);
    setGameState("PLAYING");

    const colors = [...COLOR_PALETTE];
    const firstColor = colors[Math.floor(Math.random() * colors.length)];
    const secondColor = colors[Math.floor(Math.random() * colors.length)];

    stateRef.current = {
      gameState: "PLAYING",
      grid: initializeGrid(nextLevelNum),
      flyingBubble: null,
      currentLauncherColor: firstColor,
      nextLauncherColor: secondColor,
      fallingBubbles: [],
      particles: [],
      floatingTexts: [],
      mouseX: CANVAS_WIDTH / 2,
      mouseY: 0,
      shotsCount: TOTAL_SHOTS_STEPS,
      canShoot: true,
      hasCheckedGameOver: false
    };
  }, [initializeGrid, stats.highScore, stats.level]);

  // Check Hexagonal Neighbors
  const getNeighbors = useCallback((r: number, c: number) => {
    const neighbors: { r: number; c: number }[] = [];
    const isOdd = r % 2 === 1;

    // Direct left and right
    neighbors.push({ r, c: c - 1 });
    neighbors.push({ r, c: c + 1 });

    if (isOdd) {
      // Odd rows shifted right
      neighbors.push({ r: r - 1, c });         // Top-left
      neighbors.push({ r: r - 1, c: c + 1 });     // Top-right
      neighbors.push({ r: r + 1, c });         // Bottom-left
      neighbors.push({ r: r + 1, c: c + 1 });     // Bottom-right
    } else {
      // Even rows shifted left
      neighbors.push({ r: r - 1, c: c - 1 }); // Top-left
      neighbors.push({ r: r - 1, c });         // Top-right
      neighbors.push({ r: r + 1, c: c - 1 }); // Bottom-left
      neighbors.push({ r: r + 1, c });         // Bottom-right
    }

    return neighbors;
  }, []);

  // Spawn visual score text
  const addFloatingText = (text: string, x: number, y: number, color: string = "#33ccff") => {
    stateRef.current.floatingTexts.push({
      id: `text-${Math.random()}`,
      text,
      x,
      y: y - 5,
      color,
      alpha: 1.0,
      vy: -1.2
    });
  };

  // Spark burst particles
  const createExplosion = (x: number, y: number, color: string) => {
    const particleCount = 12;
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3.5;
      
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        radius: 2 + Math.random() * 4,
        alpha: 1.0,
        decay: 0.02 + Math.random() * 0.03
      });
    }
  };

  // Find floating drop components and animate them down
  const dropFloatingBubbles = useCallback(() => {
    const ref = stateRef.current;
    const grid = ref.grid;
    const visitedCeiling = new Set<string>();
    const queueList: { r: number; c: number }[] = [];

    // Traverse starting with the top row
    const colsInRow0 = EVEN_ROW_COLS;
    for (let c = 0; c < colsInRow0; c++) {
      if (grid[0]?.[c]) {
        queueList.push({ r: 0, c });
        visitedCeiling.add(`0,${c}`);
      }
    }

    // Standard BFS traversal to find all connected-to-ceiling nodes
    while (queueList.length > 0) {
      const curr = queueList.shift()!;
      const neighbors = getNeighbors(curr.r, curr.c);

      for (const nb of neighbors) {
        if (nb.r < 0 || nb.r >= grid.length) continue;
        const colCount = nb.r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
        if (nb.c < 0 || nb.c >= colCount) continue;

        const key = `${nb.r},${nb.c}`;
        if (visitedCeiling.has(key)) continue;

        if (grid[nb.r]?.[nb.c]) {
          visitedCeiling.add(key);
          queueList.push({ r: nb.r, c: nb.c });
        }
      }
    }

    // All active bubbles not visited are completely floating!
    let droppedCount = 0;
    for (let r = 0; r < grid.length; r++) {
      const colCount = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      for (let c = 0; c < colCount; c++) {
        const bubble = grid[r][c];
        if (bubble && !visitedCeiling.has(`${r},${c}`)) {
          // Remove from active grid
          grid[r][c] = null;
          droppedCount++;

          // Spawn a falling physical representation
          ref.fallingBubbles.push({
            id: bubble.id,
            colorCode: bubble.colorCode,
            colorName: bubble.colorName,
            x: bubble.x,
            y: bubble.y,
            vx: (Math.random() - 0.5) * 4,
            vy: -2 - Math.random() * 3, // some upwards initial bounce
            angle: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.15,
            alpha: 1.0
          });

          // Draw micro splash explosions
          createExplosion(bubble.x, bubble.y, bubble.colorCode);
        }
      }
    }

    if (droppedCount > 0) {
      audio.playDrop();
      const bonusScore = droppedCount * 150;
      setStats(prev => {
        const nextScore = prev.score + bonusScore;
        const newHigh = Math.max(nextScore, prev.highScore);
        if (newHigh > prev.highScore) {
          localStorage.setItem("bubbleshooter_high_score", String(newHigh));
        }
        return {
          ...prev,
          score: nextScore,
          highScore: newHigh
        };
      });

      // Floating drop aggregate text
      let midX = CANVAS_WIDTH / 2;
      let midY = 160;
      if (ref.fallingBubbles.length > 0) {
        // Average coordinates for floating label positioning
        const total = ref.fallingBubbles.slice(-droppedCount);
        midX = total.reduce((acc, b) => acc + b.x, 0) / total.length;
        midY = total.reduce((acc, b) => acc + b.y, 0) / total.length;
      }
      addFloatingText(`+${bonusScore} Drops!`, midX, midY, "#39ff14");
    }
  }, [getNeighbors]);

  // Shift whole ceiling board down by 1 row
  const shiftCeilingDown = useCallback(() => {
    const ref = stateRef.current;
    
    // Play alerting low synthesizer impact warning sound
    audio.playBounce();
    
    // Move all rows down in reverse order
    for (let r = ref.grid.length - 1; r > 0; r--) {
      const prevRowCols = (r - 1) % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      const currRowCols = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;

      for (let c = 0; c < currRowCols; c++) {
        // Re-align horizontal snapping centers as they shifts rows
        // Since column lengths fluctuate alternately between odd/even rows, 
        // we'll move the bubble content and dynamically recalculate its x, y coord center.
        let bubbleSource: Bubble | null = null;
        
        // Find corresponding offset index if column count is shifted
        if (c < prevRowCols) {
          bubbleSource = ref.grid[r - 1][c];
        }

        if (bubbleSource) {
          const { x, y } = getBubbleCenter(r, c);
          ref.grid[r][c] = {
            ...bubbleSource,
            row: r,
            col: c,
            x,
            y
          };
        } else {
          ref.grid[r][c] = null;
        }
      }
    }

    // Populate a shiny brand new Row 0 with random bubbles
    const firstRowCols = EVEN_ROW_COLS; // Even rows
    for (let c = 0; c < firstRowCols; c++) {
      const colorChoice = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
      const { x, y } = getBubbleCenter(0, c);
      ref.grid[0][c] = {
        id: `bubble-shift-0-${c}-${Math.random()}`,
        colorCode: colorChoice.code,
        colorName: colorChoice.name,
        row: 0,
        col: c,
        x,
        y
      };
    }

    // Add alert notification
    addFloatingText("CEILING DESCENT!", CANVAS_WIDTH / 2, 80, "#ff3366");

    // Force check Grid Game Over after row shift
    let gameOverTriggered = false;
    for (let r = 0; r < ref.grid.length; r++) {
      const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      for (let c = 0; c < colLimit; c++) {
        const bubble = ref.grid[r][c];
        if (bubble && bubble.y >= DANGER_Y_LIMIT) {
          gameOverTriggered = true;
          break;
        }
      }
      if (gameOverTriggered) break;
    }

    if (gameOverTriggered) {
      setGameState("GAMEOVER");
      ref.gameState = "GAMEOVER";
      audio.playGameOver();
    }
  }, [getBubbleCenter]);

  // Click handler to shoot
  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const ref = stateRef.current;
    
    if (ref.gameState !== "PLAYING" || !ref.canShoot || ref.flyingBubble) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Launcher origin
    const launcherX = CANVAS_WIDTH / 2;
    const launcherY = CANVAS_HEIGHT - 45;

    // Calculate normalized angle vector
    const dx = clickX - launcherX;
    const dy = clickY - launcherY;
    
    // Don't shoot downwards!
    if (dy >= -10) return;

    const dist = Math.sqrt(dx * dx + dy * dy);
    const speed = 12.5; // Constant shooting speed
    
    const vx = (dx / dist) * speed;
    const vy = (dy / dist) * speed;

    ref.flyingBubble = {
      colorCode: ref.currentLauncherColor.code,
      colorName: ref.currentLauncherColor.name,
      x: launcherX,
      y: launcherY,
      vx,
      vy
    };

    ref.canShoot = false;
    setStats(prev => ({ ...prev, shotsFired: prev.shotsFired + 1 }));
    audio.playShoot();
  }, []);

  // Update Game Logic per Frame
  const updatePhysics = useCallback(() => {
    const ref = stateRef.current;
    if (ref.gameState !== "PLAYING") return;

    // 1. Particle physics
    for (let i = ref.particles.length - 1; i >= 0; i--) {
      const p = ref.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        ref.particles.splice(i, 1);
      }
    }

    // 2. Floating text popups
    for (let i = ref.floatingTexts.length - 1; i >= 0; i--) {
      const t = ref.floatingTexts[i];
      t.y += t.vy;
      t.alpha -= 0.015;
      if (t.alpha <= 0) {
        ref.floatingTexts.splice(i, 1);
      }
    }

    // 3. Falling bubble drops
    for (let i = ref.fallingBubbles.length - 1; i >= 0; i--) {
      const fb = ref.fallingBubbles[i];
      fb.vy += 0.25; // gravity pull
      fb.x += fb.vx;
      fb.y += fb.vy;
      fb.angle += fb.rotationSpeed;
      fb.alpha -= 0.012; // slow fadeout

      if (fb.y > CANVAS_HEIGHT + BUBBLE_DIAMETER || fb.alpha <= 0) {
        ref.fallingBubbles.splice(i, 1);
      }
    }

    // 4. Flying shooter physics and collision check
    if (ref.flyingBubble) {
      const fb = ref.flyingBubble;
      
      // Update coordinates
      fb.x += fb.vx;
      fb.y += fb.vy;

      // Realistic Wall bouncing left/right margins
      if (fb.x <= BUBBLE_RADIUS) {
        fb.vx = -fb.vx;
        fb.x = BUBBLE_RADIUS;
        audio.playBounce();
      } else if (fb.x >= CANVAS_WIDTH - BUBBLE_RADIUS) {
        fb.vx = -fb.vx;
        fb.x = CANVAS_WIDTH - BUBBLE_RADIUS;
        audio.playBounce();
      }

      // Detect collision factors
      let collided = false;

      // 4A. Ceiling intersection
      if (fb.y <= BUBBLE_RADIUS) {
        collided = true;
      }

      // 4B. Collision with existing bubble
      if (!collided) {
        for (let r = 0; r < ref.grid.length; r++) {
          const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < colLimit; c++) {
            const staticBubble = ref.grid[r][c];
            if (staticBubble) {
              const dx = fb.x - staticBubble.x;
              const dy = fb.y - staticBubble.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              // Bounding threshold (slightly smaller than complete diameter for organic overlap snapping)
              if (dist < BUBBLE_DIAMETER * 0.88) {
                collided = true;
                break;
              }
            }
          }
          if (collided) break;
        }
      }

      // 4C. Land & Snap process
      if (collided) {
        // Mathematically find the visually closest EMPTY slot on grid
        let bestRow = 0;
        let bestCol = 0;
        let minDistanceSq = Infinity;

        // Scan reasonable rows list
        for (let r = 0; r < ref.grid.length; r++) {
          const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < colLimit; c++) {
            if (ref.grid[r][c] === null) {
              const center = getBubbleCenter(r, c);
              const dx = fb.x - center.x;
              const dy = fb.y - center.y;
              const distSq = dx * dx + dy * dy;
              
              if (distSq < minDistanceSq) {
                minDistanceSq = distSq;
                bestRow = r;
                bestCol = c;
              }
            }
          }
        }

        // Place bubble in optimal slot coordinates
        const { x, y } = getBubbleCenter(bestRow, bestCol);
        const placedBubble: Bubble = {
          id: `bubble-${bestRow}-${bestCol}-${Math.random()}`,
          colorCode: fb.colorCode,
          colorName: fb.colorName,
          row: bestRow,
          col: bestCol,
          x,
          y
        };

        ref.grid[bestRow][bestCol] = placedBubble;
        ref.flyingBubble = null;

        // Perform recursive Match-3 recursive Flood Fill check starting here
        const matchesQueue: { r: number; c: number }[] = [{ r: bestRow, c: bestCol }];
        const matchingCluster = new Set<string>();
        const seedKey = `${bestRow},${bestCol}`;
        matchingCluster.add(seedKey);

        while (matchesQueue.length > 0) {
          const curr = matchesQueue.shift()!;
          const neighbors = getNeighbors(curr.r, curr.c);

          for (const nb of neighbors) {
            if (nb.r < 0 || nb.r >= ref.grid.length) continue;
            const colLimit = nb.r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
            if (nb.c < 0 || nb.c >= colLimit) continue;

            const cacheKey = `${nb.r},${nb.c}`;
            if (matchingCluster.has(cacheKey)) continue;

            const adjacentB = ref.grid[nb.r]?.[nb.c];
            if (adjacentB && adjacentB.colorCode === fb.colorCode) {
              matchingCluster.add(cacheKey);
              matchesQueue.push({ r: nb.r, c: nb.c });
            }
          }
        }

        // If matched group size is 3 or greater, trigger popping effects!
        if (matchingCluster.size >= 3) {
          let popSequence = 1;
          matchingCluster.forEach(keyStr => {
            const [r, c] = keyStr.split(",").map(Number);
            const b = ref.grid[r][c];
            if (b) {
              // Delete active bubble
              ref.grid[r][c] = null;
              
              // Add glowing sparks
              createExplosion(b.x, b.y, b.colorCode);
              
              // Sequential pop melody trigger!
              setTimeout(() => {
                audio.playPop(popSequence++);
              }, popSequence * 22);
            }
          });

          // Add pop score (+100 for each popped)
          const basePopScore = matchingCluster.size * 100;
          setStats(prev => {
            const nextScore = prev.score + basePopScore;
            const newHigh = Math.max(nextScore, prev.highScore);
            if (newHigh > prev.highScore) {
              localStorage.setItem("bubbleshooter_high_score", String(newHigh));
            }
            return {
              ...prev,
              score: nextScore,
              highScore: newHigh,
              popsCount: prev.popsCount + matchingCluster.size
            };
          });

          addFloatingText(`+${basePopScore} Pop!`, placedBubble.x, placedBubble.y, fb.colorCode);

          // Crucial drop disconnected check!
          dropFloatingBubbles();
        } else {
          // Just lock in play and click lightly
          audio.playPop(1);
        }

        // Shots counters update
        ref.shotsCount -= 1;
        setShotsUntilShift(ref.shotsCount);

        if (ref.shotsCount <= 0) {
          // Time to scroll downward!
          shiftCeilingDown();
          ref.shotsCount = TOTAL_SHOTS_STEPS;
          setShotsUntilShift(TOTAL_SHOTS_STEPS);
        }

        // Check Victory (no bubbles remaining at all!)
        let bubblesRemaining = false;
        for (let r = 0; r < ref.grid.length; r++) {
          const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < colLimit; c++) {
            if (ref.grid[r][c] !== null) {
              bubblesRemaining = true;
              break;
            }
          }
          if (bubblesRemaining) break;
        }

        if (!bubblesRemaining) {
          setGameState("VICTORY");
          ref.gameState = "VICTORY";
          audio.playVictory();
          return;
        }

        // Check Game Over (any bubble locks below danger zone)
        let isGameOver = false;
        for (let r = 0; r < ref.grid.length; r++) {
          const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < colLimit; c++) {
            const b = ref.grid[r][c];
            if (b && b.y >= DANGER_Y_LIMIT) {
              isGameOver = true;
              break;
            }
          }
          if (isGameOver) break;
        }

        if (isGameOver) {
          setGameState("GAMEOVER");
          ref.gameState = "GAMEOVER";
          audio.playGameOver();
          return;
        }

        // Cycle Launcher bullets palette
        const paletteChoices = [...COLOR_PALETTE];
        ref.currentLauncherColor = ref.nextLauncherColor;
        ref.nextLauncherColor = paletteChoices[Math.floor(Math.random() * paletteChoices.length)];
        
        // Re-enable firing
        ref.canShoot = true;
      }
    }
  }, [getBubbleCenter, getNeighbors, dropFloatingBubbles, shiftCeilingDown]);

  // Handle Aiming line calculations
  const captureMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    stateRef.current.mouseX = x;
    stateRef.current.mouseY = y;
  }, []);

  // Main Canvas Render Loop
  useEffect(() => {
    let animationId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const render = () => {
      // 1. Update positions before drawing
      updatePhysics();

      const ref = stateRef.current;

      // 2. Clear canvas with dark futuristic dark slate grid styling
      ctx.fillStyle = "#111827"; // Dark background slate-900
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw subtle tech grid overlay pattern in the background
      ctx.strokeStyle = "rgba(31, 41, 55, 0.5)"; // gray-800
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < CANVAS_WIDTH; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < CANVAS_HEIGHT; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // Draw the glowing red Danger Zone threshold line
      ctx.beginPath();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.7)"; // red-500 Glowing
      ctx.lineWidth = 2.5;
      ctx.moveTo(0, DANGER_Y_LIMIT + BUBBLE_RADIUS);
      ctx.lineTo(CANVAS_WIDTH, DANGER_Y_LIMIT + BUBBLE_RADIUS);
      ctx.stroke();
      ctx.setLineDash([]); // clear dashes

      // Draw Danger Warning text strictly within page limit
      ctx.fillStyle = "rgba(239, 68, 68, 0.5)";
      ctx.font = "italic 600 11px font-mono";
      ctx.fillText("DANGER THRESHOLD LIMIT", 18, DANGER_Y_LIMIT + BUBBLE_RADIUS - 8);

      // 3. Render STATIC grid bubbles with glossy 3D spheres
      for (let r = 0; r < ref.grid.length; r++) {
        const colLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
        for (let c = 0; c < colLimit; c++) {
          const bubble = ref.grid[r][c];
          if (bubble) {
            drawGlossyBubble(ctx, bubble.x, bubble.y, bubble.colorCode);
          }
        }
      }

      // 4. Render active FLYING bubble
      if (fbActive(ref.flyingBubble)) {
        drawGlossyBubble(ctx, ref.flyingBubble!.x, ref.flyingBubble!.y, ref.flyingBubble!.colorCode);
      }

      // 5. Render active FALLING drops
      for (const fb of ref.fallingBubbles) {
        ctx.save();
        ctx.globalAlpha = fb.alpha;
        ctx.translate(fb.x, fb.y);
        ctx.rotate(fb.angle);
        drawGlossyBubble(ctx, 0, 0, fb.colorCode);
        ctx.restore();
      }

      // 6. Draw aiming forecast line with realistic wall reflections
      if (ref.gameState === "PLAYING" && ref.canShoot && !ref.flyingBubble) {
        drawAimingGuide(ctx, ref.mouseX, ref.mouseY);
      }

      // 7. Render shooter/launcher turret at bottom
      drawLauncher(ctx);

      // 8. Render SPARKLING bursting particles
      for (const p of ref.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Render FLOATING pop-up texts
      for (const t of ref.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = t.alpha;
        ctx.fillStyle = t.color;
        ctx.font = "bold 13px font-sans";
        ctx.textAlign = "center";
        
        // Slight backshadow black drop for legibility
        ctx.shadowColor = "rgba(0,0,0,0.8)";
        ctx.shadowBlur = 4;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }

      // Keep animation looping
      animationId = requestAnimationFrame(render);
    };

    // Begin looping
    render();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [updatePhysics]);

  // Helper check to safely cast flying bubble states
  const fbActive = (b: FlyingBubble | null): b is FlyingBubble => {
    return b !== null;
  };

  // Draw 3D glass-morphic sphere gradients on canvas
  const drawGlossyBubble = (ctx: CanvasRenderingContext2D, x: number, y: number, colorHex: string) => {
    ctx.save();
    
    // Ambient color shadow glow
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 10;

    // Draw base opaque circle
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Disable raw shadow for outer gradients
    ctx.shadowBlur = 0;

    // A. 3D Spherical Volume Overlay (Darker shadow offset bottom-right)
    const shadowGrad = ctx.createRadialGradient(
      x + BUBBLE_RADIUS * 0.25,
      y + BUBBLE_RADIUS * 0.25,
      BUBBLE_RADIUS * 0.4,
      x,
      y,
      BUBBLE_RADIUS
    );
    shadowGrad.addColorStop(0, "rgba(0,0,0,0)");
    shadowGrad.addColorStop(0.7, "rgba(0,0,0,0.45)");
    shadowGrad.addColorStop(1, "rgba(0,0,0,0.85)");
    
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // B. Inner glow (Lighter color bloom)
    const reflectionGrad = ctx.createRadialGradient(
      x - BUBBLE_RADIUS * 0.25,
      y - BUBBLE_RADIUS * 0.25,
      BUBBLE_RADIUS * 0.1,
      x,
      y,
      BUBBLE_RADIUS * 0.9
    );
    reflectionGrad.addColorStop(0, "rgba(255,255,255,0.7)");
    reflectionGrad.addColorStop(0.4, "rgba(255,255,255,0.1)");
    reflectionGrad.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = reflectionGrad;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // C. Crisp highlights (tiny white lens flare reflect top-left)
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - BUBBLE_RADIUS * 0.38, y - BUBBLE_RADIUS * 0.38, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Draw Turret and launcher housing dashboard
  const drawLauncher = (ctx: CanvasRenderingContext2D) => {
    const rx = CANVAS_WIDTH / 2;
    const ry = CANVAS_HEIGHT - 45;

    ctx.save();
    
    // Draw solid console base panel housing
    const panelGrad = ctx.createLinearGradient(0, CANVAS_HEIGHT - 60, 0, CANVAS_HEIGHT);
    panelGrad.addColorStop(0, "#1f2937"); // gray-800
    panelGrad.addColorStop(1, "#111827"); // gray-900
    ctx.fillStyle = panelGrad;
    ctx.fillRect(0, CANVAS_HEIGHT - 55, CANVAS_WIDTH, 55);

    // Separator line
    ctx.strokeStyle = "#374151"; // gray-700
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT - 55);
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 55);
    ctx.stroke();

    // 1. Render Preloaded shooter bubble waiting to fly
    const ref = stateRef.current;
    if (ref.gameState === "PLAYING" && ref.canShoot) {
      drawGlossyBubble(ctx, rx, ry - 1, ref.currentLauncherColor.code);
    }

    // 2. Aiming Turret barrel rotation points to mouse
    const dx = ref.mouseX - rx;
    const dy = ref.mouseY - ry;
    const angle = Math.atan2(dy, dx);

    ctx.translate(rx, ry);
    ctx.rotate(angle);

    // Draw stylish launcher nozzle frame
    ctx.strokeStyle = "#4b5563"; // gray-600
    ctx.fillStyle = "#1e293b"; // slate-800
    ctx.lineWidth = 3;
    
    ctx.beginPath();
    // Gun body barrel rectangle pointing along angle rotation
    ctx.roundRect(15, -12, 38, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Metallic barrel ring accents
    ctx.strokeStyle = "#33ccff"; // Neon accent ring
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, -11);
    ctx.lineTo(40, 11);
    ctx.stroke();

    ctx.restore(); // restore rotation transform

    // Draw steady hub core circle over launcher
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(17, 24, 39, 0.8)";
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw Preloaded "NEXT BUBBLE" chamber panel
    const nextBoxX = 54;
    const nextBoxY = CANVAS_HEIGHT - 28;
    
    // Label
    ctx.fillStyle = "#9ca3af"; // gray-400
    ctx.font = "600 10px font-mono";
    ctx.fillText("NEXT BULLET", nextBoxX - 25, nextBoxY - 14);

    // Outer preview ring
    ctx.strokeStyle = "rgba(75, 85, 99, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nextBoxX, nextBoxY, 19, 0, Math.PI * 2);
    ctx.stroke();

    // Render smaller glossy icon for Next
    ctx.save();
    drawGlossyBubble(ctx, nextBoxX, nextBoxY, ref.nextLauncherColor.code);
    ctx.restore();

    // Draw arrows showing bullet shifts direction
    ctx.strokeStyle = "rgba(51, 204, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nextBoxX + 26, nextBoxY - 4);
    ctx.lineTo(nextBoxX + 32, nextBoxY);
    ctx.lineTo(nextBoxX + 26, nextBoxY + 4);
    ctx.stroke();

    // Draw shots steps countdown to drop ceiling
    const dashStartX = CANVAS_WIDTH - 150;
    const dashY = CANVAS_HEIGHT - 28;

    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 10px font-mono";
    ctx.fillText("CEILING DROP DOWN IN", dashStartX, dashY - 14);

    // Draw glowing steps indicators
    for (let i = 0; i < TOTAL_SHOTS_STEPS; i++) {
      const active = i < shotsUntilShift;
      ctx.fillStyle = active ? "#ff3366" : "#374151";
      ctx.shadowColor = active ? "#ff3366" : "transparent";
      ctx.shadowBlur = active ? 6 : 0;
      
      ctx.beginPath();
      ctx.arc(dashStartX + 12 + i * 18, dashY, i === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0; // stop shadows
  };

  // Draw aiming guidance dotted indicator ray reflecting once off borders
  const drawAimingGuide = (ctx: CanvasRenderingContext2D, targetX: number, targetY: number) => {
    const startX = CANVAS_WIDTH / 2;
    const startY = CANVAS_HEIGHT - 45;

    let rx = targetX - startX;
    let ry = targetY - startY;
    if (ry >= -10) return; // ignore downwards

    const length = Math.sqrt(rx * rx + ry * ry);
    let dx = rx / length;
    let dy = ry / length;

    let posX = startX;
    let posY = startY;

    ctx.save();
    ctx.fillStyle = stateRef.current.currentLauncherColor.code;
    ctx.shadowBlur = 8;
    ctx.shadowColor = stateRef.current.currentLauncherColor.code;

    const stepDist = 13.5;
    const totalStepsMax = 32;
    let stepCount = 0;

    while (stepCount < totalStepsMax && posY > BUBBLE_RADIUS) {
      posX += dx * stepDist;
      posY += dy * stepDist;

      // Realistic wall bounces on left and right borders
      if (posX < BUBBLE_RADIUS) {
        dx = -dx;
        posX = BUBBLE_RADIUS;
      } else if (posX > CANVAS_WIDTH - BUBBLE_RADIUS) {
        dx = -dx;
        posX = CANVAS_WIDTH - BUBBLE_RADIUS;
      }

      // Slightly fade pointer dots as they recede further
      const op = 1.0 - (stepCount / totalStepsMax) * 0.75;
      ctx.globalAlpha = op;

      // Render micro dots paths
      ctx.beginPath();
      // alternating size to create dynamic scrolling laser vector look
      ctx.arc(posX, posY, stepCount % 2 === 0 ? 2.8 : 2.0, 0, Math.PI * 2);
      ctx.fill();

      stepCount++;
    }

    ctx.restore();
  };

  const handleMuteBtn = () => {
    const isMuted = audio.toggleSound();
    setSoundMuted(isMuted);
  };

  return (
    <div 
      id="bubble-shooter-game" 
      className="grid grid-cols-1 md:grid-cols-[250px_minmax(320px,540px)_250px] gap-6 w-full max-w-[1074px] mx-auto p-6 bg-[#1e293b] border border-[#334155] rounded-2xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden text-[#f1f5f9] font-sans justify-center items-stretch"
    >
      {/* SIDEBAR LEFT: Stats, Current Waves & Next Bullet */}
      <div className="flex flex-col justify-between py-1 gap-4">
        <div>
          {/* Current Score Stat-box */}
          <div className="sleek-stat-box" id="stat-box-score">
            <div className="sleek-stat-label">Current Score</div>
            <div id="score" className="sleek-stat-value text-sky-400">
              {String(stats.score).padStart(4, "0")}
            </div>
          </div>

          {/* Current Level/Wave Stat-box */}
          <div className="sleek-stat-box" id="stat-box-level">
            <div className="sleek-stat-label">Level</div>
            <div className="sleek-stat-value text-sky-400">
              {String(stats.level).padStart(2, "0")}
            </div>
          </div>

          {/* Next Bubble Stat-box */}
          <div className="sleek-stat-box text-center" id="next-bubble-box">
            <div className="sleek-stat-label">Next Bubble</div>
            <div className="sleek-bubble-preview">
              <div 
                id="nextColor" 
                className="w-10 h-10 rounded-full transition-all duration-300"
                style={{ 
                  backgroundColor: stateRef.current.nextLauncherColor?.code,
                  boxShadow: `0 0 14px ${stateRef.current.nextLauncherColor?.code}, inset 0 2px 4px rgba(255,255,255,0.4)`
                }} 
              />
            </div>
          </div>
        </div>

        {/* Action Controls / Tips */}
        <div className="flex flex-col gap-2.5 p-4 bg-[#0f172a] border border-[#334155] rounded-xl">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-sans font-medium">
            <span className="sleek-key">MOUSE</span> Aim Launcher
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 font-sans font-medium">
            <span className="sleek-key">CLICK</span> Fire Bubble
          </div>
        </div>
      </div>

      {/* CENTER AREA: Full Canvas card arena */}
      <div className="relative flex flex-col bg-[#020617] rounded-xl border border-[#334155] shadow-2xl overflow-hidden self-center w-full max-w-[540px]">
        {/* Top Mini Toolbar inside Canvas Area */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0f172a] border-b border-[#334155]">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" id="status-glow"></div>
            <span className="font-mono text-[11px] text-[#9a3b8] font-bold tracking-wider text-slate-300 uppercase">ACTIVE CODES</span>
          </div>
          
          <div className="flex items-center gap-2.5">
            <button 
              id="info-toggle"
              onClick={() => setShowInstructions(!showInstructions)}
              className="p-1.5 rounded bg-[#1e293b] border border-[#334155] text-slate-300 hover:text-white transition cursor-pointer"
              title="How to Play"
            >
              <HelpCircle size={14} />
            </button>
            <button 
              id="sound-toggle"
              onClick={handleMuteBtn}
              className="p-1.5 rounded bg-[#1e293b] border border-[#334155] text-slate-300 hover:text-white transition cursor-pointer"
              title={soundMuted ? "Unmute" : "Mute Sound"}
            >
              {soundMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            {gameState === "PLAYING" && (
              <button 
                id="pause-toggle"
                onClick={() => { setGameState("PAUSED"); stateRef.current.gameState = "PAUSED"; }}
                className="p-1.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition cursor-pointer"
                title="Pause Game"
              >
                <Pause size={14} />
              </button>
            )}
            <button 
              id="reset-btn"
              onClick={() => resetGame(true)}
              className="p-1.5 rounded bg-sky-500/10 border border-sky-500/20 text-sky-400 hover:bg-sky-500/20 transition cursor-pointer"
              title="Restart"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Canvas Element with Game Over overlays */}
        <div className="relative bg-[#020617] select-none flex justify-center items-center">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onClick={handleCanvasClick}
            onMouseMove={captureMouseMove}
            className="block cursor-crosshair max-w-full h-auto aspect-[540/640] rounded-b-lg"
          />

          {/* OVERLAYS DIRECT PORTAL */}

          {/* 1. Instruction Tutorial Overlay */}
          {showInstructions && (
            <div className="absolute inset-0 z-10 flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-sm">
              <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-5 w-full max-w-sm shadow-2xl text-slate-100">
                <h3 className="font-sans text-lg font-bold mb-3.5 text-sky-400 flex items-center gap-2">
                  <HelpCircle size={18} /> How to Play
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-300 font-sans list-disc list-inside">
                  <li>Aim with the launcher turret. Laser guide rays bounce once.</li>
                  <li>Click to release your active color bullet bubble.</li>
                  <li>Incorporate <strong className="text-sky-400">3 or more</strong> bubbles of equivalent colors to trigger high impact, melodic pops.</li>
                  <li>Dangle and isolates cluster structures to trigger falling droplets.</li>
                  <li>Watch the count indicator down right! Ceilings fall each 6 steps.</li>
                </ul>
                <button
                  id="instructions-dismiss"
                  onClick={() => setShowInstructions(false)}
                  className="mt-5 w-full py-2.5 bg-sky-400 text-slate-950 font-bold rounded-lg hover:bg-sky-300 transition cursor-pointer"
                >
                  GOT IT, START PLAYING!
                </button>
              </div>
            </div>
          )}

          {/* 2. Menu Screen Panel */}
          {gameState === "MENU" && (
            <div className="absolute inset-0 bg-[#020617]/95 backdrop-blur-md flex flex-col items-center justify-center text-center p-6" id="state-menu">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-sky-400 font-mono">ARCADE SIMULATOR</div>
              <h2 className="text-4xl font-sans tracking-tight text-white font-extrabold mb-3">
                BUBBLE <span className="text-sky-400">ARCADE</span>
              </h2>
              <p className="max-w-xs text-slate-400 text-xs mb-8 leading-relaxed font-sans">
                Master wall-bank precision shooting. Clear clusters, isolate color anchors, and trigger cascading drop multipliers.
              </p>
              
              <button
                id="btn-start"
                onClick={() => resetGame(true)}
                className="sleek-btn-action"
              >
                <Play fill="#020617" size={14} className="mr-1" /> START CONSOLE
              </button>
            </div>
          )}

          {/* 3. Paused Screen Panel */}
          {gameState === "PAUSED" && (
            <div className="absolute inset-0 bg-[#020617]/85 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6" id="state-paused">
              <h2 className="text-3xl font-sans text-amber-400 font-bold mb-3">GAME PAUSED</h2>
              <p className="text-slate-400 text-xs mb-6 font-mono">Current points: {stats.score}</p>
              
              <button
                id="btn-resume"
                onClick={() => { setGameState("PLAYING"); stateRef.current.gameState = "PLAYING"; }}
                className="px-6 py-2 bg-amber-400 text-slate-950 font-bold rounded-lg hover:bg-amber-300 transition cursor-pointer shadow-lg"
              >
                RESUME SESSION
              </button>
            </div>
          )}

          {/* 4. Game Over Screen Panel */}
          {gameState === "GAMEOVER" && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6" id="state-gameover">
              <div className="w-12 h-12 bg-rose-500/20 border border-rose-500 text-rose-500 flex items-center justify-center rounded-full mb-3.5 animate-bounce">
                <RotateCcw size={20} />
              </div>
              <h2 className="text-4xl font-sans tracking-wide text-sky-400 font-extrabold mb-2">GAME OVER</h2>
              <p className="text-xs text-[#94a3b8] max-w-xs mb-6 font-sans">
                The bubble rows descended crossed the line with score <strong className="text-white font-mono text-sm">{stats.score}</strong>.
              </p>
              <button
                id="btn-restart-gameover"
                onClick={() => resetGame(true)}
                className="sleek-btn-action"
              >
                RESTART GAME
              </button>
            </div>
          )}

          {/* 5. Victory Screen Panel */}
          {gameState === "VICTORY" && (
            <div className="absolute inset-0 bg-[#020617]/95 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6" id="state-victory">
              <div className="w-14 h-14 bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center rounded-full mb-4">
                <Trophy size={24} className="animate-spin-slow" />
              </div>
              <h2 className="text-3xl font-sans tracking-wide text-sky-400 font-extrabold mb-1.5">WAVE CLEARED!</h2>
              <p className="text-xs text-slate-300 max-w-xs mb-6 font-sans">
                Awesome! You cleared all active anchors on Wave {stats.level} registering <strong className="text-white font-mono text-sm">{stats.score}</strong>.
              </p>
              <div className="flex flex-col gap-2.5 w-48">
                <button
                  id="btn-next-level"
                  onClick={nextLevel}
                  className="w-full py-2.5 bg-sky-400 text-slate-950 font-bold rounded-lg hover:bg-sky-300 transition-all font-sans text-xs"
                >
                  NEXT WAVE (Level {stats.level + 1})
                </button>
                <button
                  id="btn-restart-win"
                  onClick={() => resetGame(true)}
                  className="w-full py-2 bg-[#1e293b] border border-[#334155] text-slate-300 hover:text-white rounded-lg hover:bg-slate-700 transition font-sans text-xs"
                >
                  RESET EVERYTHING
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SIDEBAR RIGHT: All High Scores, Wave Parameters & Target Rules */}
      <div className="flex flex-col justify-between py-1 gap-4">
        <div>
          {/* High Score Card Box */}
          <div className="sleek-stat-box" id="high-score-box">
            <div className="sleek-stat-label">High Score</div>
            <div className="sleek-stat-value text-pink-400">
              {String(stats.highScore).padStart(4, "0")}
            </div>
          </div>

          {/* Sleek Goal Card Box */}
          <div className="sleek-stat-box border-[#38bdf8]/20" id="goal-box">
            <div className="sleek-stat-label text-[#38bdf8]">Goal</div>
            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Clear all active bubble nodes to win a wave. Beware of the step-wise automatic ceiling descent limits!
            </p>
          </div>

          {/* Active Colors Target Box */}
          <div className="sleek-stat-box" id="targets-box">
            <div className="sleek-stat-label mb-2">Available Targets</div>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_PALETTE.map((themeColor) => (
                <span 
                  key={themeColor.name} 
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#020617] text-[9px] font-mono border border-slate-700/60 text-slate-300"
                >
                  <span 
                    className="w-2 h-2 rounded-full" 
                    style={{ 
                      backgroundColor: themeColor.code, 
                      boxShadow: `0 0 6px ${themeColor.code}` 
                    }} 
                  />
                  {themeColor.name.replace("neon-", "")}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Live Metrics aggregate box */}
        <div className="sleek-stat-box text-xs font-mono text-slate-400 flex flex-col gap-2 mt-auto" id="live-performance-metrics">
          <div className="flex justify-between">
            <span>Shots:</span>
            <span className="text-white" id="stat-shots-display">{stats.shotsFired}</span>
          </div>
          <div className="flex justify-between">
            <span>Popped:</span>
            <span className="text-white" id="stat-pops-display">{stats.popsCount}</span>
          </div>
          <div className="flex justify-between">
            <span>Current:</span>
            <span className="text-[#38bdf8]">Wave {stats.level}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

