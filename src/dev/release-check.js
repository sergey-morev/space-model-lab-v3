// The files of a release have to agree with each other: one version, one license, and an entry in the list of changes.
import { readFileSync, readdirSync } from "node:fs";
import { sourcesText } from "../../tools/build-sources.js";

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const results = [];
const check = (name, passed, details) => {
  results.push(passed);
  console.log(`${passed ? "PASS" : "FAIL"} ${name}: ${details}`);
};

const { version, license } = JSON.parse(read("package.json"));
const citation = read("CITATION.cff");
const cited = (key) => citation.match(new RegExp(`^${key}: *"?([^"\\n]+)"?$`, "m"))?.[1];
const newest = read("CHANGELOG.md").match(/^## (\S+)/m)?.[1];

check("the version has three numbers", /^\d+\.\d+\.\d+$/.test(version ?? ""), version);
check("package, citation and list of changes name one version", version === cited("version") && version === newest, [version, cited("version"), newest].join(", "));
check("package, citation and LICENSE name one license", license === cited("license") && read("LICENSE").startsWith(`${license} License`), [license, cited("license")].join(", "));

check("the citation points to this project", cited("repository-code") === "https://github.com/sergey-morev/space-model-lab-v3" && cited("url") === "https://sergey-morev.github.io/space-model-lab-v3/", [cited("repository-code"), cited("url")].join(", "));

// A check that is not in the list of GitHub guards nothing there.
const workflow = read(".github/workflows/checks.yml");
const files = readdirSync(new URL(".", import.meta.url)).filter((file) => file.endsWith(".js"));
const missing = files.filter((file) => !workflow.includes(`run: node src/dev/${file}\n`));
check("GitHub runs every check of src/dev", !missing.length, missing.join(", ") || `${files.length} files`);
const parts = [...read("tools/check-page.js").match(/const PARTS = \{([\s\S]*?)\n\};/)[1].matchAll(/^ {2}(\w+):/gm)].map(([, name]) => name);
const listed = workflow.match(/part: \[(.*)\]/)?.[1].split(", ") ?? [];
check("GitHub runs every part of the page check", parts.length > 0 && parts.join() === listed.join() && workflow.includes("check-page.js ${{ matrix.part }}"), `${parts.join(", ")} and ${listed.join(", ")}`);

// The list of sources: a kind that is true, one address for one page, and docs/SOURCES.md made from it.
const rows = JSON.parse(read("tools/sources.json"));
const kindOf = (link) => (!link ? ["Our choice"] : /wikipedia\.org/.test(link) ? ["Encyclopedia"] : /openstax\.org/.test(link) ? ["Textbook"] : /arxiv\.org|doi\.org|adsabs/.test(link) ? ["Paper"] : ["Paper", "Official page", "Data, public domain"]);
const wrong = rows.filter(([, , , , , link, kind]) => !kindOf(link).includes(kind)).map(([topic, used, , , , , kind]) => `${topic}, ${used}: ${kind || "none"}`);
check("every source is called what it is", rows.length > 0 && !wrong.length, wrong.join("; ") || `${rows.length} entries`);
const links = [...new Set(rows.map((row) => row[5]).filter(Boolean))];
const plain = (link) => link.replace(/^http:/, "https:").replace(/\/$/, "");
const twice = links.filter((link, i) => links.findIndex((other) => plain(other) === plain(link)) !== i);
check("one page has one address in the list of sources", !twice.length, twice.join(", ") || `${links.length} sources`);
check("docs/SOURCES.md is made from the list", read("docs/SOURCES.md") === sourcesText(), "node tools/build-sources.js makes it anew");

process.exitCode = results.every(Boolean) ? 0 : 1;
