// Headless check of the boundaries in docs/ARCHITECTURE.md, section 2. Run: node src/dev/layers-check.js
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const files = readdirSync(new URL("src/", root), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
  .map((entry) => `${entry.parentPath.slice(entry.parentPath.lastIndexOf("/src") + 1).replace(/\/$/, "")}/${entry.name}`)
  .filter((path) => !path.startsWith("src/dev/"));
const read = (path) => readFileSync(new URL(path, root), "utf8");
const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad, detail });

// The table of the document is the rule. "nothing" and "all of the above" mean what they say.
const names = { physics: "src/physics", solvers: "src/physics/solvers", objects: "src/objects", simulation: "src/simulation", render: "src/render", ui: "src/ui", app: "src/app", config: "src/config.js", state: "src/state.js" };
const rows = [...read("docs/ARCHITECTURE.md").matchAll(/^\| (src\/\S+) \| .+ \| (.+) \|$/gm)].filter(([, layer]) => layer !== "src/dev");
const allowed = new Map(rows.map(([, layer, text], i) => [layer, new Set([layer, ...(text.startsWith("all") ? rows.slice(0, i).map((row) => row[1])
  : text.startsWith("nothing") ? [] : text.split(", ").map((name) => names[name]))])]));
const layerOf = (path) => [...allowed.keys()].filter((layer) => path === layer || path.startsWith(`${layer}/`)).sort((a, b) => b.length - a.length)[0];
check("the document names a layer for every file", files.filter((path) => !layerOf(path)), `${files.length} files, ${rows.length} layers`);
check("every name in the table is known", [...allowed].filter(([, list]) => list.has(undefined)).map(([layer]) => layer));

const imports = new Map(files.map((path) => [path, [...read(path).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)].map(([, to]) => new URL(to, new URL(path, root)).href.slice(root.href.length))]));
const found = [...imports].flatMap(([from, list]) => list.map((to) => [from, to]));
check("every import stays inside the allowed layers", found.filter(([from, to]) => !allowed.get(layerOf(from))?.has(layerOf(to))).map((pair) => pair.join(" -> ")), `${found.length} imports`);
check("nothing is loaded from elsewhere", files.filter((path) => /^(?:import\b[^;"']*|export\s*[{*][^;"']*from\s*)["'][^."']/m.test(read(path)) || /\bimport\s*\(/.test(read(path))));
check("every file is used", files.filter((path) => path !== "src/main.js" && !found.some(([, to]) => to === path)));

const loops = [];
const done = new Set();
(function walk(path, trail) {
  if (trail.includes(path)) return loops.push([...trail.slice(trail.indexOf(path)), path].join(" -> "));
  if (done.has(path)) return undefined;
  for (const next of imports.get(path) ?? []) walk(next, [...trail, path]);
  return done.add(path);
}("src/main.js", []));
check("no file imports itself in a circle", loops);

const BROWSER = /\b(document|window|navigator|localStorage|performance|requestAnimationFrame|devicePixelRatio|HTMLElement|Date)\b\s*[.(]/;
const code = (path) => read(path).replace(/\/\*[^]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
check("physics, objects and simulation know nothing of a browser or a clock", files.filter((path) => /^src\/(physics|objects|simulation)\//.test(path) && BROWSER.test(code(path))));

// What is written on the page may change, for example into another language. The model finds things by id, never by such a word.
const WORD = /\b(?:name|label)\)?\.(?:toLowerCase|toUpperCase|startsWith|endsWith|includes|match|search)\(|\.(?:name|label)\s*[!=]==|[!=]==\s*\w+(?:\.\w+)*\.(?:name|label)\b|\.test\((?:\w+\.)*(?:name|label)\)/;
check("physics, objects and simulation decide nothing by a name that is shown", files.filter((path) => /^src\/(physics|objects|simulation)\//.test(path) && WORD.test(code(path))));

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"}: ${name} ${[detail, ...bad].filter(Boolean).join("; ")}`);
if (results.some(({ bad }) => bad.length)) process.exitCode = 1;
