// Opens the page in a real browser and uses it like a visitor: every scene, every button, computer and phone.
// Fails on any error, on a control that does nothing, and on a control this file does not know.
//   node tools/check-page.js     everything; with a name from PARTS only that part, as on GitHub, where each has a machine of its own
//                                needs Chrome or Chromium; another place of it goes into CHROME_PATH
// Talks to the browser directly, so nothing has to be installed.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ADDRESS = "http://127.0.0.1:4173/";
const COMPUTER = { width: 1100, height: 700 };
const PHONE = { width: 390, height: 800, mobile: true };
const PATIENCE = 60000; // ms for one answer of the browser: without a graphics card two frames took 10 s, and GitHub is up to three times slower
const PORTION = 20; // frames in one request

const begun = Date.now();
const results = [];
const check = (name, passed, note = "") => {
  results.push(passed);
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${note ? `: ${note}` : ""} (after ${Math.round((Date.now() - begun) / 1000)} s)`);
};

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

async function startBrowser(folder) {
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

async function openPage(browser, { width, height, mobile = false }, address = "", before = null) {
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

// Scenes where nothing moves by itself: exhibits in rows, and maps that wait for the first body.
const STILL = ["empty", "hole-sizes", "known-galaxies", "galaxy-lab", "cluster-lab"].map((id) => `scene-${id}`);
// Words that show up when a number is missing or broken.
const BROKEN = /\b(NaN|undefined|Infinity|null)\b|\[object/;

async function checkScenes(browser, from, step) {
  const page = await openPage(browser, COMPUTER);
  const scenes = await page.run(() => [...document.querySelectorAll("button[id^=scene-]")].map((item) => item.id));
  const failed = [];
  for (let i = from; i < scenes.length; i += step) {
    const id = scenes[i];
    const known = page.errors.length;
    const problems = [];
    try {
      // All are watched at 10, or little would happen within a second.
      const speeds = await page.run((key) => {
        document.getElementById(key).click();
        // Events, the worlds of planets and nebulae open faster.
        const cloud = /^scene-(crab|ring|orion|pillars|tarantula)$/.test(key);
        const event = document.getElementById(key).closest("section").querySelector("h2").textContent === "Events" || /(earth-moon|-moons)$/.test(key);
        const slider = document.getElementById("speed-control");
        const opened = [document.getElementById("speed-value").textContent, event ? "10" : cloud ? "8" : "1"];
        slider.value = 10;
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        return opened;
      }, id);
      if (speeds[0] !== speeds[1]) problems.push(`it opens at speed ${speeds[0]} instead of ${speeds[1]}`);
      const first = await page.look();
      await page.pump(60);
      const later = await page.look();
      const { pressed, painted } = await page.run((key) => {
        const canvas = document.getElementById("space-canvas");
        const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
        const colors = new Set();
        for (let at = 0; at < data.length; at += 4) colors.add(data[at] << 16 | data[at + 1] << 8 | data[at + 2]);
        return { pressed: document.getElementById(key).getAttribute("aria-pressed") === "true", painted: colors.size };
      }, id);
      const [named, linked] = await page.run(async (key) => {
        const { SCENES } = await import("./src/simulation/scenes.js");
        const line = document.getElementById("scene-source");
        const list = SCENES.find((item) => `scene-${item.id}` === key).source ?? [];
        return [list.filter((_, at) => at % 2).join(" "), line.closest("[hidden]") ? "" : [...line.querySelectorAll("a")].map((link) => link.getAttribute("href")).join(" ")];
      }, id);
      if (named !== linked) problems.push(`its sources are ${named || "none"}, but the page shows ${linked || "none"}`);
      if (!pressed) problems.push("its tab is not marked");
      if (painted < 20) problems.push("the map is empty");
      if (!STILL.includes(id) && first.picture === later.picture) problems.push("nothing moves");
      const broken = BROKEN.exec(first.text + later.text);
      if (broken) problems.push(`the page shows "${broken[0]}"`);
    } catch (error) {
      problems.push(error.message);
    }
    problems.push(...page.errors.slice(known));
    if (problems.length) failed.push(`${id}: ${problems.join(", ")}`);
  }
  await page.close();
  return { count: scenes.length, failed };
}

async function checkControls(browser, screen, name, folder) {
  const page = await openPage(browser, screen);
  const [used, failed] = [new Set(), []];
  const text = (id) => page.run((key) => document.getElementById(key).textContent, id);
  const count = async () => Number(await text("footer-bodies"));

  // Does something and says whether the picture or the words became different.
  async function expect(what, sees, act) {
    const before = await page.look();
    const reached = await act();
    const after = await page.look();
    if (reached === false) failed.push(`${what} cannot be pressed`);
    else if (before[sees] === after[sees]) failed.push(`${what} does not change the ${sees}`);
  }
  // What is not in the row is in the menu under Tools, more of it on a narrow screen.
  const reach = async (id) => {
    if (await page.run((key) => Boolean(document.getElementById("tools-menu").querySelector(`#${key}`)) && !document.getElementById("tools-menu").matches(":popover-open"), id)) await click("tools-button");
  };
  const click = async (id) => {
    await reach(id);
    used.add(id);
    const place = await page.place(id);
    if (!place) return false;
    await page.click(place);
    await page.run(() => new Promise((resolve) => { setTimeout(resolve, 30); })); // an opened menu takes its place a moment later
    return true;
  };
  const press = async (id, sees = "text") => {
    await reach(id);
    await expect(id, sees, () => click(id));
  };
  const set = async (id, value, sees = "text") => {
    await reach(id);
    await expect(id, sees, () => choose(id, value));
  };
  const choose = (id, value) => {
    used.add(id);
    return page.run((key, wanted) => {
      const item = document.getElementById(key);
      if (item.disabled || !item.offsetParent) return false;
      item.value = item.type === "range" ? Number(item.min) + wanted * (Number(item.max) - Number(item.min)) : wanted;
      item.dispatchEvent(new Event("input", { bubbles: true }));
      item.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }, id, value);
  };
  // Types a number into a field and sends it, with the button of the form or with Enter.
  const write = (id, number, button) => expect(`${id} with ${button ?? "Enter"}`, "text", async () => {
    if (!await click(id)) return false;
    await page.run((key) => document.getElementById(key).select(), id);
    await page.type(number);
    return button ? click(button) : page.enter();
  });
  const open = async (scene) => {
    await page.run((id) => document.getElementById(`scene-${id}`).click(), scene);
    await page.pump(5);
  };

  // With Sizes on, a slider changes the size of its own star only.
  async function tryTwoStars() {
    await open("empty");
    await click("toggle-beauty");
    if (await page.run(() => document.getElementById("toggle-run").getAttribute("aria-pressed")) === "true") await click("toggle-run");
    await set("object-kind", "sun");
    for (const across of [0.2, 0.8]) {
      if (await page.run(() => document.getElementById("toggle-adding").getAttribute("aria-pressed")) !== "true") await click("toggle-adding");
      await page.click(await page.at(across, 0.6));
      await page.pump(2);
    }
    await click("toggle-sizes");
    const wide = (across) => page.run((part) => {
      window.pump(2);
      const canvas = document.getElementById("space-canvas");
      const [x, y] = [Math.round(canvas.width * part) - 70, Math.round(canvas.height * 0.6) - 70];
      return canvas.getContext("2d").getImageData(x, y, 140, 140).data.filter((value, i) => i % 4 === 0 && value > 150).length;
    }, across);
    const stars = [await wide(0.2), await wide(0.8)];
    await set("object-life", 0.75);
    const after = [await wide(0.2), await wide(0.8)];
    if (!stars[0] || stars[0] !== after[0] || after[1] <= 1.5 * stars[1]) failed.push(`with Sizes on, a slider of one star changes the other: ${stars} then ${after}`);
    await click("toggle-beauty");
    if (await page.run(() => document.getElementById("toggle-run").getAttribute("aria-pressed")) !== "true") await click("toggle-run");
  }

  try {
    const still = [await page.look(), await page.look()];
    if (still[0].picture !== still[1].picture || still[0].text !== still[1].text) failed.push("the page changes by itself, so presses cannot be judged");
    if (await page.run(() => document.documentElement.scrollWidth > window.innerWidth + 1)) failed.push("the page is wider than the screen");
// A press on the name of the open scene brings the list of all scenes, and a choice closes it.
    for (const id of ["scene-orion", "scene-chaos"]) {
      await press("scenes-button");
      await press(id, "picture");
      if (await page.run(() => document.getElementById("scene-menu").matches(":popover-open"))) failed.push(`the list of scenes stays open after ${id}`);
      if (await text("scene-name") !== await text(id)) failed.push(`the row names ${await text("scene-name")} instead of ${await text(id)}`);
    }

    await open("solar-system");
    await press("toggle-run");
    await press("toggle-run");
    if (await text("speed-value") !== "1") failed.push("the page does not open at speed 1");
    await set("speed-control", 0);
    if (await text("speed-value") !== "1/32") failed.push("the slider does not go down to 1/32");
    if (await page.run(() => {
      const bar = document.getElementById("command-bar");
      return bar.scrollWidth > bar.clientWidth || bar.offsetHeight > 50;
    })) failed.push("the tools above the map do not fit into one row");
    await set("speed-control", 0.8);
    await page.pump(60);
    await press("reset-sim");
    await press("zoom-in", "picture");
    await press("zoom-in", "picture");
    await press("zoom-out", "picture");
    await press("fit-view", "picture");
    await set("moons-level", "off");
    await set("rocks-level", "0", "picture");
    await set("gravity-solver", "precise");
    await press("toggle-sizes", "picture");
    await press("toggle-twin");
    await press("toggle-speed-test");

    await expect("a tap on the Sun", "text", async () => page.click(await page.at(0.5, 0.5)));
    await press("toggle-follow");
    await set("object-mass", 0.6);
    await set("object-life", 0.3);
    await press("link-sliders");
    await set("object-size", 0.7);
    await set("object-temperature", 0.7);
    await press("play-life");
    await press("play-life");

    await open("solar-system");
    await press("toggle-measure");
    await set("measure-body", await page.run(() => [...document.getElementById("measure-body").options].at(-2).value));
    await press("stopwatch");
    await page.pump(30);
    await press("stopwatch-clear");
    await write("add-at-distance", "3");
    await write("add-at-distance", "4", "add-at button");
    await write("star-mass-value", "2");
    await write("star-mass-value", "3", "star-mass button");

    // Two laws of gravity at once, with both numbers in one line.
    if (await page.run(() => !document.getElementById("toggle-compare").hidden)) failed.push("Compare is offered where it has nothing to teach");
    await open("rosette");
    await press("toggle-compare", "picture");
    if (!(await text("scene-hint")).startsWith("The same start twice")) failed.push(`Compare says nothing: ${await text("scene-hint")}`);
    await page.pump(30);
    if (!/^Invented star\b/.test(await text("turn-readout"))) failed.push(`no line under the comparison: ${await text("turn-readout")}`);
    await press("toggle-compare", "picture");

    // The simple way chosen by hand is offered beside the precise one, also in the Solar System.
    await open("solar-system");
    await set("gravity-solver", "newton");
    await press("toggle-compare", "picture");
    await page.pump(30);
    if (!/pale copy · the energy/.test(await text("turn-readout"))) failed.push(`nothing about energy and place: ${await text("turn-readout")}`);
    await set("gravity-solver", "precise");
    if (await page.run(() => !document.getElementById("toggle-compare").hidden || !document.getElementById("turn-panel").hidden && /pale copy/.test(document.getElementById("turn-readout").textContent))) failed.push("the comparison stays with the precise way");

    // A visit to Jupiter: the large map comes back with its bodies, its time and the selected planet.
    await open("solar-system");
    await page.pump(30);
    await set("measure-body", "Jupiter");
    const map = () => page.run(() => [...["footer-bodies", "footer-time", "footer-selected", "speed-value", "zoom-value"].map((key) => document.getElementById(key).textContent), document.querySelector("button[id^=scene-][aria-pressed=true]").id].join(" | "));
    const large = await map();
    await press("world-enter", "picture");
    await page.pump(60);
    if (!(await map()).endsWith("scene-jupiter-moons") || !/^Day 0\.[1-9]/.test(await text("world-days"))) failed.push(`no visit to Jupiter: ${await map()}, ${await text("world-days")}`);
    await press("world-back", "picture");
    if (await map() !== large) failed.push(`the large map changed during a visit: ${await map()} instead of ${large}`);

    // The same for the Earth.
    await set("measure-body", "Earth");
    await press("world-enter", "picture");
    // Near a planet the panel counts in kilometers and offers a distance that fits.
    await set("object-kind", "asteroid"); // this lets go of the chosen body
    await set("measure-body", "Moon");
    const added = await count();
    if (await text("add-at-label") !== "New orbit around Earth, km" || !/^[\d,]+ km\n0\.\d+ AU$/.test(await text("measure-now"))) failed.push(`no kilometers near the Earth: ${await text("add-at-label")}, ${await text("measure-now")}`);
    const offered = await page.run(() => document.getElementById("add-at-distance").value);
    await write("add-at-distance", offered, "add-at button");
    await page.pump(30);
    if (await count() !== added + 1) failed.push("the offered orbit around the Earth does not last");
    await press("reset-sim", "picture");
    await press("delete-body", "picture");
    if (!(await map()).endsWith("scene-earth-moon")) failed.push(`no visit to the Earth: ${await map()}`);
    if (!/^(New|First|Full|Third|Waxing|Waning) \w+, \d+% lit$/.test(await text("phase-text"))) failed.push(`no phase of the Moon: ${await text("phase-text")}`);
    if (!/tide.* m from low to high water/.test(await text("tide-panel"))) failed.push(`no tide on the Earth: ${await text("tide-panel")}`);
    if (!/^Distances in scale\. Times too big: Earth [\d.]+, Moon [\d.]+\.$/.test(await text("world-scale"))) failed.push(`no word on the sizes: ${await text("world-scale")}`);
    await press("world-real", "picture");
    if (!/^All in one scale/.test(await text("world-scale"))) failed.push(`no true sizes: ${await text("world-scale")}`);
    await press("world-real", "picture");
    // The button that brings the Moon next to the place where it is torn apart, and back.
    await press("world-close", "picture");
    if (await text("world-close") !== "Put the Moon back" || await text("footer-selected") !== "Moon") failed.push(`the Moon does not come close: ${await text("world-close")}`);
    await press("world-close", "picture");
    if (await text("world-close") !== "Bring the Moon close") failed.push(`the Moon does not go back: ${await text("world-close")}`);
    await press("world-back", "picture");

    // Mars has no such button: its moons are too small to be torn apart.
    await set("measure-body", "Mars");
    await press("world-enter", "picture");
    if (!(await map()).endsWith("scene-mars-moons") || !/^3\b/.test(await text("footer-bodies"))) failed.push(`no visit to Mars: ${await map()}`);
    // One turn of Phobos weighs Mars.
    await set("measure-body", "Phobos");
    if (!await page.run(() => document.getElementById("weigh").disabled)) failed.push("Weigh does not wait for a full turn");
    await set("speed-control", 30);
    for (let i = 0; i < 20 && await page.run(() => document.getElementById("weigh").disabled); i += 1) await page.pump(15);
    await press("weigh");
    if (!/^One turn of Phobos: 7\.65\d hours\. .*Mass of Mars from this orbit: 0\.107\d Earths\./.test(await text("weigh-text"))) failed.push(`Mars is not weighed: ${await text("weigh-text")}`);
    await press("world-back", "picture");

    // And for Saturn.
    await set("measure-body", "Saturn");
    await press("world-enter", "picture");
    if (!(await map()).endsWith("scene-saturn-moons") || !/^7\b/.test(await text("footer-bodies"))) failed.push(`no visit to Saturn: ${await map()}`);
    await press("world-close", "picture");
    if (await text("world-close") !== "Put Titan back" || await text("footer-selected") !== "Titan") failed.push(`Titan does not come close: ${await text("world-close")}`);
    await press("world-rhythm", "picture");
    if (await text("world-rhythm") !== "Hide the rhythm") failed.push(`the rhythm of the rings does not come: ${await text("world-rhythm")}`);
    await press("world-back", "picture");

    // And for Uranus, where everything goes clockwise.
    await set("measure-body", "Uranus");
    await press("world-enter", "picture");
    if (!(await map()).endsWith("scene-uranus-moons") || !/^6\b/.test(await text("footer-bodies"))) failed.push(`no visit to Uranus: ${await map()}`);
    await press("world-close", "picture");
    if (await text("world-close") !== "Put Miranda back" || await text("footer-selected") !== "Miranda") failed.push(`Miranda does not come close: ${await text("world-close")}`);
    await press("world-back", "picture");

    // And for Neptune, where Triton goes backwards.
    await set("measure-body", "Neptune");
    await press("world-enter", "picture");
    if (!(await map()).endsWith("scene-neptune-moons") || !/^3\b/.test(await text("footer-bodies"))) failed.push(`no visit to Neptune: ${await map()}`);
    await press("world-close", "picture");
    if (await text("world-close") !== "Put Triton back" || await text("footer-selected") !== "Triton") failed.push(`Triton does not come close: ${await text("world-close")}`);
    await press("world-back", "picture");

    // And for Pluto, half of a pair. Nothing can be torn apart there, so there is no button for it.
    await set("measure-body", "Pluto");
    await press("world-enter", "picture");
    if (!(await map()).endsWith("scene-pluto-moons") || !/^6\b/.test(await text("footer-bodies"))) failed.push(`no visit to Pluto: ${await map()}`);
    if (!(await page.run(() => document.getElementById("world-close").hidden))) failed.push("a button to bring something close to Pluto");
    await press("world-back", "picture");

    await open("inner-planets");
    await press("toggle-zone", "picture");

    await open("feeding");
    await press("toggle-beauty", "picture");
    await press("toggle-beauty", "picture");
    // The page judges after every 90 frames, so each stretch holds one verdict. In a calm scene no news replaces the hint.
    await open("inner-planets");
    const beauty = () => page.run(() => [document.getElementById("toggle-beauty").getAttribute("aria-pressed"), document.getElementById("scene-hint").textContent.includes("less detail")].join());
    await page.pump(95, 1000 / 30);
    if (await beauty() !== "true,false") failed.push("Beauty does not stay as it is at 30 frames per second");
    await page.pump(90, 60);
    if (await beauty() !== "true,true") failed.push("a slow device does not get the simple drawing first");
    await page.pump(90, 60);
    if (!(await beauty()).startsWith("false")) failed.push("Beauty stays on although the device is too slow");
    await open("comets");
    const facts = () => page.run(() => [...document.querySelectorAll("footer *[id], dd")].map((item) => item.textContent).join("|"));
    const plain = await facts();
    await press("toggle-beauty", "picture");
    if (await facts() !== plain) failed.push("Beauty changes numbers of the page");

    await press("how-button");
    await press("how-close");
    await tryTwoStars();

    // Taps in the middle, where a galaxy lies.
    await open("coma-visible");
    const galaxies = await count();
    await press("toggle-adding"); // here invisible mass is chosen from the start
    await page.click(await page.at(0.5, 0.5));
    await page.pump(3);
    if (await count() !== galaxies + 1) failed.push("a tap in the middle does not put the invisible mass back");
    await press("delete-body", "picture");
    if (await count() !== galaxies) failed.push("Delete does not take the invisible mass away");
    if (!await page.run(() => document.getElementById("scene-hint").textContent.includes("pulls nothing now"))) failed.push("the page does not say that the pink gas pulls nothing now");

    await open("figure-eight");
    const bodies = await count();
    await press("toggle-adding");
    await set("object-kind", "black-hole");
    await click("toggle-adding"); // as the guide says: choose, press, tap
    await expect("a tap that adds a body", "picture", async () => page.click(await page.at(0.75, 0.3)));
    if (await count() !== bodies + 1) failed.push("a tap does not add a body");
    await press("duplicate-body", "picture");
    if (await count() !== bodies + 2) failed.push("Duplicate does not add a body");
    await press("delete-body", "picture");
    const energy = () => page.run(() => document.getElementById("footer-bodies").closest("body").innerText.match(/Energy\s+(\S+)/)?.[1]);
    const unround = await energy();
    await press("round-orbits");
    if (await energy() === unround) failed.push("Round orbits does not change the motion");
    if (await count() !== bodies + 1) failed.push("Round orbits changes the number of bodies");
    const askMenu = async () => page.rightClick(await page.at(0.75, 0.3));
    await askMenu();
    await press("menu-duplicate", "picture");
    if (await count() !== bodies + 2) failed.push("Duplicate in the menu does not add a body");
    await press("delete-body", "picture");
    await askMenu();
    await press("menu-delete", "picture");
    if (await count() !== bodies) failed.push("Delete does not take a body away");
    await expect("dragging the map", "picture", async () => page.drag(await page.at(0.1, 0.85), await page.at(0.3, 0.7)));
    if (await count() !== bodies) failed.push("dragging the map changes the bodies");

    await press("share-link");
    const address = await page.run(() => location.hash);
    const shared = await openPage(browser, screen, address);
    const choices = (tab) => tab.run(() => [...["gravity-solver", "rocks-level"].map((key) => document.getElementById(key).value), ...["toggle-sizes", "toggle-twin", "toggle-zone"].map((key) => document.getElementById(key).getAttribute("aria-pressed"))].join(" "));
    const [chosen, carried] = [await choices(page), await choices(shared)];
    if (chosen !== carried || !chosen.startsWith("precise 0")) failed.push(`a copied link loses choices: ${carried} instead of ${chosen}`);
    const [there, id] = await shared.run(() => [document.getElementById("footer-bodies").textContent, document.querySelector("button[id^=scene-][aria-pressed=true]")?.id]);
    if (!address.startsWith("#start=") || Number(there) !== bodies || id) failed.push(`a copied link does not open the same start: ${address.slice(0, 20)}, ${there} bodies instead of ${bodies}, tab ${id}`);
    // The speed test opens other scenes. After it a shared start and a speed chosen by hand come back.
    const [speed, back] = await shared.run(() => {
      const slider = document.getElementById("speed-control");
      slider.value = 4;
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("speed-test-all").click();
      window.pump(5);
      const during = document.getElementById("speed-value").textContent;
      document.getElementById("speed-close").click();
      window.pump(2);
      return [`${during}, ${document.getElementById("speed-value").textContent}`, document.getElementById("footer-bodies").textContent];
    });
    if (speed !== "10, 4" || Number(back) !== bodies) failed.push(`after the speed test a shared start is not back: speed ${speed} instead of 10, 4; ${back} bodies`);
    // Someone takes over during the speed test: another scene or Pause. What only the test has set must not stay.
    // Each part is a request of its own: without a graphics card one for everything takes longer than the browser may think.
    const clickShared = (id) => shared.run((key) => document.getElementById(key).click(), id);
    const change = (id, value, event = "change") => shared.run((key, to, name) => {
      document.getElementById(key).value = to;
      document.getElementById(key).dispatchEvent(new Event(name, { bubbles: true }));
    }, id, value, event);
    // Nobody has chosen a way to compute gravity here: each map opens with its own, also when a speed test is left.
    await clickShared("speed-test-all");
    await shared.pump(5);
    const ways = [];
    for (const id of ["asteroids", "chaos", "mercury", "trappist-1"]) {
      await clickShared(`scene-${id}`);
      await shared.pump(5);
      ways.push(await shared.run(() => document.getElementById("gravity-solver").value));
    }
    await clickShared("speed-close");
    if (ways.join() !== "precise,newton,einstein,precise") failed.push(`maps open with a wrong way to compute gravity: ${ways}`);
    const solver = () => shared.run(() => document.getElementById("gravity-solver").value);
    const interrupted = async (touch) => {
      await change("gravity-solver", "einstein");
      await change("rocks-level", "0");
      await change("speed-control", 4, "input");
      await clickShared("speed-test-all");
      await shared.pump(20);
      const during = await solver();
      await touch();
      await shared.pump(20);
      const found = await shared.run(() => {
        const byId = (id) => document.getElementById(id);
        return [byId("gravity-solver").value, byId("rocks-level").value, byId("speed-value").textContent, byId("speed-note").textContent.startsWith("Stopped")].join(" ");
      });
      await clickShared("speed-close");
      return `${during} ${found}`;
    };
    const results = [await interrupted(() => clickShared("scene-feeding")), await interrupted(() => clickShared("scene-mercury"))];
    await clickShared("scene-chaos");
    await shared.pump(20);
    results.push(await solver(), await interrupted(() => clickShared("toggle-run")));
    results.push(await interrupted(() => change("gravity-solver", "precise")));
    const left = results.join("; ");
    const right = "newton einstein 0 10 true; newton einstein 0 1 true; einstein; newton einstein 0 4 true; newton precise 0 4 true";
    if (left !== right) failed.push(`an interrupted speed test leaves "${left}" instead of "${right}"`);
    failed.push(...shared.errors);
    await shared.close();

    const saved = new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error("save-picture gives no file")), PATIENCE).unref();
      browser.listeners.add(({ method, params }) => {
        if (method === "Browser.downloadProgress" && params.state === "completed") resolve(params.guid);
      });
    });
    await press("save-picture").then(async () => {
      const file = readFileSync(join(folder, await saved));
      if (file.toString("latin1", 1, 4) !== "PNG" || file.readUInt32BE(16) !== 1080 || file.readUInt32BE(20) !== 1920) failed.push("the saved picture is not a picture of 1080 by 1920");
    });

    // The row of black holes in one scale: a ride to the next one, the last one by the slider, and back to the start.
    await open("hole-sizes");
    const stands = () => text("lineup-readout");
    const smallest = await stands();
    await expect("the ride to the next one", "picture", async () => await click("lineup-next") && (await page.pump(120), true));
    if (await stands() === smallest) failed.push(`the ride does not reach the next one: ${smallest}`);
    await set("lineup-along", 1); // all the way
    if (!/^TON 618/.test(await stands()) || await text("lineup-next") !== "Start again") failed.push(`the slider does not reach TON 618: ${await stands()}`);
    await press("lineup-next", "picture");
    if (await stands() !== smallest) failed.push(`Start again does not go back: ${await stands()}`);

    await open("crab");
    await set("nebula-years", 0.3, "picture");
    await press("nebula-today", "picture");
    const [held] = [await text("nebula-readout"), await page.pump(30)];
    if (await text("footer-mode") !== "Paused" || await text("nebula-readout") !== held || !held.startsWith("Year 2026")) failed.push(`Today does not hold the nebula at today: ${held}`);
    await open("orion");
    if (await text("footer-mode") !== "Running") failed.push("after Today the next nebula stands still");
    await open("crab");
    await click("nebula-today");
    await click("reset-sim");
    await page.pump(5);
    if (await text("footer-mode") !== "Running") failed.push("a new start after Today stands still");
    await press("nebula-today", "picture");
    await press("toggle-beauty", "picture");
    await press("toggle-beauty", "picture");
    await open("merger");
    await press("wave-sound");

    // The whole series is 30 seconds of the page. What glows was looked at above; here only the table counts,
    // and without a graphics card a glowing series would take minutes.
    await open("figure-eight");
    await press("toggle-beauty", "picture");
    await press("speed-test-all");
    const rows = () => page.run(() => document.querySelectorAll("#speed-rows tr").length);
    for (let i = 0; i < 40 && await page.run(() => document.getElementById("speed-again").hidden); i += 1) await page.pump(100);
    if (await rows() !== 6) failed.push(`the speed test shows ${await rows()} rows instead of 6`);
    await press("speed-again");
    await press("speed-close");
  } catch (error) {
    failed.push(`stopped: ${error.message}`);
  }
  failed.push(...page.errors);
  const forgotten = await page.run(() => [...document.querySelectorAll("button, select, input")].map((item) => window.nameOf(item)))
    .then((list) => list.filter((id) => !id.startsWith("scene-") && !used.has(id)));
  await page.close();
  check(`${name}: every control does something`, failed.length === 0, failed.join("; ") || `${used.size} controls`);
  check(`${name}: no control is missing in this check`, forgotten.length === 0, forgotten.join(", "));
}

// Without the graphics card the scene has to look as it did before Beauty.
async function checkPlain(browser) {
  const page = await openPage(browser, COMPUTER, "", () => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function plainOnly(kind, ...rest) { return kind === "2d" ? getContext.call(this, kind, ...rest) : null; };
  });
  await page.pump(5);
  const [pressed, hint] = await page.run(() => [document.getElementById("toggle-beauty").getAttribute("aria-pressed"), document.getElementById("scene-hint").textContent]);
  check("Without WebGL the plain drawing is used, and the page says so", pressed === "false" && hint.includes("plain drawing") && !page.errors.length, [pressed, hint, ...page.errors].join("; "));
  await page.close();
}

// Every entry of the field guide has to show all of its sources.
async function checkGuide(browser) {
  const page = await openPage(browser, COMPUTER);
  const [count, lost] = await page.run(async () => {
    const [{ SCIENCE, SOURCES }, { SOLAR_SYSTEM }, { GALAXIES }, { BLACK_HOLES }] = await Promise.all(["science", "solar-system", "galaxies", "black-holes"].map((name) => import(`./src/objects/${name}.js`)));
    const shown = new Set([...document.querySelectorAll("#field-guide .scene-source")].map((line) => [...line.querySelectorAll("a")].map((link) => link.getAttribute("href")).join(" ")));
    const lists = [...Object.values(SOURCES), ...[...Object.values(SOLAR_SYSTEM), ...Object.values(BLACK_HOLES), ...Object.values(GALAXIES)].map((item) => item.source), ...SCIENCE.flatMap(([, entries]) => entries.map((entry) => entry[2]))];
    const wanted = lists.map((list) => list.filter((_, at) => at % 2).join(" "));
    return [wanted.length, wanted.filter((links) => !shown.has(links))];
  });
  await page.close();
  check("The field guide shows every source of every entry", lost.length === 0 && !page.errors.length, [...lost, ...page.errors].join("; ") || `${count} entries`);
}

// Faults that no press shows by itself, because the page goes on and looks almost right.
async function checkQuietly(browser) {
  const page = await openPage(browser, PHONE);
  const failed = [];
  const click = (id) => page.run((key) => document.getElementById(key).click(), id);
  const pressed = (id) => page.run((key) => document.getElementById(key).getAttribute("aria-pressed") === "true", id);
  const open = async (scene) => {
    await click(`scene-${scene}`);
    await page.pump(5);
  };

  // The row above the map names the open scene. In the list every scene can be pressed, and the open one is in view.
  for (const [screen, size] of [["upright", PHONE], ["on its side", { ...PHONE, width: PHONE.height, height: PHONE.width }], ["on a small laptop", { width: 1366, height: 650, mobile: false }]]) {
    const other = screen === "upright" ? page : await openPage(browser, size);
    const away = [];
    // One question for each scene: on a slow machine all of them together take longer than one answer may.
    for (const id of await other.run(() => [...document.querySelectorAll("button[id^=scene-]")].map((button) => button.id))) {
      const seen = await other.run(async (key) => {
        const [button, menu] = [document.getElementById(key), document.getElementById("scene-menu")];
        button.click();
        window.pump(1);
        const named = document.getElementById("scene-name").textContent === button.textContent && window.scrollY === 0;
        menu.showPopover();
        await new Promise((resolve) => { setTimeout(resolve, 30); }); // it takes its place a moment later
        const { left, right, top, bottom } = button.getBoundingClientRect();
        const reached = button.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
        const whole = menu.scrollWidth <= menu.clientWidth && menu.getBoundingClientRect().bottom <= window.innerHeight;
        menu.hidePopover();
        return named && reached && whole;
      }, id);
      if (!seen) away.push(id);
    }
    if (away.length) failed.push(`${screen} the open scene is not named or not in view in the list: ${away.join(", ")}`);
    if (other !== page) await other.close();
  }

  // A finger that rests on a body asks for the menu.
  await open("inner-planets");
  const menu = () => page.run(() => document.getElementById("body-menu").matches(":popover-open"));
  await page.touch(await page.at(0.5, 0.5), 700);
  if (!await menu()) failed.push("a finger that rests on a body does not bring the menu");

  // Round orbits gives the asteroids new orbits too: the chart of their sizes changes, and the gaps fill up.
  await open("asteroids");
  if (await pressed("toggle-run")) await click("toggle-run");
  const changed = await page.run(() => {
    const canvas = document.getElementById("space-canvas");
    const chart = () => {
      window.pump(2, 0);
      return canvas.getContext("2d").getImageData(6, canvas.height - 110, 380, 100).data.filter((_, i) => i % 4 === 0);
    };
    const before = chart();
    document.getElementById("round-orbits").click();
    const after = chart();
    return before.filter((value, i) => Math.abs(value - after[i]) > 40).length;
  });
  if (changed < 1000) failed.push(`Round orbits forgets the asteroids: ${changed} pixels of their chart change`); // some 5900 when they get orbits, 6 when not

  // With Sizes on the largest body a scene opens with sets the scale, so it is never drawn small, however small it is in nature.
  if (await pressed("toggle-beauty")) await click("toggle-beauty");
  const wide = [];
  for (const scene of ["inner-planets", "trappist-1", "jupiter-moons"]) {
    await open(scene);
    if (!await pressed("toggle-sizes")) await click("toggle-sizes");
    wide.push(await page.run(() => {
      window.pump(2, 0);
      const canvas = document.getElementById("space-canvas");
      const row = canvas.getContext("2d").getImageData(0, Math.round(canvas.height / 2), canvas.width, 1).data;
      const isBright = (x) => row[4 * x] > 100;
      let [left, right] = [canvas.width >> 1, canvas.width >> 1];
      while (left > 0 && isBright(left - 1)) left -= 1;
      while (right < canvas.width && isBright(right)) right += 1;
      return right - left;
    }));
  }
  if (Math.min(...wide) < 34) failed.push(`with Sizes on the largest body of a scene is drawn too small: ${wide} pixels wide`); // at least 36, less a soft edge

  // On a wide map gas near a hole is drawn as far out as the disc. What goes to the graphics card is read here.
  await click("toggle-beauty");
  await open("feeding");
  await page.run(() => {
    const { bufferData } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.bufferData = function noted(where, data, ...rest) {
      if (data.length % 12 === 0) window.gas = [...data];
      return bufferData.call(this, where, data, ...rest);
    };
  });
  if (!await pressed("toggle-run")) await click("toggle-run");
  for (let i = 0; i < 12; i += 1) {
    await click("zoom-out");
    await page.pump(20);
  }
  const [pieces, nearest] = await page.run(() => {
    const bound = (window.gas ?? []).flatMap((x, i, all) => (i % 12 === 0 && all[i + 7] >= 0 ? [Math.hypot(x, all[i + 1])] : []));
    return [bound.length, Math.min(...bound)];
  });
  if (!pieces || !(nearest > 5)) failed.push(`gas hides behind the hole on a wide map: ${pieces} pieces, the nearest at ${nearest} pixels`); // 10.4 now, 0.7 without stretching
  failed.push(...page.errors);
  await page.close();
  check("Nothing breaks quietly", failed.length === 0, failed.join("; "));
}

async function checkBadLinks(browser) {
  const failed = [];
  for (const address of ["#start=%E0%A4%A", "#start=nothing", "#unknown=1", "?speed"]) {
    const page = await openPage(browser, COMPUTER, address);
    await page.pump(10);
    const [bodies, problem] = await page.run(() => [Number(document.getElementById("footer-bodies").textContent), !document.getElementById("start-problem").hidden]);
    const told = await page.run(() => document.getElementById("scene-hint").textContent.startsWith("This link cannot be opened"));
    if (told !== address.startsWith("#")) failed.push(`${address} ${told ? "is called" : "is not called"} a broken link`);
    if (!bodies || problem || page.errors.length) failed.push([address, ...page.errors].join(" "));
    await page.close();
  }
  const guide = await openPage(browser, COMPUTER, "?how");
  if (!await guide.run(() => document.getElementById("how-to-play").matches(":popover-open"))) failed.push("?how does not open the guide");
  await guide.close();
  check("A broken link still opens the page", failed.length === 0, failed.join("; "));
}

const LANES = 3;
const PARTS = {
  scenes: async (browser) => {
    const lanes = await Promise.all(Array.from({ length: LANES }, (_, lane) => checkScenes(browser, lane, LANES)));
    const failed = lanes.flatMap((lane) => lane.failed);
    check("Every scene opens, moves and shows no error", failed.length === 0 && lanes[0].count > 0, failed.join("; ") || `${lanes[0].count} scenes`);
  },
  computer: (browser, folder) => checkControls(browser, COMPUTER, "Computer", folder),
  phone: (browser, folder) => checkControls(browser, PHONE, "Phone", folder),
  rest: (browser) => Promise.all([checkBadLinks, checkGuide, checkPlain, checkQuietly].map((one) => one(browser)))
};
const part = process.argv[2];
if (part !== undefined && !Object.hasOwn(PARTS, part)) {
  console.error(`There is no part ${part}. Parts: ${Object.keys(PARTS).join(", ")}`);
  process.exit(1);
}

const folder = mkdtempSync(join(tmpdir(), "check-page-"));
let browser;
try {
  await import("./serve-local.js");
  browser = await startBrowser(folder);
  await Promise.all((part ? [PARTS[part]] : Object.values(PARTS)).map((run) => run(browser, folder)));
} catch (error) {
  check("The page can be opened", false, error.message);
} finally {
  if (browser) {
    const gone = new Promise((resolve) => { browser.child.once("exit", resolve); });
    browser.send("Browser.close").catch(() => browser.child.kill());
    await gone;
  }
  // Helpers of the browser may still write for a moment. A folder left behind says nothing about the page.
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } catch (error) {
    console.log(`The temporary folder stays: ${error.message}`);
  }
}
// The local server keeps running otherwise. A busy port has already set the exit code.
process.exit(results.length && results.every(Boolean) ? process.exitCode ?? 0 : 1);
