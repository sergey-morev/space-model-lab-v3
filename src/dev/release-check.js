// The files of a release have to agree with each other: one version, one license, and an entry in the list of changes.
import { readFileSync, readdirSync } from "node:fs";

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

process.exitCode = results.every(Boolean) ? 0 : 1;
