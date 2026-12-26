// How high the tide is and how the Moon looks from the Earth: one line at the bottom of the map, and more in the Inspector.
import { drawPhase } from "../render/phase.js";

export function heightText(meters) {
  const size = Math.abs(meters);
  return size >= 10000 ? `${Math.round(meters / 1000).toLocaleString("en-US")} km` : size >= 10 ? `${Math.round(meters).toLocaleString("en-US")} m` : `${meters.toFixed(2)} m`;
}

const NAMES = { spring: "Spring tide", neap: "Neap tide", between: "Medium tide" };
const DRY = "No tide: at this temperature the sea would freeze or boil away.";
const BEYOND = "No sea could follow this pull: the simple rule ends here.";

export function tideText(tide) {
  if (tide.dry) return DRY;
  if (tide.beyond) return BEYOND;
  const { phase, spread } = tide;
  const name = phase ? `${NAMES[phase.tide]}${phase.moon ? `, ${phase.moon}` : ""}` : "Tide";
  return `${name}: ${heightText(spread)} from low to high water`;
}

export const phaseText = ({ name, lit }) => `${name}, ${Math.round(100 * lit)}% lit`;

export function initTidePanel(document) {
  const [part, picture, mark, told, sentence] = ["phase-section", "phase-picture", "phase-mark", "phase-text", "tide-line"].map((id) => document.getElementById(id));
  let drawn = null;
  function showPhase(phase) {
    part.hidden = mark.hidden = !phase;
    if (!phase) return;
    write(told, phaseText(phase));
    const now = `${phase.waxing} ${phase.lit.toFixed(3)}`;
    if (now === drawn) return;
    drawn = now;
    for (const canvas of [picture, mark]) drawPhase(canvas.getContext("2d"), canvas, phase);
  }
  const [line, section, state, rows] = ["tide-panel", "tide-section", "tide-state", "tide-rows"].map((id) => document.getElementById(id));
  const write = (item, text) => { if (item.textContent !== text) item.textContent = text; };
  // busy: another line stands at the bottom of the map.
  return function update(tide, phase, busy) {
    showPhase(phase);
    line.hidden = !tide || busy;
    section.hidden = !tide;
    if (!tide) return;
    write(sentence, tideText(tide));
    write(state, tideText(tide));
    const facts = tide.dry || tide.beyond ? [] : [
      ...[...tide.pulls].sort((a, b) => b.spread - a.spread).slice(0, 4).map(({ name, spread }) => [`${name} alone`, heightText(spread)]),
      ["High water", `+${heightText(tide.high)}`], ["Low water", heightText(tide.low)]
    ];
    if (rows.children.length !== facts.length) {
      rows.replaceChildren(...facts.map(() => {
        const row = document.createElement("div");
        row.append(document.createElement("dt"), document.createElement("dd"));
        return row;
      }));
    }
    facts.forEach((pair, i) => pair.forEach((text, j) => write(rows.children[i].children[j], text)));
  };
}
