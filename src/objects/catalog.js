import { AGING, QUIET, discFading, lifeAtTemperature, quasarLight, quasarOutput, settledLife, yearsAt } from "./aging.js";
import { BLACK_HOLES } from "./black-holes.js";
import { glowColor, stopColor } from "./color.js";
import { FACTS } from "./facts.js";
import { GALAXIES } from "./galaxies.js";
import { knownAs } from "./known.js";
import { SOLAR_SYSTEM } from "./solar-system.js";
import { STARS } from "./stars.js";
import { turnOf, turnRow } from "./turning.js";
import { HEAVIEST_NEUTRON_STAR, LIFE, birthMassFor, luminosityOf, mainSequenceYears, massForMainSequence, remnantOf, starAt, UNSURE_MASS, whiteDwarfRadius } from "./stellar.js";

// An object is { kind, mass, radius, temperature, life }: what the sliders set.
// Everything else (current mass, look, texts) is derived by describe().
// lightest, smallest: a black hole made in a merger may lie below the slider, and so may known moons.
// The mass of a quasar is the one it grows to; describe() gives the mass at its age.
// life runs from 0 to 1: through the stages of a star, or over the age range of anything else that ages.
// own: what the object looks like when its sliders are separate: mass, radius and temperature set by hand. They win over
// anything physics would give, until the sliders are linked again.
// named: who it is, for known bodies, black holes and galaxies (see known.js); most objects have none.
// For planets, temperature is what starlight alone would give; their own heat comes on top.
// Masses and radii are in solar units; one mass unit of the simulation is one solar mass.

export const EARTHS_IN_SUN = 332946; // published: docs/SOURCES.md
const EARTH_MASS = 1 / EARTHS_IN_SUN;
const JUPITER_MASS = 9.546e-4;
const SUN_KM = 695700;
const EARTH_RADIUS = 6371 / SUN_KM;
const JUPITER_RADIUS = 69911 / SUN_KM;
const HORIZON_KM = 2.953;
const NEUTRON_STAR_KM = 12;
const EARTH = { mass: EARTH_MASS, massName: "Earth", radius: EARTH_RADIUS, radiusName: "Earth" };
const JUPITER = { mass: JUPITER_MASS, massName: "Jupiter", radius: JUPITER_RADIUS, radiusName: "Jupiter" };
const LIGHT_YEAR = 1.35988e7; // in radii of the Sun
export const HALO_UNIT = 1e6 * LIGHT_YEAR; // length unit of the maps with clusters of galaxies
const scaled = ([low, high], unit) => [low * unit, high * unit];

const TONNES = 1e12 / 1.989e30; // a billion tonnes
const ASTEROID_DENSITY = 2.5; // g/cm³, a round number between those of loose and solid ones
const COMET_DENSITY = 0.533; // g/cm³, measured for 67P by Rosetta
// Ice starts to turn into gas near 150 K, about three times farther than Earth, and other ices a little earlier.
const cometActivity = (kelvin) => clamp((kelvin - 120) / 160, [0, 1]);

const HOT = [[1e5, "#5f74c9"], [1e6, "#bcd6ff"], [1e7, "#f2f8ff"]];
const HOT_MAGNETAR = [[1e6, "#7c55b8"], [5e6, "#d08bff"], [1e7, "#f0ccff"]];

const compact = (label, stops = HOT) => ({
  label, mass: [1.2, HEAVIEST_NEUTRON_STAR], temperature: [1e5, 1e7], sizeOf: () => NEUTRON_STAR_KM / SUN_KM, colorOf: (t) => stopColor(stops, t)
});

export const KINDS = Object.freeze({
  comet: {
    label: "Comet", unit: { mass: TONNES, massName: "billion tonne" }, mass: scaled([0.1, 1e4], TONNES),
    radius: [0.1 / SUN_KM, 30 / SUN_KM], temperature: [30, 1000],
    typicalRadius: (mass) => Math.cbrt(1.408 * mass / COMET_DENSITY)
  },
  asteroid: {
    label: "Asteroid", unit: { mass: TONNES, massName: "billion tonne" }, mass: scaled([1e-3, 1e9], TONNES),
    radius: [0.03 / SUN_KM, 500 / SUN_KM], temperature: [30, 1500],
    typicalRadius: (mass) => Math.cbrt(1.408 * mass / ASTEROID_DENSITY), colorOf: (t) => stopColor([[300, "#9a8f84"], [1000, "#a0623f"], [1500, "#ff6a2b"]], t)
  },
  rocky: {
    label: "Rocky planet", unit: EARTH, lightest: 1e-6 * EARTH_MASS, smallest: 0.02 * EARTH_RADIUS, mass: scaled([1e-4, 10], EARTH_MASS), radius: scaled([0.05, 2.5], EARTH_RADIUS), temperature: [40, 2500],
    typicalRadius: (mass) => EARTH_RADIUS * (mass / EARTH_MASS) ** 0.27,
    colorOf: (t) => stopColor([[90, "#cfe6f2"], [230, "#a9cfe0"], [288, "#4f97d1"], [350, "#c79a62"], [800, "#a0623f"], [1500, "#ff6a2b"], [2500, "#ffb35c"]], t)
  },
  ice: {
    label: "Ice giant", unit: EARTH, mass: scaled([10, 50], EARTH_MASS), radius: scaled([3, 7], EARTH_RADIUS), temperature: [40, 1500],
    typicalRadius: (mass) => 3.9 * EARTH_RADIUS * (mass / (17 * EARTH_MASS)) ** 0.4,
    colorOf: (t) => stopColor([[60, "#5b86e5"], [120, "#7fc9d9"], [500, "#8fa9c4"], [1500, "#d9705a"]], t)
  },
  gas: {
    label: "Gas giant", unit: JUPITER, mass: scaled([0.15, 13], JUPITER_MASS), radius: scaled([0.8, 2], JUPITER_RADIUS), temperature: [60, 2800],
    colorOf: (t) => stopColor([[130, "#d8b384"], [250, "#e9e6dd"], [500, "#6f9bd6"], [1100, "#5b5560"], [1700, "#b5533c"], [2800, "#ff9a5c"]], t)
  },
  brown: {
    label: "Brown dwarf", unit: JUPITER, mass: scaled([13, 80], JUPITER_MASS), temperature: [200, 2900],
    sizeOf: () => 0.95 * JUPITER_RADIUS,
    colorOf: (t) => stopColor([[300, "#5a2f52"], [1200, "#93403a"], [2800, "#df6b3c"]], t)
  },
  star: { label: "Star", mass: [80 * JUPITER_MASS, 60], radius: [0.05, 2000], temperature: [2000, 120000], life: true },
  "white-dwarf": { label: "White dwarf", mass: [0.17, 1.38], temperature: [3000, 150000], sizeOf: whiteDwarfRadius, colorOf: glowColor },
  neutron: compact("Neutron star"),
  pulsar: compact("Pulsar"),
  magnetar: compact("Magnetar", HOT_MAGNETAR),
  "black-hole": { label: "Black hole", mass: [3, 1e5], lightest: 2, hole: true, sizeOf: (mass) => HORIZON_KM * mass / SUN_KM, colorOf: () => "#ff9d4d" },
  supermassive: { label: "Giant black hole", mass: [1e5, 5e10], hole: true, sizeOf: (mass) => HORIZON_KM * mass / SUN_KM, colorOf: () => "#ff9d4d" },
  // Mass and size of the visible part. The size follows the mass roughly, as in real discs.
  galaxy: {
    label: "Galaxy", mass: [1e8, 5e12], radius: scaled([1000, 200000], LIGHT_YEAR), galaxy: true,
    typicalRadius: (mass) => 50000 * LIGHT_YEAR * (mass / 1.7e11) ** 0.4,
    colorOf: (years) => stopColor([[1e9, "#6fa4ff"], [5e9, "#a9c4ff"], [8e9, "#ffe2b8"], [1.38e10, "#ffb865"]], years)
  },
  // The dark matter of a cluster and its hot gas. The size is that of its core, where the pull is strongest.
  halo: { label: "Invisible mass", mass: [1e13, 5e15], radius: scaled([0.3, 6], HALO_UNIT), halo: true, typicalRadius: (mass) => 2.8 * HALO_UNIT * Math.cbrt(mass / 1.4e15) },
  quasar: {
    label: "Quasar", mass: [1e6, 5e10], temperature: [1e4, 1e6], hole: true, sizeOf: (mass) => HORIZON_KM * mass / SUN_KM,
    // Exaggerated: a real disc is bluish at any of these temperatures.
    colorOf: (t) => stopColor([[1.5e4, "#ff9d4d"], [4e4, "#ffd9a8"], [1e5, "#a9c8ff"], [5e5, "#7f9dff"]], t)
  }
});

export const isKind = (kind) => Object.hasOwn(KINDS, kind);

// Water is liquid between these temperatures in K, at the pressure of our air.
export const hasSea = ({ temperature }) => temperature > 273 && temperature < 373;

const clamp = (value, [low, high]) => Math.max(low, Math.min(high, value));

const sizesOf = ({ smallest, radius: [low, high] }) => [smallest ?? low, high];

// Values set by hand may lie outside a slider, because a remnant keeps them too, but not far outside.
function ownOf(spec, own) {
  const kept = Object.entries(own).filter(([name, value]) => ["mass", "radius", "temperature"].includes(name) && spec[name] && value > 0 && Number.isFinite(value));
  return Object.freeze(Object.fromEntries(kept.map(([name, value]) => [name, clamp(value, name === "mass" ? [Math.min(spec.mass[0], spec.lightest ?? Infinity), spec.mass[1]] : [spec[name][0] / 1e4, spec[name][1] * 100])])));
}

export function createObject(kind, { own, ...values } = {}) {
  const object = createLinked(kind, values);
  return own ? Object.freeze({ ...object, own: ownOf(KINDS[kind], own) }) : object;
}

function createLinked(kind, { mass, radius, temperature, life, named }) {
  const spec = KINDS[kind];
  const at = (value, range) => clamp(Number.isFinite(value) ? value : Math.sqrt(range[0] * range[1]), range);
  const object = { kind, mass: at(mass, [spec.lightest ?? spec.mass[0], spec.mass[1]]), radius: null, temperature: null, life: null };
  if (knownAs(named, kind)) object.named = named;
  if (spec.life) return Object.freeze({ ...object, life: clamp(Number.isFinite(life) ? life : 0.4, [0, 1]) });
  const aging = AGING[kind];
  if (aging?.lit) {
    object.temperature = at(temperature, spec.temperature);
    object.life = clamp(Number.isFinite(life) ? life : settledLife(aging.years), [0, 1]);
  } else if (aging && !aging.heat) {
    object.life = clamp(Number.isFinite(life) ? life : settledLife(aging.years, aging.usual), [0, 1]);
  } else if (aging) {
    // Its own heat is all it has, so age and temperature are two views of one value.
    object.life = Number.isFinite(life) ? clamp(life, [0, 1]) : lifeAtTemperature(aging, object.mass, at(temperature, spec.temperature));
    object.temperature = clamp(aging.heat(object.mass, yearsAt(aging.years, object.life)), spec.temperature);
  }
  if (spec.radius) object.radius = at(radius ?? spec.typicalRadius?.(object.mass) ?? JUPITER_RADIUS, sizesOf(spec));
  return Object.freeze(object);
}

// Famous stars, see stars.js. Their published values hold for the star of today: while its age and mass at birth are those given here,
// and nothing set by hand differs. A moved slider or a swallowed neighbor makes it a star of our model.
const BORN = Object.fromEntries(Object.entries(STARS).map(([id, { suns, born, life }]) => [id, born ?? birthMassFor(suns, life, KINDS.star.mass)]));
const SAME = 0.003; // less than one step of a slider; a swallowed comet or planet does not count
const alike = (a, b) => Math.abs(a / b - 1) < SAME;
function publishedStar({ named, mass, life, own }) {
  const star = Object.hasOwn(STARS, named ?? "") ? STARS[named] : null;
  if (!star || !alike(mass, BORN[named]) || Math.abs(life - star.life) > 4e-4) return null;
  return !own || (alike(own.mass, starAt(mass, life).mass) && alike(own.radius, star.radius) && alike(own.temperature, star.kelvin)) ? star : null;
}

// The palette: ready-made starting points, all adjustable afterwards.
export const PALETTE = Object.freeze([
  ["comet", "Comet", "comet", { mass: 10 * TONNES, temperature: 270 }],
  ["asteroid", "Asteroid", "asteroid", { mass: 1000 * TONNES, temperature: 170 }],
  ["rocky", "Rocky planet", "rocky", { mass: EARTH_MASS, temperature: 288 }],
  ["ice", "Ice giant", "ice", { mass: 17 * EARTH_MASS, temperature: 47 }],
  ["gas", "Gas giant", "gas", { mass: JUPITER_MASS, temperature: 110 }],
  ["brown", "Brown dwarf", "brown", { mass: 40 * JUPITER_MASS, temperature: 1500 }],
  ["cloud", "Gas cloud", "star", { mass: 1, life: 0.03 }],
  ["red-dwarf", "Red dwarf", "star", { mass: 0.25, life: 0.35 }],
  ["sun", "Sun-like star", "star", { mass: 1, life: LIFE.protostar + 0.46 * (LIFE.main - LIFE.protostar) }],
  ["blue-star", "Blue star", "star", { mass: 12, life: 0.3 }],
  ["huge-star", "Huge star", "star", { mass: 40, life: 0.3 }],
  ["red-giant", "Red giant", "star", { mass: 1.5, life: 0.82 }],
  ["white-dwarf", "White dwarf", "white-dwarf", { mass: 0.6, temperature: 12000 }],
  ["neutron", "Neutron star", "neutron", { mass: 1.4, temperature: 1e6 }],
  ["pulsar", "Pulsar", "pulsar", { mass: 1.4, temperature: 1e6 }],
  ["magnetar", "Magnetar", "magnetar", { mass: 1.5, temperature: 5e6 }],
  ["black-hole", "Black hole", "black-hole", { mass: 10 }],
  ["supermassive", "Giant black hole", "supermassive", { mass: 4.3e6 }],
  ["quasar", "Quasar", "quasar", { mass: 1e9 }],
  ...Object.entries(SOLAR_SYSTEM).map(([id, { name, kind, suns, earths, tonnes, km, life }]) => [id, name, kind, {
    named: id, mass: suns ?? (earths ? earths * EARTH_MASS : tonnes * TONNES), radius: km && km / SUN_KM, life,
    temperature: { comet: 200, asteroid: 170, rocky: 288, gas: 110, ice: 47 }[kind]
  }]),
  ...Object.entries(STARS).map(([id, { name, life }]) => [id, name, "star", { named: id, mass: BORN[id], life }]),
  ...Object.entries(BLACK_HOLES).map(([id, { name, kind, suns, years }]) => [id, name, kind, { named: id, mass: suns, life: settledLife(AGING[kind].years, years) }]),
  ...Object.entries(GALAXIES).map(([id, { name, suns, lightYears, years }]) => [id, name, "galaxy", {
    named: id, mass: suns, radius: lightYears * LIGHT_YEAR, life: settledLife(AGING.galaxy.years, years)
  }]),
  ["halo", "Invisible mass", "halo", { mass: 1.4e15 }]
].map(([id, name, kind, values]) => Object.freeze({ id, name, object: createObject(kind, values) })));

// Bodies from the ready-made scenes have only a mass. This guesses what they could be.
export function inferObject(mass) {
  if (mass > KINDS["black-hole"].mass[1]) return createObject("supermassive", { mass });
  if (mass > KINDS.star.mass[1]) return createObject("black-hole", { mass });
  if (mass >= KINDS.brown.mass[1]) return createObject("star", { mass: birthMassFor(mass, 0.4, KINDS.star.mass), life: 0.4 });
  if (mass >= KINDS.gas.mass[1]) return createObject("brown", { mass });
  if (mass >= 50 * EARTH_MASS) return createObject("gas", { mass, temperature: 110 });
  if (mass >= 10 * EARTH_MASS) return createObject("ice", { mass, temperature: 47 });
  if (mass <= KINDS.comet.mass[1]) return createObject("comet", { mass, temperature: 270 });
  return createObject("rocky", { mass, temperature: 288 });
}

const inDigits = new Intl.NumberFormat("en-US", { maximumFractionDigits: 5 }).format; // made once: making it is slow

function short(value) {
  if (value === 0) return "0";
  const size = Math.abs(value);
  if (size >= 1e6 || size < 1e-3) {
    const [digits, power] = value.toExponential(1).split("e");
    return `${Number(digits)}×10${String(Number(power)).replace(/./g, (sign) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[sign] ?? "⁻")}`;
  }
  return inDigits(Number(value.toPrecision(3)));
}

const amount = (value, one, many) => {
  const text = short(value);
  return `${text} ${text === "1" ? one : many}`;
};
const kelvinText = (value) => (value >= 1e6 ? `${short(value / 1e6)} million K` : `${Number(value.toPrecision(3)).toLocaleString("en-US")} K`);
const suns = (value) => (value >= 1e12 ? `${short(value / 1e12)} trillion Suns` : value >= 1e9 ? `${short(value / 1e9)} billion Suns` : value >= 1e6 ? `${short(value / 1e6)} million Suns` : amount(value, "Sun", "Suns"));

function yearsText(years) {
  if (years < 1e4) return amount(Number(years.toPrecision(2)), "year", "years");
  if (years >= 1e12) return `${short(years)} years`;
  if (years < 9.995e5) return `${short(Math.round(years / 1e3))} thousand years`;
  if (years < 9.995e8) return `${short(years / 1e6)} million years`;
  return `${short(years / 1e9)} billion years`;
}

function spectralClass(temperature) {
  const [name] = [["O", 30000], ["B", 10000], ["A", 7500], ["F", 6000], ["G", 5200], ["K", 3700], ["M", 0]].find(([, low]) => temperature >= low);
  return name;
}

// Real sizes differ a billion times, so the drawing compresses them. Order is kept.
const DRAWN = [[-6.85, 3], [-4.35, 3.5], [-3, 3.6], [-2.74, 4], [-2.04, 6], [-1.64, 8], [-1, 11], [-0.7, 13], [0, 15], [1, 20], [3.2, 31]];
function drawnRadius(radius) {
  const size = Math.log10(radius);
  const i = Math.max(1, Math.min(DRAWN.length - 1, DRAWN.findIndex(([limit]) => limit >= size) >>> 0));
  const [[x0, y0], [x1, y1]] = [DRAWN[i - 1], DRAWN[i]];
  return y0 + (y1 - y0) * Math.max(0, Math.min(1, (size - x0) / (x1 - x0)));
}
const drawnHole = (mass) => 7 + 1.4 * Math.log10(mass);

const STAGE_LABELS = {
  cloud: "Gas cloud", protostar: "Protostar", "red-giant": "Red giant", "red-supergiant": "Red supergiant",
  "blue-supergiant": "Blue supergiant", "blue-dwarf": "Blue dwarf (predicted)", nebula: "Planetary nebula", fading: "Fading star", supernova: "Supernova"
};

function sizeText(radius, unit) {
  if (unit?.radius) return amount(radius / unit.radius, `${unit.radiusName} radius`, `${unit.radiusName} radii`);
  if (radius >= 0.29 * HALO_UNIT) return `${short(radius / HALO_UNIT)} million ly core`;
  if (radius > 100 * LIGHT_YEAR) return `${short(radius / LIGHT_YEAR)} ly radius`;
  const km = radius * SUN_KM;
  return km < 1e5 ? `${short(km)} km radius` : amount(radius, "Sun radius", "Sun radii");
}

// The gas a star threw off goes on glowing around what is left of it, weaker with every year: from 1 to 0.
const GLOWS = 21000; // years. Published for stars like the Sun; taken for supernovae too, where the Veil Nebula is still bright after 8,000
function shellOf({ threw, remnant, progress }) {
  if (!threw) return null;
  const { years } = AGING[remnant.kind];
  const left = 1 - Math.log(yearsAt(years, progress) / years[0]) / Math.log(GLOWS / years[0]);
  return left > 0 ? { glyph: threw, left } : null;
}

function describeStar(object) {
  const star = starAt(object.mass, object.life);
  if (star.stage === "remnant") {
    const remnant = describe(createObject(star.remnant.kind, { mass: star.remnant.mass, life: star.progress, own: object.own }));
    return { ...remnant, dead: true, shell: shellOf(star), label: `${remnant.label} (remnant)`, mass: object.own?.mass ?? star.mass, ageText: remnant.ageText ? `${remnant.ageText.replace(/ old$/, "")} after its death` : `after ${yearsText(star.years)}` };
  }
  const { stage, progress } = star;
  const published = publishedStar(object);
  const mass = object.own?.mass ?? star.mass;
  const radius = star.radius && (object.own?.radius ?? published?.radius ?? star.radius);
  const temperature = object.own?.temperature ?? published?.kelvin ?? star.temperature;
  const cloudy = stage === "cloud";
  const shining = !cloudy && stage !== "supernova";
  const kelvinClass = shining ? spectralClass(temperature) : null;
  const luminosity = shining ? luminosityOf(radius, temperature) : null;
  const ours = published ? "In our model it " : "";
  return {
    published: Boolean(published), ...(published?.turn && { turn: published.turn }),
    label: published?.label ?? (stage.startsWith("red") && temperature > 5000 ? "Swelling star" : STAGE_LABELS[stage]) ?? (temperature < 3700 ? "Red dwarf" : kelvinClass === "G" ? "Sun-like star" : `${kelvinClass}-type star`),
    about: stage, glyph: stage === "main" || stage === "fading" || stage === "blue-dwarf" ? "star" : stage.endsWith("giant") ? "giant" : stage,
    progress, mass, radius, temperature,
    color: cloudy ? stopColor([[10, "#6d6fb3"], [300, "#a4689a"], [2000, "#e08a62"]], temperature) : glowColor(temperature),
    drawn: cloudy ? (34 - 16 * progress) * (0.7 + 0.3 * toFraction(object.mass, KINDS.star.mass)) : stage === "supernova" ? 16 : stage === "nebula" ? Math.max(6, drawnRadius(radius)) : drawnRadius(radius),
    sizeText: cloudy ? "thousands of AU, shrinking" : stage === "supernova" ? "expanding shell" : sizeText(radius),
    ageText: published ? "today" : cloudy ? "before birth" : `${yearsText(star.years)} old`,
    details: [
      [published ? "Brightness, calculated" : "Brightness", luminosity === null ? stage === "supernova" ? "rivals a galaxy" : "dark" : suns(luminosity)],
      [ours ? `${ours}burns hydrogen for` : "Hydrogen lasts", yearsText(mainSequenceYears(object.mass))],
      [ours ? `${ours}will leave` : "Will leave", `${object.mass >= UNSURE_MASS ? "probably " : ""}${{ "white-dwarf": "a white dwarf", pulsar: "a neutron star", "black-hole": "a black hole" }[remnantOf(object.mass).kind]}`]
    ]
  };
}

const growthOf = (object) => AGING[object.kind]?.growth?.(yearsAt(AGING[object.kind].years, object.life)) ?? 1;

// The same object with another mass at its present age.
export const withMass = (object, mass) => createObject(object.kind, object.own ? { ...object, own: { ...object.own, mass } } : { ...object, mass: mass / growthOf(object) });

const puff = (object) => AGING[object.kind]?.puff?.(yearsAt(AGING[object.kind].years, object.life)) ?? 1;

// Starlight and inner heat add up as energy, that is, as fourth powers of temperature.
const warmed = (object, years) => clamp(
  (object.temperature ** 4 + AGING[object.kind].heat(object.mass, years) ** 4) ** 0.25, KINDS[object.kind].temperature);

const holeSize = (radius) => {
  const km = radius * SUN_KM;
  return km < 1e6 ? `${short(km)} km horizon` : km < 1e8 ? `${short(km / 1e6)} million km horizon` : `horizon ${short(km / 1.496e8)} times the Earth-Sun distance`;
};

// Nature draws no lines between them. Papers do, and not all in the same place: docs/SOURCES.md.
const HOLE_CLASSES = [[100, "stellar, up to about 100 Suns"], [1e5, "intermediate, 100 to 100,000 Suns"], [1e10, "supermassive, over 100,000 Suns"], [Infinity, "ultramassive, over 10 billion Suns"]];
const classOf = (mass) => HOLE_CLASSES.find(([limit]) => mass < limit * (1 + 1e-9))[1];

// Black holes and quasars: gas decides what is seen, and it runs out with age.
function describeHole(object) {
  const spec = KINDS[object.kind];
  const years = yearsAt(AGING[object.kind].years, object.life);
  const mass = object.own?.mass ?? object.mass * growthOf(object);
  const radius = spec.sizeOf(mass);
  const light = object.kind === "quasar" ? quasarLight(years) : 0;
  const shines = light >= QUIET;
  // A disc at its brightest is about 100,000 K at 100 million Suns, and cooler around heavier holes.
  const temperature = !shines ? null : object.own?.temperature ?? clamp(1e5 * (light * 1e8 / mass) ** 0.25, spec.temperature);
  return {
    label: object.kind !== "quasar" ? spec.label : light > 0.999 ? "Quasar" : shines ? "Fading quasar" : "Giant black hole",
    about: object.kind === "quasar" && !shines ? "supermassive" : object.kind, glyph: shines ? "quasar" : "black-hole",
    progress: shines ? 1 - light : discFading(years), mass, radius, temperature,
    color: shines ? spec.colorOf(temperature) : "#ff9d4d", drawn: drawnHole(mass), sizeText: holeSize(radius), ageText: `${yearsText(years)} old`,
    details: [["Class", classOf(mass)], shines ? ["Brightness", `up to ${suns(quasarOutput(mass, years))}`] : ["Would evaporate in", yearsText(2.1e67 * mass ** 3)]]
  };
}

// Only the visible part is described. Its stars turn as fast as the mass inside their orbits asks for.
function describeGalaxy(object) {
  const { mass, radius } = { ...object, ...object.own };
  const years = yearsAt(AGING.galaxy.years, object.life);
  const known = knownAs(object.named, "galaxy");
  const speed = 436.8 * Math.sqrt(mass / radius); // km/s; 436.8 is the orbital speed at the surface of the Sun
  return {
    label: known?.round ? "Elliptical galaxy" : "Spiral galaxy", about: "galaxy", glyph: known?.round ? "elliptical" : "galaxy", progress: known?.spin === -1 ? 1 : 0,
    mass, radius, temperature: null, color: KINDS.galaxy.colorOf(years), drawn: 8 + 6 * Math.log10(radius / (1000 * LIGHT_YEAR)),
    sizeText: sizeText(radius), ageText: `${yearsText(years)} old`,
    details: [["Speed of stars at the edge", `${short(speed)} km/s`], ["One turn at the edge", yearsText(2 * Math.PI * radius * SUN_KM / speed / 3.156e7)]]
  };
}

function describeHalo(object) {
  const { mass, radius } = { ...object, ...object.own };
  const speed = 436.8 * Math.sqrt(mass / (6 * radius)); // km/s along one line, in the middle of a Plummer sphere
  return {
    label: KINDS.halo.label, about: "halo", glyph: "halo", progress: 0, mass, radius, temperature: null, core: radius / HALO_UNIT,
    color: "#7f9cff", drawn: 9 + 2 * Math.log10(mass / 1e13) + 3 * Math.log10(radius / (0.3 * HALO_UNIT)), sizeText: sizeText(radius), ageText: "",
    details: [["Speed of galaxies inside", `about ${short(speed)} km/s`]]
  };
}

const cache = new WeakMap();
const OWN_COLOR_UP_TO = { rocky: 500, ice: 200, gas: 200 }; // K; hotter, the color of any such planet takes over

export function describe(object) {
  if (cache.has(object)) return cache.get(object);
  const spec = KINDS[object.kind];
  let view;
  if (spec.life) {
    view = describeStar(object);
  } else if (spec.galaxy) {
    view = describeGalaxy(object);
  } else if (spec.halo) {
    view = describeHalo(object);
  } else if (spec.hole) {
    view = describeHole(object);
  } else {
    const comet = object.kind === "comet";
    const aging = AGING[object.kind];
    const years = aging ? yearsAt(aging.years, object.life) : null;
    const temperature = object.own?.temperature ?? (aging?.lit ? warmed(object, years) : object.temperature);
    const mass = object.own?.mass ?? object.mass;
    const settled = object.radius ?? spec.sizeOf(mass);
    const radius = object.own?.radius ?? (spec.radius ? clamp(settled * puff(object), sizesOf(spec)) : settled * puff(object));
    const density = 1.408 * mass / radius ** 3;
    view = {
      label: spec.label, about: object.kind, glyph: object.kind, progress: comet ? cometActivity(temperature) : 0, mass, radius, temperature,
      // Radiation slowly bakes the surface of a comet darker, and that of an asteroid too.
      color: object.kind === "asteroid" ? stopColor([[500, stopColor([[1e5, "#e3ddd4"], [4.5e9, knownAs(object.named, "asteroid")?.color ?? "#9a8f84"], [1.38e10, "#5c5148"]], years)], [800, spec.colorOf(temperature)]], temperature) : comet ? stopColor([[1e5, "#cfe3ea"], [1e8, "#a9a59d"], [1.38e10, "#7d695a"]], years) : spec.colorOf(temperature), drawn: spec.unit || object.kind === "white-dwarf" ? drawnRadius(radius) : 5,
      sizeText: sizeText(radius, spec.unit),
      ageText: years ? `${yearsText(years)} old` : "",
      details: [["Density", `${short(density)} g/cm³`]]
    };
  }
  const known = knownAs(object.named, object.kind);
  // Known bodies keep their own color and look until they glow with heat, and their story while they are themselves.
  if (known?.color && object.kind !== "asteroid") {
    const limit = OWN_COLOR_UP_TO[object.kind];
    view.color = stopColor([[limit, known.color], [1.6 * limit, view.color]], view.temperature);
  }
  // The face of the Earth is that of today. Where its water would freeze or boil away it is any rocky planet.
  if (known?.glyph && (known.glyph !== "earth" || hasSea(view))) view.glyph = known.glyph;
  const turn = view.turn ? null : turnOf(object, view); // what a star left behind has it already
  if (turn) view = { ...view, turn: turn.hours, details: [...view.details, turnRow(turn)] };
  if (view.published && !turn) view.details = [...view.details, turnRow({ hours: view.turn, known: true })];
  // What was published about a star or a black hole holds as long as it is what was measured. A hole has only its mass, to half a percent; a quasar shines too.
  const hole = known && Object.hasOwn(BLACK_HOLES, object.named) ? known : null;
  const strayed = hole ? Math.abs(view.mass / hole.suns - 1) > 0.005 || view.about !== hole.kind : Object.hasOwn(STARS, object.named ?? "") && !view.published;
  const itself = known?.fact && !strayed && (view.published || !spec.life || view.about === "main");
  view = Object.freeze({ ...view, ...(strayed && { label: `${view.label}, our model`, strayed }), name: known?.name ?? null, fact: itself ? known.fact : FACTS[view.about], source: itself ? known.source ?? [] : [] });
  cache.set(object, view);
  return view;
}

const toFraction = (value, [low, high]) => Math.log(clamp(value, [low, high]) / low) / Math.log(high / low);
const fromFraction = (fraction, [low, high]) => low * (high / low) ** fraction;
const onMainSequence = (object) => object.life >= LIFE.protostar && object.life < LIFE.main;

const massText = (spec, mass) => (spec.unit ? amount(mass / spec.unit.mass, spec.unit.massName, `${spec.unit.massName}s`) : suns(mass));

// The two ends of each slider, so that its scale can be seen.
function ends(spec, kind) {
  const texts = ([low, high], text) => [text(low), text(high)];
  return {
    mass: texts(spec.mass, (value) => massText(spec, value)),
    size: spec.radius ? texts(spec.radius, (value) => sizeText(value, spec.unit).replace(" km radius", " km")) : [],
    temperature: spec.temperature ? texts(spec.temperature, kelvinText) : [],
    life: spec.life ? ["gas cloud", "remnant"] : AGING[kind] ? texts(AGING[kind].years, yearsText) : []
  };
}
const endsOf = Object.fromEntries(Object.entries(KINDS).map(([kind, spec]) => [kind, ends(spec, kind)]));

// One row per slider: position from 0 to 1, whether it can be moved, its text and the ends of its scale.
export function sliders(object) {
  const spec = KINDS[object.kind];
  const view = describe(object);
  const linked = Boolean(spec.life) && onMainSequence(object);
  const own = Boolean(object.own);
  const guessed = view.published && Boolean(STARS[object.named].born);
  const changed = !own && !view.published && (spec.life || spec.hole) && Math.abs(view.mass / object.mass - 1) > 0.005;
  const scale = endsOf[object.kind];
  return {
    // A star that has exploded or shed its layers no longer tells its birth mass, so the slider rests.
    mass: {
      fraction: toFraction(view.mass, spec.mass), enabled: own || !spec.life || object.life < LIFE.giant, ends: scale.mass,
      text: changed ? `${massText(spec, view.mass)}, ${spec.hole ? `grows to ${massText(spec, object.mass)}` : `${short(object.mass)} at birth`}` : `${massText(spec, view.mass)}${guessed ? ", our estimate" : ""}`
    },
    size: { fraction: spec.radius && view.radius ? toFraction(view.radius, spec.radius) : 0, enabled: own ? Boolean(spec.radius && view.radius) : linked || object.radius !== null, text: view.sizeText, ends: scale.size },
    temperature: {
      fraction: spec.temperature && view.temperature ? toFraction(view.temperature, spec.temperature) : 0,
      enabled: own ? Boolean(spec.temperature && view.temperature) : linked || object.temperature !== null, ends: scale.temperature,
      text: view.temperature ? kelvinText(view.temperature) : "n/a"
    },
    life: { fraction: object.life ?? 0, enabled: object.life !== null, text: view.ageText || "n/a", ends: scale.life }
  };
}

// Whether a known body has another size than the real one, whoever changed it: then its width is not that of the real one.
export function isResized(object) {
  const real = PALETTE.find(({ id }) => id === object.named)?.object;
  return Boolean(real) && (describe(object).strayed || !(Math.abs(describe(object).radius / describe(real).radius - 1) < 0.005));
}

// Today's star or hole again, with its published values, after its age, mass or anything else was changed. Null for all others.
export const asPublished = (object) => (describe(object).strayed || (object.own && describe(object).published) ? PALETTE.find(({ id }) => id === object.named).object : null);

const present = (object) => {
  const { mass, radius, temperature } = describe(object);
  return { mass, radius, temperature };
};

// Separate sliders: each moves alone. Nothing changes until one is moved.
export const separate = (object) => createObject(object.kind, { ...object, own: present(object) });

// Linked again: mass and age stay as they are, and physics decides the rest. Planets and galaxies keep their size.
export function link(object) {
  const { own, ...before } = object;
  if (!own) return object;
  const spec = KINDS[object.kind];
  const plain = createObject(object.kind, before);
  const radius = own.radius && object.radius !== null ? own.radius / puff(object) : object.radius ?? undefined;
  if (Math.abs(own.mass / describe(plain).mass - 1) < 1e-6 || !sliders(plain).mass.enabled) return createObject(object.kind, { ...before, radius });
  const mass = spec.life ? birthMassFor(own.mass, object.life, spec.mass) : own.mass / growthOf(object);
  return createObject(object.kind, { ...before, mass, radius });
}

// An exact mass in Suns, as far as such an object allows. Null where the mass cannot be changed.
export function setMass(object, suns) {
  return suns > 0 && sliders(object).mass.enabled ? setSlider(object, "mass", toFraction(suns, KINDS[object.kind].mass)) : null;
}

export function setSlider(object, name, fraction) {
  const spec = KINDS[object.kind];
  if (!sliders(object)[name].enabled) return object;
  if (object.own) {
    // Everything stays where it is, except this one.
    if (name === "life") return createObject(object.kind, { ...object, temperature: AGING[object.kind]?.lit ? object.temperature : undefined, life: fraction, own: present(object) });
    const key = name === "size" ? "radius" : name;
    return createObject(object.kind, { ...object, own: { ...present(object), [key]: fromFraction(fraction, spec[key]) } });
  }
  if (name === "life") return createObject(object.kind, { ...object, life: fraction });
  if (name === "mass") {
    const target = fromFraction(fraction, spec.mass);
    if (spec.hole) return withMass(object, target);
    const mass = spec.life ? birthMassFor(target, object.life, spec.mass) : target;
    return createObject(object.kind, { ...object, mass, radius: spec.typicalRadius ? undefined : object.radius ?? undefined });
  }
  const property = name === "size" ? "radius" : "temperature";
  const value = fromFraction(fraction, spec[property]);
  if (spec.life) return createObject(object.kind, { ...object, mass: massForMainSequence(property, value, object.life, spec.mass) });
  if (property === "radius") return createObject(object.kind, { ...object, radius: value / puff(object) });
  const aging = AGING[object.kind];
  if (!aging.lit) return createObject(object.kind, { ...object, temperature: value, life: undefined });
  const own = aging.heat(object.mass, yearsAt(aging.years, object.life));
  return createObject(object.kind, { ...object, temperature: Math.max(0, value ** 4 - own ** 4) ** 0.25 });
}
