// Replays two versions of the page side by side and compares every picture and every text.
// For tidying up: nothing may change for the user. For new features: it lists what has changed.
//   node tools/compare-versions.cjs [revision]     the working folder against a git revision, HEAD by default
// Needs git and Playwright with Chromium on the machine; the project itself does not depend on them.
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".png": "image/png" };
const hash = (data) => createHash("sha1").update(data).digest("hex").slice(0, 12);

// Runs in the page before anything else: a clock that moves only when told to, and repeatable chance.
const boot = () => {
  let [now, waiting, seed] = [1000, [], 7];
  performance.now = () => now;
  Date.now = () => 1.7e12 + now;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  window.requestAnimationFrame = (call) => waiting.push(call);
  window.pump = (frames) => {
    for (let i = 0; i < frames; i += 1) {
      now += 1000 / 60;
      const calls = waiting;
      waiting = [];
      calls.forEach((call) => call(now));
    }
  };
};

async function record(browser, folder) {
  const [seen, errors] = [{}, []];

  async function open(options, address = "") {
    const context = await browser.newContext({ viewport: { width: 1100, height: 700 }, acceptDownloads: true, ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.addInitScript(boot);
    await page.route("**/*", (route) => {
      const { hostname, pathname } = new URL(route.request().url());
      const file = path.join(folder, pathname === "/" ? "index.html" : pathname);
      return hostname === "localhost" && fs.existsSync(file)
        ? route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] ?? "text/plain" })
        : route.fulfill({ status: 404, body: "" });
    });
    await page.goto(`http://localhost/${address}`);
    await page.waitForLoadState("load");
    await page.evaluate(() => window.pump(2));
    return page;
  }

  const look = async (page, name) => {
    const [picture, text] = await page.evaluate(() => [
      document.getElementById("space-canvas").toDataURL(),
      [...document.querySelectorAll("dd, p, strong, output, select, button")].filter((item) => item.id)
        .map((item) => [item.id, item.value ?? "", item.textContent, item.getAttribute("aria-pressed") ?? "", item.hidden].join(":")).join("|")
    ]);
    seen[`${name}, picture`] = hash(picture);
    seen[`${name}, text`] = hash(text);
  };

  // A fresh page for every scene, so that a new tab does not shift the clock and the chance of the ones after it.
  async function scenes(from, step) {
    const first = await open();
    const ids = await first.$$eval("button[id^=scene-]", (list) => list.map((item) => item.id));
    for (let i = from; i < ids.length; i += step) {
      const page = await open();
      await page.evaluate((id) => { document.getElementById(id).click(); window.pump(1); }, ids[i]);
      await look(page, `${ids[i]} at the start`);
      await page.evaluate(() => window.pump(90));
      await look(page, `${ids[i]} after 90 frames`);
      await page.context().close();
    }
  }

  async function play(name, scene, options) {
    const page = await open(options);
    const go = (frames) => page.evaluate((count) => window.pump(count), frames);
    const box = await page.locator("#space-canvas").boundingBox();
    const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
    const press = async (id) => {
      if (!(await page.evaluate((key) => { const item = document.getElementById(key); const works = item && !item.hidden && !item.disabled; if (works) item.click(); return works; }, id))) return;
      await go(15);
      await look(page, `${name}, ${id}`);
    };
    const drag = async (from, to) => {
      await page.mouse.move(...at(from));
      await page.mouse.down();
      await page.mouse.move(...at([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]));
      await go(2);
      await look(page, `${name}, dragging from ${from}`);
      await page.mouse.move(...at(to));
      await go(2);
      await page.mouse.up();
      await go(25);
      await look(page, `${name}, dragged from ${from}`);
    };
    await page.evaluate((id) => document.getElementById(`scene-${id}`).click(), scene);
    await go(30);
    await drag([0.1, 0.85], [0.2, 0.8]);
    await press("toggle-adding");
    await page.mouse.click(...at([0.7, 0.3]));
    await go(25);
    await look(page, `${name}, added`);
    await press("toggle-adding");
    await drag([0.3, 0.25], [0.4, 0.3]);
    await page.mouse.move(...at([0.4, 0.4]));
    await page.mouse.wheel(0, -300);
    await go(3);
    await look(page, `${name}, wheel`);
    for (const id of ["toggle-follow", "zoom-in", "zoom-out", "fit-view", "toggle-sizes", "toggle-zone", "toggle-twin", "toggle-twin", "object-play", "object-link"]) await press(id);
    for (const [id, value] of [["moons-level", "all"], ["rocks-level", "5"], ["rocks-level", "0"], ["gravity-solver", "precise"], ["object-kind", "black-hole"]]) {
      const works = await page.evaluate(([key, wanted]) => {
        const list = document.getElementById(key);
        if (!list || list.hidden || ![...list.options].some((option) => option.value === wanted)) return false;
        list.value = wanted;
        list.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }, [id, value]);
      await go(20);
      if (works) await look(page, `${name}, ${id} ${value}`);
    }
    await page.mouse.click(...at([0.5, 0.5]));
    for (const id of await page.$$eval("input[type=range]", (list) => list.filter((item) => item.offsetParent).map((item) => item.id))) {
      await page.evaluate((key) => {
        const slider = document.getElementById(key);
        slider.value = 0.6 * (Number(slider.min) + Number(slider.max));
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }, id);
      await go(5);
      await look(page, `${name}, ${id}`);
    }
    for (const id of ["delete-body", "reset-sim", "toggle-run"]) await press(id);
    await page.evaluate(() => document.getElementById("share-link").click());
    const shared = await open(options, await page.evaluate(() => location.hash));
    await shared.evaluate(() => window.pump(60));
    await look(shared, `${name}, opened from its link`);
    const [file] = await Promise.all([page.waitForEvent("download"), page.evaluate(() => document.getElementById("save-picture").click())]);
    seen[`${name}, saved picture`] = hash(fs.readFileSync(await file.path()));
  }

  const jobs = [scenes(0, 3), scenes(1, 3), scenes(2, 3), play("solar system", "solar-system"), play("torn apart", "feeding"),
    play("phone", "figure-eight", { viewport: { width: 390, height: 800 } }), play("less motion", "comets", { reducedMotion: "reduce" })];
  for (const { reason } of await Promise.allSettled(jobs)) if (reason) errors.push(`the replay stopped: ${reason.message}`);
  return { seen, errors };
}

(async () => {
  const revision = process.argv[2] ?? "HEAD";
  const root = path.join(__dirname, "..");
  const before = fs.mkdtempSync(path.join(os.tmpdir(), "compare-"));
  const browser = await chromium.launch();
  try {
    execFileSync("tar", ["-x", "-C", before], { input: execFileSync("git", ["-C", root, "archive", revision], { maxBuffer: 2 ** 28 }) });
    const [old, fresh] = await Promise.all([record(browser, before), record(browser, root)]);
    const changed = Object.keys(old.seen).filter((name) => old.seen[name] !== fresh.seen[name]);
    const added = Object.keys(fresh.seen).filter((name) => !(name in old.seen));
    for (const name of changed) console.log(`${name in fresh.seen ? "changed" : "missing"}: ${name}`);
    for (const name of added) console.log(`new: ${name}`);
    for (const error of old.errors) console.log(`error in ${revision}: ${error}`);
    for (const error of fresh.errors) console.log(`error now: ${error}`);
    console.log(`${Object.keys(old.seen).length} views compared with ${revision}, ${changed.length} differ, ${added.length} new.`);
    if (changed.length || added.length || fresh.errors.length) process.exitCode = 1;
  } finally {
    await browser.close();
    fs.rmSync(before, { recursive: true, force: true });
  }
})();
