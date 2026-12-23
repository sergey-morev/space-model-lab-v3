// Known bodies of the Solar System. They are ordinary catalogue objects that also remember who they are.
// Masses are in Earths, radii in kilometers, periods in days: NASA planetary fact sheets (see docs/SOURCES.md).
const SHEET = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";
const NASA = ["Planetary fact sheet, NASA", SHEET];

export const SOLAR_SYSTEM = Object.freeze({
  "the-sun": {
    name: "Sun", kind: "star", suns: 1, life: 0.395, source: NASA,
    fact: "It holds 99.8% of all the mass of the Solar System. Every second it turns about 600 million tonnes of hydrogen into helium. It is 4.6 billion years old, a little before the middle of its life."
  },
  mercury: {
    name: "Mercury", kind: "rocky", earths: 0.0553, km: 2439.7, days: 87.969, e: 0.2056, color: "#9d9389", source: NASA,
    fact: "The smallest planet and the fastest one: a year lasts 88 days. It has almost no air, so days are hot enough to melt lead and nights fall to about -180 °C."
  },
  venus: {
    name: "Venus", kind: "rocky", earths: 0.815, km: 6051.8, days: 224.701, e: 0.0068, color: "#e6c98f", source: NASA,
    fact: "Almost a twin of Earth in size, but its thick carbon dioxide keeps the surface at about 465 °C. The temperature here assumes air like Earth's, so it shows much less."
  },
  earth: {
    name: "Earth", kind: "rocky", earths: 1, km: 6371, days: 365.256, e: 0.0167, source: NASA,
    fact: "The only place where life is known. Two thirds of it are covered by oceans, and its air adds about 33 degrees of warmth."
  },
  moon: {
    name: "Moon", kind: "rocky", earths: 0.0123, km: 1737.4, color: "#bdbab3", source: NASA,
    fact: "It circles Earth every 27.3 days, 384,000 km away. It probably formed from the debris of a giant collision with the young Earth. On most maps here it needs a lot of zoom to stay with a planet."
  },
  mars: {
    name: "Mars", kind: "rocky", earths: 0.1074, km: 3389.5, days: 686.98, e: 0.0934, color: "#c8643c", source: NASA,
    fact: "Rust makes it red. Rivers ran there billions of years ago; today the air is too thin for liquid water. The temperature here assumes air like Earth's; real Mars is near -65 °C."
  },
  ceres: {
    name: "Ceres", kind: "rocky", earths: 1.571e-4, km: 469.7, days: 1680, e: 0.0785, color: "#8d8880",
    source: ["Ceres, NASA Planetary Data System", "https://arcnav.psi.edu/urn:nasa:pds:context:target:dwarf_planet.1_ceres"],
    fact: "The largest body of the asteroid belt and a dwarf planet, less than 1,000 km across. The Dawn spacecraft found bright salt left by water from below."
  },
  jupiter: {
    name: "Jupiter", kind: "gas", earths: 317.88, km: 69911, days: 4332.589, e: 0.0489, color: "#d9a878", source: NASA,
    fact: "Heavier than all other planets together. Its pull shapes the asteroid belt and changes the paths of comets, 67P among them."
  },
  saturn: {
    name: "Saturn", kind: "gas", earths: 95.16, km: 58232, days: 10759.22, e: 0.0565, color: "#e3cf9c", glyph: "ringed",
    source: ["Saturn fact sheet, NASA", `${SHEET}saturnfact.html`],
    fact: "Less dense than water. Its rings are countless pieces of ice, from dust to house-sized, in a layer that is mostly only tens of meters thick."
  },
  uranus: {
    name: "Uranus", kind: "ice", earths: 14.54, km: 25362, days: 30685, e: 0.0457, color: "#9fdce0", source: NASA,
    fact: "It rolls around the Sun on its side, perhaps after a collision. It was the first planet found with a telescope, by William Herschel in 1781."
  },
  neptune: {
    name: "Neptune", kind: "ice", earths: 17.15, km: 24622, days: 60189, e: 0.0113, color: "#4f7be0",
    source: ["Neptune fact sheet, NASA", `${SHEET}neptunefact.html`],
    fact: "Found in 1846 where calculations said it had to be, because it pulled Uranus off its path. One year there lasts 165 of ours."
  },
  pluto: {
    name: "Pluto", kind: "rocky", earths: 0.00218, km: 1188.3, days: 90560, e: 0.2488, color: "#cdb49a", source: NASA,
    fact: "A dwarf planet, smaller than our Moon. Part of its orbit lies inside that of Neptune, yet they never meet: Pluto goes around twice while Neptune goes around three times."
  },
  halley: {
    name: "Halley's comet", kind: "comet", tonnes: 220,
    source: ["Comet fact sheet, NASA", `${SHEET}cometfact.html`],
    fact: "The first comet known to come back, about every 76 years. It was last near the Sun in 1986 and returns in 2061. It moves against the direction of the planets."
  },
  "comet-67p": {
    name: "67P", kind: "comet", tonnes: 9.98, km: 1.65,
    source: ["Mass and density of 67P, Nature, 2016", "https://www.nature.com/articles/nature16535"],
    fact: "67P/Churyumov-Gerasimenko, two lumps stuck together, about 4 km long. Rosetta flew with it from 2014 to 2016 and set the lander Philae on it. It is so porous that it would float on water."
  }
});
