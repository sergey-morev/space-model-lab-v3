// Presses every control of the page on one screen, for tools/check-page.js. A new control has to be added here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PATIENCE, openPage } from "./browser.js";

export async function checkControls(browser, screen, name, folder, check) {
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

  // Two neutron stars put side by side merge: the page tells the energy, and rings run over the map.
  async function tryMerger() {
    await open("empty");
    if (await page.run(() => document.getElementById("toggle-run").getAttribute("aria-pressed")) !== "true") await click("toggle-run");
    await set("object-kind", "neutron");
    const teal = () => page.run(() => {
      const canvas = document.getElementById("space-canvas");
      const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
      let found = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 1] > data[i] + 25 && data[i + 1] > 60 && data[i + 1] > data[i + 2]) found += 1;
      return found;
    });
    for (const away of [0, 14]) {
      if (await page.run(() => document.getElementById("toggle-adding").getAttribute("aria-pressed")) !== "true") await click("toggle-adding");
      const [x, y] = await page.at(0.5, 0.6);
      await page.click([x + away, y]);
      await page.pump(2);
    }
    const before = await teal();
    await page.pump(60);
    const [hint, rings] = [await text("scene-hint"), await teal()];
    if (!/left as gravitational waves \(.+ erg, the light of .+\), 0\.04 as glowing gas.+In nature waves alone would need/.test(hint)) failed.push(`a merger does not tell its energy: ${hint}`);
    await page.pump(300);
    if (!/ 1 body /.test(` ${(await page.run(() => document.getElementById("footer-bodies").parentElement.textContent)).trim()} `)) failed.push("one body is not called a body at the bottom of the page");
    if (rings < before + 200 || await teal() > rings / 4) failed.push(`no rings run over the map after a merger, or they stay: ${before}, ${rings}, ${await teal()}`);
  }

  // What LIGO reads: the mass from the tone, and a hidden distance found with the slider by its words alone.
  async function tryLigo() {
    if (await page.run(() => document.getElementById("toggle-run").getAttribute("aria-pressed")) !== "true") await click("toggle-run");
    await press("ligo-open");
    await page.pump(900);
    if (!/alone: 2[89]\.?\d* Suns.+On the map: 28\.1\./.test(await text("ligo-mass"))) failed.push(`no mass from the tone: ${await text("ligo-mass")}`);
    const tone = () => text("ligo-mass");
    const heard = await tone();
    await set("ligo-far", 0.5);
    if (!/^100 Mpc, 330 million light-years$/.test(await text("ligo-far-value")) || !/strength: (9[5-9]|10[0-5])(\.\d)? Mpc/.test(await text("ligo-distance"))) failed.push(`the slider does not move the pair: ${await text("ligo-far-value")} ${await text("ligo-distance")}`);
    if (Math.abs(parseFloat(heard.split(": ")[1]) / parseFloat((await tone()).split(": ")[1]) - 1) > 0.02) failed.push("the distance changes the mass from the tone");
    await press("ligo-hide");
    let [near, far] = [0, 1]; // the slider between them
    for (let i = 0; i < 12 && !/: the same\.$/.test(await text("ligo-strength")); i += 1) {
      await choose("ligo-far", (near + far) / 2);
      await page.pump(2);
      if (/stronger\.$/.test(await text("ligo-strength"))) near = (near + far) / 2;
      else far = (near + far) / 2;
    }
    if (/hidden distance was/.test(await text("ligo-distance"))) failed.push("the hidden distance is told too early");
    await press("ligo-hide");
    if (!/hidden distance was .+: found\. Twice as far is half as strong/.test(await text("ligo-distance"))) failed.push(`the hidden distance is not found: ${await text("ligo-strength")} ${await text("ligo-distance")}`);
    // The same scene chosen again starts from the beginning. Before the clock runs the pair is there, only silent.
    await open("merger");
    await page.pump(2);
    if (!/^410 Mpc/.test(await text("ligo-far-value")) || /hidden distance was/.test(await text("ligo-distance"))) failed.push(`the scene chosen again keeps the old distance: ${await text("ligo-far-value")} ${await text("ligo-distance")}`);
    await click("toggle-run");
    await click("reset-sim");
    await page.pump(2);
    if (!/^1,\d{3} km apart$/.test(await text("wave-readout"))) failed.push(`a pair that waits is not seen: ${await text("wave-readout")}`);
    await click("toggle-run");
    await page.pump(900);
    // What was heard stays to be read after the merger.
    await set("speed-control", 1);
    for (let i = 0; i < 12 && !/^Merged/.test(await text("wave-readout")); i += 1) await page.pump(100);
    if (!/^Merged/.test(await text("wave-readout")) || !/alone: 28\.1 Suns/.test(await text("ligo-mass")) || !/, at the end: /.test(await text("ligo-strength"))) failed.push(`after the merger the reading is gone: ${await text("wave-readout")} ${await text("ligo-mass")}`);
    await open("empty");
    if (await page.run(() => !document.getElementById("ligo-panel").hidden)) failed.push("What LIGO reads stays open on a map without waves");
    await open("merger");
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
    await tryMerger();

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

    // A famous star keeps its published values until its age or mass is moved. The real button brings all of them back.
    const card = () => page.run(() => ["title", "label", "life-value", "mass-value", "size-value", "temperature-value", "note", "details", "fact", "source"].map((part) => document.getElementById(`object-${part}`).textContent).join(" | "));
    const canReturn = () => page.run(() => !document.getElementById("as-published").hidden);
    for (const [slider, value] of [["object-life", 0.2], ["object-mass", 0.9], ["link-sliders"]]) {
      await open("empty");
      await click("toggle-adding");
      await set("object-kind", "betelgeuse");
      const today = await card();
      if (!/764 Sun radii/.test(today) || !/mass of 16.5 to 19 Suns/.test(today) || !/3,600 K/.test(today) || !/Joyce/.test(today) || await canReturn()) failed.push(`Betelgeuse is not shown as published: ${today}`);
      if (slider === "link-sliders") {
        await press(slider);
        if (!await canReturn()) failed.push("with separate sliders nothing brings Betelgeuse back at once");
        await press("as-published");
        if (await card() !== today || await canReturn()) failed.push(`As published does not tie the sliders together again: ${await card()}`);
        continue;
      }
      await set(slider, value);
      const moved = await card();
      if (!/, our model/.test(moved) || /Joyce|764 Sun radii/.test(moved) || !await canReturn()) failed.push(`with another ${slider} Betelgeuse still looks published: ${moved}`);
      await press("as-published");
      if (await card() !== today || await canReturn()) failed.push(`As published does not bring everything back after ${slider}: ${await card()}`);
    }

    // The same for a black hole: with another mass it is no longer the one that was measured.
    await open("empty");
    await click("toggle-adding");
    await set("object-kind", "gaia-bh1");
    const weighed = await card();
    if (!/El-Badry/.test(weighed) || await canReturn()) failed.push(`Gaia BH1 is not shown as published: ${weighed}`);
    await set("object-mass", 0.5);
    if (!/, our model/.test(await card()) || /El-Badry|9\.3 Suns/.test(await card()) || !/Not Gaia BH1 as published any more: its mass .+ its size follows from its mass/.test(await card()) || !await canReturn()) failed.push(`with another mass Gaia BH1 still looks published: ${await card()}`);
    await press("as-published");
    if (await card() !== weighed || await canReturn()) failed.push(`As published does not bring Gaia BH1 back: ${await card()}`);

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
    if (await text("zoom-value")) failed.push(`the row in one scale shows a zoom that means nothing: ${await text("zoom-value")}`);
    const stands = () => text("lineup-readout");
    const smallest = await stands();
    const promise = () => page.run(() => document.getElementById("lineup-next").title);
    if (!/next larger/.test(await promise())) failed.push(`the tooltip of Next larger is wrong: ${await promise()}`);
    await expect("the ride to the next one", "picture", async () => await click("lineup-next") && (await page.pump(120), true));
    if (await stands() === smallest) failed.push(`the ride does not reach the next one: ${smallest}`);
    await set("lineup-along", 1); // all the way
    if (!/^TON 618/.test(await stands()) || await text("lineup-next") !== "Start again" || !/back to the smallest/.test(await promise())) failed.push(`the slider does not reach TON 618: ${await stands()}`);
    await press("lineup-next", "picture");
    if (await stands() !== smallest) failed.push(`Start again does not go back: ${await stands()}`);
    for (const frames of [0, 25, 120]) { // Restart at once, on the way, and after the ride
      await click("lineup-next");
      await page.pump(frames);
      await click("reset-sim");
      await page.pump(120);
      if (await stands() !== smallest) failed.push(`Restart ${frames} frames after Next larger does not stay at the start: ${await stands()}`);
    }

    // The row of stars: true widths also with Beauty on, a moved star is told as ours, and the real button brings it back.
    await open("star-sizes");
    await set("lineup-along", 14 / 18); // Antares
    await page.pump(5);
    const shine = await page.run(() => { // brightness just inside and just outside the edge of the one in the middle, to the upper left, where no name stands
      const canvas = document.getElementById("space-canvas");
      const r = 0.23 * Math.min(canvas.width, canvas.height);
      const [x, y] = [canvas.width / 2, 0.72 * canvas.height - r];
      return [0.9, 1.04, 1.15].map((far) => far * r * Math.SQRT1_2).map((side) => canvas.getContext("2d").getImageData(x - side, y - side, 1, 1).data.slice(0, 3).reduce((sum, part) => sum + part, 0));
    });
    if (!/^Antares: about 950 million km/.test(await stands()) || shine[0] < 200 || shine[1] > 60 || shine[2] > 60) failed.push(`Antares is not drawn as wide as it is: ${await stands()}, ${shine.join(", ")}`);
    const published = await stands();
    await set("object-life", 0.3);
    if (!/^Antares, our model: /.test(await stands())) failed.push(`a star with another age is not told as ours: ${await stands()}`);
    await press("as-published");
    if (await stands() !== published) failed.push(`As published does not bring the row back: ${await stands()}`);
    // On ordinary maps a star has a glow and a giant swells; where widths are compared, neither. Brightness beside a disc of 200 pixels, at several moments.
    const beside = await page.run(async () => {
      const [{ drawBodies }, { PALETTE }, { addBody }] = await Promise.all(["render/bodies-glow", "objects/catalog", "simulation/edit"].map((name) => import(`./src/${name}.js`)));
      const canvas = Object.assign(document.createElement("canvas"), { width: 600, height: 600 });
      const context = canvas.getContext("2d");
      return ["vega", "betelgeuse"].map((id) => addBody([], PALETTE.find((item) => item.id === id).object, { x: 0, y: 0 }, { x: 0, y: 0 })).map((bodies) => [false, true].map((bare) => [0, 2, 4, 6, 8].map((time) => {
        context.clearRect(0, 0, 600, 600);
        drawBodies(context, bodies, { zoom: 1, center: { x: 0, y: 0 } }, { ratio: 1, time, radiusOf: () => 200, lit: false, ...(bare && { bare }) });
        return [203, 260].map((far) => context.getImageData(300 + far, 300, 1, 1).data.slice(0, 3).reduce((sum, part) => sum + part, 0));
      })));
    });
    for (const [i, [usual, compared]] of beside.entries()) {
      if (usual.some(([, far]) => far < 15)) failed.push(`${["a star", "a giant"][i]} has no glow on an ordinary map: ${usual.join(" / ")}`);
      if (compared.some((lights) => lights.some((light) => light > 3))) failed.push(`${["a star", "a giant"][i]} is wider than it is where widths are compared: ${compared.join(" / ")}`);
    }
    await set("lineup-along", 16 / 18);
    await page.pump(2);
    const origin = await page.run(() => document.getElementById("inspector").textContent);
    if (!/^UY Scuti: about 1.4 billion km wide by its newest distance/.test(await stands()) || !/The size is our calculation/.test(origin)) failed.push(`UY Scuti is not told as our calculation: ${await stands()}`);
    await set("lineup-along", 1);
    if (!/^VY Canis Majoris: about 2 billion km wide/.test(await stands())) failed.push(`the row does not end with VY Canis Majoris: ${await stands()}`);

    // One ray of light: the slider, the edge found by hand, many rays, and Restart.
    await open("light-ray");
    const ray = () => text("ray-readout");
    const opened = await ray();
    await set("ray-aim", 0.259);
    if (!/^Aim 2\.59: caught/.test(await ray())) failed.push(`light aimed at 2.59 is not caught: ${await ray()}`);
    await set("ray-aim", 0.26);
    if (!/^Aim 2\.60: turned by 390/.test(await ray())) failed.push(`light aimed at 2.60 does not go around: ${await ray()}`);
    if (!/Path of light by Einstein's exact law/.test(await text("footer-physics"))) failed.push(`under the exact ray stands another law: ${await text("footer-physics")}`);
    if (!/hole/i.test(await text("object-label")) || await text("object-title") === "New body") failed.push(`the hole is not chosen: ${await text("object-title")}, ${await text("object-label")}`);
    await page.click(await page.at(0.9, 0.2));
    await page.pump(2);
    if (await text("object-title") === "New body") failed.push("a tap beside the hole offers a new body");
    if (await page.run(() => !document.getElementById("toggle-beauty").hidden)) failed.push("Beauty is offered where nothing glows");
    await press("ray-many", "picture");
    if (!/^Orange rays fall/.test(await text("scene-hint"))) failed.push(`the colors of the rays are not explained: ${await text("scene-hint")}`);
    if (await page.run(() => document.getElementById("ray-many").getAttribute("aria-pressed")) !== "true") failed.push("Many rays does not stay pressed");
    await click("reset-sim");
    await page.pump(2);
    if (await ray() !== opened || await page.run(() => document.getElementById("ray-many").getAttribute("aria-pressed")) !== "false") failed.push(`Restart does not bring the first ray back: ${await ray()}`);

    // How a black hole looks: the tilt, both buttons, Restart, and nothing of it in the next scene.
    await open("hole-look");
    await page.pump(5);
    const seen = () => text("hole-readout");
    const pressed = () => page.run(() => ["hole-names", "hole-straight"].map((id) => document.getElementById(id).getAttribute("aria-pressed")).join());
    if (!/^You look from 10° above the disc\. Left is 19 times brighter/.test(await seen())) failed.push(`the black hole is not seen from 10 degrees: ${await seen()}`);
    if (!/Path of light by Einstein's exact law/.test(await text("footer-physics"))) failed.push(`under the black hole stands another law: ${await text("footer-physics")}`);
    await set("hole-tilt", 0, "picture");
    if (!/straight from above/.test(await seen())) failed.push(`the tilt does not reach the view from above: ${await seen()}`);
    await press("hole-names", "picture");
    if (!/^White dashes: the horizon/.test(await text("scene-hint"))) failed.push(`the dashes are not explained: ${await text("scene-hint")}`);
    await press("hole-straight", "picture");
    if (!/^Now light goes straight/.test(await text("scene-hint")) || await pressed() !== "true,true") failed.push(`straight light is not told: ${await text("scene-hint")}`);
    await page.click(await page.at(0.9, 0.2));
    await page.pump(2);
    if (await text("object-title") === "New body") failed.push("a tap beside the black hole offers a new body");
    await click("reset-sim");
    await page.pump(2);
    if (!/from 10° above/.test(await seen()) || await pressed() !== "false,false") failed.push(`Restart does not bring the first look back: ${await seen()}, ${await pressed()}`);

    await open("crab");
    if (await page.run(() => !document.getElementById("hole-panel").hidden)) failed.push("the tilt of a black hole stays in another scene");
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
    // A start from a link in the same tab runs too. Only a pause of the visitor's own stays.
    const follow = (id) => page.run(async (key) => {
      const [{ writeStart }, { getScene }] = await Promise.all(["app/shared-start", "simulation/scenes"].map((name) => import(`./src/${name}.js`)));
      const { bodies, solver = "precise" } = getScene(key);
      const come = new Promise((resolve) => { window.addEventListener("hashchange", resolve, { once: true }); });
      location.hash = writeStart(key, { solver, many: 1 }, { bodies });
      await come;
      window.pump(5);
      return [document.getElementById("footer-mode").textContent, document.getElementById("scene-name").textContent];
    }, id);
    await click("nebula-today");
    const [mode, name] = await follow("inner-planets");
    if (mode !== "Running" || name !== "My world") failed.push(`a link opened after Today: ${mode}, ${name}`);
    await open("crab");
    await click("toggle-run");
    await click("nebula-today");
    await open("orion");
    if (await text("footer-mode") !== "Paused") failed.push("after Today a pause of the visitor's own is forgotten");
    await click("toggle-run");
    await open("crab");
    await press("nebula-today", "picture");
    await press("toggle-beauty", "picture");
    await press("toggle-beauty", "picture");
    await open("merger");
    await press("wave-sound");
    await tryLigo();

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
