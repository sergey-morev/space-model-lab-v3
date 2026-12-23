import { SUN_TEMPERATURE, whiteDwarfRadius } from "./stellar.js";

// How planets, brown dwarfs and dead stars change with age. Masses are in Suns, temperatures in kelvin,
// ages in years. Rounded textbook relations: good for trends, not for dating a real object.

const JUPITER_MASS = 9.546e-4;
const NEPTUNE_MASS = 5.15e-5;
const SOLAR_SYSTEM_AGE = 4.5e9;
const UNIVERSE_AGE = 1.38e10;

// Straight lines between [age, value] points, on logarithmic scales.
function curve(points, years) {
  let i = 1;
  while (i < points.length - 1 && years > points[i][0]) i += 1;
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  const part = Math.max(0, Math.min(1, Math.log(years / x0) / Math.log(x1 / x0)));
  return y0 * (y1 / y0) ** part;
}

// A molten young surface cools within millions of years; today's inner heat of Earth alone would keep it near 35 K.
const ROCK = [[1e5, 2400], [2e6, 1700], [2e7, 600], [1.5e8, 150], [1e9, 50], [UNIVERSE_AGE, 32]];
// Neutron stars: rounded from measured ones, such as Vela (about 11,000 years) and Geminga (340,000 years).
const NEUTRON = [[1, 3e6], [300, 2e6], [1.1e4, 1e6], [3.4e5, 5e5], [1.7e7, 1.5e5], [1e10, 1e5]];
const MAGNETAR = [[1, 1e7], [1e3, 5e6], [1e4, 4e6], [1e5, 1.5e6]];
const PUFFY_GIANT = [[1e6, 1.6], [1e7, 1.35], [1e8, 1.15], [1e9, 1.05], [SOLAR_SYSTEM_AGE, 1], [UNIVERSE_AGE, 0.98]];
const PUFFY_BROWN = [[1e6, 5], [1e7, 2.4], [1e8, 1.3], [1e9, 1], [UNIVERSE_AGE, 0.85]];

// Brown dwarfs: T = 1550 K (age / Gyr)^-0.32 (mass / 0.05 Suns)^0.83, held below about 2900 K when young.
function brownDwarf(mass, years) {
  const old = 1550 * (years / 1e9) ** -0.32 * (mass / 0.05) ** 0.83;
  return (old ** -6 + 2900 ** -6) ** (-1 / 6);
}

// White dwarfs: Mestel's cooling law for a carbon-oxygen core.
function whiteDwarf(mass, years) {
  const luminosity = (8.8e6 * (12 / 14) * mass ** (5 / 7) / years) ** (7 / 5);
  return SUN_TEMPERATURE * (luminosity / whiteDwarfRadius(mass) ** 2) ** 0.25;
}

// Giant black holes grow about 2.7 times every 45 million years while gas pours in at the greatest steady rate.
// Here a quasar shines for 100 million years, the upper end of the estimates, then runs out of gas.
const QUASAR_YEARS = 1e8;
const GROWTH_YEARS = 4.5e7;
export const quasarGrowth = (years) => Math.exp(Math.min(0, years - QUASAR_YEARS) / GROWTH_YEARS);
export const quasarLight = (years) => Math.min(1, (QUASAR_YEARS / years) ** 2);
export const quasarOutput = (mass, years) => 3.2e4 * mass * quasarLight(years); // Suns, the greatest steady rate
export const QUIET = 0.05; // below this share of its light a quasar counts as a quiet black hole

// The disc of a black hole that gets no new gas. How fast it fades is made up: it depends on the surroundings.
export const discFading = (years) => Math.max(0, Math.min(1, Math.log(years / 1e7) / Math.log(UNIVERSE_AGE / 1e7)));

// years: range of the age slider. usual: the age if none is given. heat: temperature from the object's own heat.
// lit: starlight also warms it. puff: how much bigger it is than when settled.
export const AGING = Object.freeze({
  comet: { years: [1e5, UNIVERSE_AGE], lit: true, heat: () => 0 },
  asteroid: { years: [1e5, UNIVERSE_AGE], lit: true, heat: () => 0 },
  rocky: { years: [1e5, UNIVERSE_AGE], lit: true, heat: (mass, years) => curve(ROCK, years) },
  ice: {
    years: [1e6, UNIVERSE_AGE], lit: true, puff: (years) => curve(PUFFY_GIANT, years),
    heat: (mass, years) => 50 * (SOLAR_SYSTEM_AGE / years) ** 0.27 * (mass / NEPTUNE_MASS) ** 0.5
  },
  gas: {
    years: [1e6, UNIVERSE_AGE], lit: true, puff: (years) => curve(PUFFY_GIANT, years),
    heat: (mass, years) => 99 * (SOLAR_SYSTEM_AGE / years) ** 0.27 * (mass / JUPITER_MASS) ** 0.56
  },
  brown: { years: [1e6, UNIVERSE_AGE], heat: brownDwarf, puff: (years) => curve(PUFFY_BROWN, years) },
  "white-dwarf": { years: [100, UNIVERSE_AGE], heat: whiteDwarf },
  neutron: { years: [1, 1e10], heat: (mass, years) => curve(NEUTRON, years) },
  pulsar: { years: [1, 1e8], heat: (mass, years) => curve(NEUTRON, years) },
  magnetar: { years: [1, 1e5], heat: (mass, years) => curve(MAGNETAR, years) },
  "black-hole": { years: [1e3, UNIVERSE_AGE], usual: 1e6 },
  supermassive: { years: [1e6, UNIVERSE_AGE], usual: 1e10 },
  galaxy: { years: [1e9, UNIVERSE_AGE], usual: 6e9 },
  quasar: { years: [1e6, UNIVERSE_AGE], usual: 5e7, growth: quasarGrowth }
});

export const yearsAt = ([low, high], life) => low * (high / low) ** life;
export const settledLife = ([low, high], years = SOLAR_SYSTEM_AGE) => Math.log(years / low) / Math.log(high / low);

// The age at which an object has cooled to a temperature.
export function lifeAtTemperature({ years, heat }, mass, temperature) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 50; i += 1) {
    const middle = (low + high) / 2;
    if (heat(mass, yearsAt(years, middle)) > temperature) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
