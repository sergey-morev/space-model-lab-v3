// Approximate life of a single star, from standard textbook scaling relations.
// Masses, radii and luminosities are in solar units, temperatures in kelvin, ages in years.
// Good for showing trends; not a stellar evolution code.

export const SUN_TEMPERATURE = 5772;
export const LIFE = Object.freeze({ cloud: 0.1, protostar: 0.22, main: 0.6, giant: 0.85, death: 0.92 });
export const SUPERNOVA_MASS = 8;
export const BLACK_HOLE_MASS = 20;
const BLUE_SUPERGIANT_MASS = 30;
const RED_GIANT_MASS = 0.25; // lighter stars are not expected to swell into giants

const mix = (a, b, t) => a + (b - a) * t;
const mixLog = (a, b, t) => a * (b / a) ** t;
const temperatureOf = (luminosity, radius) => SUN_TEMPERATURE * (luminosity / radius ** 2) ** 0.25;
export const luminosityOf = (radius, temperature) => radius ** 2 * (temperature / SUN_TEMPERATURE) ** 4;

function birthLuminosity(mass) {
  if (mass < 0.43) return 0.23 * mass ** 2.3;
  if (mass < 2) return mass ** 4;
  if (mass < 20) return 1.4 * mass ** 3.5;
  return 1.4 * 20 ** 3.5 * (mass / 20) ** 2.2;
}

function mainSequence(mass, progress) {
  const luminosity = birthLuminosity(mass) * (0.7 + 0.65 * progress);
  const radius = mass ** (mass < 1 ? 0.8 : 0.57) * (0.88 + 0.26 * progress);
  return { radius, temperature: temperatureOf(luminosity, radius) };
}

export const mainSequenceYears = (mass) => 1e10 * mass / birthLuminosity(mass) + 2.5e6;
const formationYears = (mass) => 5e7 * mass ** (mass < 1 ? -1.2 : -2);

// Heavier white dwarfs are smaller (Nauenberg's mass-radius relation).
export function whiteDwarfRadius(mass) {
  return 0.0112 * Math.sqrt((1.44 / mass) ** (2 / 3) - (mass / 1.44) ** (2 / 3));
}

export function remnantOf(mass) {
  if (mass >= BLACK_HOLE_MASS) return { kind: "black-hole", mass: 0.3 * mass };
  if (mass >= SUPERNOVA_MASS) return { kind: "pulsar", mass: 1.3 + 0.03 * (mass - SUPERNOVA_MASS) };
  return { kind: "white-dwarf", mass: Math.min(0.98 * mass, 0.394 + 0.109 * mass) };
}

// Share of the birth mass a star has lost at a point of its prime or of its giant stage.
// Light stars lose it as giants. Heavy ones blow strong winds all their life; how strong is uncertain by about half.
function windLoss(mass, stage, progress) {
  if (mass < RED_GIANT_MASS) return 0;
  if (mass < SUPERNOVA_MASS) return stage === "main" ? 0 : 0.5 * (1 - remnantOf(mass).mass / mass) * progress ** 3;
  const heavy = Math.max(0, Math.min(1, Math.log(mass / 10) / Math.log(6)));
  const prime = 0.02 + 0.22 * heavy;
  return stage === "main" ? prime * progress : prime + (0.08 + 0.28 * heavy) * progress ** 2;
}

function giantEnd(mass) {
  if (mass >= BLUE_SUPERGIANT_MASS) return { radius: 80, temperature: 18000 };
  if (mass >= SUPERNOVA_MASS) return { radius: 900, temperature: 3600 };
  if (mass >= RED_GIANT_MASS) return { radius: 200 * Math.sqrt(mass), temperature: 3200 };
  const end = mainSequence(mass, 1);
  return { radius: 0.7 * end.radius, temperature: 1.5 * end.temperature };
}

// life runs from 0 (cold cloud) to 1 (remnant). Stages are stretched to be visible:
// equal slider steps are not equal times, so the age is reported separately.
export function starAt(mass, life) {
  const birth = mainSequence(mass, 0);
  const turnoff = mainSequence(mass, 1);
  const lifetime = mainSequenceYears(mass);
  const forming = Math.min(formationYears(mass), lifetime);
  const swollen = giantEnd(mass);

  if (life < LIFE.cloud) {
    const progress = life / LIFE.cloud;
    return { stage: "cloud", progress, mass, radius: null, temperature: mixLog(10, 2000, progress), years: null };
  }
  if (life < LIFE.protostar) {
    const progress = (life - LIFE.cloud) / (LIFE.protostar - LIFE.cloud);
    return {
      stage: "protostar", progress, mass, radius: mixLog(5 * birth.radius, birth.radius, progress),
      temperature: mixLog(Math.min(3500, birth.temperature), birth.temperature, progress), years: forming * progress
    };
  }
  if (life < LIFE.main) {
    const progress = (life - LIFE.protostar) / (LIFE.main - LIFE.protostar);
    return { stage: "main", progress, mass: mass * (1 - windLoss(mass, "main", progress)), ...mainSequence(mass, progress), years: forming + lifetime * progress };
  }
  const old = forming + lifetime;
  if (life < LIFE.giant) {
    const progress = (life - LIFE.main) / (LIFE.giant - LIFE.main);
    const stage = mass < RED_GIANT_MASS ? "blue-dwarf" : mass >= BLUE_SUPERGIANT_MASS ? "blue-supergiant"
      : mass >= SUPERNOVA_MASS ? "red-supergiant" : "red-giant";
    return {
      stage, progress, mass: mass * (1 - windLoss(mass, "giant", progress)), radius: mixLog(turnoff.radius, swollen.radius, progress),
      temperature: mixLog(turnoff.temperature, swollen.temperature, progress), years: old + 0.1 * lifetime * progress
    };
  }

  const remnant = remnantOf(mass);
  const years = old + 0.1 * lifetime;
  if (life >= LIFE.death) {
    return { stage: "remnant", progress: (life - LIFE.death) / (1 - LIFE.death), mass: remnant.mass, remnant, radius: null, temperature: null, years };
  }
  const progress = (life - LIFE.giant) / (LIFE.death - LIFE.giant);
  if (mass >= SUPERNOVA_MASS) {
    // The core collapses at once, so the pull drops at once too.
    return { stage: "supernova", progress, mass: remnant.mass, remnant, radius: null, temperature: mixLog(20000, 5000, progress), years };
  }
  return {
    stage: mass < RED_GIANT_MASS ? "fading" : "nebula", progress, mass: mix(mass * (1 - windLoss(mass, "giant", 1)), remnant.mass, progress), remnant,
    radius: mixLog(swollen.radius, whiteDwarfRadius(remnant.mass), progress), temperature: mixLog(swollen.temperature, 120000, progress), years
  };
}

// The birth mass of a star that has a given mass now.
export function birthMassFor(massNow, life, [low, high]) {
  for (let i = 0; i < 60; i += 1) {
    const middle = Math.sqrt(low * high);
    if (starAt(middle, life).mass < massNow) low = middle;
    else high = middle;
  }
  return Math.sqrt(low * high);
}

// On the main sequence, mass alone sets size and temperature. This inverts that relation.
export function massForMainSequence(property, value, life, [low, high]) {
  const progress = (life - LIFE.protostar) / (LIFE.main - LIFE.protostar);
  for (let i = 0; i < 50; i += 1) {
    const middle = Math.sqrt(low * high);
    if (mainSequence(middle, progress)[property] < value) low = middle;
    else high = middle;
  }
  return Math.sqrt(low * high);
}
