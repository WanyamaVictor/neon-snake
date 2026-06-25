/* Neon Snake — a juicy modern take on the classic.
   Pure canvas, no dependencies. */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const GRID = 24;                 // cells per row/column
const CELL = canvas.width / GRID;

const els = {
  score: document.getElementById("score"),
  best: document.getElementById("best"),
  combo: document.getElementById("combo"),
  overlay: document.getElementById("overlay"),
  title: document.getElementById("overlay-title"),
  text: document.getElementById("overlay-text"),
  startBtn: document.getElementById("start-btn"),
};

let snake, dir, nextDir, food, score, best, combo, comboTimer;
let speed, moveAcc, running, paused, particles, shake;
let lastTime = 0;

best = Number(localStorage.getItem("neonSnakeBest") || 0);
els.best.textContent = best;

function reset() {
  snake = [{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  score = 0;
  combo = 1;
  comboTimer = 0;
  speed = 7;            // cells per second
  moveAcc = 0;
  particles = [];
  shake = 0;
  spawnFood();
  updateHud();
}

function spawnFood() {
  let p;
  do {
    p = { x: (Math.random() * GRID) | 0, y: (Math.random() * GRID) | 0 };
  } while (snake.some((s) => s.x === p.x && s.y === p.y));
  food = p;
}

function updateHud() {
  els.score.textContent = score;
  els.best.textContent = best;
  els.combo.textContent = "x" + combo;
}

function burst(cx, cy, color, n = 18) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * 4;
    particles.push({
      x: cx, y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 1,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function step() {
  dir = nextDir;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  // wall + self collision
  const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
  const hitSelf = snake.some((s) => s.x === head.x && s.y === head.y);
  if (hitWall || hitSelf) return gameOver();

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    // combo if eaten quickly
    combo = comboTimer > 0 ? Math.min(combo + 1, 9) : 1;
    comboTimer = 2.2;
    score += 10 * combo;
    if (score > best) {
      best = score;
      localStorage.setItem("neonSnakeBest", best);
    }
    speed = Math.min(16, speed + 0.25);
    shake = 6;
    burst(
      food.x * CELL + CELL / 2,
      food.y * CELL + CELL / 2,
      combo >= 3 ? "#ff2bd6" : "#ffe600",
      14 + combo * 3
    );
    spawnFood();
    updateHud();
  } else {
    snake.pop();
  }
}

function gameOver() {
  running = false;
  shake = 18;
  burst(
    snake[0].x * CELL + CELL / 2,
    snake[0].y * CELL + CELL / 2,
    "#00f0ff",
    40
  );
  els.title.textContent = "GAME OVER";
  els.text.innerHTML = `You scored <b style="color:#fff">${score}</b>.<br>${
    score >= best ? "🏆 New best!" : "Best is " + best + "."
  }`;
  els.startBtn.textContent = "PLAY AGAIN";
  setTimeout(() => els.overlay.classList.remove("hidden"), 450);
}

function start() {
  reset();
  running = true;
  paused = false;
  els.overlay.classList.add("hidden");
}

/* ---------- rendering ---------- */
function drawGrid() {
  ctx.strokeStyle = "rgba(0,240,255,0.05)";
  ctx.lineWidth = 1;
  for (let i = 1; i < GRID; i++) {
    ctx.beginPath();
    ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL); ctx.stroke();
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.85;
    if (shake < 0.5) shake = 0;
  }

  drawGrid();

  // food (pulsing orb)
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
  ctx.shadowBlur = 20 + pulse * 14;
  ctx.shadowColor = "#ffe600";
  ctx.fillStyle = "#ffe600";
  const fx = food.x * CELL + CELL / 2;
  const fy = food.y * CELL + CELL / 2;
  ctx.beginPath();
  ctx.arc(fx, fy, CELL * 0.3 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();

  // snake
  for (let i = snake.length - 1; i >= 0; i--) {
    const s = snake[i];
    const t = i / snake.length;
    const head = i === 0;
    ctx.shadowBlur = head ? 24 : 12;
    ctx.shadowColor = head ? "#00f0ff" : "#ff2bd6";
    const c1 = head ? "#bdfcff" : "#00f0ff";
    const c2 = "#ff2bd6";
    ctx.fillStyle = lerpColor(c1, c2, t);
    const pad = head ? 1 : 2 + t * 2;
    roundRect(s.x * CELL + pad, s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 6);
  }
  ctx.shadowBlur = 0;

  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function lerpColor(a, b, t) {
  const ah = parseInt(a.slice(1), 16), bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 255, ag = (ah >> 8) & 255, ab = ah & 255;
  const br = (bh >> 16) & 255, bg = (bh >> 8) & 255, bb = bh & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

/* ---------- loop ---------- */
function loop(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000) || 0;
  lastTime = time;

  if (running && !paused) {
    moveAcc += dt;
    const interval = 1 / speed;
    while (moveAcc >= interval) {
      moveAcc -= interval;
      step();
      if (!running) break;
    }
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) { combo = 1; updateHud(); }
    }
  }

  // update particles every frame
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.92; p.vy *= 0.92;
    p.life -= dt * 1.6;
  }
  particles = particles.filter((p) => p.life > 0);

  draw();
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
const KEYMAP = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};

window.addEventListener("keydown", (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (KEYMAP[k]) {
    e.preventDefault();
    const [x, y] = KEYMAP[k];
    // prevent 180° reversal
    if (x !== -dir.x || y !== -dir.y) nextDir = { x, y };
  } else if (k === "p") {
    if (running) paused = !paused;
  } else if (k === " ") {
    if (!running) start();
  }
});

els.startBtn.addEventListener("click", start);

// swipe controls for touch
let touchStart = null;
canvas.addEventListener("touchstart", (e) => {
  touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
canvas.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.x;
  const dy = e.changedTouches[0].clientY - touchStart.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (Math.abs(dx) > 20 && (Math.sign(dx) !== -dir.x)) nextDir = { x: Math.sign(dx), y: 0 };
  } else {
    if (Math.abs(dy) > 20 && (Math.sign(dy) !== -dir.y)) nextDir = { x: 0, y: Math.sign(dy) };
  }
  touchStart = null;
}, { passive: true });

reset();
requestAnimationFrame(loop);
