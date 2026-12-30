// Writes docs/SOURCES.md from tools/sources.json. Run after a change of the list: node tools/build-sources.js
// A row: topic, used for, value or claim, reference, year, link, type, files, how it was checked. A row without a link is our own choice.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const INTRO = `# Sources

Where the numbers, relations and claims in the sandbox come from. The field guide of the page holds a shorter selection for readers, with links of its own.

Most papers were read as abstracts and search extracts, not in full; where a table or text was read, the row says so. "Recomputed in scene-check" means that an automatic test compares the result with the published number. Rows without a link are our own choices.
`;
const LICENSES = `## Licenses

Checked on 23 December 2026. This is a review by hand, not legal advice.

* Code: written for this project, MIT. It loads no libraries, fonts, scripts or pictures from elsewhere. The automatic checks run with the GitHub Actions checkout and setup-node, which are not part of the page.
* Pictures and sound: all drawn or computed by the page itself. The one picture file, assets/cockpit-preview.png, is a screenshot of the sandbox. No picture of NASA, ESA or a journal is copied.
* Data: single measured numbers and relations from papers and official pages, each with its source. The largest set is size and shape of 16 published orbits near the center of our Galaxy. No text, figure or whole table is copied.
* Color of a glowing body: computed for this project from Planck's law. The coefficients of Tanner Helland, used before, are gone.
* Links: tools/check-links.js opens every link and names the dead ones.
`;

export function sourcesText() {
  const rows = JSON.parse(readFileSync(new URL("sources.json", import.meta.url), "utf8"));
  const topics = [...new Set(rows.map(([topic]) => topic))].map((topic) => [
    `## ${topic}`, "", "| Used for | Value or claim | Reference | How it was checked |", "| --- | --- | --- | --- |",
    ...rows.filter(([name]) => name === topic).map(([, used, value, reference, year, link, , , how]) =>
      `| ${used} | ${value} | ${link ? `[${reference}](${link})` : reference}${year ? `, ${year}` : ""} | ${how} |`), ""
  ].join("\n"));
  // Counted anew each time, so that a number told elsewhere can be compared with it.
  const kinds = new Map(rows.filter((row) => row[5]).map(([, , , , , link, kind]) => [link, kind]));
  const count = (kind) => [...kinds.values()].filter((item) => item === kind).length;
  const counted = `${rows.length} entries with ${kinds.size} different sources: ${count("Paper")} papers, ${count("Official page")} official pages, ${count("Encyclopedia")} pages of Wikipedia, ${count("Textbook")} of an open textbook and ${count("Data, public domain")} of open data. ${rows.length - rows.filter((row) => row[5]).length} entries are our own choices.\n`;
  return [INTRO, counted, ...topics, LICENSES].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("../docs/SOURCES.md", import.meta.url), sourcesText());
}
