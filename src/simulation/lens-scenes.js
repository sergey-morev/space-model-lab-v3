import { body, inRestFrame, orbit, periodDays } from "./real-systems.js";

// Black holes in front of something far away. The sky behind is a painting, seen through the lens of lens.js.
const NOTE = "Bodies move by Newton's gravity. Light from the picture behind is bent by Einstein's formula for weak bending. Bodies on the map are at the distance of the lens and are not bent. Black holes are drawn much too large.";
const arxiv = (id) => `https://arxiv.org/abs/${id}`;
const KM_S = 29.7847; // speed of the Earth: of a circular orbit at 1 AU around one Sun

const moving = ([item], au, km, x, y) => [{ ...item, position: { x, y }, velocity: { x: km / KM_S * Math.sqrt(au), y: 0 } }];

// Far away one unit is a thousand light-years.
const FAR_AU = 63241077;
const BILLION_LIGHT_YEARS = 306601394; // in parsecs
const far = { au: FAR_AU, calm: 1, heavy: 1e10, lens: { near: BILLION_LIGHT_YEARS, far: 2 * BILLION_LIGHT_YEARS, sky: "galaxy" }, view: { x: 4.4, y: 3.5 } };
const giant = (id, name, mass) => body(id, name, "supermassive", { mass });

const LONE_AU = 5;

export const LENS_SCENES = [
  {
    id: "einstein-ring", ...far,
    hint: "Drag the black hole across the galaxy. Right in front of its center the light closes into a ring.",
    about: "The galaxy is twice as far away as the black hole. Its light passes the hole on all sides and is bent towards us, so we see it stretched into arcs, or twice, or as a ring. Make the hole heavier and the ring grows. The pair is invented: a hole of ten billion Suns, a billion light-years away. Real rings on this scale are made by whole galaxies, like the one that the Euclid telescope found around NGC 6505.",
    source: ["Euclid discovers an Einstein ring, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Euclid/Euclid_discovers_a_stunning_Einstein_ring"],
    bodies: moving(giant("hole", "Black hole", 1e10), FAR_AU, 40, -2.2, 0.35)
  },
  {
    id: "lone-hole", au: LONE_AU, calm: 0.12, heavy: 7.15, view: { x: 5.6, y: 3.6 },
    lens: { near: 1520, far: 7100, sky: "star" },
    hint: "A black hole nobody can see passes in front of a star. Watch the star light up.",
    about: "In 2011 a star toward the center of our Galaxy slowly became much brighter and faded again. Nothing was seen in front of it. Hubble followed the star for years and found that its place on the sky had shifted too. The lens is a black hole of about 7 Suns, 5,000 light-years away, alone in space: the first of its kind. Mass, distances and speed are the published ones. How closely the hole passes is our choice, and with it how bright the star gets. The star is drawn far too large, and its two pictures are too close together for any telescope.",
    source: ["Sahu et al., 2025", arxiv("2503.07820")],
    bodies: moving(body("hole", "Lone black hole", "black-hole", { mass: 7.15, life: 1 }), LONE_AU, 51.1, -4.6, 0.17)
  },
  {
    id: "two-lenses", ...far,
    hint: "Two black holes circle each other in front of a galaxy.",
    about: "Two masses make a lens far more complicated than one: arcs break, join and double. No simple formula gives the pictures, so the page follows the light for every point of the map. Astronomers use such patterns to find planets, which bend light a little beside their star. This pair is invented.",
    source: ["Finding planets via microlensing", arxiv("2407.06689")],
    bodies: inRestFrame(orbit(FAR_AU, giant("a", "Hole A", 1e10), giant("b", "Hole B", 5e9), { days: periodDays(FAR_AU, 2.4, 1.5e10), angle: 0.5 }))
  }
].map((scene) => Object.freeze({ note: NOTE, ...scene, group: "light" }));
