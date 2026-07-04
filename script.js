/* neon-snake v1.1.0 */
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
  muteBtn: document.getElementById("mute-btn"),
  difficulty: document.getElementById("difficulty"),
};

/* ---------- audio (WebAudio, no files) ---------- */
const AudioFX = (() => {
  let ac = null;
  let muted = localStorage.getItem("neonSnakeMuted") === "1";

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ac = new AC(); } catch (e) { ac = null; }
    }
    if (ac && ac.state === "suspended") ac.resume();
    return ac;
  }

  // simple enveloped oscillator voice
  function tone(freq, dur, type = "sine", gain = 0.2, when = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  return {
    // blip that gets richer/higher as the combo climbs
    eat(combo) {
      if (muted) return;
      const base = 420 + combo * 55;
      tone(base, 0.12, "triangle", 0.16);
      if (combo > 1) tone(base * 1.5, 0.14, "sine", 0.07, 0.02);
      if (combo >= 4) tone(base * 2, 0.12, "sine", 0.05, 0.04);
    },
    // sparkly arpeggio for the golden bonus
    bonus() {
      if (muted) return;
      tone(880, 0.14, "sine", 0.15);
      tone(1320, 0.16, "sine", 0.12, 0.06);
      tone(1760, 0.20, "sine", 0.10, 0.12);
    },
    // low crunchy descent on death
    crash() {
      if (muted) return;
      const c = ensure();
      if (!c) return;
      const t0 = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, t0);
      osc.frequency.exponentialRampToValueAtTime(60, t0 + 0.55);
      g.gain.setValueAtTime(0.28, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.62);
      tone(90, 0.5, "square", 0.14, 0.02);
    },
    resume() { ensure(); },
    isMuted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem("neonSnakeMuted", muted ? "1" : "0");
      if (!muted) ensure();
      return muted;
    },
  };
})();

/* ---------- difficulty ---------- */
const DIFFICULTIES = {
  chill:  { speed: 5,  max: 12, ramp: 0.15 },
  normal: { speed: 7,  max: 16, ramp: 0.25 },
  insane: { speed: 11, max: 22, ramp: 0.35 },
};
let difficulty = localStorage.getItem("neonSnakeDiff");
if (!DIFFICULTIES[difficulty]) difficulty = "normal";

let snake, dir, nextDir, food, bonus, bonusCooldown;
let score, best, combo, comboTimer;
let speed, moveAcc, running, paused, particles, shake;
let lastTime = 0;

best = Number(localStorage.getItem("neonSnakeBest") || 0);
els.best.textContent = best;

function randRange(a, b) { return a + Math.random() * (b - a); }

function reset() {
  snake = [{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }];
  dir = { x: 1, y: 0 };
  nextDir = { x: 1, y: 0 };
  score = 0;
  combo = 1;
  comboTimer = 0;
  speed = DIFFICULTIES[difficulty].speed;   // base speed from difficulty
  moveAcc = 0;
  particles = [];
  shake = 0;
  bonus = null;
  bonusCooldown = randRange(6, 11);
  spawnFood();
  updateHud();
}

function occupied(x, y) {
  if (food && food.x === x && food.y === y) return true;
  if (bonus && bonus.x === x && bonus.y === y) return true;
  return snake.some((s) => s.x === x && s.y === y);
}

function spawnFood() {
  let p;
  do {
    p = { x: (Math.random() * GRID) | 0, y: (Math.random() * GRID) | 0 };
  } while (snake.some((s) => s.x === p.x && s.y === p.y) || (bonus && bonus.x === p.x && bonus.y === p.y));
  food = p;
}

function spawnBonus() {
  let p, tries = 0;
  do {
    p = { x: (Math.random() * GRID) | 0, y: (Math.random() * GRID) | 0 };
    tries++;
  } while (occupied(p.x, p.y) && tries < 60);
  if (tries >= 60) return;                    // board too full, skip
  bonus = { x: p.x, y: p.y, ttl: 5.5, age: 0 };
}

function updateHud() {
  els.score.textContent = score;
  els.best.textContent = best;
  els.combo.textContent = "x" + combo;
}

function burst(cx, cy, color, n = 18, spread = 4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * spread;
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

function recordBest() {
  if (score > best) {
    best = score;
    localStorage.setItem("neonSnakeBest", best);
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

  let ate = false;

  // golden bonus orb (extra points + distinct burst)
  if (bonus && head.x === bonus.x && head.y === bonus.y) {
    score += 50;
    recordBest();
    shake = 10;
    burst(bonus.x * CELL + CELL / 2, bonus.y * CELL + CELL / 2, "#ffd700", 34, 6);
    burst(bonus.x * CELL + CELL / 2, bonus.y * CELL + CELL / 2, "#ffffff", 14, 3);
    bonus = null;
    bonusCooldown = randRange(8, 14);
    AudioFX.bonus();
    updateHud();
    ate = true;
  }

  if (head.x === food.x && head.y === food.y) {
    // combo if eaten quickly
    combo = comboTimer > 0 ? Math.min(combo + 1, 9) : 1;
    comboTimer = 2.2;
    score += 10 * combo;
    recordBest();
    speed = Math.min(DIFFICULTIES[difficulty].max, speed + DIFFICULTIES[difficulty].ramp);
    shake = 6;
    burst(
      food.x * CELL + CELL / 2,
      food.y * CELL + CELL / 2,
      combo >= 3 ? "#ff2bd6" : "#ffe600",
      14 + combo * 3
    );
    AudioFX.eat(combo);
    spawnFood();
    updateHud();
    ate = true;
  }

  if (!ate) snake.pop();
}

function gameOver() {
  running = false;
  shake = 18;
  bonus = null;
  AudioFX.crash();
  burst(
    snake[0].x * CELL + CELL / 2,
    snake[0].y * CELL + CELL / 2,
    "#00f0ff",
    40
  );
  const isBest = score >= best;
  els.title.textContent = "GAME OVER";
  els.text.innerHTML = `You scored <b style="color:#fff">${score}</b>.<br>${
    isBest ? '<b style="color:#ffe600">NEW BEST!</b>' : "Best is " + best + "."
  }`;
  els.startBtn.textContent = "PLAY AGAIN";
  els.overlay.classList.add("over");
  setTimeout(() => els.overlay.classList.remove("hidden"), 450);
}

function start() {
  AudioFX.resume();          // unlock audio on user gesture
  reset();
  running = true;
  paused = false;
  els.overlay.classList.remove("over");
  els.overlay.classList.add("hidden");
}

/* ---------- rendering ---------- */
function drawBackground(time) {
  // pulsing radial glow behind the grid
  const cx = canvas.width / 2, cy = canvas.height / 2;
  const bp = 0.5 + 0.5 * Math.sin(time / 1400);
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, canvas.width * 0.72);
  grad.addColorStop(0, `rgba(24, 20, 66, ${0.22 + bp * 0.16})`);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawGrid(time) {
  const glow = 0.04 + 0.035 * (0.5 + 0.5 * Math.sin(time / 900));
  ctx.strokeStyle = `rgba(0,240,255,${glow})`;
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

function drawEyes(head) {
  const cx = head.x * CELL + CELL / 2;
  const cy = head.y * CELL + CELL / 2;
  const fx = dir.x, fy = dir.y;   // travel direction
  const px = -fy, py = fx;        // perpendicular
  const side = CELL * 0.19;
  const fwd = CELL * 0.10;
  const r = CELL * 0.12;
  ctx.shadowBlur = 0;
  for (const s of [1, -1]) {
    const ex = cx + fx * fwd + px * side * s;
    const ey = cy + fy * fwd + py * side * s;
    // dark socket
    ctx.fillStyle = "#04060f";
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
    // pupil shifted toward travel direction
    ctx.fillStyle = "#eaffff";
    ctx.beginPath();
    ctx.arc(ex + fx * r * 0.4, ey + fy * r * 0.4, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.85;
    if (shake < 0.5) shake = 0;
  }

  drawBackground(time);
  drawGrid(time);

  // food (pulsing orb)
  const pulse = 0.5 + 0.5 * Math.sin(time / 180);
  ctx.shadowBlur = 20 + pulse * 14;
  ctx.shadowColor = "#ffe600";
  ctx.fillStyle = "#ffe600";
  const fx = food.x * CELL + CELL / 2;
  const fy = food.y * CELL + CELL / 2;
  ctx.beginPath();
  ctx.arc(fx, fy, CELL * 0.3 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();

  // golden bonus orb (with rotating ring + fade when about to vanish)
  if (bonus) {
    const bx = bonus.x * CELL + CELL / 2;
    const by = bonus.y * CELL + CELL / 2;
    const bpulse = 0.5 + 0.5 * Math.sin(time / 90);
    // blink faster in its final second
    const alpha = bonus.ttl < 1.2 ? (0.35 + 0.65 * Math.abs(Math.sin(time / 70))) : 1;
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 26 + bpulse * 16;
    ctx.shadowColor = "#ffd700";
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(bx, by, CELL * 0.34 + bpulse * 2, 0, Math.PI * 2);
    ctx.fill();
    // rotating outer ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, CELL * 0.46, bonus.age * 3, bonus.age * 3 + Math.PI * 1.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // snake
  let headCell = null;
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
    if (head) headCell = s;
  }
  ctx.shadowBlur = 0;
  if (headCell) drawEyes(headCell);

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
    // bonus orb lifecycle
    if (bonus) {
      bonus.ttl -= dt;
      bonus.age += dt;
      if (bonus.ttl <= 0) { bonus = null; bonusCooldown = randRange(8, 14); }
    } else {
      bonusCooldown -= dt;
      if (bonusCooldown <= 0) spawnBonus();
    }
  }

  // update particles every frame
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.92; p.vy *= 0.92;
    p.life -= dt * 1.6;
  }
  particles = particles.filter((p) => p.life > 0);

  draw(time);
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
  } else if (k === "m") {
    setMuteUI(AudioFX.toggle());
  }
});

els.startBtn.addEventListener("click", start);

/* ---------- mute toggle ---------- */
function setMuteUI(muted) {
  els.muteBtn.textContent = muted ? "SOUND OFF" : "SOUND ON";
  els.muteBtn.classList.toggle("muted", muted);
}
els.muteBtn.addEventListener("click", () => {
  AudioFX.resume();
  setMuteUI(AudioFX.toggle());
});
setMuteUI(AudioFX.isMuted());

/* ---------- difficulty selector ---------- */
function setDifficultyUI() {
  els.difficulty.querySelectorAll(".diff-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.diff === difficulty);
  });
}
els.difficulty.addEventListener("click", (e) => {
  const btn = e.target.closest(".diff-btn");
  if (!btn) return;
  difficulty = btn.dataset.diff;
  localStorage.setItem("neonSnakeDiff", difficulty);
  setDifficultyUI();
  if (!running) { reset(); }   // apply immediately on the start screen
});
setDifficultyUI();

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
