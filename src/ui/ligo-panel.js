// The words of "What LIGO reads": mass from the tone, distance from the strength, and the task with a hidden distance.
import { ARM, chirpMass, distanceFrom, lightYears, strengthAt } from "../simulation/wave-reading.js";
import { large, power } from "./numbers.js";

const three = (value) => Number(value.toPrecision(3)).toLocaleString("en-US");
const SAME = 0.03; // closer than this the slider cannot be set by hand

function massText({ reading, merged, pair }) {
  if (!reading) return "Nothing heard yet. Start the clock, or press Restart.";
  if (reading.uneven) return "Mass from the tone: none. The tone rises and falls, so the orbits are not round. Press Round orbits and listen again.";
  if (reading.mass === null) return merged ? "Mass from the tone: none. Too few waves were heard." : "Mass from the tone: listening. A few waves have to pass first.";
  return `Mass from the tone alone: ${three(reading.mass)} Suns. This is the chirp mass, a mix of both. On the map: ${three(chirpMass(...pair))}.`;
}

const times = (value) => value.toFixed(value < 1.95 ? 2 : 1);

function strengthText({ reading, merged, far, hidden }) {
  if (!reading) return "";
  const here = strengthAt(reading.size, far);
  const when = merged ? ", at the end" : "";
  if (hidden === null) return `Strength on arrival${when}: ${power(here)}. The two arms of LIGO, 4 km each, then differ by ${power(here * ARM)} m.`;
  const ratio = hidden / far;
  const verdict = Math.abs(ratio - 1) < SAME ? "the same" : ratio > 1 ? `${times(ratio)} times stronger` : `${times(1 / ratio)} times weaker`;
  return `From a hidden distance arrives${when}: ${power(strengthAt(reading.size, hidden))}. From the distance of the slider it would be ${power(here)}: ${verdict}.`;
}

function distanceText({ reading, far, hidden, found }) {
  if (!reading) return "";
  if (hidden !== null) return "Move the slider until both are the same, then press Show. First guess: twice as far, what happens to the tone, and to the strength?";
  if (found !== null) return `The hidden distance was ${three(found)} Mpc, your slider says ${three(far)}${Math.abs(far / found - 1) < SAME ? ": found" : ""}. Twice as far is half as strong, and the tone stays the same.`;
  return reading.mass === null ? "" : `Distance from mass and strength: ${three(distanceFrom(reading.mass, strengthAt(reading.loud, far)))} Mpc. Light alone cannot tell faint from far.`;
}

export function initLigoPanel(document, { onOpen, onFar, onHide }) {
  const element = (id) => document.getElementById(id);
  const say = (id, value) => { if (element(id).textContent !== value) element(id).textContent = value; };
  const slider = element("ligo-far");
  element("ligo-open").addEventListener("click", onOpen);
  element("ligo-hide").addEventListener("click", onHide);
  slider.addEventListener("input", () => onFar(Number(slider.value)));

  return function update(look) {
    if (!look) {
      element("ligo-panel").hidden = true;
      return;
    }
    element("ligo-open").setAttribute("aria-pressed", String(look.open));
    element("ligo-panel").hidden = !look.open;
    if (!look.open) return;
    const place = String(Math.round(look.share * 1000) / 1000);
    if (slider.value !== place) slider.value = place;
    const far = `${three(look.far)} Mpc, ${large(lightYears(look.far))} light-years`;
    say("ligo-far-value", far);
    slider.setAttribute("aria-valuetext", far);
    say("ligo-hide", look.hidden === null ? "Hide the distance" : "Show");
    element("ligo-hide").disabled = !look.reading;
    say("ligo-mass", massText(look));
    say("ligo-strength", strengthText(look));
    say("ligo-distance", distanceText(look));
    say("ligo-measured", `${look.measured} Ours is too strong at the end: it is seen from straight above, and the simple formula is used up to the last orbit. A tilted pair looks farther away than it is.`);
  };
}
