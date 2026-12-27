// Headless check of the tide on the Earth: its height, its two bulges, and spring and neap tides on the days NASA gives.
// Run: node src/dev/tide-check.js
import { APP_CONFIG, AU_KM } from "../config.js";
import { reachOfSea } from "../render/sea.js";
import { setObject } from "../simulation/edit.js";
import { sunAt } from "../simulation/far-sun.js";
import { moveBodies } from "../simulation/mover.js";
import { heightAt, tideOn } from "../simulation/ocean-tides.js";
import { paceOf } from "../simulation/pace.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { heightText, tideText } from "../ui/tide-panel.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};
const near = (value, wanted, share) => Math.abs(value / wanted - 1) < share;

const scene = getScene("earth-moon");
const map = { ...rulesOf(scene), clockBefore: 0, time: 0 };
const start = prepare(scene.bodies, map);
const KM = AU_KM * map.au;
// The Moon at a distance in km and in a direction, the Sun where it is or left out.
const at = (km, angle = 0, rules = {}) => tideOn({ ...map, ...rules, bodies: [
  { ...start[0], position: { x: 0, y: 0 } }, { ...start[1], position: { x: km / KM * Math.cos(angle), y: km / KM * Math.sin(angle) } }] });
const alone = { sun: null };

// By hand from the fact sheets of NASA: masses 0.07346 and 5.9722, radius 6371 km, distance 384,400 km.
// First term of the tide, Balbus 2014, equations 2.1 and 2.4: M/m R^4 / r^3, from low to high 3/2 of it.
const firstTerm = (share, km) => 1.5 * share * 6371000 ** 4 / (km * 1000) ** 3;
const moon = at(384400, 0, alone);
check("the Moon alone raises the sea by half a meter", near(moon.spread, firstTerm(0.07346 / 5.9722, 384400), 0.02), `${moon.spread.toFixed(3)} m, first term by hand ${firstTerm(0.07346 / 5.9722, 384400).toFixed(3)}`);
check("two thirds of it above the calm sea and one third below", near(moon.high / -moon.low, 2, 0.03), `${moon.high.toFixed(2)} and ${moon.low.toFixed(2)} m`);
const sunSpread = at(384400).pulls.at(-1).spread;
const away = sunAt(map.sun, 0);
const sunByHand = firstTerm(332946, Math.hypot(away.x, away.y) * KM);
check("the Sun alone raises it by half as much as the Moon", near(sunSpread, sunByHand, 0.001) && sunSpread / moon.spread > 0.4 && sunSpread / moon.spread < 0.55, `${sunSpread.toFixed(3)} m, by hand ${sunByHand.toFixed(3)}`);
const half = at(192200, 0, alone).spread / moon.spread;
check("at half the distance the tide is a little more than eight times as high", half > 8 && half < 8.3, half.toFixed(2));

check("there are two bulges, the near one a little higher", (() => {
  const heights = Array.from({ length: 360 }, (_, i) => moon.heightAt(i * Math.PI / 180));
  const tops = heights.flatMap((height, i) => (height > heights.at(i - 1) && height > heights[(i + 1) % 360] ? [i] : []));
  return tops.length === 2 && tops[0] === 0 && tops[1] === 180 && heights[0] > heights[180];
})());
const toMoon = [0.7, 2.5, -1.2].map((angle) => { const tide = at(384400, angle, alone); return tide.heightAt(angle) >= tide.high - 1e-9; });
check("the higher bulge points to the Moon, wherever it is", toMoon.every(Boolean));
// Water is only moved, not made: over the whole ball the heights cancel. Close bodies too, where the first term alone fails.
check("no water is made or lost", [60.3, 10, 3].every((far) => {
  let sum = 0;
  for (let i = 0; i < 20000; i += 1) sum += heightAt(1, far, Math.acos(1 - (2 * i + 1) / 20000)) / 20000;
  return Math.abs(sum) < 1e-6 * heightAt(1, far, 0);
}));

const line = Math.atan2(away.y, away.x);
const [spring, opposite, neap] = [0, Math.PI, Math.PI / 2].map((turn) => at(384400, line + turn));
// Almost: the lowest places of the two do not fall exactly together.
check("in line the two tides add up, across they work against each other", near(spring.spread, moon.spread + sunSpread, 1e-3) && near(neap.spread, moon.spread - sunSpread, 0.03), `${spring.spread.toFixed(2)} and ${neap.spread.toFixed(2)} m`);
check("next to a very close Moon the Sun is not told", at(25000).phase === null && at(384400).phase !== null, tideText(at(25000)));
check("and the page names them", [spring, opposite, neap].map(({ phase }) => `${phase.tide} ${phase.moon}`).join() === "spring new Moon,spring full Moon,neap half Moon", [spring, opposite, neap].map(tideText).join(" | "));

{
  // An edit sets the clock to zero, and clockBefore says how long the Sun had been on its way.
  const [earth, days] = [start[0], 60 / map.daysPerUnit];
  const [edited, running] = [{ clockBefore: days, time: 0 }, { clockBefore: 0, time: days }].map((clock) => tideOn({ ...map, ...clock, bodies: [earth] }));
  check("after an edit the tide of the Sun goes on from where it was", edited.pulls[0].angle === running.pulls[0].angle && Math.abs(edited.pulls[0].angle - tideOn({ ...map, bodies: [earth] }).pulls[0].angle) > 0.5);
}

// Two years on the page: when is it new Moon, half Moon and full Moon? Days after 1 January 2000, noon, on which the directions
// of Moon and Sun in NASA JPL Horizons, ephemeris DE441, are 0, 90, 180 and 270 degrees apart. One place a day, days in between computed.
const NASA = { 0: [5.261, 35.045, 713.367], 90: [13.066, 42.474, 721.374], 180: [19.696, 49.186, 728.946], 270: [26.832, 56.664, 706.329] };
{
  const day = 1 / map.daysPerUnit;
  const count = Math.ceil(day / (APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick)));
  const step = day / count;
  let [bodies, time, before] = [start, 0, null];
  const late = [];
  const wrong = [];
  let [least, most] = [Infinity, 0];
  for (let i = 0; i <= 730 * count; i += 1) {
    const [earth, moonNow] = bodies;
    const sun = sunAt(map.sun, time);
    const ahead = ((Math.atan2(moonNow.position.y - earth.position.y, moonNow.position.x - earth.position.x) - Math.atan2(sun.y - earth.position.y, sun.x - earth.position.x)) * 180 / Math.PI + 720) % 360;
    for (const [angle, days] of Object.entries(NASA)) {
      const [last, now] = [before, ahead].map((value) => (value === null ? -1 : (value - angle + 540) % 360 - 180));
      if (before !== null && last < 0 && now >= 0 && now < 90) {
        const today = (i - now / (now - last)) / count;
        const wanted = days.find((value) => Math.abs(value - today) < 5);
        if (wanted) late.push(Math.abs(wanted - today) * 24);
        const { phase, spread } = tideOn({ ...map, bodies, time });
        if (phase.tide !== (angle % 180 ? "neap" : "spring")) wrong.push(`${phase.tide} on day ${today.toFixed(1)}`);
        if (angle % 180) least = Math.min(least, spread); else most = Math.max(most, spread);
      }
    }
    before = ahead;
    bodies = moveBodies(bodies, step, { ...map, solver: "newton" }, { time });
    time += step;
  }
  check("spring and neap tides come on the days of new, half and full Moon", late.length === 12 && Math.max(...late) < 1 && !wrong.length, `${late.length} days compared with NASA, at most ${(Math.max(...late) * 60).toFixed(0)} minutes apart ${wrong}`);
  check("in two years no spring tide passes 1 meter, and no neap tide goes out", most > 0.85 && most < 1 && least > 0.15 && least < 0.3, `highest ${most.toFixed(2)}, lowest ${least.toFixed(2)} m`);
}

// What a visitor can do to the Earth and the Moon.
const said = (bodies) => tideOn({ ...map, bodies });
check("without a Moon the Sun is left", near(said([start[0]]).spread, sunSpread, 0.001) && said([start[0]]).phase === null, tideText(said([start[0]])));
check("without an Earth there is no tide", said([start[1]]) === null && said([]) === null);
check("a frozen or boiling Earth has no sea", [200, 900].every((temperature) => { const tide = said([{ ...start[0], object: { ...start[0].object, temperature } }, start[1]]); return tide.dry && /freeze or boil/.test(tideText(tide)); }));
const hole = said(setObject(start, start[1].id, { kind: "black-hole", mass: 10 }));
check("next to a black hole the page says that the rule ends", hole.beyond && /rule ends/.test(tideText(hole)) && Number.isFinite(hole.spread), heightText(hole.spread));
const heavy = [1000, 4000].map((times) => said([start[0], { ...start[1], mass: times * start[0].mass }]));
check("the rule ends where the sea would rise by a hundredth of the radius", !heavy[0].beyond && heavy[1].beyond && heavy.every(({ high }) => near(high, 63710, 1)), heavy.map(({ high }) => heightText(high)).join(", "));
const light = { ...start[0], id: "light", mass: start[0].mass / 2, position: { x: 3, y: 0 } };
check("of two Earths the heavier one has the sea", [[light, ...start], [...start, light]].every((bodies) => said(bodies).earth.id === start[0].id));
const inside = said([start[0], { ...start[1], position: start[0].position }]);
check("a body in the same place gives no endless height", Number.isFinite(inside.spread) && Number.isFinite(reachOfSea(inside, 1)));
const wide = [neap, moon, spring, at(192200), hole].map((tide) => Math.max(...Array.from({ length: 72 }, (_, i) => reachOfSea(tide, i * Math.PI / 36))));
check("a higher tide is drawn higher, and none covers the map", wide.every((reach, i) => reach > (wide[i - 1] ?? 1) && reach < 1.6), wide.map((reach) => reach.toFixed(2)).join(", "));
check("heights are written with fitting digits", [0.543, 43.21, 43210].map(heightText).join() === "0.54 m,43 m,43 km");
check("only the map with a real Moon next to the Earth shows a tide", SCENES.every((item) => rulesOf(item).sea === (item.id === "earth-moon")) && !rulesOf(null).sea);

process.exitCode = failed ? 1 : 0;
