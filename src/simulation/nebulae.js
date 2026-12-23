import { AGING, settledLife, yearsAt } from "../objects/aging.js";
import { createObject } from "../objects/catalog.js";
import { setObject } from "./edit.js";
import { body } from "./real-systems.js";

// Nebulae: clouds that stars throw off, growing with the years. One world unit is one light-year.
// Gravity plays no part here: the cloud is drawn, and its size follows from published speeds and ages.
// Years are counted as seen from Earth, when the light arrives.
const NOW = 2026;
const LIGHT_KM_S = 299792.458;
const NOTE = "One unit is one light-year. The cloud is a drawing: its size and speed follow published values, its threads are invented.";
const arxiv = (id) => `https://arxiv.org/abs/${id}`;

// Threads of the Crab, traced back at today's speed, meet in about 1140 instead of 1054: they were pushed
// faster on the way. A size growing as years^power has that property for this power.
const CRAB_AGE = NOW - 1054;
const CRAB_POWER = CRAB_AGE / (NOW - 1140);
const RING_AGE = 6000;
const RING_KM_S = 30;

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
  }
});

export const speedKmS = (kind, years) => (NEBULAE[kind].radius(years + 0.5) - NEBULAE[kind].radius(Math.max(0, years - 0.5))) * LIGHT_KM_S;
export const storyAt = (kind, years) => NEBULAE[kind].story.filter(([from]) => years >= from).pop()[1];

// The dead star in the middle is as old as its cloud: one slider moves both.
export function ageCenter(bodies, years) {
  const [center] = bodies;
  const { kind } = center.object;
  return setObject(bodies, center.id, createObject(kind, { ...center.object, temperature: undefined, life: Math.max(0, settledLife(AGING[kind].years, Math.max(1, years))) }));
}
export const yearsOf = (object, life) => yearsAt(AGING[object.kind].years, life);

export const NEBULA_SCENES = [
  {
    id: "crab", nebula: "crab", view: { x: 7, y: 5 },
    about: "The wreck of a star that exploded in 1054, about 6,500 light-years away and about 11 light-years long now. Its gas flies apart at well over a thousand kilometers per second. In the middle is a pulsar, and its wind has pushed the threads faster than the explosion alone would.",
    source: ["Martin et al., 2025", arxiv("2502.19632")],
    bodies: body("pulsar", "Crab pulsar", "pulsar", { mass: 1.4, life: 0 })
  },
  {
    id: "ring", nebula: "ring", view: { x: 1.15, y: 0.8 },
    about: "What a star like the Sun may leave: a glowing shell and a small hot core. The gas moves at only 20 to 30 kilometers per second, fifty times slower than in the Crab. From speed and size its age is estimated at about 6,000 years. Estimates of its distance and size differ. The core is hotter than 100,000 K. It weighs 0.6 Suns here, which is typical, not measured.",
    source: ["Molecular envelope of the Ring, 2025", arxiv("2501.12223")],
    bodies: body("core", "White dwarf", "white-dwarf", { mass: 0.6, life: 0 })
  }
].map((scene) => Object.freeze({ ...scene, hint: storyAt(scene.nebula, 0), note: NOTE, group: "sky" }));
