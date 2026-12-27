// Known bodies of the Solar System. They are ordinary catalogue objects that also remember who they are.
// Masses are in Earths, radii in kilometers, periods in days: NASA planetary fact sheets (see docs/SOURCES.md).
const SHEET = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";
const NASA = ["Planetary fact sheet, NASA", SHEET];

export const SOLAR_SYSTEM = Object.freeze({
  "the-sun": {
    name: "Sun", kind: "star", suns: 1, life: 0.395, source: ["The Sun, NASA", "https://science.nasa.gov/sun/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/", "Its hydrogen, OpenStax Astronomy", "https://openstax.org/books/astronomy/pages/16-2-mass-energy-and-the-theory-of-relativity"],
    fact: "It holds 99.8% of all the mass of the Solar System. Every second it turns about 600 million tonnes of hydrogen into helium. It formed about 4.6 billion years ago and is a little before the middle of its life."
  },
  mercury: {
    name: "Mercury", kind: "rocky", earths: 0.0553, km: 2439.7, days: 87.969, e: 0.2056, color: "#9d9389", source: ["Mercury, NASA", "https://science.nasa.gov/mercury/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "The smallest planet and the fastest one: a year lasts 88 days. It has almost no air, so days are hot enough to melt lead and nights fall to about -180 °C."
  },
  venus: {
    name: "Venus", kind: "rocky", earths: 0.815, km: 6051.8, days: 224.701, e: 0.0068, color: "#e6c98f", source: ["Venus, NASA", "https://science.nasa.gov/venus/venus-facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "Almost a twin of Earth in size, but its thick carbon dioxide keeps the surface at about 465 °C. The temperature here assumes air like Earth's, so it shows much less."
  },
  earth: {
    name: "Earth", kind: "rocky", earths: 1, km: 6371, days: 365.256, e: 0.0167, glyph: "earth", source: ["Earth, NASA", "https://science.nasa.gov/earth/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "The only place where life is known. About 71% of it is covered by oceans, and its air adds about 33 degrees of warmth."
  },
  moon: {
    name: "Moon", kind: "rocky", earths: 0.0123, km: 1737.4, color: "#bdbab3", source: ["The Moon, NASA", "https://science.nasa.gov/moon/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "It circles Earth every 27.3 days, 384,000 km away. It probably formed from the debris of a giant collision with the young Earth. On most maps here it needs a lot of zoom to stay with a planet."
  },
  mars: {
    name: "Mars", kind: "rocky", earths: 0.1074, km: 3389.5, days: 686.98, e: 0.0935, color: "#c8643c", source: ["Mars, NASA", "https://science.nasa.gov/mars/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "Rust makes it red. Rivers ran there billions of years ago; today the air is too thin for liquid water. The temperature here assumes air like Earth's; real Mars is near -65 °C."
  },
  phobos: {
    name: "Phobos", kind: "asteroid", tonnes: 10618, km: 11.08, days: 0.3187, color: "#8f857a", source: ["Phobos, NASA", "https://science.nasa.gov/mars/moons/phobos/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The larger moon of Mars, 27 by 22 by 18 km. A crater 9 km wide shows how nearly it was shattered. It sinks by 1.8 meters in a hundred years and will crash into Mars or become a ring in about 50 million years."
  },
  deimos: {
    name: "Deimos", kind: "asteroid", tonnes: 1441, km: 6.2, days: 1.2625, color: "#b3a48c", source: ["Deimos, NASA", "https://science.nasa.gov/mars/moons/deimos/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The smaller moon of Mars, 15 by 12 by 11 km. It goes around once in 30 hours, a little slower than Mars turns."
  },
  vesta: {
    name: "Vesta", kind: "asteroid", tonnes: 2.59076e8, km: 262.7, days: 1325, e: 0.0988, color: "#b5aa9a",
    source: ["Vesta, NASA Planetary Data System", "https://arcnav.psi.edu/urn:nasa:pds:context:target:asteroid.4_vesta", "Dawn at Vesta, NASA", "https://science.nasa.gov/mission/dawn/science/vesta/"],
    fact: "The second heaviest body of the asteroid belt. The Dawn spacecraft circled it in 2011 and 2012 and showed that it has a core, like a planet that stopped growing early."
  },
  phaethon: {
    name: "Phaethon", kind: "asteroid", tonnes: 170, km: 2.55, color: "#8f9aa8",
    source: ["Geminids, NASA", "https://science.nasa.gov/solar-system/meteors-meteorites/geminids/"],
    fact: "An asteroid about 5 km wide that dives far inside the orbit of Mercury every 1.4 years. The meteors of mid-December, the Geminids, are grains it has lost. Most other streams come from comets. Its mass here is a guess."
  },
  ceres: {
    name: "Ceres", kind: "rocky", earths: 1.571e-4, km: 469.7, days: 1680, e: 0.0785, color: "#8d8880",
    source: ["Ceres, NASA Planetary Data System", "https://arcnav.psi.edu/urn:nasa:pds:context:target:dwarf_planet.1_ceres", "Ceres, NASA", "https://science.nasa.gov/dwarf-planets/ceres/facts/"],
    fact: "The largest body of the asteroid belt and a dwarf planet, less than 1,000 km across. The Dawn spacecraft found bright salt left by water from below."
  },
  jupiter: {
    name: "Jupiter", kind: "gas", earths: 317.83, km: 69911, days: 4332.589, e: 0.0487, color: "#d9a878", glyph: "jupiter", source: ["Jupiter, NASA", "https://science.nasa.gov/jupiter/jupiter-facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "Heavier than all other planets together. Its pull shapes the asteroid belt and changes the paths of comets, 67P among them."
  },
  io: {
    name: "Io", kind: "rocky", earths: 0.014957, km: 1821.6, days: 1.769, color: "#e6cf6a", source: ["Io, NASA", "https://science.nasa.gov/jupiter/jupiter-moons/io/facts/", "Moons of Jupiter, fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html"],
    fact: "The most volcanic world known. Jupiter and the other moons bend it back and forth on every turn, and that keeps it hot inside."
  },
  europa: {
    name: "Europa", kind: "rocky", earths: 0.008037, km: 1560.8, days: 3.551, color: "#d9cdb8", source: ["Europa, NASA", "https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/", "Moons of Jupiter, fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html"],
    fact: "A shell of ice over an ocean of salty water that touches the rock below. One of the best places to look for life beyond Earth."
  },
  ganymede: {
    name: "Ganymede", kind: "rocky", earths: 0.024814, km: 2631, days: 7.155, color: "#a89c8c", source: ["Ganymede, NASA", "https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/", "Moons of Jupiter, fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html"],
    fact: "The largest moon of the Solar System, bigger than Mercury. It goes around once while Europa goes around twice and Io four times."
  },
  callisto: {
    name: "Callisto", kind: "rocky", earths: 0.018016, km: 2410, days: 16.69, color: "#7f7469", source: ["Callisto, NASA", "https://science.nasa.gov/jupiter/jupiter-moons/callisto/facts/", "Moons of Jupiter, fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html"],
    fact: "The outermost of the four large moons, covered with craters. It does not take part in the 1:2:4 rhythm of the other three."
  },
  saturn: {
    name: "Saturn", kind: "gas", earths: 95.16, km: 58232, days: 10755.7, e: 0.052, color: "#e3cf9c", glyph: "ringed",
    source: ["Saturn fact sheet, NASA", `${SHEET}saturnfact.html`, "Saturn, NASA", "https://science.nasa.gov/saturn/facts/"],
    fact: "Less dense than water. Its rings are countless pieces of ice, from dust to house-sized, in a layer that is mostly only about 10 meters thick."
  },
  mimas: {
    name: "Mimas", kind: "rocky", earths: 6.2807e-06, km: 198.2, days: 0.942, color: "#b9b9b9", source: ["Mimas, NASA", "https://science.nasa.gov/saturn/moons/mimas/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The innermost of the large moons of Saturn, almost all ice. One crater, Herschel, is a third as wide as the moon itself: the impact came close to breaking it apart."
  },
  enceladus: {
    name: "Enceladus", kind: "rocky", earths: 1.8089e-05, km: 252.1, days: 1.37, color: "#f2f6f8", source: ["Enceladus, NASA", "https://science.nasa.gov/saturn/moons/enceladus/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "It sprays water from an ocean under its ice into space. The grains spread along its orbit and form a wide, faint ring of Saturn, the E ring."
  },
  tethys: {
    name: "Tethys", kind: "rocky", earths: 0.0001034, km: 531.1, days: 1.888, color: "#d9d9d6", source: ["Tethys, NASA", "https://science.nasa.gov/saturn/moons/tethys/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "Lighter than water, so almost all ice. Two small moons share its orbit, one 60 degrees ahead of it and one 60 degrees behind."
  },
  dione: {
    name: "Dione", kind: "rocky", earths: 0.00018343, km: 561.4, days: 2.737, color: "#c9c7c2", source: ["Dione, NASA", "https://science.nasa.gov/saturn/moons/dione/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "Ice around a core of rock. It goes around once while Enceladus goes around twice, and its pull keeps the orbit of Enceladus stretched."
  },
  rhea: {
    name: "Rhea", kind: "rocky", earths: 0.00038621, km: 763.5, days: 4.518, color: "#bcb8b0", source: ["Rhea, NASA", "https://science.nasa.gov/saturn/moons/rhea/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The second largest moon of Saturn, still less than a third as wide as Titan. A cold, cratered ball, three quarters ice and one quarter rock."
  },
  titan: {
    name: "Titan", kind: "rocky", earths: 0.022524, km: 2574.76, days: 15.945, color: "#cf9a3e", source: ["Titan, NASA", "https://science.nasa.gov/saturn/moons/titan/facts/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "Larger than Mercury, and the only moon with thick air. Rain, rivers, lakes and seas are there, but of methane and ethane instead of water."
  },
  uranus: {
    name: "Uranus", kind: "ice", earths: 14.54, km: 25362, days: 30685.4, e: 0.0469, color: "#9fdce0", source: ["Uranus, NASA", "https://science.nasa.gov/uranus/facts/", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "It rolls around the Sun on its side, perhaps after a collision. It was the first planet found with a telescope, by William Herschel in 1781."
  },
  miranda: {
    name: "Miranda", kind: "rocky", earths: 1.0788e-05, km: 235.8, days: 1.4135, color: "#b7bcc0", source: ["Miranda, NASA", "https://science.nasa.gov/uranus/moons/miranda/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "It looks as if put together from pieces that do not fit. Some of its canyons are up to 12 times as deep as the Grand Canyon. A stone dropped from its highest cliff would fall for about 10 minutes."
  },
  ariel: {
    name: "Ariel", kind: "rocky", earths: 0.00020948, km: 578.9, days: 2.5204, color: "#c9ced1", source: ["Ariel, NASA", "https://science.nasa.gov/uranus/moons/ariel/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The brightest of the large moons of Uranus, with the youngest ground: few large craters, and valleys where the crust has broken."
  },
  umbriel: {
    name: "Umbriel", kind: "rocky", earths: 0.0002135, km: 584.7, days: 4.1442, color: "#7d8184", source: ["Umbriel, NASA", "https://science.nasa.gov/uranus/moons/umbriel/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The darkest of the large moons of Uranus: it throws back only 16 percent of the light. Nobody knows what darkened it. One bright ring, about 140 km across, may be frost in a crater."
  },
  titania: {
    name: "Titania", kind: "rocky", earths: 0.00056924, km: 788.9, days: 8.7059, color: "#b9aea5", source: ["Titania, NASA", "https://science.nasa.gov/uranus/moons/titania/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The largest moon of Uranus. Valleys up to 1,600 km long cross it, a sign that its crust was once pulled apart. William Herschel found it in 1787."
  },
  oberon: {
    name: "Oberon", kind: "rocky", earths: 0.00051505, km: 761.4, days: 13.4632, color: "#a1948b", source: ["Oberon, NASA", "https://science.nasa.gov/uranus/moons/oberon/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The outermost of the large moons of Uranus, old and full of craters. At least one mountain rises about 6 km. It is roughly half ice and half rock."
  },
  neptune: {
    name: "Neptune", kind: "ice", earths: 17.15, km: 24622, days: 60189, e: 0.0097, color: "#4f7be0",
    source: ["Neptune fact sheet, NASA", `${SHEET}neptunefact.html`, "Neptune, NASA", "https://science.nasa.gov/neptune/neptune-facts/"],
    fact: "Found in 1846 where calculations said it had to be, because it pulled Uranus off its path. One year there lasts 165 of ours."
  },
  proteus: {
    name: "Proteus", kind: "rocky", earths: 6.4812e-06, km: 208, days: 1.1223, color: "#958e88", source: ["Proteus, NASA", "https://science.nasa.gov/neptune/moons/proteus/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The second largest moon of Neptune, shaped more like a box than like a ball. It is very dark: only about six percent of the sunlight comes back. Its mass is hardly known."
  },
  triton: {
    name: "Triton", kind: "rocky", earths: 0.0035838, km: 1352.6, days: 5.8769, color: "#e0cfc6", source: ["Triton, NASA", "https://science.nasa.gov/neptune/moons/triton/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The only large moon that goes around against the turning of its planet; Neptune probably caught it. Its ground is frozen nitrogen at -235 degrees Celsius, and yet Voyager 2 saw geysers there in 1989."
  },
  pluto: {
    name: "Pluto", kind: "rocky", earths: 0.00218, km: 1188.3, days: 90560, e: 0.2444, color: "#cdb49a", source: ["Pluto, NASA", "https://science.nasa.gov/dwarf-planets/pluto/facts/", "Pluto, Wikipedia", "https://en.wikipedia.org/wiki/Pluto", "Fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    fact: "A dwarf planet, smaller than our Moon. Part of its orbit lies inside that of Neptune, yet they never meet: Pluto goes around twice while Neptune goes around three times."
  },
  charon: {
    name: "Charon", kind: "rocky", earths: 0.000266181, km: 606, days: 6.3872, color: "#a8a29b", source: ["Charon, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/charon/", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "No other large moon is so big beside its planet: half as wide as Pluto. It was found in 1978, because Pluto looked oddly long in some pictures. One of its poles is reddish."
  },
  styx: {
    name: "Styx", kind: "asteroid", tonnes: 607, km: 5.2, days: 20.1616, color: "#c9c6c0", source: ["Styx, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/styx/", "Weaver et al., 2016", "https://arxiv.org/abs/1604.05366", "Masses of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/"],
    fact: "The smallest known moon of Pluto, about 16 km long and 9 km wide. Hubble found it in 2012, in a search for dangers on the way of the spacecraft New Horizons."
  },
  nix: {
    name: "Nix", kind: "asteroid", tonnes: 22414, km: 18, days: 24.8546, color: "#cfcac3", source: ["Nix, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/nix/", "Weaver et al., 2016", "https://arxiv.org/abs/1604.05366", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "About 50 km long, with a reddish spot. It turns against the direction in which it circles, once in less than two days."
  },
  kerberos: {
    name: "Kerberos", kind: "asteroid", tonnes: 905, km: 6, days: 32.1676, color: "#bdb9b3", source: ["Kerberos, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/kerberos/", "Weaver et al., 2016", "https://arxiv.org/abs/1604.05366", "Masses of the moons, NASA JPL Horizons", "https://ssd.jpl.nasa.gov/horizons/"],
    fact: "Two lumps grown together, about 19 km long. Perhaps two smaller moons met slowly and stuck."
  },
  hydra: {
    name: "Hydra", kind: "asteroid", tonnes: 30116, km: 18.5, days: 38.2018, color: "#dcdad5", source: ["Hydra, NASA", "https://science.nasa.gov/dwarf-planets/pluto/moons/hydra/", "Weaver et al., 2016", "https://arxiv.org/abs/1604.05366", "Sizes and masses of moons, NASA JPL", "https://ssd.jpl.nasa.gov/sats/phys_par/"],
    fact: "The outermost moon of Pluto, about 65 km long. It turns once in ten hours, while one orbit takes 38 days. Its bright ground reflects most of the light."
  },
  halley: {
    name: "Halley's comet", kind: "comet", tonnes: 220,
    source: ["Comet fact sheet, NASA", `${SHEET}cometfact.html`, "Halley, NASA", "https://science.nasa.gov/solar-system/comets/1p-halley/"],
    fact: "The first comet known to come back, about every 76 years. It was last near the Sun in 1986 and returns in 2061. It moves against the direction of the planets."
  },
  "comet-67p": {
    name: "67P", kind: "comet", tonnes: 9.98, km: 1.65,
    source: ["Mass and density of 67P, Nature, 2016", "https://www.nature.com/articles/nature16535", "67P, Wikipedia", "https://en.wikipedia.org/wiki/67P/Churyumov%E2%80%93Gerasimenko"],
    fact: "67P/Churyumov-Gerasimenko, two lumps stuck together, about 4 km long. Rosetta flew with it from 2014 to 2016 and set the lander Philae on it. It is so porous that it would float on water."
  }
});
