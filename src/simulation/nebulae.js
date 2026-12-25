import { AGING, settledLife, yearsAt } from "../objects/aging.js";
import { createObject } from "../objects/catalog.js";
import { setObject } from "./edit.js";
import { body } from "./real-systems.js";

// Nebulae: clouds that stars throw off, growing with the years. One world unit is one light-year.
// Gravity plays no part here: the cloud is drawn, and its size follows from published speeds and ages.
// Years are counted as seen from Earth, when the light arrives.
const NOW = 2026;
const LIGHT_KM_S = 299792.458;
const NOTE = "One unit is one light-year. The cloud is a drawing: its size and speed follow published values, its threads, small stars and slow shimmer are invented.";
const arxiv = (id) => `https://arxiv.org/abs/${id}`;

// Threads of the Crab, traced back at today's speed, meet in about 1105 instead of 1054 (Martin et al. 2025): they were pushed
// faster on the way. A size growing as years^power has that property for this power.
const CRAB_AGE = NOW - 1054;
const CRAB_POWER = CRAB_AGE / (NOW - 1105);
const RING_AGE = 6000;
const RING_KM_S = 30;

// A steady wind blows a bubble that grows as years^0.6 (Weaver et al. 1977, as used by Pabst et al. 2019). Size and speed today are published;
// the age then follows from them.
const windAge = (lightYears, kmS) => 0.6 * lightYears * LIGHT_KM_S / kmS;
const ORION = { size: 6.5, kmS: 13 }; // the bubble is about 4 parsecs wide
const ORION_AGE = windAge(ORION.size, ORION.kmS);
const TARANTULA = { size: 325, kmS: 50 };
const TARANTULA_AGE = windAge(TARANTULA.size, TARANTULA.kmS);
const million = (years) => `${(years / 1e6).toFixed(1)} million years`;

// The pillars lose gas to the light of nearby stars. The two published rates differ more than three times.
export const PILLARS = { suns: 200, lossPerMillion: 70, slowLossPerMillion: 20, tall: 5 };
const PILLARS_END = PILLARS.suns / PILLARS.lossPerMillion * 1e6;

export const NEBULAE = Object.freeze({
  crab: {
    today: CRAB_AGE, end: 1450, yearsPerUnit: 80, flash: 25, shape: 0.68,
    radius: (years) => 5.5 * (years / CRAB_AGE) ** CRAB_POWER,
    light: (years) => 1 / (1 + (years / 1600) ** 2),
    dateText: (years) => `Year ${Math.round(1054 + years)}`,
    story: [
      [0, "1054: a star explodes. Astronomers in China see it by day for about three weeks."],
      [120, "The star has faded from the sky. Its wreck keeps growing, and nobody knows it is there."],
      [677, "1731: John Bevis finds a faint cloud. In 1758 Charles Messier makes it number 1 of his list."],
      [867, "1921: photographs taken years apart show that the cloud is growing."],
      [914, "1968: a pulsar is found inside. It turns 30 times a second and lights up the whole cloud."],
      [969, "Today: Hubble and the Webb telescope follow single threads of gas."],
      [1010, "The future, if it goes on like this: bigger, thinner and dimmer."]
    ]
  },
  ring: {
    today: RING_AGE, end: 15000, yearsPerUnit: 700, flash: 0, shape: 2 / 3,
    radius: (years) => RING_KM_S / LIGHT_KM_S * years,
    light: (years) => 1 / (1 + (years / 9000) ** 4),
    dateText: (years) => `${(Math.round(years / 100) * 100).toLocaleString("en-US")} years after the start`,
    story: [
      [0, "A star like the Sun has grown old. It lets go of its outer layers, without any explosion."],
      [1500, "The bare core is so hot that its ultraviolet light makes the gas glow."],
      [5000, "Today: a ring to our eyes, but really a thick shell or barrel seen from its end. It was found in 1779."],
      [7500, "The future: the gas thins out and fades. A white dwarf stays and cools for billions of years."]
    ]
  },
  // stars: young stars drawn around the middle; they do not move.
  orion: {
    today: ORION_AGE, end: 300000, yearsPerUnit: 14000, gas: true, stars: { count: 70, spread: 9, tight: 1.6 },
    radius: (years) => ORION.size * (years / ORION_AGE) ** 0.6,
    light: (years) => Math.min(1, years / (0.05 * ORION_AGE)),
    dateText: (years) => `${(Math.round(years / 1000) * 1000).toLocaleString("en-US")} years after the wind began`,
    story: [
      [0, "Inside a dark cloud a heavy star has lit up. Its wind begins to blow."],
      [9000, "The wind sweeps the gas into a shell. Ultraviolet light makes the inside glow."],
      [70000, "Today: we look into an open bowl, 1,300 light-years away. Discs around its young stars may become planets."],
      [125000, "The future: the bubble pushes away the gas, and here fewer new stars can form."]
    ]
  },
  pillars: {
    today: 0, end: PILLARS_END, yearsPerUnit: 130000, gas: true, shrinks: true, stars: { count: 60, spread: 6.5, tight: 0.6 },
    radius: (years) => PILLARS.tall * Math.max(0, 1 - years / PILLARS_END),
    light: () => 1,
    dateText: (years) => (years < 50000 ? "Today" : `${million(years)} from now`),
    detail: (years) => `tallest pillar ${(PILLARS.tall * Math.max(0, 1 - years / PILLARS_END)).toFixed(1)} light-years · about ${Math.round(PILLARS.suns * Math.max(0, 1 - years / PILLARS_END))} Suns of gas left`,
    story: [
      [0, "Today: towers of cold gas and dust, 6,500 light-years away. New stars are growing inside."],
      [250000, "The light of heavy stars above boils the gas away. The densest knots last longest."],
      [1000000, "The tips sink, and stars that were hidden inside come out."],
      [2500000, "Almost nothing is left but the stars. By a slower estimate it takes 10 million years."]
    ]
  },
  tarantula: {
    today: TARANTULA_AGE, end: 3e6, yearsPerUnit: 150000, gas: true, stars: { count: 170, spread: 300, tight: 2.6 },
    radius: (years) => TARANTULA.size * (years / TARANTULA_AGE) ** 0.6,
    light: (years) => Math.min(1, years / (0.05 * TARANTULA_AGE)),
    dateText: (years) => `${million(years)} after the start`,
    story: [
      [0, "In the Large Magellanic Cloud, a small galaxy next to ours, thousands of stars light up together."],
      [120000, "Their winds blow holes into the gas. Its walls glow like the legs of a spider."],
      [900000, "Today: about 650 light-years wide. In the middle, nine stars of more than 100 Suns were counted."],
      [1700000, "The future: the heaviest stars explode one after another and stir up the gas."]
    ]
  }
});

export const speedKmS = (kind, years) => (NEBULAE[kind].radius(years + 0.5) - NEBULAE[kind].radius(Math.max(0, years - 0.5))) * LIGHT_KM_S;
export const storyAt = (kind, years) => NEBULAE[kind].story.filter(([from]) => years >= from).pop()[1];

// A dead star in the middle is as old as its cloud: one slider moves both.
export function ageCenter(bodies, years) {
  const [center] = bodies;
  const { kind } = center.object;
  if (!AGING[kind]) return bodies; // a living star hardly changes in this time
  return setObject(bodies, center.id, createObject(kind, { ...center.object, temperature: undefined, life: Math.max(0, settledLife(AGING[kind].years, Math.max(1, years))) }));
}
export const yearsOf = (object, life) => (AGING[object.kind] ? yearsAt(AGING[object.kind].years, life) : null);

export const NEBULA_SCENES = [
  {
    id: "crab", nebula: "crab", view: { x: 7, y: 5 },
    about: "The wreck of a star that exploded in 1054, about 6,500 light-years away and about 11 light-years long now. Its gas flies apart at well over a thousand kilometers per second. In the middle is a pulsar, and its wind has pushed the threads faster than the explosion alone would.",
    source: ["Martin et al., 2025", arxiv("2502.19632"), "SN 1054, Wikipedia", "https://en.wikipedia.org/wiki/SN_1054", "Crab Nebula, Wikipedia", "https://en.wikipedia.org/wiki/Crab_Nebula"],
    bodies: body("pulsar", "Crab pulsar", "pulsar", { mass: 1.4, life: 0, named: "crab-pulsar" })
  },
  {
    id: "ring", nebula: "ring", view: { x: 1.15, y: 0.8 },
    about: "What a star like the Sun may leave: a glowing shell and a small hot core. The gas moves at only 20 to 30 kilometers per second, fifty times slower than in the Crab. From speed and size its age is estimated at about 6,000 years. Estimates of its distance and size differ. The core is hotter than 100,000 K. It weighs 0.6 Suns here, which is typical, not measured.",
    source: ["Molecular envelope of the Ring, 2025", arxiv("2501.12223"), "Messier 57, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-57/"],
    bodies: body("core", "White dwarf", "white-dwarf", { mass: 0.6, life: 0 })
  },
  {
    id: "orion", nebula: "orion", view: { x: 9, y: 6.4 },
    about: "The nearest large place where heavy stars are born, about 1,300 light-years away. The wind of its brightest star, Theta-1 Orionis C, has blown a bubble about 13 light-years wide into the cloud. The shell around it holds 2,600 Suns of gas and grows at 13 kilometers per second. If the wind always blew like today, this took about 90,000 years by width and speed; the authors get 200,000 from the wind and the density of the cloud. The star is a pair; here it is one star of 38 Suns.",
    source: ["Pabst et al., 2019", arxiv("1901.04221"), "Its brightest star, Max Planck Society", "https://www.mpg.de/594617/pressRelease200904021"],
    bodies: body("theta", "Theta-1 Orionis C", "star", { mass: 38, life: 0.26 })
  },
  {
    id: "pillars", nebula: "pillars", view: { x: 4.4, y: 2.9 },
    about: "Towers of cold gas in the Eagle Nebula, about 5 light-years tall. Heavy young stars nearby boil them away. One study found that 70 Suns of gas leave in a million years, out of about 200, so that they would be gone in 3 million years. A later one by the same team looked only at the glowing edges of the tips and found 20 Suns. If that rate stayed the same, 200 Suns would last 10 million years; this is our own division. Here the first rate is used. The pillars sink evenly from the tips, which is our simplification, and the star is drawn closer than it is.",
    source: ["McLeod et al., 2015", arxiv("1504.03323"), "McLeod et al., 2016", "https://arxiv.org/abs/1608.00005"],
    bodies: body("eagle-star", "Star of the Eagle Nebula", "star", { mass: 40, life: 0.35 }).map((item) => ({ ...item, position: { x: 2.6, y: -2.3 } }))
  },
  {
    id: "tarantula", nebula: "tarantula", view: { x: 440, y: 320 },
    about: "A nebula of another galaxy: the Tarantula in the Large Magellanic Cloud, about 160,000 light-years away. It is the largest and brightest birthplace of stars in our group of galaxies. With a width of 650 light-years and a speed of 50 kilometers per second, a steady wind needs about 1.2 million years. The cluster R136 in the middle is 1.5 million years old by its stars. One star of 60 Suns stands for the cluster here; the real ones are heavier.",
    source: ["Webb captures a cosmic tarantula, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Webb/Webb_captures_a_cosmic_tarantula", "Crowther et al., 2016", "https://arxiv.org/abs/1603.04994"],
    bodies: body("r136", "Star of R136", "star", { mass: 60, life: 0.4 })
  }
].map((scene) => Object.freeze({ ...scene, hint: storyAt(scene.nebula, 0), note: NOTE, group: "sky" }));
