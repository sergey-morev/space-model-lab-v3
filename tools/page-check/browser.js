// Starts a browser and speaks to it for tools/check-page.js. Talks to it directly, so nothing has to be installed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const ADDRESS = "http://127.0.0.1:4173/";
export const PATIENCE = 60000; // ms for one answer of the browser: without a graphics card two frames took 10 s, and GitHub is up to three times slower
const PORTION = 20; // frames in one request

// Runs in the page before anything else: time moves only when told to, and chance repeats.
const boot = () => {
  let [now, waiting, seed] = [1000, [], 7];
  performance.now = () => now;
  Date.now = () => 1.7e12 + now;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.requestAnimationFrame = (call) => waiting.push(call);
  window.pump = (frames, ms = 1000 / 60) => {
    for (let i = 0; i < frames; i += 1) {
      now += ms;
      const calls = waiting;
      waiting = [];
      calls.forEach((call) => call(now));
    }
  };
  // Buttons without an id are found by their form.
  window.nameOf = (item) => item.id || `${item.form?.id} button`;
  window.control = (name) => document.getElementById(name) ?? document.querySelector(`#${name}`);
  // What a visitor sees. Frames without time show the effect of a press and nothing else.
  window.look = () => {
    window.pump(2, 0);
    const controls = [...document.querySelectorAll("button, select, input")];
    return {
      picture: document.getElementById("space-canvas").toDataURL(),
      text: document.body.innerText + controls.map((item) => [item.id, item.value, item.disabled, item.hidden, item.getAttribute("aria-pressed")].join()).join("\n")
    };
  };
};

function findBrowser() {
  const known = [process.env.CHROME_PATH, "/opt/pw-browsers/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find((path) => path && existsSync(path));
  return known ?? ["google-chrome", "chromium", "chromium-browser"].find((name) => spawnSync(name, ["--version"]).status === 0);
}

export async function startBrowser(folder) {
  const path = findBrowser();
  if (!path) throw new Error("No Chrome or Chromium found. Set CHROME_PATH.");
  const child = spawn(path, ["--headless", "--no-sandbox", "--disable-gpu", "--enable-unsafe-swiftshader", "--no-first-run", "--mute-audio", "--remote-debugging-port=0", `--user-data-dir=${join(folder, "profile")}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((resolve, reject) => {
    let said = "";
    child.stderr.on("data", (part) => {
      said += part;
      const match = /DevTools listening on (ws:\S+)/.exec(said);
      if (match) resolve(match[1]);
    });
    child.on("error", reject);
    child.on("exit", () => reject(new Error(`The browser did not start. ${said.slice(-400)}`)));
  });
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const [asked, listeners] = [new Map(), new Set()];
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) return listeners.forEach((listener) => listener(message));
    const { resolve, reject, timer } = asked.get(message.id);
    asked.delete(message.id);
    clearTimeout(timer);
    return message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    last += 1;
    const timer = setTimeout(() => reject(new Error(`no answer to ${method}`)), PATIENCE);
    asked.set(last, { resolve, reject, timer });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });
  return { child, send, listeners, folder };
}

export async function openPage(browser, { width, height, mobile = false }, address = "", before = null) {
  const { browserContextId } = await browser.send("Target.createBrowserContext");
  await browser.send("Browser.setDownloadBehavior", { behavior: "allowAndName", downloadPath: browser.folder, eventsEnabled: true, browserContextId });
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  const errors = [];
  let loaded;
  const ready = new Promise((resolve) => { loaded = resolve; });
  browser.listeners.add(({ method, params, sessionId: from }) => {
    if (from !== sessionId) return;
    if (method === "Page.loadEventFired") loaded();
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === "Runtime.consoleAPICalled" && params.type === "error") errors.push(params.args.map((item) => item.value ?? item.description).join(" "));
    if (method === "Log.entryAdded" && params.entry.level === "error") errors.push(`${params.entry.text} ${params.entry.url ?? ""}`);
  });
  await Promise.all(["Page.enable", "Runtime.enable", "Log.enable"].map((method) => send(method)));
  await send("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${boot})()` });
  if (before) await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${before})()` });

  const run = async (code, ...values) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${code})(...${JSON.stringify(values)})`, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const mouse = (type, [x, y], buttons = 0) => send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", buttons, clickCount: 1 });
  const page = {
    errors, run,
    // In portions, so that a computer without a graphics card answers in time.
    async pump(frames, ms = 1000 / 60) {
      for (let left = frames; left > 0; left -= PORTION) await run((count, step) => window.pump(count, step), Math.min(left, PORTION), ms);
    },
    look: () => run(() => window.look()),
    async click(point) {
      await mouse("mouseMoved", point);
      await mouse("mousePressed", point, 1);
      await mouse("mouseReleased", point);
    },
    async rightClick([x, y]) {
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "right", buttons: type === "mousePressed" ? 2 : 0, clickCount: 1 });
      await run(() => window.pump(1, 0));
    },
    // ms: how long the finger rests, by the clock of the browser.
    async touch([x, y], ms) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await run((rest) => new Promise((resolve) => { setTimeout(resolve, rest); }), ms);
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await run(() => window.pump(1, 0));
    },
    async drag(from, to) {
      await mouse("mouseMoved", from);
      await mouse("mousePressed", from, 1);
      await mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 1);
      await mouse("mouseMoved", to, 1);
      await run(() => window.pump(1, 0));
      await mouse("mouseReleased", to);
    },
    // The middle of a control, if a finger can really reach it there.
    place: (id) => run((key) => {
      const item = window.control(key);
      item.scrollIntoView({ block: "nearest", inline: "nearest" });
      const { left, top, width: wide, height: tall } = item.getBoundingClientRect();
      const point = [left + wide / 2, top + tall / 2];
      return !item.disabled && wide > 0 && item.contains(document.elementFromPoint(...point)) ? point : null;
    }, id),
    at: (x, y) => run((across, down) => {
      const box = document.getElementById("space-canvas").getBoundingClientRect();
      return [box.left + box.width * across, box.top + box.height * down];
    }, x, y),
    type: (text) => send("Input.insertText", { text }),
    async enter() {
      for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "" });
    },
    close: () => browser.send("Target.disposeBrowserContext", { browserContextId })
  };
  await send("Page.navigate", { url: ADDRESS + address });
  await ready;
  await page.pump(2);
  return page;
}
