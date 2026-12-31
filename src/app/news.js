// Tells in the hint line what has just happened on the map.
import { AU_KM } from "../config.js";
import { ergOf, shiningSuns, yearsToMerge } from "../simulation/wave-energy.js";

const suns = (mass, digits) => Number(mass.toPrecision(digits));

const thing = (label) => `${/^[AEIOU]/.test(label) ? "an" : "a"} ${label.toLowerCase()}`;

// Large numbers in words: 1,400, then 570 million, 1.3 trillion.
function large(value) {
  const [size, word] = [[1e12, " trillion"], [1e9, " billion"], [1e6, " million"], [1, ""]].find(([limit]) => value >= 0.9995 * limit) ?? [1, ""];
  return `${suns(value / size, 2).toLocaleString("en-US")}${word}`;
}

function power(value) {
  const [digits, ten] = value.toExponential(1).split("e+");
  return `${digits} × 10${ten.replace(/./g, (digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[digit])}`;
}

// What left as gravitational waves, as energy: E = m c^2.
const energy = (lost, thrown) => `${large(lost)} Suns of mass left as gravitational waves (${power(ergOf(lost))} erg, the light of ${large(shiningSuns(lost))} Suns over 10 billion years)${thrown ? `, ${thrown} as glowing gas` : ""}.`;

// Maps join compact bodies much too early, or nobody would live to see it. au: what one unit of the map stands for.
function early({ pair, apart }, au) {
  const years = au ? yearsToMerge(...pair, apart * au * AU_KM) : 0;
  if (years < 100) return "";
  const width = apart * au >= 0.01 ? `${suns(apart * au, 2)} AU` : `${large(apart * au * AU_KM)} km`;
  return ` This map joins them ${width} apart. In nature waves alone would need about ${large(years)} years from there.`;
}

function torn({ name, eater, merged, thrown, whole, waves, collapsed, touched, alike, became, ring, km }, au) {
  if (touched) return `${alike ? `${name} and ${eater} collided and became one body.` : `${name} fell into ${eater}.`}${became ? ` Together they are so heavy that they turned into ${thing(became)}.${became === "Black hole" ? " In nature this would be one very heavy star, but our stars end at 60 Suns." : ""}` : ""}`;
  if (ring) return `${name} was torn apart ${suns(km, 3).toLocaleString("en-US")} km from the center of ${eater}. Its pieces spread into a ring, or fall in if it came in steeply. Zoom in to see them.`;
  if (merged) return `${name} and ${eater} merged into one body of ${suns(merged, 3).toLocaleString("en-US")} Suns. ${energy(waves.lost, thrown)}${collapsed ? " Too heavy for a neutron star, it became a black hole." : ""}${early(waves, au)}`;
  if (whole) return `${name} was swallowed whole. ${energy(waves.lost)}${early(waves, au)}`;
  return `${name} was torn apart. Half of its gas feeds the disc, the other half escapes.${collapsed ? " The neutron star grew too heavy and became a black hole." : ""}`;
}

export function createNews(state) {
  let showering = false; // whether Earth is inside a stream of grains
  const marks = ({ waves, tides, discs }) => ({ merged: waves?.merged, eaten: tides?.events, joined: discs?.events });

  return {
    marks: () => marks(state.simulation),
    forgetShower: () => { showering = false; },
    // Compares with earlier marks. Returns whether bodies have become one or are gone.
    tell(before) {
      const now = marks(state.simulation);
      const { tides, discs, rocks } = state.simulation;
      if (now.merged !== before.merged) {
        state.ui.hint = `Merged into a ${now.merged.kind === "neutron" ? "neutron star" : "black hole"} of ${suns(now.merged.mass, 2)} Suns. ${energy(now.merged.lost, now.merged.thrown)} Press Restart to watch it again.`;
      }
      if (rocks?.config.near && rocks.inside > 2 !== showering && (showering ? rocks.inside === 0 : true)) {
        showering = !showering;
        state.ui.hint = showering ? "Meteor shower: Earth is crossing the stream." : "Earth has left the stream. The next shower comes when it gets back here.";
      }
      if (now.joined !== before.joined) state.ui.hint = `${discs.last} have become one galaxy. Press Restart to watch it again.`;
      if (now.eaten !== before.eaten) state.ui.hint = torn(tides.last, state.simulation.au ?? state.simulation.lightAu);
      return now.merged !== before.merged || now.joined !== before.joined || now.eaten !== before.eaten;
    }
  };
}
