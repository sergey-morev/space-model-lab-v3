import { PALETTE, createObject } from "../objects/catalog.js";
import { BLACK_HOLES } from "../objects/black-holes.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { STARS } from "../objects/stars.js";
import { setObject } from "./edit.js";
import { ORBITS } from "./lineup.js";
import { arrange } from "./still.js";

// Objects side by side. Names follow the object, so a star that ages is renamed as it changes.
const pick = (id) => PALETTE.find((item) => item.id === id).object;
const star = (mass, life) => createObject("star", { mass, life });

export const line = (objects) => arrange(objects.map(([object, caption], i) => setObject([{
  id: `show-${i + 1}`, name: "", caption, role: "exhibit", position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }
}], `show-${i + 1}`, object)[0]), { width: 1.6, height: 1 }).bodies;

const NOTE = "Objects side by side. Nothing pulls here. Sizes are compressed: real ones differ a billion times. With Beauty on, bodies turn: who is faster follows measured times, but the pace is compressed too.";

// A row in one scale. order: ids of objects, and names of orbits, which are no bodies.
function row(order) {
  const objects = order.filter((id) => !(id in ORBITS));
  return { lineup: order.map((id) => (id in ORBITS ? id : `show-${objects.indexOf(id) + 1}`)), bodies: line(objects.map((id) => [pick(id)])) };
}

export const EXHIBITS = [
  {
    id: "all-objects", still: true, note: NOTE,
    hint: "Tap any object to read about it and move its sliders.",
    bodies: line([
      [pick("comet")], [pick("asteroid")], [pick("rocky")], [pick("ice")], [pick("gas")], [pick("brown")],
      [pick("cloud")], [star(1, 0.16)], [pick("red-dwarf")], [pick("sun")], [pick("blue-star")],
      [star(1.5, 0.82)], [star(15, 0.83)], [star(40, 0.8)], [star(1, 0.89)], [star(12, 0.875)],
      [pick("white-dwarf")], [pick("neutron")], [pick("pulsar")], [pick("magnetar")], [pick("black-hole")],
      [pick("supermassive")], [pick("quasar")]
    ])
  },
  {
    id: "solar-objects", still: true, note: NOTE,
    hint: "The Sun and what circles it. Add them to any map with Add body.",
    about: "Our own system, with real masses and radii. Real distances between them are left out here: see Solar System in Planets.",
    source: ["Planetary fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    bodies: line(Object.keys(SOLAR_SYSTEM).map((id) => [pick(id)]))
  },
  {
    id: "endings", still: true, note: NOTE, life: ["show-1", "show-2", "show-3"],
    hint: "Three stars, three endings. The mass at birth decides.",
    about: "A star like the Sun swells, sheds its outer layers and leaves a white dwarf. From about 8 Suns a star explodes and leaves a neutron star. The heaviest, here from 20 Suns, leave a black hole. The real borders are blurred: they also depend on what the star is made of and how much gas it blows away. Lives are shown at equal length; the heavy star really lives thousands of times shorter.",
    source: ["Sukhbold et al., 2016", "https://arxiv.org/abs/1510.04643", "Smartt et al., 2009", "https://arxiv.org/abs/0809.0403", "White dwarfs, OpenStax Astronomy", "https://openstax.org/books/astronomy/pages/23-1-the-death-of-low-mass-stars"],
    bodies: line([[star(1, 0), "born with 1 Sun"], [star(12, 0), "born with 12 Suns"], [star(40, 0), "born with 40 Suns"]])
  },
  {
    id: "hole-sizes", still: true, note: "Objects in one row and one scale. Nothing pulls here.",
    hint: "One scale for all. Press Next larger, or move the slider.",
    about: "Every width here is true, from a hole that would fit between two cities to one far wider than the orbit of Neptune. The Moon, the Earth, the Sun and two orbits stand between them as a measure. What you see of a hole is its horizon, the border from which nothing returns, for a hole that does not spin: 5.9 km for each Sun of mass. The card gives half of the width, from the middle to the horizon. A spinning hole has a horizon of smaller area, at most by half, and it is no longer round like a ball, so one width cannot describe it. Real holes should spin, but these are drawn as if they did not. The shadow a telescope sees is about 2.6 times wider than this. The masses, and so the widths, are known to a few percent for some and only roughly for others: tap a hole to read how it was weighed.",
    source: ["The shadow and the horizon, Event Horizon Telescope, 2019", "https://arxiv.org/abs/1906.11238", "Holes that spin, Visser, 2007", "https://arxiv.org/abs/0706.0622", "Planetary fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    ...row([...Object.keys(BLACK_HOLES).slice(0, 3), "moon", "earth", "omega-centauri", "the-sun", "sagittarius-a", "earth-orbit", "andromeda-hole", "3c-273", "neptune-orbit", "m87-hole", "holm-15a", "ton-618"])
  },
  {
    id: "star-sizes", still: true, note: "Objects in one row and one scale. Nothing pulls here.",
    hint: "One scale for all. Press Next larger, or move the slider.",
    about: "Every width here is true to its source, from the Earth to stars that would reach beyond the orbit of Jupiter if they stood in the place of the Sun. The two orbits stand between them as a measure. The sizes of the stars are published; only that of UY Scuti is our calculation from published values. Not all are equally sure: those up to Polaris are known to a few percent, except Proxima Centauri, where two measurements disagree, and those of the giants after it to about a tenth or worse, because their distances are uncertain and their edges are soft. So neighbors among the largest may really stand in another order. UY Scuti, first in many lists, stands before the orbit of Jupiter: its newest distance, from the end of 2026, is much shorter than the one in those lists. Nobody knows which star is the largest. Move the mass or the age of a star, and it becomes one of our model, and the row makes room. Tap a star to read about it, and see How big stars are in the field guide.",
    source: ["Sizes and temperatures of red supergiants, Levesque et al., 2005", "https://arxiv.org/abs/astro-ph/0504337", "UY Scuti, Arroyo-Torres et al., 2013", "https://arxiv.org/abs/1305.6179", "Its distance, Gaia Data Release 4, 2026", "https://arxiv.org/abs/2612.06191", "Planetary fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"],
    ...row(["earth", "jupiter", "proxima-centauri", "alpha-centauri-b", "the-sun", ...Object.keys(STARS).slice(2, 10), "earth-orbit", "antares", "betelgeuse", "uy-scuti", "jupiter-orbit", "vy-canis-majoris"])
  },
  {
    id: "light-ray", still: true, rays: true, note: "Light bends by Einstein's exact law for a hole that does not spin. Nothing else moves here.",
    hint: "The black disc reaches to 1. How far does the dark spot you would see reach? Move the slider until the light is just caught.",
    about: "A black hole from the side. Light comes from the left. The slider sets its aim: how far beside the middle it would pass if nothing bent it. Everything is counted in the size of the horizon, the edge of the black disc: at aim 1 the light flies straight at that edge. So the picture is the same for a hole of any mass. Light flies the same way back, so where a ray is caught no light can come from, and you would see a dark spot. It is wider than the hole itself. The simple formula beside it holds for light that passes far away, as at the edge of the Sun, where light turns by 1.75 arcseconds. Close to a hole it says far too little. On the dashed circle light can go around, but the slightest push sends it in or out. Maps with a lens still use the simple formula: there light passes far enough away. The path is computed. No gas is drawn. With Many rays, orange ones fall into the hole and blue ones get past it; the colors are only a mark.",
    source: ["The shadow, Perlick and Tsupko, 2022", "https://arxiv.org/abs/2105.07101", "How far light turns, Iyer and Petters, 2007", "https://arxiv.org/abs/gr-qc/0611086"],
    bodies: line([[pick("supermassive")]]).map((body) => ({ ...body, position: { x: 0, y: 0 } }))
  },
  {
    id: "hole-look", still: true, look: true, note: "Light bends by Einstein's exact law for a hole that does not spin. The picture stands still, because the gas is equally bright all around.",
    hint: "A flat disc of gas circles the hole. Why does it seem to stand up behind it? Guess, then press Straight light.",
    about: "A black hole with a thin, flat disc of hot gas, as a traveler far away would see it. The arch over the hole is the far side of the disc: its light is bent over the hole on its way to us. Under the hole you see the far side once more, from below, by light that went around. The hair-thin ring has gone around once more. The gas on the left comes toward us, and that makes it brighter; on the right it moves away. Closer than 3 radii of the horizon no gas can keep circling, so the disc has a hole of its own, and the dark spot in the middle is not exactly the shadow. Press Names to see what is what. Computed: the paths of light, how bright the gas is at each distance, and how motion and gravity change that. Chosen: where the disc ends outside, and the colors, as if the brightest gas were 4,500 K hot; around a hole of a few Suns it would shine in X-rays. Left out: stars behind it, and spin. Real holes probably spin, and that would shift the picture. Everything is counted in the size of the horizon, so mass changes nothing here.",
    source: ["An early computed picture, Luminet, 1979", "https://articles.adsabs.harvard.edu/pdf/1979A%26A....75..228L", "How bright the disc is, Page and Thorne, 1974", "https://articles.adsabs.harvard.edu/pdf/1974ApJ...191..499P", "Rings and shadow, Gralla, Holz and Wald, 2019", "https://arxiv.org/abs/1906.00873"],
    bodies: line([[pick("supermassive")]]).map((body) => ({ ...body, position: { x: 0, y: 0 } }))
  }
].map((scene) => Object.freeze({ ...scene, group: "show" }));
