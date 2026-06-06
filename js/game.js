(function () {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const startBtn = document.getElementById("start-btn");
  const scoreEl = document.getElementById("score");
  const waveEl = document.getElementById("wave");
  const livesEl = document.getElementById("lives");

  const keys = new Set();
  let running = false;
  let paused = false;
  let score = 0;
  let wave = 1;
  let lives = 3;
  let shake = 0;
  let spawnTimer = 0;
  let fireCooldown = 0;
  let time = 0;

  const stars = [];
  const bullets = [];
  const aliens = [];
  const particles = [];
  const explosions = [];

  const player = {
    x: 0,
    y: 0,
    w: 44,
    h: 52,
    speed: 380,
    invuln: 0,
    enginePhase: 0,
  };

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (!running) {
      player.x = canvas.width / 2;
      player.y = canvas.height * 0.78;
    }
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 160; i += 1) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        z: rand(0.2, 1.4),
        size: rand(0.5, 2.2),
        twinkle: rand(0, Math.PI * 2),
      });
    }
  }

  function spawnExplosion(x, y, color, count = 18, speed = 220) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const spd = rand(speed * 0.3, speed);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: rand(0.3, 0.9),
        maxLife: 0.9,
        size: rand(2, 5),
        color,
      });
    }
    explosions.push({ x, y, r: 8, life: 0.35, color });
  }

  function spawnAlien() {
    const types = [
      { w: 36, h: 36, hp: 1, speed: rand(80, 120), score: 100, color: "#ff4466", glow: "#ff0044" },
      { w: 48, h: 40, hp: 2, speed: rand(55, 85), score: 250, color: "#cc44ff", glow: "#aa00ff" },
      { w: 56, h: 48, hp: 3, speed: rand(40, 65), score: 500, color: "#ff8800", glow: "#ff6600" },
    ];
    const tier = clamp(Math.floor(wave / 3), 0, types.length - 1);
    const t = types[tier];
    aliens.push({
      x: rand(40, canvas.width - 40),
      y: -60,
      w: t.w,
      h: t.h,
      hp: t.hp,
      maxHp: t.hp,
      vx: rand(-40, 40),
      vy: t.speed + wave * 8,
      score: t.score,
      color: t.color,
      glow: t.glow,
      wobble: rand(0, Math.PI * 2),
    });
  }

  function fire() {
    bullets.push({
      x: player.x,
      y: player.y - player.h * 0.45,
      vx: 0,
      vy: -720,
      w: 6,
      h: 22,
      power: 1,
    });
    bullets.push({
      x: player.x - 14,
      y: player.y - player.h * 0.3,
      vx: -60,
      vy: -680,
      w: 5,
      h: 18,
      power: 1,
    });
    bullets.push({
      x: player.x + 14,
      y: player.y - player.h * 0.3,
      vx: 60,
      vy: -680,
      w: 5,
      h: 18,
      power: 1,
    });
  }

  function hitPlayer() {
    if (player.invuln > 0) return;
    lives -= 1;
    player.invuln = 1.8;
    shake = 12;
    spawnExplosion(player.x, player.y, "#00ccff", 24, 180);
    updateHud();
    if (lives <= 0) gameOver();
  }

  function updateHud() {
    scoreEl.textContent = `SKOR: ${score}`;
    waveEl.textContent = `DALGA: ${wave}`;
    livesEl.textContent = `CAN: ${"█".repeat(Math.max(0, lives))}${"░".repeat(Math.max(0, 3 - lives))}`;
  }

  function gameOver() {
    running = false;
    overlay.classList.remove("hidden");
    overlay.querySelector(".panel").innerHTML = `
      <h1>GÖREV BAŞARISIZ</h1>
      <p>Skor: <strong>${score}</strong> · Dalga: <strong>${wave}</strong></p>
      <button id="start-btn">TEKRAR DENE</button>
    `;
    document.getElementById("start-btn").addEventListener("click", startGame);
  }

  function startGame() {
    score = 0;
    wave = 1;
    lives = 3;
    bullets.length = 0;
    aliens.length = 0;
    particles.length = 0;
    explosions.length = 0;
    spawnTimer = 0;
    fireCooldown = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height * 0.78;
    player.invuln = 2;
    running = true;
    paused = false;
    overlay.classList.add("hidden");
    updateHud();
  }

  function rectsOverlap(a, b) {
    return (
      Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 &&
      Math.abs(a.y - b.y) < (a.h + b.h) * 0.5
    );
  }

  function update(dt) {
    if (!running || paused) return;
    time += dt;
    shake = Math.max(0, shake - dt * 18);
    fireCooldown = Math.max(0, fireCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.enginePhase += dt * 14;

    let mx = 0;
    let my = 0;
    if (keys.has("w") || keys.has("ArrowUp")) my -= 1;
    if (keys.has("s") || keys.has("ArrowDown")) my += 1;
    if (keys.has("a") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("d") || keys.has("ArrowRight")) mx += 1;
    const len = Math.hypot(mx, my) || 1;
    player.x += (mx / len) * player.speed * dt;
    player.y += (my / len) * player.speed * dt;
    player.x = clamp(player.x, 30, canvas.width - 30);
    player.y = clamp(player.y, 40, canvas.height - 30);

    if ((keys.has(" ") || keys.has("Space")) && fireCooldown <= 0) {
      fire();
      fireCooldown = 0.12;
    }

    spawnTimer -= dt;
    const spawnRate = Math.max(0.35, 1.1 - wave * 0.06);
    if (spawnTimer <= 0) {
      spawnAlien();
      if (Math.random() < 0.25 + wave * 0.04) spawnAlien();
      spawnTimer = spawnRate;
    }

    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -30) bullets.splice(i, 1);
    }

    for (let i = aliens.length - 1; i >= 0; i -= 1) {
      const a = aliens[i];
      a.wobble += dt * 3;
      a.x += (a.vx + Math.sin(a.wobble) * 50) * dt;
      a.y += a.vy * dt;
      a.x = clamp(a.x, a.w * 0.5, canvas.width - a.w * 0.5);

      if (a.y > canvas.height + 80) {
        aliens.splice(i, 1);
        continue;
      }

      for (let j = bullets.length - 1; j >= 0; j -= 1) {
        if (rectsOverlap(a, bullets[j])) {
          a.hp -= bullets[j].power;
          bullets.splice(j, 1);
          spawnExplosion(a.x, a.y, a.glow, 6, 90);
          if (a.hp <= 0) {
            score += a.score;
            spawnExplosion(a.x, a.y, a.color, 22, 200);
            aliens.splice(i, 1);
            updateHud();
          }
          break;
        }
      }

      if (i < aliens.length && rectsOverlap(player, aliens[i])) {
        hitPlayer();
        aliens.splice(i, 1);
      }
    }

    if (score >= wave * 1200) {
      wave += 1;
      spawnExplosion(canvas.width / 2, canvas.height / 2, "#00ffcc", 40, 300);
      updateHud();
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = explosions.length - 1; i >= 0; i -= 1) {
      explosions[i].life -= dt;
      explosions[i].r += dt * 180;
      if (explosions[i].life <= 0) explosions.splice(i, 1);
    }
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, "#030818");
    grad.addColorStop(0.5, "#060e22");
    grad.addColorStop(1, "#020610");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    stars.forEach((s) => {
      const y = (s.y + time * 40 * s.z) % canvas.height;
      const alpha = 0.3 + Math.sin(time * 2 + s.twinkle) * 0.2 + s.z * 0.3;
      ctx.beginPath();
      ctx.fillStyle = `rgba(200, 230, 255, ${alpha})`;
      ctx.arc(s.x, y, s.size * s.z, 0, Math.PI * 2);
      ctx.fill();
    });

    const nebula = ctx.createRadialGradient(
      canvas.width * 0.75,
      canvas.height * 0.2,
      0,
      canvas.width * 0.75,
      canvas.height * 0.2,
      canvas.width * 0.45
    );
    nebula.addColorStop(0, "rgba(80, 0, 120, 0.08)");
    nebula.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawShip(x, y) {
    ctx.save();
    ctx.translate(x, y);

    const engineGlow = 0.6 + Math.sin(player.enginePhase) * 0.3;
    ctx.shadowColor = "#00ccff";
    ctx.shadowBlur = 24;

    ctx.beginPath();
    ctx.moveTo(0, -player.h * 0.5);
    ctx.lineTo(player.w * 0.42, player.h * 0.35);
    ctx.lineTo(player.w * 0.18, player.h * 0.22);
    ctx.lineTo(0, player.h * 0.38);
    ctx.lineTo(-player.w * 0.18, player.h * 0.22);
    ctx.lineTo(-player.w * 0.42, player.h * 0.35);
    ctx.closePath();
    const hull = ctx.createLinearGradient(0, -player.h * 0.5, 0, player.h * 0.4);
    hull.addColorStop(0, "#aef");
    hull.addColorStop(0.4, "#48c8ff");
    hull.addColorStop(1, "#1060a0");
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 240, 255, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(-8, player.h * 0.3);
    ctx.lineTo(0, player.h * 0.55 + engineGlow * 8);
    ctx.lineTo(8, player.h * 0.3);
    ctx.fillStyle = `rgba(0, 255, 200, ${0.5 + engineGlow * 0.4})`;
    ctx.fill();

    if (player.invuln > 0 && Math.floor(time * 12) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.restore();
  }

  function drawAlien(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.shadowColor = a.glow;
    ctx.shadowBlur = 20;

    ctx.beginPath();
    ctx.ellipse(0, 0, a.w * 0.45, a.h * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = a.color;
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-a.w * 0.15, -a.h * 0.08, 5, 0, Math.PI * 2);
    ctx.arc(a.w * 0.15, -a.h * 0.08, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#220033";
    ctx.beginPath();
    ctx.arc(-a.w * 0.15, -a.h * 0.08, 2.5, 0, Math.PI * 2);
    ctx.arc(a.w * 0.15, -a.h * 0.08, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (a.maxHp > 1) {
      const barW = a.w * 0.7;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(-barW / 2, -a.h * 0.55, barW, 4);
      ctx.fillStyle = a.glow;
      ctx.fillRect(-barW / 2, -a.h * 0.55, barW * (a.hp / a.maxHp), 4);
    }
    ctx.restore();
  }

  function drawBullets() {
    bullets.forEach((b) => {
      ctx.save();
      ctx.shadowColor = "#00ffcc";
      ctx.shadowBlur = 14;
      const g = ctx.createLinearGradient(b.x, b.y - b.h / 2, b.x, b.y + b.h / 2);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.5, "#00ffcc");
      g.addColorStop(1, "rgba(0,255,200,0)");
      ctx.fillStyle = g;
      ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.restore();
    });
  }

  function drawParticles() {
    particles.forEach((p) => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    explosions.forEach((e) => {
      ctx.globalAlpha = e.life * 2;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    ctx.save();
    ctx.translate(sx, sy);

    drawBackground();
    drawBullets();
    aliens.forEach(drawAlien);
    drawParticles();
    if (running) drawShip(player.x, player.y);

    if (paused && running) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = "600 28px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#00d4ff";
      ctx.textAlign = "center";
      ctx.fillText("DURAKLATILDI", canvas.width / 2, canvas.height / 2);
    }

    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", () => {
    resize();
    initStars();
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys.add(k);
    if (k === "p" && running) paused = !paused;
    if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys.delete(k);
  });

  startBtn.addEventListener("click", startGame);

  resize();
  initStars();
  updateHud();
  requestAnimationFrame(loop);
})();
