import { PALETTE, createObject } from "../objects/catalog.js";
import { addBody } from "./edit.js";
import { body, inRestFrame, orbit, periodDays } from "./real-systems.js";

// Scenes where something ends: explosions, mergers and meals.
const NOTE = "Normalized educational units only. An invented scene, not covered by the accepted baseline.";
const WAVES = "Newton's gravity plus energy loss to gravitational waves (Peters 1964). The last orbits are approximate: the real ones need Einstein's full theory. Waves from uneven orbits are also approximate.";
const KM_PER_AU = 149597870.7;
const arxiv = (id) => `https://arxiv.org/abs/${id}`;

const pick = (id) => PALETTE.find((item) => item.id === id).object;
const doomedSystem = [["rocky", 0.8, 0.4], ["gas", 1.25, 2.6], ["ice", 1.7, 4.6]].reduce(
  (bodies, [id, radius, angle]) => addBody(bodies, pick(id), { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }),
  addBody([], createObject("star", { mass: 12, life: 0.74 }), { x: 0, y: 0 }));

// Two compact objects "apart" scene units from each other, one unit being "km" kilometers.
// far: megaparsecs, as measured for the real event. measured: what the detectors read then.
// ripple: how fast drawn waves spread. pitch: how much the sound is raised to be heard on small speakers.
function merger({ km, apart, ripple, pitch, far, measured }, [a, massA, nameA], [b, massB, nameB]) {
  const au = km / KM_PER_AU;
  return {
    au, note: WAVES, waves: { km, ripple, pitch, far, measured }, view: { x: 1.1 * apart, y: 1.1 * apart },
    bodies: orbit(au, body("a", nameA, a, { mass: massA, temperature: 1e6 }), body("b", nameB, b, { mass: massB, temperature: 1e6 }), { days: periodDays(au, apart, massA + massB) })
  };
}

// Falls towards the center from "far" and would pass it at "near".
function falling(id, name, kind, values, { far, near, angle, center = 10 }) {
  const [item] = body(id, name, kind, values);
  const speed = Math.sqrt(2 * center * near / (far * (far + near)));
  return {
    ...item, position: { x: far * Math.cos(angle), y: far * Math.sin(angle) },
    velocity: { x: -speed * Math.sin(angle), y: speed * Math.cos(angle) }
  };
}

const EARTH = pick("rocky").mass;
const JUPITER = pick("gas").mass;

export const EVENTS = [
  {
    // "life" names the star whose life plays when the scene opens.
    id: "supernova",
    life: ["added-1"],
    view: { x: 3, y: 3 },
    hint: "A dying giant with three planets. Wait for it.",
    note: NOTE,
    about: "The star throws away most of its mass, so its gravity can no longer hold the planets. A real one was seen from Earth in the year 1054. Its wreck is the Crab Nebula, with a pulsar inside, photographed by the Webb telescope in 2023.",
    source: ["Crab Nebula by Webb, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Webb/Webb_sees_Crab_Nebula_in_new_light"],
    bodies: inRestFrame(doomedSystem)
  },
  {
    id: "feeding",
    tides: { radius: 0.36, inner: 0.13, sink: 0.012 },
    view: { x: 3, y: 2.6 },
    hint: "Everything that comes too close is torn apart. The glowing disc is drawn, not computed.",
    note: `${NOTE} The gas is a drawing, not a fluid simulation. With Beauty on, the glowing disc is drawn, not computed: its grains, their pace, colors, tilt and size are chosen for the eye. Only the bending of its light follows a published approximation.`,
    about: "Near a black hole its pull is much stronger on the near side of a star than on the far side, so the star is stretched into a stream. Part of the gas flies away. The rest spirals into a disc, heats up by friction and shines. NASA's TESS telescope watched this happen in 2019. Add bodies of your own, close or far.",
    source: ["NASA, 2019", "https://svs.gsfc.nasa.gov/13237/"],
    bodies: inRestFrame([
      ...body("hole", "Black hole", "black-hole", { mass: 10 }),
      // With a heavier star the kicked hole would bring the total energy close to zero, and the drift readout would mislead.
      falling("star", "Star", "star", { mass: 0.7, life: 0.4 }, { far: 3, near: 0.12, angle: 0.5 }),
      falling("gas", "Gas giant", "gas", { mass: JUPITER, temperature: 110 }, { far: 2, near: 0.12, angle: 2.6 }),
      falling("dwarf", "Red dwarf", "star", { mass: 0.2, life: 0.4 }, { far: 4.6, near: 0.22, angle: 4.3 }),
      falling("safe", "Safe planet", "rocky", { mass: EARTH, temperature: 288 }, { far: 1.7, near: 1.7, angle: 3.6 })
    ])
  },
  {
    id: "neutron-disc",
    tides: { radius: 0.42, inner: 0.09, sink: 0.05, donor: ["donor", "neutron"] },
    view: { x: 1.3, y: 1.1 },
    hint: "A neutron star steals gas from its neighbour.",
    note: `${NOTE} The gas is a drawing, not a fluid simulation, and the masses do not change.`,
    about: "Gas from the star cannot fall straight in: it circles first and forms a disc. Close to the neutron star the disc is so hot that it shines in X-rays. Such pairs are among the brightest X-ray sources in the sky.",
    source: ["X-ray binaries, OpenStax Astronomy", "https://openstax.org/books/astronomy/pages/23-5-the-evolution-of-binary-star-systems", "Sco X-1, Chandra X-ray Center", "https://chandra.harvard.edu/xray_sources/sco/sco.html"],
    bodies: orbit(1, body("neutron", "Neutron star", "neutron", { mass: 1.4, temperature: 1e6 }), body("donor", "Star", "star", { mass: 0.6, life: 0.4 }), { days: periodDays(1, 1.25, 2) })
  },
  {
    id: "merger",
    hint: "The last second of two black holes. Watch the waves speed up.",
    about: "The pair LIGO heard on 14 September 2015: 36 and 29 Suns become one hole of 62, and three Suns of mass leave as gravitational waves. Slowed about 30 times. The ripples are drawn: real ones are invisible and spread at the speed of light, so here they would not fit on the map. Try other masses, then press Restart. Slower waves, from pairs long before their end, are what LISA is built for: three spacecraft planned for launch in 2035.",
    source: ["LIGO and Virgo 2016", arxiv("1602.03837"), "LISA, ESA", "https://www.esa.int/Science_Exploration/Space_Science/LISA_factsheet"],
    ...merger({ km: 700, apart: 2, ripple: 3, pitch: 4, far: 410, measured: "Measured on 14 September 2015: chirp mass about 30 Suns by the tone heard on Earth, a little less at the pair itself because space expands, strongest wave 1.0 × 10⁻²¹, distance 410 Mpc (230 to 570)." }, ["black-hole", 36, "Hole A"], ["black-hole", 29, "Hole B"])
  },
  {
    id: "neutron-merger",
    hint: "Two neutron stars, 60 km apart, a twentieth of a second before the end.",
    about: "On 17 August 2017 waves from such a pair, 2.73 Suns together, reached Earth. About 1.7 seconds later came a flash of gamma rays, and then telescopes saw a glowing cloud. In it gold and other heavy elements were made. What was left probably became a black hole. How the 2.73 Suns were shared is not known exactly; 1.46 and 1.27 fit. Slowed about 700 times.",
    source: ["The discovery, LIGO and Virgo 2017", arxiv("1710.05832"), "How heavy each was, LIGO and Virgo 2019", arxiv("1805.11579"), "The gamma rays, 2017", "https://arxiv.org/abs/1710.05834", "Metzger, 2017, on gold", "https://arxiv.org/abs/1710.05931"],
    ...merger({ km: 86, apart: 0.694, ripple: 1, pitch: 1, far: 40, measured: "Measured on 17 August 2017: chirp mass 1.188 Suns at the pair itself, distance 40 Mpc (26 to 48)." }, ["neutron", 1.46, "Star A"], ["neutron", 1.27, "Star B"])
  },
  {
    id: "hole-and-star",
    hint: "A black hole swallows a neutron star.",
    about: "On 15 January 2020 detectors heard a hole of about 5.7 Suns swallow a neutron star of 1.5. No light was seen: the star was probably swallowed whole. It was one of the first two such pairs ever found.",
    source: ["LIGO, Virgo and KAGRA, 2021", "https://arxiv.org/abs/2106.15163"],
    ...merger({ km: 143, apart: 0.959, ripple: 1.4, pitch: 1, far: 300, measured: "Measured on 15 January 2020: chirp mass 2.42 Suns at the pair itself, distance 300 Mpc (200 to 450)." }, ["black-hole", 5.7, "Black hole"], ["neutron", 1.5, "Neutron star"])
  }
].map((scene) => Object.freeze({ ...scene, group: "events" }));
