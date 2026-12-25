// Opens every link of the source list and of the page and names the dead ones.
// Run by hand: node tools/check-links.js. It needs the internet, so it is not part of the automatic checks.
import { readFileSync, readdirSync } from "node:fs";

const AT_ONCE = 6;
const PATIENCE = 25000; // ms for one page
const OWN = ["127.0.0.1", "www.w3.org", "sergey-morev.github.io"]; // not sources
const GUARD = /just a moment|checking your browser|human verification|verifying your connection|captcha/i;
const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

const files = ["docs/SOURCES.md", "README.md", "index.html", ...readdirSync(new URL("src/", root), { recursive: true }).filter((name) => name.endsWith(".js")).map((name) => `src/${name.replaceAll("\\", "/")}`)];
const links = new Map();
for (const file of files) {
  for (const [link] of read(file).matchAll(/https?:\/\/[^\s"'`<>)\\]+/g)) {
    if (link.includes("${") || OWN.includes(new URL(link).hostname)) continue;
    links.set(link, [...(links.get(link) ?? []), file]);
  }
}

async function look(link) {
  try {
    const answer = await fetch(link, { signal: AbortSignal.timeout(PATIENCE), headers: { "User-Agent": "Mozilla/5.0 (link check)" } });
    const isPage = (answer.headers.get("content-type") ?? "").includes("html");
    const title = isPage ? (await answer.text()).match(/<title[^>]*>([^<]*)/i)?.[1].trim() ?? "" : "";
    if (!isPage) await answer.body?.cancel();
    if (answer.status === 404 || answer.status === 410) return ["dead", `answer ${answer.status}`];
    if (answer.ok && !GUARD.test(title)) return ["opens", title];
    return ["unclear", answer.ok ? title : `answer ${answer.status}`];
  } catch (error) {
    const reason = error.cause?.code || (error.name === "TimeoutError" ? "too slow" : "no answer");
    return ["unclear", reason]; // a closed network looks the same as a site that is gone
  }
}

const queue = [...links.keys()];
const results = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (queue.length) {
    const link = queue.shift();
    results.push([link, ...await look(link)]);
  }
}));

const of = (state) => results.filter(([, found]) => found === state).sort();
if (!of("opens").length) {
  console.log(`None of ${results.length} links opened. The network is probably closed, so this says nothing about the links.`);
  process.exit(2);
}
for (const [state, heading] of [["dead", "Dead"], ["unclear", "Open these by hand: the site refused the script or was not reached"]]) {
  if (!of(state).length) continue;
  console.log(`${heading}:`);
  for (const [link, , reason] of of(state)) console.log(`  ${link} (${reason}) in ${[...new Set(links.get(link))].join(", ")}`);
}
console.log(`${results.length} links: ${of("opens").length} open, ${of("dead").length} dead, ${of("unclear").length} to open by hand.`);
process.exitCode = of("dead").length ? 1 : 0;
