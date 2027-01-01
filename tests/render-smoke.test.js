// Headless smoke test: load game.js + app.js with a stub DOM/canvas, start
// the game through the real button handler, fly with the keyboard handler,
// and prove the drawing code runs end to end.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function makeEl() {
  return {
    textContent: "", innerHTML: "", className: "", disabled: false,
    value: "", style: {},
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    getAttribute(name) { return this[name] || ""; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 540 }; }
  };
}

test("app boots, draws the sky, starts and flies via real handlers", () => {
  const drawCalls = { count: 0 };
  const gradient = { addColorStop() {} };
  const ctxStub = new Proxy({}, {
    get(target, prop) {
      if (prop === "createLinearGradient" || prop === "createRadialGradient") return () => gradient;
      if (typeof prop === "string") return () => { drawCalls.count++; };
      return undefined;
    },
    set() { return true; }
  });

  const elements = {};
  const canvas = makeEl();
  canvas.width = 960; canvas.height = 540;
  canvas.getContext = () => ctxStub;
  elements.game = canvas;

  let rafCallback = null;
  const docListeners = {};
  const sandbox = {
    console,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem() {} },
    navigator: {},
    requestAnimationFrame(fn) { rafCallback = fn; },
    setTimeout(fn) { fn(); return 0; },
    document: {
      getElementById(id) { return elements[id] || (elements[id] = makeEl()); },
      querySelectorAll() { return []; },
      addEventListener(type, fn) { docListeners[type] = fn; }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const root = path.join(__dirname, "..");
  vm.runInContext(fs.readFileSync(path.join(root, "src/game.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "src/app.js"), "utf8"), sandbox);

  assert.ok(drawCalls.count > 40, "initial scene should draw, got " + drawCalls.count);

  // Start through the real button, then hold Right + Space via key handlers.
  elements["start-btn"].listeners.click();
  docListeners.keydown({ key: "ArrowRight", preventDefault() {} });
  docListeners.keydown({ key: " ", preventDefault() {} });

  let now = 0;
  for (let frame = 0; frame < 180; frame++) {
    now += 16.7;
    const cb = rafCallback;
    rafCallback = null;
    cb(now);
  }
  assert.ok(drawCalls.count > 600, "frames should keep drawing, got " + drawCalls.count);
  assert.equal(elements.lives.textContent.length > 0, true);
  assert.match(elements.message.textContent, /.+/);

  // Pause and resume through the real handlers.
  elements["pause-btn"].listeners.click();
  const cb = rafCallback; rafCallback = null; cb(now + 16.7);
  elements["pause-btn"].listeners.click();
});
