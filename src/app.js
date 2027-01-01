// Basant Sky Duel — canvas renderer, input and sound. Logic lives in game.js.
(function () {
  "use strict";
  var G = window.BasantGame;
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var state = G.createGame(20270101);
  var keys = {};
  var touchTarget = null;
  var particles = [];
  var clouds = [];
  var audio = null;
  var last = 0;

  for (var i = 0; i < 9; i++) {
    clouds.push({ x: (i * 137) % 960, y: 36 + (i * 53) % 170, s: 0.7 + (i % 4) * 0.22 });
  }

  function el(id) { return document.getElementById(id); }
  function beep(freq, dur, type) {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = type || "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch (e) { /* sound is optional */ }
  }

  function burst(x, y, color) {
    for (var i = 0; i < 22; i++) {
      var a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 150;
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
                       life: 0.9, color: color });
    }
  }

  function drawKite(x, y, color, tilt, scale, golden) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    // diamond body with two-tone panels
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(21, 0); ctx.lineTo(0, 34); ctx.lineTo(-21, 0);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(21, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 34); ctx.lineTo(-21, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = "rgba(0,0,0,0.16)"; ctx.fill();
    ctx.strokeStyle = "rgba(60,30,10,0.75)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 34);
    ctx.moveTo(-21, 0); ctx.lineTo(21, 0); ctx.stroke();
    if (golden) {
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    }
    // tail with bows
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 34);
    for (var t = 1; t <= 4; t++) ctx.lineTo(Math.sin(t * 1.7 + x * 0.01) * 7, 34 + t * 13);
    ctx.stroke();
    for (var b = 1; b <= 4; b++) {
      ctx.fillStyle = b % 2 ? "#ffffff" : color;
      var bx = Math.sin(b * 1.7 + x * 0.01) * 7, by = 34 + b * 13;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - 3); ctx.lineTo(bx + 6, by - 3); ctx.lineTo(bx, by + 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawString(x, y, anchorX, sag) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(anchorX, G.ROOF_Y + 6);
    ctx.quadraticCurveTo((anchorX + x) / 2 + state.wind * 26,
                         (G.ROOF_Y + y) / 2 + sag, x, y + 8);
    ctx.stroke();
  }

  function draw() {
    var sky = ctx.createLinearGradient(0, 0, 0, G.H);
    sky.addColorStop(0, "#2b6cb0");
    sky.addColorStop(0.45, "#7fb2e0");
    sky.addColorStop(0.78, "#f6c177");
    sky.addColorStop(1, "#f49d6e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, G.W, G.H);

    // sun + clouds
    var sun = ctx.createRadialGradient(828, 92, 8, 828, 92, 90);
    sun.addColorStop(0, "rgba(255,244,190,0.95)");
    sun.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(828, 92, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    clouds.forEach(function (c) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 46 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 30 * c.s, c.y + 4, 34 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // distant rooftops, water tanks, antennas
    var roofs = [0, 118, 246, 372, 505, 638, 762, 872];
    roofs.forEach(function (x, idx) {
      var h = 34 + ((idx * 37) % 30);
      ctx.fillStyle = idx % 2 ? "#8a5a44" : "#75503e";
      ctx.fillRect(x, G.ROOF_Y + 62 - h, 128, h);
      ctx.fillStyle = "#5d3f30";
      ctx.fillRect(x, G.ROOF_Y + 62 - h, 128, 7);
      ctx.fillStyle = "#3f5a6b";
      ctx.fillRect(x + 78, G.ROOF_Y + 34 - h, 24, 26); // water tank
      ctx.strokeStyle = "#33302e"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 26, G.ROOF_Y + 62 - h);
      ctx.lineTo(x + 26, G.ROOF_Y + 18 - h);
      ctx.moveTo(x + 12, G.ROOF_Y + 30 - h);
      ctx.lineTo(x + 40, G.ROOF_Y + 30 - h);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,220,150,0.9)";
      for (var wnd = 0; wnd < 3; wnd++) ctx.fillRect(x + 14 + wnd * 36, G.ROOF_Y + 78 - h, 13, 15);
    });
    ctx.fillStyle = "#4a332a";
    ctx.fillRect(0, G.ROOF_Y + 58, G.W, G.H - G.ROOF_Y);

    // rival strings + kites
    state.enemies.forEach(function (e) {
      drawString(e.x, e.y, e.anchorX, 34);
      drawKite(e.x, e.y, e.color, Math.sin(e.phase) * 0.28, e.golden ? 1.08 : 0.95, e.golden);
    });

    // player string + kite (blink while invulnerable)
    var p = state.player;
    drawString(p.x, p.y, G.W / 2, 20);
    if (!(state.invulnerable > 0 && Math.floor(state.time * 8) % 2 === 0)) {
      drawKite(p.x, p.y, p.color, G.clamp(p.vx * 0.0011, -0.5, 0.5), 1.12, false);
    }
    // tension warning ring
    if (state.tension > G.TENSION_LIMIT) {
      ctx.strokeStyle = "rgba(230,57,70,0.9)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 46, 0, Math.PI * 2); ctx.stroke();
    }

    // particles
    particles.forEach(function (pt) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
    });
    ctx.globalAlpha = 1;

    if (state.status !== "playing") {
      ctx.fillStyle = "rgba(20,24,48,0.45)";
      ctx.fillRect(0, 0, G.W, G.H);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "bold 44px system-ui, sans-serif";
      ctx.fillText(state.status === "over" ? "Bo kata — game over" :
                   state.status === "paused" ? "Paused" : "Basant Sky Duel",
                   G.W / 2, 218);
      ctx.font = "19px system-ui, sans-serif";
      ctx.fillText("Dive across rival kites to cut them. Golden kite = 300.", G.W / 2, 256);
      ctx.fillText("Arrows / WASD fly · Space dive · drag on touch", G.W / 2, 286);
      ctx.textAlign = "left";
    }
  }

  function updateHud() {
    el("score").textContent = state.score;
    el("cuts").textContent = state.cuts;
    el("combo").textContent = "x" + Math.max(1, state.combo);
    el("lives").textContent = "🪁".repeat(Math.max(0, state.lives)) || "—";
    el("level").textContent = state.level;
    el("wind").textContent = (state.wind > 0.12 ? "→ " : state.wind < -0.12 ? "← " : "· ") +
      Math.round(Math.abs(state.wind) * 100) + "%";
    el("message").textContent = state.message;
    var bar = el("tension-fill");
    bar.style.width = Math.min(100, state.tension) + "%";
    bar.className = state.tension > G.TENSION_LIMIT ? "danger" :
                    state.tension > 72 ? "warn" : "";
    var best = 0;
    try { best = Number(localStorage.getItem("basant-best") || 0); } catch (e) {}
    el("best").textContent = Math.max(best, state.score);
  }

  function handleEvents() {
    state.events.forEach(function (ev) {
      if (ev.type === "cut") { burst(ev.x, ev.y, ev.golden ? "#ffd60a" : "#ffffff"); beep(ev.golden ? 980 : 740, 0.16, "triangle"); }
      if (ev.type === "life-lost") beep(180, 0.35, "sawtooth");
      if (ev.type === "gust") beep(420, 0.2, "sine");
      if (ev.type === "game-over") {
        try {
          var best = Number(localStorage.getItem("basant-best") || 0);
          if (state.score > best) localStorage.setItem("basant-best", String(state.score));
        } catch (e) {}
      }
    });
  }

  function frame(now) {
    var dt = last ? (now - last) / 1000 : 0.016;
    last = now;
    var input = {
      left: !!(keys.ArrowLeft || keys.a), right: !!(keys.ArrowRight || keys.d),
      up: !!(keys.ArrowUp || keys.w), down: !!(keys.ArrowDown || keys.s),
      dive: !!(keys[" "] || keys.Shift)
    };
    if (touchTarget) { input.targetX = touchTarget.x; input.targetY = touchTarget.y; input.dive = true; }
    G.step(state, dt, input);
    handleEvents();
    clouds.forEach(function (c) {
      c.x += (6 + state.wind * 26) * dt;
      if (c.x > G.W + 90) c.x = -90;
      if (c.x < -90) c.x = G.W + 90;
    });
    particles = particles.filter(function (pt) {
      pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt;
      return pt.life > 0;
    });
    draw();
    updateHud();
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", function (e) {
    keys[e.key] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(e.key) >= 0) e.preventDefault();
    if (e.key === "p" || e.key === "P") togglePause();
    if (e.key === "r" || e.key === "R") restart();
  });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });

  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    var t = e.touches ? e.touches[0] : e;
    return { x: (t.clientX - r.left) * (G.W / r.width),
             y: (t.clientY - r.top) * (G.H / (r.height || G.H)) };
  }
  canvas.addEventListener("pointerdown", function (e) { touchTarget = canvasPos(e); });
  canvas.addEventListener("pointermove", function (e) { if (touchTarget) touchTarget = canvasPos(e); });
  canvas.addEventListener("pointerup", function () { touchTarget = null; });
  canvas.addEventListener("pointerleave", function () { touchTarget = null; });

  function togglePause() {
    if (state.status === "playing") state.status = "paused";
    else if (state.status === "paused") state.status = "playing";
  }
  function restart() { state = G.createGame(20270101); G.start(state); particles = []; }

  el("start-btn").addEventListener("click", function () {
    if (state.status === "paused") state.status = "playing";
    else restart();
  });
  el("pause-btn").addEventListener("click", togglePause);
  el("share-btn").addEventListener("click", function () {
    var text = "I cut " + state.cuts + " kites and scored " + state.score +
      " in Basant Sky Duel 🪁 Can you beat it? https://faryal-anum.github.io/basant-sky-duel/";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        state.message = "Score copied — paste it anywhere to challenge a friend.";
      });
    } else {
      state.message = text;
    }
  });

  draw();
  updateHud();
  requestAnimationFrame(frame);
})();
