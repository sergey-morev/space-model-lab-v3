// Approximate life of a single star, from published relations (docs/SOURCES.md, "Life of stars").
// Masses, radii and luminosities are in solar units, temperatures in kelvin, ages in years.
// Good for showing trends; not a stellar evolution code.

export const SUN_TEMPERATURE = 5772;
export const LIFE = Object.freeze({ cloud: 0.1, protostar: 0.22, main: 0.6, giant: 0.85, death: 0.92 });
export const SUPERNOVA_MASS = 8;
const BLACK_HOLE_MASS = 20; // a simple border; in detailed models exploding and collapsing stars take turns
export const UNSURE_MASS = 15; // Suns; below it all of them explode (Sukhbold et al. 2016)
export const HEAVIEST_NEUTRON_STAR = 2.2; // Suns; a heavier one becomes a black hole. Published: 2.18 to 2.33 without rotation (Fan et al. 2024)
const BLUE_SUPERGIANT_MASS = 30;
const RED_GIANT_MASS = 0.25; // lighter stars are not expected to swell into giants

const mix = (a, b, t) => a + (b - a) * t;
const mixLog = (a, b, t) => a * (b / a) ** t;
const temperatureOf = (luminosity, radius) => SUN_TEMPERATURE * (luminosity / radius ** 2) ** 0.25;
export const luminosityOf = (radius, temperature) => radius ** 2 * (temperature / SUN_TEMPERATURE) ** 4;

// Straight lines between [x, y] points; the end lines go on beyond the table.
function line(points, x) {
  let i = 1;
  while (i < points.length - 1 && x > points[i][0]) i += 1;
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
}

// Light of main-sequence stars, Eker et al. 2018, table 4: up to a mass, log L = a log M + b.
// The published pieces do not quite meet, so each passes into the next close to the border: the last number is how close, in log M.
// The first two cross at 0.4533 Suns (0.45 in the paper). At 2.4 Suns the step is wide, or a heavier star would come out smaller.
const EKER = [
  [0.4533, 2.028, -0.976, 1e-9], [0.72, 4.572, -0.102, 0.022], [1.05, 5.743, -0.007, 0.018],
  [2.4, 4.329, 0.01, 0.045], [7, 3.967, 0.093, 0.018], [31, 2.865, 1.105, 0]
].map(([mass, ...rest]) => [Math.log10(mass), ...rest]);
const LIGHTEST_MEASURED = 0.179; // Suns; below it light falls toward TRAPPIST-1, 0.0898 Suns (Agol et al. 2021)
const HEAVIEST = 31; // Suns; beyond it light grows more slowly, as mass to the power of 2.2

function publishedLight(size) {
  const at = ([, a, b]) => a * size + b;
  for (let i = 0; i < EKER.length - 1; i += 1) {
    const [border, , , joint] = EKER[i];
    if (size < border - joint) return at(EKER[i]);
    if (size < border + joint) return at(EKER[i]) + (at(EKER[i + 1]) - at(EKER[i])) * (size - border + joint) / (2 * joint);
  }
  return at(EKER.at(-1));
}
const FAINT = [[Math.log10(0.0898), Math.log10(0.000553)], [Math.log10(LIGHTEST_MEASURED), publishedLight(Math.log10(LIGHTEST_MEASURED))]];

function primeLuminosity(mass) {
  if (mass < LIGHTEST_MEASURED) return 10 ** line(FAINT, Math.log10(mass));
  const light = 10 ** publishedLight(Math.log10(Math.min(mass, HEAVIEST)));
  return mass > HEAVIEST ? light * (mass / HEAVIEST) ** 2.2 : light;
}

// Size in the prime, the same paper, table 5: a radius for light stars, a temperature for heavy ones, blended around 1.5 Suns.
function primeRadius(mass) {
  const small = 0.438 * mass ** 2 + 0.479 * mass + 0.075;
  const size = Math.log10(mass);
  const kelvin = 10 ** (-0.17 * size ** 2 + 0.888 * size + 3.671);
  const large = Math.sqrt(primeLuminosity(mass)) * (SUN_TEMPERATURE / kelvin) ** 2;
  return mixLog(small, large, Math.max(0, Math.min(1, Math.log(mass / 1.2) / Math.log(1.6))));
}

// Within the prime a star brightens and swells about as the Sun does. The published values are averages over the stars we see:
// taken here as those at the Sun's part of life, or, if they live longer than the Sun, as those of the Sun's age.
const SUN_PART = 0.46;
const SUN_YEARS = 4.6e9;
// At one Sun the curves give 0.984 of its light and 0.992 of its size. All stars are scaled so that the Sun is exactly the Sun.
const SUN_LIGHT = primeLuminosity(1);
const SUN_SIZE = primeRadius(1);

function mainSequence(mass, progress) {
  const seen = Math.min(SUN_PART, SUN_YEARS / mainSequenceYears(mass));
  const luminosity = primeLuminosity(mass) / SUN_LIGHT * (0.7 + 0.65 * progress) / (0.7 + 0.65 * seen);
  const radius = primeRadius(mass) / SUN_SIZE * (0.88 + 0.26 * progress) / (0.88 + 0.26 * seen);
  return { radius, temperature: temperatureOf(luminosity, radius) };
}

// [Suns, millions of years]: Ekstrom et al. 2012, table 2, without rotation; the Sun itself from Schroder and Smith 2008.
const PRIME_YEARS = [
  [0.8, 21553], [0.9, 13461], [1, 10000], [1.1, 5465], [1.25, 4353], [1.35, 3222], [1.5, 2242], [1.7, 1634], [2, 1009], [2.5, 538], [3, 321],
  [4, 152], [5, 88.2], [7, 41.7], [9, 26.3], [12, 15.3], [15, 11], [20, 7.74], [25, 6.31], [32, 5.21], [40, 4.44], [60, 3.53], [85, 3.02], [120, 2.67]
].map(([mass, years]) => [Math.log(mass), Math.log(1e6 * years)]);
const LIGHTEST = 0.8; // Suns; below the table a life is as long as the fuel lasts at this light

export function mainSequenceYears(mass) {
  const years = Math.exp(line(PRIME_YEARS, Math.log(Math.max(mass, LIGHTEST))));
  return mass < LIGHTEST ? years * (mass / LIGHTEST) * primeLuminosity(LIGHTEST) / primeLuminosity(mass) : years;
}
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
  if (mass >= RED_GIANT_MASS) return { radius: 256 * Math.sqrt(mass), temperature: 2602 }; // the Sun: Schroder and Smith 2008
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
    return { stage: "remnant", progress: (life - LIFE.death) / (1 - LIFE.death), mass: remnant.mass, remnant, threw: mass >= SUPERNOVA_MASS ? "supernova" : mass >= RED_GIANT_MASS ? "nebula" : null, radius: null, temperature: null, years };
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
