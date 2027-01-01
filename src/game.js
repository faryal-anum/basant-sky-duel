// Basant Sky Duel — pure game logic. No DOM, so Node can unit-test it directly.
// Fly your kite over the rooftops, dive across rival strings to cut them,
// watch the wind, and do not let your own string tension snap.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BasantGame = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var W = 960, H = 540;
  var ROOF_Y = 478;          // kites may not sink into the rooftops
  var SKY_TOP = 46;
  var CUT_RADIUS = 40;
  var TENSION_LIMIT = 100;
  var ENEMY_COLORS = ["#e63946", "#4361ee", "#7209b7", "#06d6a0", "#f72585", "#fb8500"];

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function speedOf(k) { return Math.hypot(k.vx, k.vy); }

  function levelForCuts(cuts) { return 1 + Math.floor(cuts / 5); }
  function scoreForCut(combo, golden) {
    return (golden ? 300 : 100) + Math.min(combo, 8) * 25;
  }
  // String tension: faster flight and stronger wind pull harder on the dor.
  function tensionFor(player, wind, diving) {
    return clamp(speedOf(player) * 0.24 + Math.abs(wind) * 22 + (diving ? 26 : 0), 0, 130);
  }
  // Who wins a crossing? A diving kite, or a clearly faster kite dropping
  // onto the rival from above, cuts. Anything else and you get cut.
  function cutOutcome(player, enemy, diving) {
    if (diving) return "cut";
    if (speedOf(player) > speedOf(enemy) + 55) return "cut";
    if (player.y < enemy.y - 8 && player.vy > 70) return "cut";
    return "cut-down";
  }

  function spawnEnemy(state) {
    var rng = state.rng;
    var fromLeft = rng() < 0.5;
    var golden = rng() < 0.12;
    var base = 62 + state.level * 11;
    return {
      id: state.nextId++,
      x: fromLeft ? -30 : W + 30,
      y: 90 + rng() * 250,
      vx: (fromLeft ? 1 : -1) * (base + rng() * 55),
      vy: 0,
      phase: rng() * Math.PI * 2,
      wobble: 0.9 + rng() * 1.1,
      color: golden ? "#ffd60a" : ENEMY_COLORS[Math.floor(rng() * ENEMY_COLORS.length)],
      golden: golden,
      anchorX: 60 + rng() * (W - 120)
    };
  }

  function createGame(seed) {
    var state = {
      seed: seed == null ? 20270101 : seed,
      rng: null,
      status: "ready", // ready | playing | paused | over
      time: 0,
      score: 0, cuts: 0, combo: 0, bestCombo: 0, lives: 3, level: 1,
      wind: 0.3, windTimer: 6,
      spawnTimer: 0.4, nextId: 1,
      tension: 0, tensionDanger: 0, invulnerable: 0,
      message: "Press Start, then dive across a rival kite to cut its string.",
      player: { x: W / 2, y: 210, vx: 0, vy: 0, color: "#ffcf3f" },
      enemies: [],
      events: []
    };
    state.rng = mulberry32(state.seed);
    return state;
  }

  function start(state) {
    if (state.status === "over" || state.status === "ready") {
      var fresh = createGame(state.seed);
      Object.keys(fresh).forEach(function (k) { state[k] = fresh[k]; });
    }
    state.status = "playing";
    state.message = "Bo kata! Dive (Space) across a rival to cut it.";
    return state;
  }

  function loseLife(state, reason) {
    state.lives -= 1;
    state.combo = 0;
    state.invulnerable = 2.2;
    state.tensionDanger = 0;
    state.player.x = W / 2; state.player.y = 200;
    state.player.vx = 0; state.player.vy = 0;
    state.events.push({ type: "life-lost", reason: reason });
    if (state.lives <= 0) {
      state.status = "over";
      state.message = "Game over — " + state.cuts + " kites cut, score " + state.score + ".";
      state.events.push({ type: "game-over" });
    } else {
      state.message = reason === "snap"
        ? "Your string snapped under tension! " + state.lives + " kites left."
        : "You were cut down! " + state.lives + " kites left.";
    }
  }

  function step(state, dt, input) {
    state.events = [];
    if (state.status !== "playing") return state;
    input = input || {};
    dt = clamp(dt, 0, 0.05);
    state.time += dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    // Wind shifts every few seconds; gusts are announced.
    state.windTimer -= dt;
    if (state.windTimer <= 0) {
      state.windTimer = 5 + state.rng() * 4;
      state.wind = state.rng() * 2 - 1;
      if (Math.abs(state.wind) > 0.75) {
        state.message = state.wind > 0 ? "Strong gust blowing right — mind your tension!"
                                       : "Strong gust blowing left — mind your tension!";
        state.events.push({ type: "gust", wind: state.wind });
      }
    }

    // Player physics: lift, gravity, wind push, steering, dive boost.
    var p = state.player;
    var accel = 520;
    if (input.left) p.vx -= accel * dt;
    if (input.right) p.vx += accel * dt;
    if (input.up) p.vy -= accel * 0.92 * dt;
    if (input.down) p.vy += accel * 0.92 * dt;
    if (input.targetX != null && input.targetY != null) {
      p.vx += clamp((input.targetX - p.x) * 3.2, -420, 420) * dt * 2.2;
      p.vy += clamp((input.targetY - p.y) * 3.2, -420, 420) * dt * 2.2;
    }
    p.vx += state.wind * 95 * dt;
    p.vy += 46 * dt; // gentle sink; climb to stay aloft
    var damp = Math.pow(0.32, dt);
    p.vx *= damp; p.vy *= damp;
    var maxSpeed = input.dive ? 430 : 320;
    var sp = speedOf(p);
    if (sp > maxSpeed) { p.vx *= maxSpeed / sp; p.vy *= maxSpeed / sp; }
    if (input.dive && sp > 30) { p.vx *= 1 + 0.9 * dt; p.vy *= 1 + 0.9 * dt; }
    p.x = clamp(p.x + p.vx * dt, 26, W - 26);
    p.y = clamp(p.y + p.vy * dt, SKY_TOP, ROOF_Y - 24);
    if (p.x <= 26 || p.x >= W - 26) p.vx *= -0.35;
    if (p.y <= SKY_TOP || p.y >= ROOF_Y - 24) p.vy *= -0.35;

    // Tension: sustained overload snaps your own string.
    state.tension = tensionFor(p, state.wind, !!input.dive);
    if (state.tension > TENSION_LIMIT) {
      state.tensionDanger += dt;
      if (state.tensionDanger > 0.85) { loseLife(state, "snap"); return state; }
    } else {
      state.tensionDanger = Math.max(0, state.tensionDanger - dt * 2);
    }

    // Rival kites drift in, wobbling on their strings.
    state.spawnTimer -= dt;
    var maxEnemies = Math.min(2 + state.level, 7);
    if (state.spawnTimer <= 0 && state.enemies.length < maxEnemies) {
      state.enemies.push(spawnEnemy(state));
      state.spawnTimer = Math.max(0.9, 2.4 - state.level * 0.18);
    }
    state.enemies.forEach(function (e) {
      e.phase += dt * e.wobble * 2;
      e.vy = Math.sin(e.phase) * 58;
      e.x += (e.vx + state.wind * 34) * dt;
      e.y = clamp(e.y + e.vy * dt, SKY_TOP + 14, ROOF_Y - 60);
    });
    state.enemies = state.enemies.filter(function (e) {
      return e.x > -70 && e.x < W + 70;
    });

    // String crossings.
    for (var i = state.enemies.length - 1; i >= 0; i--) {
      var e = state.enemies[i];
      if (Math.hypot(p.x - e.x, p.y - e.y) > CUT_RADIUS) continue;
      if (cutOutcome(p, e, !!input.dive) === "cut") {
        var gained = scoreForCut(state.combo, e.golden);
        state.score += gained;
        state.cuts += 1;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.level = levelForCuts(state.cuts);
        state.message = (e.golden ? "Golden kite cut! +" : "Bo kata! +") + gained +
          (state.combo > 1 ? "  Combo x" + state.combo : "");
        state.events.push({ type: "cut", x: e.x, y: e.y, golden: e.golden, gained: gained });
        state.enemies.splice(i, 1);
      } else if (state.invulnerable <= 0) {
        loseLife(state, "cut-down");
        break;
      }
    }
    return state;
  }

  return {
    W: W, H: H, ROOF_Y: ROOF_Y, SKY_TOP: SKY_TOP, CUT_RADIUS: CUT_RADIUS,
    TENSION_LIMIT: TENSION_LIMIT, ENEMY_COLORS: ENEMY_COLORS,
    mulberry32: mulberry32, clamp: clamp, speedOf: speedOf,
    levelForCuts: levelForCuts, scoreForCut: scoreForCut,
    tensionFor: tensionFor, cutOutcome: cutOutcome,
    spawnEnemy: spawnEnemy, createGame: createGame, start: start, step: step
  };
});
