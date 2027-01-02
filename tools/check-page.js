// Opens the page in a real browser and uses it like a visitor: every scene, every button, computer and phone.
// Fails on any error, on a control that does nothing, and on a control this file does not know.
//   node tools/check-page.js     everything; with a name from PARTS only that part, as on GitHub, where each has a machine of its own
//                                needs Chrome or Chromium; another place of it goes into CHROME_PATH
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openPage, startBrowser } from "./page-check/browser.js";
import { checkControls } from "./page-check/controls.js";

const COMPUTER = { width: 1100, height: 700 };
const PHONE = { width: 390, height: 800, mobile: true };

const begun = Date.now();
const results = [];
const check = (name, passed, note = "") => {
  results.push(passed);
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${note ? `: ${note}` : ""} (after ${Math.round((Date.now() - begun) / 1000)} s)`);
};

// Scenes where nothing moves by itself: exhibits in rows, and maps that wait for the first body.
const STILL = ["empty", "hole-sizes", "star-sizes", "light-ray", "hole-look", "known-galaxies", "galaxy-lab", "cluster-lab"].map((id) => `scene-${id}`);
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
    const [{ SCIENCE, SOURCES }, { SOLAR_SYSTEM }, { GALAXIES }, { BLACK_HOLES }, { STARS }] = await Promise.all(["science", "solar-system", "galaxies", "black-holes", "stars"].map((name) => import(`./src/objects/${name}.js`)));
    const shown = new Set([...document.querySelectorAll("#field-guide .scene-source")].map((line) => [...line.querySelectorAll("a")].map((link) => link.getAttribute("href")).join(" ")));
    const lists = [...Object.values(SOURCES), ...[...Object.values(SOLAR_SYSTEM), ...Object.values(STARS), ...Object.values(BLACK_HOLES), ...Object.values(GALAXIES)].map((item) => item.source), ...SCIENCE.flatMap(([, entries]) => entries.map((entry) => entry[2]))];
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
  computer: (browser, folder) => checkControls(browser, COMPUTER, "Computer", folder, check),
  phone: (browser, folder) => checkControls(browser, PHONE, "Phone", folder, check),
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
