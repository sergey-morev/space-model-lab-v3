// Headless check of copied links: every scene comes back whole, older links still open, broken ones do not. Run: node src/dev/links-check.js
import { readStart, writeStart } from "../app/shared-start.js";
import { createObject, describe } from "../objects/catalog.js";
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { addBody, copyBody, encodeBodies, removeBody, setObject } from "../simulation/edit.js";
import { prepare, rulesOf, twinFits } from "../simulation/rules.js";
import { RETIRED, SCENES, getScene } from "../simulation/scenes.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: bad.filter(Boolean), detail });
const moving = [...SCENES, ...RETIRED].filter((scene) => !rulesOf(scene).still && !rulesOf(scene).nebula);
const mapOf = (scene) => ({ ...rulesOf(scene), solver: "newton", many: 1, sizes: false, zone: false });
const bodiesOf = (scene) => prepare(scene.bodies, mapOf(scene));
// As a browser hands it on, inside a whole address.
const sent = (link) => new URL(link, "https://example.org/lab/").hash;
const there = (scene, map, start) => {
  const link = writeStart(scene.id, map, start);
  return link && readStart(sent(link));
};

const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
const traits = (body) => { const { mass, radius, temperature } = describe(body.object); return [mass, radius, temperature, body.mass, body.position.x, body.position.y, body.velocity.x, body.velocity.y, body.height ?? 0, body.climb ?? 0].map((value) => value ?? 0); };
// What differs between two lists of bodies, in words.
function gap(before, after) {
  if (!after) return "does not open";
  const now = prepare(after.bodies, rulesOf(after.scene));
  if (now.length !== before.length) return `${now.length} bodies instead of ${before.length}`;
  return before.flatMap((body, i) => [
    ...["id", "name", "role", "glyph"].filter((key) => body[key] !== now[i][key]).map((key) => `${body.id}: ${key} ${now[i][key]} instead of ${body[key]}`),
    ...(traits(body).every((value, k) => near(value, traits(now[i])[k])) ? [] : [`${body.id}: ${traits(body).map((value, k) => near(value, traits(now[i])[k]) || `${value} became ${traits(now[i])[k]}`).filter((text) => text !== true)}`])
  ])[0];
}
const gapIn = (scene, bodies) => { const found = gap(bodies, there(scene, mapOf(scene), { bodies, twin: false })); return found && `${scene.id}: ${found}`; };

check("every body of every scene comes back as itself", moving.map((scene) => gapIn(scene, bodiesOf(scene))), `${moving.length} scenes`);

let tried = 0;
check("the way of computing and all switches come back", moving.flatMap((scene) => {
  const bodies = bodiesOf(scene);
  return SOLVERS.flatMap(({ id: solver }) => [0, 1, 5].flatMap((many) => [0, 1, 2, 3, 4, 5, 6, 7].map((bits) => {
    const [twin, sizes, zone] = [1, 2, 4].map((bit) => Boolean(bits & bit));
    if (twin && !twinFits(rulesOf(scene))) return false;
    tried += 1;
    const opened = there(scene, { ...mapOf(scene), solver, many, sizes, zone }, { bodies, twin });
    const used = solverOf({ ...rulesOf(scene), solver }).id;
    return !(opened?.scene === scene && opened.solver === used && opened.many === many && opened.twin === twin && opened.sizes === sizes && opened.zone === zone) && `${scene.id} ${solver} ${many} ${bits}`;
  })));
}), `${tried} links`);

check("after deleting, adding and copying everyone keeps name and number", moving.filter((scene) => scene.bodies.length).flatMap((scene) => {
  const map = mapOf(scene);
  const what = map.galaxies ? createObject("galaxy") : createObject("star");
  const add = (bodies, x) => prepare(addBody(bodies, what, { x, y: 1 }), map);
  const all = bodiesOf(scene);
  const [first, last] = [all[0].id, all.at(-1).id];
  const refilled = add(add(removeBody(all, first), 3), 4);
  const holes = removeBody(add(add(removeBody(all, last), 3), 4), "added-1");
  const copied = copyBody({ ...map, bodies: all }, last, 0.1)?.bodies;
  return [refilled, holes, [...all].reverse(), ...(copied ? [copied] : [])].filter((bodies) => bodies.length <= 30).map((bodies) => gapIn(scene, prepare(bodies, map)));
}));
check("a body turned into something else stays the same body", moving.filter((scene) => scene.bodies.length && !rulesOf(scene).galaxies).map((scene) =>
  gapIn(scene, prepare(setObject(bodiesOf(scene), scene.bodies[0].id, createObject("white-dwarf")), mapOf(scene)))));
check("an emptied map stays empty", moving.map((scene) => there(scene, mapOf(scene), { bodies: [], twin: false })?.bodies.length !== 0 && scene.id));
check("a link does not end with a sign that programs for messages cut off", moving.flatMap((scene) => [bodiesOf(scene), []].map((bodies) => !/[a-z0-9]$/i.test(writeStart(scene.id, mapOf(scene), { bodies, twin: false })) && scene.id)));

// Older links, as versions up to 3.0.1 wrote them.
const old = (key, bodies) => readStart(sent(`#${key}=${encodeBodies(bodies)}`));
check("older links open with the rules of their scene", moving.filter((scene) => scene.bodies.length).map((scene) => {
  const key = rulesOf(scene).rules ?? "start";
  const opened = old(key, bodiesOf(scene));
  return !(opened?.old && opened.bodies.length === scene.bodies.length && opened.scene?.id === (key === "start" ? undefined : scene.id)) && scene.id;
}));
const pair = bodiesOf(getScene("merger"));
check("the oldest names open too", [!old("twin", bodiesOf(getScene("chaos")))?.twin && "twin", old("waves", pair)?.scene.id !== "merger" && "waves"]);

const good = writeStart("mercury", mapOf(getScene("mercury")), { bodies: bodiesOf(getScene("mercury")), twin: false });
const changed = (from, to) => { if (!good.includes(from)) throw new Error(`${from} is not in ${good}`); return good.replace(from, to); };
const broken = {
  "a cut link": good.slice(0, -20), "a bad escape": "#start=%XX", nothing: "", "a later version": changed("v1", "v2"), "an unknown scene": changed("mercury", "nowhere"),
  "an unknown solver": changed("newton", "magic"), "too many asteroids": changed("0,1,0,0", "0,900,0,0"), "a wrong switch": changed("0,1,0,0", "0,1,2,0"), "one switch too many": changed("0,1,0,0", "0,1,0,0,0"),
  "a body twice": changed("sun,Mercury", "sun,sun"), "an unknown body": changed("sun,Mercury", "sun,constructor"), "a name too few": changed("sun,Mercury", "sun"), "a number of an added body that is none": changed("sun,Mercury", "sun,added-0"),
  "a scene where nothing moves": "#start=v1/all-objects/newton/0,1,0,0/none/none", "a nebula": "#start=v1/crab/newton/0,1,0,0/none/none", "a comparison of laws where there is none": "#start=v1/chaos/newton/2,1,0,0/none/none", "a second map of an unknown kind": changed("0,1,0,0", "3,1,0,0"), "a twin of merging holes": "#start=v1/merger/newton/1,1,0,0/none/none",
  "Einstein where he does not work": "#start=v1/coma/einstein/0,1,0,0/none/none", "a planet among galaxies": changed("mercury", "galaxy-lab").replace("sun,Mercury", "added-1,added-2"), "a very long link": changed("0,1,0,0/", `0,1,0,0/${"0".repeat(40000)}`)
};
check("broken and invented links are refused", [!readStart(good) && "the good one", ...Object.entries(broken).map(([name, link]) => readStart(link) && name)], `${Object.keys(broken).length} links`);
const far = bodiesOf(getScene("mercury")).map((body, i) => (i ? { ...body, position: { x: 5000, y: 0 } } : body));
check("a start that would not open again gives no link", [writeStart("mercury", mapOf(getScene("mercury")), { bodies: far, twin: false }) && "a body far away"]);

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"} ${name}${detail ? `: ${detail}` : ""}${bad.length ? ` | ${bad.length}: ${bad.slice(0, 5).join("; ")}` : ""}`);
process.exitCode = results.every(({ bad }) => !bad.length) ? 0 : 1;
