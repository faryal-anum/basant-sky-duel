const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../src/game.js");

function playing(seed) {
  const s = G.createGame(seed == null ? 42 : seed);
  G.start(s);
  return s;
}
function putEnemyOnPlayer(s, overrides) {
  const e = Object.assign({
    id: 999, x: s.player.x, y: s.player.y, vx: 40, vy: 0,
    phase: 0, wobble: 1, color: "#e63946", golden: false, anchorX: 200
  }, overrides || {});
  s.enemies = [e];
  return e;
}

test("seeded rng is deterministic and in range", () => {
  const a = G.mulberry32(7), b = G.mulberry32(7);
  for (let i = 0; i < 50; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test("new game starts ready with 3 kites, then plays", () => {
  const s = G.createGame(1);
  assert.equal(s.status, "ready");
  assert.equal(s.lives, 3);
  G.start(s);
  assert.equal(s.status, "playing");
});

test("step does nothing before start", () => {
  const s = G.createGame(1);
  const x = s.player.x;
  G.step(s, 0.016, { right: true });
  assert.equal(s.player.x, x);
  assert.equal(s.time, 0);
});

test("steering moves the kite and bounds keep it in the sky", () => {
  const s = playing();
  for (let i = 0; i < 240; i++) G.step(s, 1 / 60, { right: true, up: true });
  assert.ok(s.player.x > 480);
  assert.ok(s.player.x <= G.W - 26);
  assert.ok(s.player.y >= G.SKY_TOP);
});

test("kite cannot sink into the rooftops", () => {
  const s = playing();
  for (let i = 0; i < 600; i++) G.step(s, 1 / 60, { down: true });
  assert.ok(s.player.y <= G.ROOF_Y - 24);
});

test("diving across a rival cuts it and scores", () => {
  const s = playing();
  putEnemyOnPlayer(s);
  G.step(s, 1 / 60, { dive: true });
  assert.equal(s.cuts, 1);
  assert.equal(s.score, 100);
  assert.equal(s.enemies.length, 0);
  assert.ok(s.events.some((e) => e.type === "cut"));
});

test("slow head-on crossing gets the player cut", () => {
  const s = playing();
  s.player.vx = 0; s.player.vy = 0;
  putEnemyOnPlayer(s, { vx: 90 });
  G.step(s, 1 / 60, {});
  assert.equal(s.lives, 2);
  assert.equal(s.cuts, 0);
});

test("dropping fast from above cuts without dive key", () => {
  const p = { x: 100, y: 100, vx: 0, vy: 120 };
  const e = { x: 100, y: 130, vx: 30, vy: 0 };
  assert.equal(G.cutOutcome(p, e, false), "cut");
});

test("clearly faster kite wins the crossing", () => {
  const p = { x: 0, y: 0, vx: 260, vy: 0 };
  const e = { x: 0, y: 0, vx: 60, vy: 0 };
  assert.equal(G.cutOutcome(p, e, false), "cut");
  const slow = { x: 0, y: 0, vx: 80, vy: 0 };
  assert.equal(G.cutOutcome(slow, e, false), "cut-down");
});

test("golden kite pays 300 plus combo bonus", () => {
  assert.equal(G.scoreForCut(0, true), 300);
  assert.equal(G.scoreForCut(2, false), 150);
  assert.equal(G.scoreForCut(99, false), 300); // combo bonus capped
  const s = playing();
  putEnemyOnPlayer(s, { golden: true });
  G.step(s, 1 / 60, { dive: true });
  assert.equal(s.score, 300);
});

test("combo chains and resets when cut down", () => {
  const s = playing();
  putEnemyOnPlayer(s); G.step(s, 1 / 60, { dive: true });
  putEnemyOnPlayer(s); G.step(s, 1 / 60, { dive: true });
  assert.equal(s.combo, 2);
  assert.equal(s.bestCombo, 2);
  assert.equal(s.score, 100 + 125);
  s.invulnerable = 0; s.player.vx = 0; s.player.vy = 0;
  putEnemyOnPlayer(s, { vx: 90 });
  G.step(s, 1 / 60, {});
  assert.equal(s.combo, 0);
  assert.equal(s.bestCombo, 2);
});

test("level rises every five cuts", () => {
  assert.equal(G.levelForCuts(0), 1);
  assert.equal(G.levelForCuts(4), 1);
  assert.equal(G.levelForCuts(5), 2);
  assert.equal(G.levelForCuts(23), 5);
});

test("tension grows with speed, wind and diving", () => {
  const calm = G.tensionFor({ vx: 0, vy: 0 }, 0, false);
  const fast = G.tensionFor({ vx: 300, vy: 0 }, 0, false);
  const gusty = G.tensionFor({ vx: 300, vy: 0 }, 1, false);
  const diving = G.tensionFor({ vx: 300, vy: 0 }, 1, true);
  assert.ok(calm < fast && fast < gusty && gusty < diving);
  assert.ok(diving > G.TENSION_LIMIT);
});

test("sustained overload snaps the string and costs a kite", () => {
  const s = playing();
  s.wind = 1; s.windTimer = 999;
  s.player.vx = 430; s.player.vy = 0;
  for (let i = 0; i < 90 && s.lives === 3; i++) {
    s.player.vx = 430; // keep it pinned at full speed into the gust
    G.step(s, 1 / 60, { dive: true, right: true });
  }
  assert.equal(s.lives, 2);
  assert.match(s.message, /snapped|kites left/);
});

test("brief tension spike does not snap", () => {
  const s = playing();
  s.wind = 1; s.windTimer = 999;
  s.player.vx = 430;
  G.step(s, 1 / 60, { dive: true });
  assert.equal(s.lives, 3);
  assert.ok(s.tensionDanger > 0);
});

test("invulnerability prevents chain deaths after respawn", () => {
  const s = playing();
  s.player.vx = 0; s.player.vy = 0;
  putEnemyOnPlayer(s, { vx: 90 });
  G.step(s, 1 / 60, {});
  assert.equal(s.lives, 2);
  putEnemyOnPlayer(s, { vx: 90 });
  s.player.vx = 0; s.player.vy = 0;
  G.step(s, 1 / 60, {});
  assert.equal(s.lives, 2);
});

test("rivals spawn, drift and leave the sky", () => {
  const s = playing(9);
  for (let i = 0; i < 60 * 6; i++) G.step(s, 1 / 60, { up: true });
  assert.ok(s.enemies.length > 0 || s.cuts > 0 || s.lives < 3);
  s.enemies.forEach((e) => assert.ok(e.x > -70 && e.x < G.W + 70));
});

test("spawned rivals respect level speed and sky bounds", () => {
  const s = playing(3);
  s.level = 4;
  for (let i = 0; i < 40; i++) {
    const e = G.spawnEnemy(s);
    assert.ok(Math.abs(e.vx) >= 62 + 4 * 11);
    assert.ok(e.y >= 90 && e.y <= 340);
    assert.ok(e.anchorX >= 60 && e.anchorX <= G.W - 60);
  }
});

test("losing the last kite ends the game", () => {
  const s = playing();
  s.lives = 1; s.player.vx = 0; s.player.vy = 0;
  putEnemyOnPlayer(s, { vx: 90 });
  G.step(s, 1 / 60, {});
  assert.equal(s.status, "over");
  assert.match(s.message, /Game over/);
});

test("restart after game over resets score and lives", () => {
  const s = playing();
  s.lives = 1; s.score = 500; s.player.vx = 0; s.player.vy = 0;
  putEnemyOnPlayer(s, { vx: 90 });
  G.step(s, 1 / 60, {});
  assert.equal(s.status, "over");
  G.start(s);
  assert.equal(s.status, "playing");
  assert.equal(s.score, 0);
  assert.equal(s.lives, 3);
});

test("wind stays within bounds over a long flight", () => {
  const s = playing(123);
  for (let i = 0; i < 60 * 60; i++) {
    G.step(s, 1 / 60, { up: i % 120 < 60, right: i % 240 < 120 });
    assert.ok(s.wind >= -1 && s.wind <= 1);
    if (s.status === "over") G.start(s);
  }
});

test("an auto-pilot diving at rivals scores over a simulated minute", () => {
  const s = playing(2027);
  for (let i = 0; i < 60 * 60 && s.status === "playing"; i++) {
    let input = { up: true };
    if (s.enemies.length) {
      const e = s.enemies[0];
      input = { targetX: e.x, targetY: e.y, dive: true };
    }
    G.step(s, 1 / 60, input);
  }
  assert.ok(s.cuts >= 1, "expected at least one cut, got " + s.cuts);
  assert.ok(s.score >= 100);
});
