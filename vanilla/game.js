/**
 * Bubble Shooter Retro Arcade 
 * Optimized Pure Vanilla HTML5 Game Logic Engine
 */

(function() {
  "use strict";

  // --- HTML canvas & HUD bindings ---
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudLevel = document.getElementById("hud-level-indicator");
  const valScore = document.getElementById("val-score");
  const valHighScore = document.getElementById("val-highscore");
  const valShots = document.getElementById("val-shots");
  const valPops = document.getElementById("val-pops");
  const valWave = document.getElementById("val-wave");

  // Overlays
  const overlayMenu = document.getElementById("overlay-menu");
  const overlayInstructions = document.getElementById("overlay-instructions");
  const overlayPaused = document.getElementById("overlay-paused");
  const overlayGameover = document.getElementById("overlay-gameover");
  const overlayVictory = document.getElementById("overlay-victory");

  // Buttons
  const btnStart = document.getElementById("btn-start");
  const btnDismissInstructions = document.getElementById("btn-dismiss-instructions");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartGameover = document.getElementById("btn-restart-gameover");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnRestartVictory = document.getElementById("btn-restart-victory");

  const infoBtn = document.getElementById("info-btn");
  const soundBtn = document.getElementById("sound-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resetRowBtn = document.getElementById("reset-row-btn");

  const pausedMetricsTxt = document.getElementById("paused-metrics-txt");
  const gameoverMetricsTxt = document.getElementById("gameover-metrics-txt");
  const victoryMetricsTxt = document.getElementById("victory-metrics-txt");

  // --- Game Settings & Geometry Constants ---
  const CANVAS_WIDTH = 540;
  const CANVAS_HEIGHT = 640;

  const BUBBLE_RADIUS = 18;
  const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
  const ROW_HEIGHT = 31; // Hexagonal vertical nesting
  const EVEN_ROW_COLS = 15;
  const ODD_ROW_COLS = 14;

  const DANGER_ROW = 15;
  const DANGER_Y_LIMIT = DANGER_ROW * ROW_HEIGHT + BUBBLE_RADIUS; // ~483px
  const TOTAL_SHOTS_STEPS = 6;

  // --- Neon Colors Palette ---
  const COLOR_PALETTE = [
    { name: "neon-red", code: "#ff3366", light: "#ff668c", dark: "#990026" },
    { name: "neon-blue", code: "#33ccff", light: "#66d9ff", dark: "#007799" },
    { name: "neon-green", code: "#39ff14", light: "#70ff56", dark: "#187700" },
    { name: "neon-yellow", code: "#fff700", light: "#ffff66", dark: "#999400" },
    { name: "neon-purple", code: "#b026ff", light: "#cc66ff", dark: "#5d0099" },
    { name: "neon-orange", code: "#ff9933", light: "#ffbb77", dark: "#994c00" }
  ];

  // --- Pure Web Audio API Synthesizer ---
  class AudioSynth {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx && typeof window !== "undefined") {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
          }
        } catch (e) {
          console.warn("Audio Context blocked or not supported", e);
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.init();
      }
      return this.enabled;
    }

    playShoot() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = "sine";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.15);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.start(now);
      osc.stop(now + 0.16);
    }

    playBounce() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.setValueAtTime(450, now + 0.03);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

      osc.start(now);
      osc.stop(now + 0.09);
    }

    playPop(count = 1) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const pitchOffset = Math.min(count * 30, 240);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(400 + pitchOffset, now);
      osc.frequency.exponentialRampToValueAtTime(80 + pitchOffset, now + 0.1);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

      osc.start(now);
      osc.stop(now + 0.13);
    }

    playDrop() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = "sine";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.25);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      osc.start(now);
      osc.stop(now + 0.26);
    }

    playVictory() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
      const duration = 0.085;

      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = "sine";
        osc.frequency.value = freq;

        const trig = now + idx * duration;
        gain.gain.setValueAtTime(0, trig);
        gain.gain.linearRampToValueAtTime(0.12, trig + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.01, trig + 0.2);

        osc.start(trig);
        osc.stop(trig + 0.25);
      });
    }

    playGameOver() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const notes = [392.00, 349.23, 311.13, 261.63, 246.94, 196.00];
      const duration = 0.15;

      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = "triangle";
        osc.frequency.value = freq;

        const trig = now + idx * duration;
        gain.gain.setValueAtTime(0, trig);
        gain.gain.linearRampToValueAtTime(0.15, trig + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.01, trig + 0.35);

        osc.start(trig);
        osc.stop(trig + 0.4);
      });
    }
  }

  const audio = new AudioSynth();

  // --- Dynamic Game State Variables ---
  let gameState = "MENU"; // MENU, PLAYING, PAUSED, GAMEOVER, VICTORY
  let grid = [];
  let flyingBubble = null;
  let currentLauncherColor = null;
  let nextLauncherColor = null;

  let fallingBubbles = [];
  let particles = [];
  let floatingTexts = [];

  // Mouse aim tracking
  let mouseX = CANVAS_WIDTH / 2;
  let mouseY = CANVAS_HEIGHT / 2;

  let shotsFired = 0;
  let popsCount = 0;
  let score = 0;
  let highScore = 0;
  let currentLevel = 1;
  let shotsCount = TOTAL_SHOTS_STEPS;
  let canShoot = true;

  // --- Math Utility Helpers ---
  function getBubbleCenter(row, col) {
    const isOdd = row % 2 === 1;
    const offset = isOdd ? BUBBLE_RADIUS : 0;
    const x = col * BUBBLE_DIAMETER + BUBBLE_RADIUS + offset;
    const y = row * ROW_HEIGHT + BUBBLE_RADIUS;
    return { x, y };
  }

  function getNeighbors(r, c) {
    const neighbors = [];
    const isOdd = r % 2 === 1;

    // horizontal sides
    neighbors.push({ r, c: c - 1 });
    neighbors.push({ r, c: c + 1 });

    if (isOdd) {
      neighbors.push({ r: r - 1, c });
      neighbors.push({ r: r - 1, c: c + 1 });
      neighbors.push({ r: r + 1, c });
      neighbors.push({ r: r + 1, c: c + 1 });
    } else {
      neighbors.push({ r: r - 1, c: c - 1 });
      neighbors.push({ r: r - 1, c });
      neighbors.push({ r: r + 1, c: c - 1 });
      neighbors.push({ r: r + 1, c });
    }
    return neighbors;
  }

  // Generate particle explosion spark
  function createExplosion(x, y, color) {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3.5;
      particles.push({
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
  }

  // Floating text popups
  function addFloatingText(text, x, y, color = "#22d3ee") {
    floatingTexts.push({
      text,
      x,
      y: y - 5,
      color,
      alpha: 1.0,
      vy: -1.2
    });
  }

  // --- Board Reset & Setup ---
  function initializeGrid(level) {
    const newGrid = [];
    const fillRows = Math.min(6 + level, 9);

    for (let r = 0; r < 24; r++) {
      const colsCount = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      const rowArr = [];

      for (let c = 0; c < colsCount; c++) {
        if (r < fillRows) {
          const choice = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
          const { x, y } = getBubbleCenter(r, c);
          rowArr.push({
            id: `b-${r}-${c}-${Math.random()}`,
            colorCode: choice.code,
            colorName: choice.name,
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
  }

  function resetGame(levelReset = false) {
    if (levelReset) {
      score = 0;
      currentLevel = 1;
    }

    shotsFired = 0;
    popsCount = 0;
    shotsCount = TOTAL_SHOTS_STEPS;
    canShoot = true;
    grid = initializeGrid(currentLevel);

    flyingBubble = null;
    fallingBubbles = [];
    particles = [];
    floatingTexts = [];

    // Launcher bullets cycling
    currentLauncherColor = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
    nextLauncherColor = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];

    // Apply states
    setGameState("PLAYING");
    updateHUD();
  }

  // --- Navigation States managers ---
  function setGameState(state) {
    gameState = state;

    // Clear display flags
    overlayMenu.style.display = "none";
    overlayInstructions.style.display = "none";
    overlayPaused.style.display = "none";
    overlayGameover.style.display = "none";
    overlayVictory.style.display = "none";

    if (state === "MENU") {
      overlayMenu.style.display = "flex";
    } else if (state === "PAUSED") {
      pausedMetricsTxt.textContent = `Current Score is ${score} pts on Level ${currentLevel}.`;
      overlayPaused.style.display = "flex";
    } else if (state === "GAMEOVER") {
      gameoverMetricsTxt.innerHTML = `The bubbles crossed the limit threshold line!<br>Final Score: <strong style="color: #ffffff; font-family: monospace;">${score}</strong> points.`;
      overlayGameover.style.display = "flex";
    } else if (state === "VICTORY") {
      victoryMetricsTxt.innerHTML = `Clearance Wave fully completed!<br>Earned Score: <strong style="color: #ffffff; font-family: monospace;">${score}</strong> points.`;
      overlayVictory.style.display = "flex";
    }
  }

  function updateHUD() {
    hudLevel.textContent = `LEVEL ${currentLevel}`;
    valScore.textContent = score;
    valHighScore.textContent = highScore;
    valShots.textContent = shotsFired;
    valPops.textContent = popsCount;
    valWave.textContent = `Wave ${currentLevel}`;
  }

  // --- Search algorithms: connected bubble cascades & drops ---
  function dropFloatingBubbles() {
    const visitedCeiling = new Set();
    const queue = [];

    // Seed direct connection nodes linked on Row 0
    for (let c = 0; c < EVEN_ROW_COLS; c++) {
      if (grid[0]?.[c]) {
        queue.push({ r: 0, c });
        visitedCeiling.add(`0,${c}`);
      }
    }

    // Traversal BFS
    while (queue.length > 0) {
      const curr = queue.shift();
      const neighbors = getNeighbors(curr.r, curr.c);

      for (const nb of neighbors) {
        if (nb.r < 0 || nb.r >= grid.length) continue;
        const cLimit = nb.r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
        if (nb.c < 0 || nb.c >= cLimit) continue;

        const key = `${nb.r},${nb.c}`;
        if (visitedCeiling.has(key)) continue;

        if (grid[nb.r]?.[nb.c]) {
          visitedCeiling.add(key);
          queue.push({ r: nb.r, c: nb.c });
        }
      }
    }

    // Isolate floating elements
    let dropped = 0;
    for (let r = 0; r < grid.length; r++) {
      const cLimit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      for (let c = 0; c < cLimit; c++) {
        const bubble = grid[r][c];
        if (bubble && !visitedCeiling.has(`${r},${c}`)) {
          grid[r][c] = null;
          dropped++;

          fallingBubbles.push({
            colorCode: bubble.colorCode,
            x: bubble.x,
            y: bubble.y,
            vx: (Math.random() - 0.5) * 4,
            vy: -2 - Math.random() * 3,
            angle: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.15,
            alpha: 1.0
          });

          createExplosion(bubble.x, bubble.y, bubble.colorCode);
        }
      }
    }

    if (dropped > 0) {
      audio.playDrop();
      const pointsAdded = dropped * 150;
      score += pointsAdded;
      if (score > highScore) {
        highScore = score;
        localStorage.setItem("bubbleshooter_high_score", String(highScore));
      }
      addFloatingText(`+${pointsAdded} Drops!`, CANVAS_WIDTH / 2, 160, "#39ff14");
      updateHUD();
    }
  }

  // Core clanking board drop
  function shiftCeilingDown() {
    audio.playBounce();

    // Realign bottom lines rows down
    for (let r = grid.length - 1; r > 0; r--) {
      const prevCols = (r - 1) % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      const currCols = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;

      for (let c = 0; c < currCols; c++) {
        let source = null;
        if (c < prevCols) {
          source = grid[r - 1][c];
        }

        if (source) {
          const { x, y } = getBubbleCenter(r, c);
          grid[r][c] = {
            ...source,
            row: r,
            col: c,
            x,
            y
          };
        } else {
          grid[r][c] = null;
        }
      }
    }

    // Empty top row gets replenished
    for (let c = 0; c < EVEN_ROW_COLS; c++) {
      const choice = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
      const { x, y } = getBubbleCenter(0, c);
      grid[0][c] = {
        id: `b-shift-0-${c}-${Math.random()}`,
        colorCode: choice.code,
        colorName: choice.name,
        row: 0,
        col: c,
        x,
        y
      };
    }

    addFloatingText("CEILING DESCENT!", CANVAS_WIDTH / 2, 85, "#ff3366");

    // Recheck Game Over constraints
    let isGameOver = false;
    for (let r = 0; r < grid.length; r++) {
      const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      for (let c = 0; c < limit; c++) {
        const b = grid[r][c];
        if (b && b.y >= DANGER_Y_LIMIT) {
          isGameOver = true;
          break;
        }
      }
      if (isGameOver) break;
    }

    if (isGameOver) {
      setGameState("GAMEOVER");
      audio.playGameOver();
    }
  }

  // --- Game Loop Update Mechanics ---
  function updatePhysics() {
    if (gameState !== "PLAYING") return;

    // 1. Splash Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      if (p.alpha <= 0) particles.splice(i, 1);
    }

    // 2. Texts floating
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const t = floatingTexts[i];
      t.y += t.vy;
      t.alpha -= 0.015;
      if (t.alpha <= 0) floatingTexts.splice(i, 1);
    }

    // 3. Falling bubble objects
    for (let i = fallingBubbles.length - 1; i >= 0; i--) {
      const fb = fallingBubbles[i];
      fb.vy += 0.25;
      fb.x += fb.vx;
      fb.y += fb.vy;
      fb.angle += fb.rotationSpeed;
      fb.alpha -= 0.012;

      if (fb.y > CANVAS_HEIGHT + BUBBLE_DIAMETER || fb.alpha <= 0) {
        fallingBubbles.splice(i, 1);
      }
    }

    // 4. Flying Active Shooter Bubble
    if (flyingBubble) {
      flyingBubble.x += flyingBubble.vx;
      flyingBubble.y += flyingBubble.vy;

      // Wall reflections bounds
      if (flyingBubble.x <= BUBBLE_RADIUS) {
        flyingBubble.vx = -flyingBubble.vx;
        flyingBubble.x = BUBBLE_RADIUS;
        audio.playBounce();
      } else if (flyingBubble.x >= CANVAS_WIDTH - BUBBLE_RADIUS) {
        flyingBubble.vx = -flyingBubble.vx;
        flyingBubble.x = CANVAS_WIDTH - BUBBLE_RADIUS;
        audio.playBounce();
      }

      let collided = false;

      // Ceiling touch
      if (flyingBubble.y <= BUBBLE_RADIUS) {
        collided = true;
      }

      // Bubble overlaps
      if (!collided) {
        for (let r = 0; r < grid.length; r++) {
          const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < limit; c++) {
            const staticB = grid[r][c];
            if (staticB) {
              const dx = flyingBubble.x - staticB.x;
              const dy = flyingBubble.y - staticB.y;
              const dist = Math.sqrt(dx * dx + dy * dy);

              if (dist < BUBBLE_DIAMETER * 0.88) {
                collided = true;
                break;
              }
            }
          }
          if (collided) break;
        }
      }

      // Snapping process
      if (collided) {
        let bestRow = 0;
        let bestCol = 0;
        let minDistSq = Infinity;

        for (let r = 0; r < grid.length; r++) {
          const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < limit; c++) {
            if (grid[r][c] === null) {
              const center = getBubbleCenter(r, c);
              const dx = flyingBubble.x - center.x;
              const dy = flyingBubble.y - center.y;
              const distSq = dx * dx + dy * dy;

              if (distSq < minDistSq) {
                minDistSq = distSq;
                bestRow = r;
                bestCol = c;
              }
            }
          }
        }

        const { x, y } = getBubbleCenter(bestRow, bestCol);
        grid[bestRow][bestCol] = {
          id: `b-${bestRow}-${bestCol}-${Math.random()}`,
          colorCode: flyingBubble.colorCode,
          colorName: flyingBubble.colorName,
          row: bestRow,
          col: bestCol,
          x,
          y
        };

        const currentC = flyingBubble.colorCode;
        flyingBubble = null;

        // BFS Search same colors
        const matchQueue = [{ r: bestRow, c: bestCol }];
        const matchedGroup = new Set();
        matchedGroup.add(`${bestRow},${bestCol}`);

        while (matchQueue.length > 0) {
          const cur = matchQueue.shift();
          const neighbors = getNeighbors(cur.r, cur.c);

          for (const nb of neighbors) {
            if (nb.r < 0 || nb.r >= grid.length) continue;
            const limit = nb.r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
            if (nb.c < 0 || nb.c >= limit) continue;

            const key = `${nb.r},${nb.c}`;
            if (matchedGroup.has(key)) continue;

            const targetBubble = grid[nb.r]?.[nb.c];
            if (targetBubble && targetBubble.colorCode === currentC) {
              matchedGroup.add(key);
              matchQueue.push({ r: nb.r, c: nb.c });
            }
          }
        }

        // Trigger Popping
        if (matchedGroup.size >= 3) {
          let seq = 1;
          matchedGroup.forEach(keyStr => {
            const [r, c] = keyStr.split(",").map(Number);
            const b = grid[r][c];
            if (b) {
              grid[r][c] = null;
              createExplosion(b.x, b.y, b.colorCode);
              setTimeout(() => {
                audio.playPop(seq++);
              }, seq * 22);
            }
          });

          const countScored = matchedGroup.size * 100;
          score += countScored;
          popsCount += matchedGroup.size;
          
          if (score > highScore) {
            highScore = score;
            localStorage.setItem("bubbleshooter_high_score", String(highScore));
          }

          addFloatingText(`+${countScored} Pop!`, x, y, currentC);

          // Disconnected structures checking
          dropFloatingBubbles();
        } else {
          audio.playPop(1);
        }

        shotsCount--;
        if (shotsCount <= 0) {
          shiftCeilingDown();
          shotsCount = TOTAL_SHOTS_STEPS;
        }

        // Check Victory
        let rem = false;
        for (let r = 0; r < grid.length; r++) {
          const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < limit; c++) {
            if (grid[r][c]) {
              rem = true;
              break;
            }
          }
          if (rem) break;
        }

        if (!rem) {
          setGameState("VICTORY");
          audio.playVictory();
          return;
        }

        // Check Game Over
        let isOver = false;
        for (let r = 0; r < grid.length; r++) {
          const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
          for (let c = 0; c < limit; c++) {
            const b = grid[r][c];
            if (b && b.y >= DANGER_Y_LIMIT) {
              isOver = true;
              break;
            }
          }
          if (isOver) break;
        }

        if (isOver) {
          setGameState("GAMEOVER");
          audio.playGameOver();
          return;
        }

        // Bullets rotation cycling
        currentLauncherColor = nextLauncherColor;
        nextLauncherColor = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
        canShoot = true;
        updateHUD();
      }
    }
  }

  // --- Render paint commands ---
  function drawGlossyBubble(x, y, colorHex) {
    ctx.save();
    
    // Ambient backshadow bloom
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 10;

    // Fill circle
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0; // standard clean

    // Bottom shadow overlay gradient
    const shadowG = ctx.createRadialGradient(
      x + BUBBLE_RADIUS * 0.25,
      y + BUBBLE_RADIUS * 0.25,
      BUBBLE_RADIUS * 0.4,
      x,
      y,
      BUBBLE_RADIUS
    );
    shadowG.addColorStop(0, "rgba(0,0,0,0)");
    shadowG.addColorStop(0.7, "rgba(0,0,0,0.45)");
    shadowG.addColorStop(1, "rgba(0,0,0,0.85)");
    
    ctx.fillStyle = shadowG;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Top reflection high gradient
    const reflectionG = ctx.createRadialGradient(
      x - BUBBLE_RADIUS * 0.25,
      y - BUBBLE_RADIUS * 0.25,
      BUBBLE_RADIUS * 0.1,
      x,
      y,
      BUBBLE_RADIUS * 0.9
    );
    reflectionG.addColorStop(0, "rgba(255,255,255,0.7)");
    reflectionG.addColorStop(0.4, "rgba(255,255,255,0.1)");
    reflectionG.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = reflectionG;
    ctx.beginPath();
    ctx.arc(x, y, BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // White glare highlight
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - BUBBLE_RADIUS * 0.38, y - BUBBLE_RADIUS * 0.38, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawLauncher() {
    const rx = CANVAS_WIDTH / 2;
    const ry = CANVAS_HEIGHT - 45;

    ctx.save();

    // Panel support panel base
    const grad = ctx.createLinearGradient(0, CANVAS_HEIGHT - 60, 0, CANVAS_HEIGHT);
    grad.addColorStop(0, "#1f2937");
    grad.addColorStop(1, "#111827");
    ctx.fillStyle = grad;
    ctx.fillRect(0, CANVAS_HEIGHT - 55, CANVAS_WIDTH, 55);

    // Separators line
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT - 55);
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 55);
    ctx.stroke();

    // Bullet ready
    if (gameState === "PLAYING" && canShoot) {
      drawGlossyBubble(rx, ry, currentLauncherColor.code);
    }

    // Rotate gun assembly pointing angle
    const dx = mouseX - rx;
    const dy = mouseY - ry;
    const angle = Math.atan2(dy, dx);

    ctx.translate(rx, ry);
    ctx.rotate(angle);

    // Nozzle nozzle container
    ctx.strokeStyle = "#4b5563";
    ctx.fillStyle = "#1e293b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(15, -12, 38, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Nozzle neon band ring accent
    ctx.strokeStyle = "#33ccff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, -11);
    ctx.lineTo(40, 11);
    ctx.stroke();

    ctx.restore();

    // Hub lock core
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(17, 24, 39, 0.85)";
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // NEXT previews box
    const previewX = 54;
    const previewY = CANVAS_HEIGHT - 28;

    ctx.fillStyle = "#9ca3af";
    ctx.font = "bold 9px monospace";
    ctx.fillText("NEXT BULLET", previewX - 25, previewY - 14);

    // Ring holder circle
    ctx.strokeStyle = "rgba(75, 85, 99, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(previewX, previewY, 19, 0, Math.PI * 2);
    ctx.stroke();

    drawGlossyBubble(previewX, previewY, nextLauncherColor?.code || "#fff");

    // Dynamic bullet movement indicator arrows
    ctx.strokeStyle = "rgba(51, 204, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(previewX + 26, previewY - 4);
    ctx.lineTo(previewX + 32, previewY);
    ctx.lineTo(previewX + 26, previewY + 4);
    ctx.stroke();

    // Shift steps ticks counters
    const dashStartX = CANVAS_WIDTH - 150;
    const dashY = CANVAS_HEIGHT - 28;

    ctx.fillStyle = "#9ca3af";
    ctx.font = "bold 9px monospace";
    ctx.fillText("CEILING DROP DOWN IN", dashStartX, dashY - 14);

    // Light indicators
    for (let i = 0; i < TOTAL_SHOTS_STEPS; i++) {
      const active = i < shotsCount;
      ctx.fillStyle = active ? "#ff3366" : "#374151";
      ctx.shadowColor = active ? "#ff3366" : "transparent";
      ctx.shadowBlur = active ? 6 : 0;

      ctx.beginPath();
      ctx.arc(dashStartX + 12 + i * 18, dashY, i === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function drawAimingGuide() {
    const rx = CANVAS_WIDTH / 2;
    const ry = CANVAS_HEIGHT - 45;

    let rDistX = mouseX - rx;
    let rDistY = mouseY - ry;
    if (rDistY >= -10) return; // avoid inverted guides

    const sizeLen = Math.sqrt(rDistX * rDistX + rDistY * rDistY);
    let dx = rDistX / sizeLen;
    let dy = rDistY / sizeLen;

    let px = rx;
    let py = ry;

    ctx.save();
    ctx.fillStyle = currentLauncherColor.code;
    ctx.shadowBlur = 8;
    ctx.shadowColor = currentLauncherColor.code;

    const stepLength = 13.5;
    const stepsLimitMax = 32;
    let currentStep = 0;

    while (currentStep < stepsLimitMax && py > BUBBLE_RADIUS) {
      px += dx * stepLength;
      py += dy * stepLength;

      // side walls reflection bounce math
      if (px < BUBBLE_RADIUS) {
        dx = -dx;
        px = BUBBLE_RADIUS;
      } else if (px > CANVAS_WIDTH - BUBBLE_RADIUS) {
        dx = -dx;
        px = CANVAS_WIDTH - BUBBLE_RADIUS;
      }

      ctx.globalAlpha = 1.0 - (currentStep / stepsLimitMax) * 0.75;
      ctx.beginPath();
      ctx.arc(px, py, currentStep % 2 === 0 ? 2.8 : 2.0, 0, Math.PI * 2);
      ctx.fill();

      currentStep++;
    }

    ctx.restore();
  }

  // Draw full interface elements per Frame
  function paintRender() {
    // 1. Core Physics updates
    updatePhysics();

    // 2. Refresh background slate Grid
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Matrix tech mesh drawing
    ctx.strokeStyle = "rgba(31, 41, 55, 0.5)";
    ctx.lineWidth = 1;
    const space = 40;
    for (let x = 0; x < CANVAS_WIDTH; x += space) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_HEIGHT; y += space) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Glowing Limit Zone line
    ctx.beginPath();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.7)";
    ctx.lineWidth = 2.5;
    ctx.moveTo(0, DANGER_Y_LIMIT + BUBBLE_RADIUS);
    ctx.lineTo(CANVAS_WIDTH, DANGER_Y_LIMIT + BUBBLE_RADIUS);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(239, 68, 68, 0.5)";
    ctx.font = "italic 600 11px monospace";
    ctx.fillText("DANGER THRESHOLD LIMIT", 18, DANGER_Y_LIMIT + BUBBLE_RADIUS - 8);

    // 3. Render STATIC grid
    for (let r = 0; r < grid.length; r++) {
      const limit = r % 2 === 1 ? ODD_ROW_COLS : EVEN_ROW_COLS;
      for (let c = 0; c < limit; c++) {
        const b = grid[r][c];
        if (b) {
          drawGlossyBubble(b.x, b.y, b.colorCode);
        }
      }
    }

    // 4. Render flying ball
    if (flyingBubble) {
      drawGlossyBubble(flyingBubble.x, flyingBubble.y, flyingBubble.colorCode);
    }

    // 5. Render falling drops
    for (const b of fallingBubbles) {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      drawGlossyBubble(0, 0, b.colorCode);
      ctx.restore();
    }

    // 6. Draw laser line path
    if (gameState === "PLAYING" && canShoot && !flyingBubble) {
      drawAimingGuide();
    }

    // 7. Render shooter assembling console
    drawLauncher();

    // 8. Particle Sparks
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Floating score popups
    for (const t of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = t.color;
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.8)";
      ctx.shadowBlur = 4;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    requestAnimationFrame(paintRender);
  }

  // --- Click Launching triggers ---
  function releaseBullet(clickX, clickY) {
    if (gameState !== "PLAYING" || !canShoot || flyingBubble) return;

    const rx = CANVAS_WIDTH / 2;
    const ry = CANVAS_HEIGHT - 45;

    const dx = clickX - rx;
    const dy = clickY - ry;
    if (dy >= -10) return; // avoid downward bullet traps

    const size = Math.sqrt(dx * dx + dy * dy);
    const speed = 12.5;

    flyingBubble = {
      colorCode: currentLauncherColor.code,
      colorName: currentLauncherColor.name,
      x: rx,
      y: ry,
      vx: (dx / size) * speed,
      vy: (dy / size) * speed
    };

    canShoot = false;
    shotsFired++;
    audio.playShoot();
    updateHUD();
  }

  // --- Event Listeners and Setup ---
  canvas.addEventListener("mousemove", function(e) {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  });

  canvas.addEventListener("click", function(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    releaseBullet(x, y);
  });

  // Top Nav Events
  infoBtn.addEventListener("click", function() {
    overlayInstructions.style.display = "flex";
  });

  btnDismissInstructions.addEventListener("click", function() {
    overlayInstructions.style.display = "none";
  });

  soundBtn.addEventListener("click", function() {
    const active = audio.toggle();
    soundBtn.textContent = active ? "🔊" : "🔇";
  });

  pauseBtn.addEventListener("click", function() {
    if (gameState === "PLAYING") {
      setGameState("PAUSED");
    }
  });

  btnResume.addEventListener("click", function() {
    setGameState("PLAYING");
  });

  resetRowBtn.addEventListener("click", function() {
    resetGame(true);
  });

  // Overlays clicks
  btnStart.addEventListener("click", function() {
    resetGame(true);
  });

  btnRestartGameover.addEventListener("click", function() {
    resetGame(true);
  });

  btnRestartVictory.addEventListener("click", function() {
    resetGame(true);
  });

  btnNextLevel.addEventListener("click", function() {
    currentLevel++;
    resetGame(false);
  });

  // Load High Score Local Cache
  try {
    const hs = localStorage.getItem("bubbleshooter_high_score");
    if (hs) {
      highScore = parseInt(hs, 10);
      valHighScore.textContent = highScore;
    }
  } catch (e) {
    console.warn("Could not read local cache", e);
  }

  // Start Frame Renderer loops
  paintRender();

})();
