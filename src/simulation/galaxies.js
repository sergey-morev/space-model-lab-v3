import { PALETTE } from "../objects/catalog.js";
import { GALAXIES } from "../objects/galaxies.js";
import { UNIT_AU } from "./discs.js";
import { line } from "./exhibits.js";
import { body, inRestFrame, pathAt } from "./real-systems.js";

// Galaxies: a separate world, because one unit of its maps is 50,000 light-years.
const NOTE = "One unit is 50,000 light-years. Centers pull, stars are weightless points (Toomre and Toomre 1972). Flat, without gas and dark matter. The slowing of merging galaxies is our own simple rule. Paths are chosen to show the shapes, not fitted to pictures.";
const TOOMRE = ["Toomre and Toomre, 1972", "https://ui.adsabs.harvard.edu/abs/1972ApJ...178..623T/abstract"];

const galaxy = (id, known, name = GALAXIES[known].name, values = {}) => body(id, name, "galaxy", { ...PALETTE.find((item) => item.id === known).object, ...values });

// Two galaxies on their way to a first meeting, already bound to each other: q is the closest distance their centers would reach without friction.
function approach([a], [b], { q, e = 0.9, from, angle = 2.4 }) {
  const { x, y, vx, vy } = pathAt(a.mass + b.mass, { q, e, from, angle });
  return inRestFrame([
    { ...a, position: { x: -x * b.mass / (a.mass + b.mass), y: -y * b.mass / (a.mass + b.mass) } },
    { ...b, position: { x: x * a.mass / (a.mass + b.mass), y: y * a.mass / (a.mass + b.mass) }, velocity: { x: vx, y: vy } }
  ]);
}

export const GALAXY_SCENES = [
  {
    id: "known-galaxies", still: true,
    hint: "Tap a galaxy to read about it. In the other tabs you can add them and let them meet.",
    note: "Galaxies side by side. Nothing moves here. The drawings show the type, not a real picture.",
    about: "Our own Galaxy, its neighbours and a few famous ones. The numbers are for the visible part. With dark matter a galaxy weighs several times more.",
    source: ["Messier catalog, NASA Hubble", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/"],
    bodies: line(Object.keys(GALAXIES).filter((id) => id !== "spiral-back").map((id) => [PALETTE.find((item) => item.id === id).object]))
  },
  {
    id: "andromeda-meets", view: { x: 4.4, y: 3.4 },
    hint: "Will it happen? The chance is about one in two.",
    about: "Andromeda comes closer at about 110 km/s. For years a collision seemed certain. A study of 2025 with data from Hubble and Gaia gives about 50% within the next 10 billion years: it depends on the sideways motion of Andromeda and on two smaller galaxies. This is the version in which they do meet. It starts shortly before the first pass, billions of years from now.",
    source: ["Sawala et al., 2025", "https://arxiv.org/abs/2408.00064"],
    bodies: approach(galaxy("milky-way", "milky-way"), galaxy("andromeda", "andromeda"), { q: 0.9, from: 4 })
  },
  {
    id: "antennae", view: { x: 4, y: 3.2 },
    hint: "Two equal spirals grow two long tails.",
    about: "The Antennae, NGC 4038 and 4039, are named for their two curved tails of stars. In 1972 Alar and Juri Toomre showed with a computer that gravity alone draws such tails. In space the two discs are tilted; here everything is flat, so only the idea is the same.",
    source: TOOMRE,
    bodies: approach(galaxy("ngc-4038", "spiral", "NGC 4038"), galaxy("ngc-4039", "spiral", "NGC 4039", { life: 0.99 }), { q: 0.8, from: 3.2 })
  },
  {
    id: "whirlpool-pass", view: { x: 3, y: 2.4 },
    hint: "A small galaxy passes a big one and wakes up its arms.",
    about: "Messier 51 has two clear arms and a small companion, NGC 5195, at the end of one of them. The companion probably passed through the outer disc some 500 million years ago. Watch a bridge form towards it and a tail on the far side. The mass of the companion, a third of the Whirlpool, is our choice.",
    source: ["Whirlpool Galaxy, Wikipedia", "https://en.wikipedia.org/wiki/Whirlpool_Galaxy"],
    bodies: approach(galaxy("m51", "whirlpool"), galaxy("ngc-5195", "elliptical", "NGC 5195", { mass: 4e10, radius: PALETTE.find((item) => item.id === "magellanic").object.radius }), { q: 0.85, from: 2.6 })
  },
  {
    id: "two-turns", view: { x: 4, y: 3.2 },
    hint: "Equal galaxies, opposite turns. Which one grows a tail?",
    about: "Both galaxies are the same, but one turns along with the flyby and the other against it. Stars that move along with the passing galaxy feel its pull for a long time and are thrown into a tail. Stars that move against it are pulled back and forth, and little is left of it.",
    source: TOOMRE,
    bodies: approach(galaxy("along", "spiral", "Turns along"), galaxy("against", "spiral-back", "Turns against", { life: 0.99 }), { q: 1.1, from: 3.4 })
  },
  {
    id: "galaxy-lab", adding: true, view: { x: 3, y: 2.4 },
    hint: "Your own collision: tap to place a galaxy, drag to throw it.",
    about: "Choose a galaxy next to Add body. The first one stays, the next ones start on an orbit around it, unless you throw them.",
    source: TOOMRE, bodies: []
  }
].map((scene) => Object.freeze({ note: NOTE, au: scene.still ? undefined : UNIT_AU, galaxies: true, ...scene, group: "galaxies" }));
