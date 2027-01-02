import { APP_CONFIG } from "./config.js";

// How the scenes with one black hole start, and start again.
export const FIRST_LOOK = Object.freeze({
  aim: 5, // of the ray of light, in radii of the horizon
  manyRays: false, // whether many rays are drawn beside it
  tilt: 80, // of the disc, in degrees; 0 is seen straight from above
  holeNames: false,
  straight: false // whether light is drawn as if the hole did not bend it
});

export function createAppState() {
  return {
    simulation: {
      bodies: [],
      time: 0,
      stepCount: 0,
      status: APP_CONFIG.scaffoldStatus,
      presetId: null,
      edited: false,
      twin: null,
      twinLaw: null, // the law of gravity the second map follows, where two laws are compared, see compare.js
      twinTurning: null, // how far the orbit of the copy has turned
      lawBefore: null, // the way to compute gravity that comes back when the comparison ends
      compared: null, // what a visitor should know about Einstein beside Newton here; null where no orbit shows it
      apart: null, // how far bodies computed the simple way are from their places, see apart.js
      daysPerUnit: null,
      pace: 1, // how fast the clock runs; below 1 around giants, see pace.js
      heavy: 0, // mass the clock always counts with
      calm: 50, // mass up to which the clock runs as always
      rays: false, // whether this is a hole from the side with light passing it, see light-path.js
      lineup: null, // the order of things in one row and one scale, see lineup.js
      nearTides: null, // distances at which bodies are torn apart; null where the rule does not apply
      waves: null,
      tides: null,
      galaxies: false, // whether this is a map of galaxies
      merging: false, // whether they merge
      discs: null, // their stars, see discs.js
      clusters: false, // whether this is a map of a cluster of galaxies
      through: false, // whether galaxies pass through each other from above, see through.js
      cluster: null, // its gas and small galaxies, see clusters.js
      bending: true, // whether stars of the backdrop bend around black holes
      lens: null, // a far sky seen through the masses on the map, see lens.js
      crowded: null, // faint stars around the giant black hole: number and reach, or strings of them
      crowd: null, // these stars, see crowd.js
      names: null, // ids of the bodies with a name on the map; null means all
      solver: "newton", // how gravity is computed, see physics/solvers
      solvable: true, // whether this map lets one choose
      lightSpeed: null, // in units of the map; null where Einstein's correction has no meaning
      flat: null, // planets whose flattening counts here, see flattening.js
      sun: null, // the orbit of a Sun outside the map that pulls on it, see far-sun.js
      clockBefore: 0, // how long it had been on its way, and planets had been turning, when the clock of the map was at zero
      outsideWork: 0, // energy it, or a turning planet that is not round, has brought in since the drift is measured
      sea: false, // whether the tide of the sea is shown, see ocean-tides.js
      turns: false, // whether bodies turn by the clock of the map, as in the world of a planet
      watch: null, // id of the body whose orbit is measured when none is selected
      turning: null, // how far that orbit has turned, see turning.js
      measurable: false, // whether distances and times can be measured in AU and days
      au: null, // astronomical units per unit of the map; null where it has no true scale
      measure: null, // what the Measure panel has seen so far, see measure.js
      trail: null, // how many points a trail keeps, where a scene wants more
      many: 1, // how many times the usual number of asteroids; 0 for none
      moony: false, // whether moons may be drawn on this map
      moonClocks: null, // days the moons have moved, for each planet
      sizable: false, // whether sizes can be drawn in proportion
      yardstick: 1, // radius all sizes are compared with then, in radii of the Sun; set when a scene opens
      still: false,
      nebula: null, // name of the nebula drawn behind, see nebulae.js
      lightAu: null, // astronomical units per length unit for starlight; null where no light falls
      rules: null, // id of the scene whose special rules apply, kept in shared links
      note: "Educational normalized Newtonian N-body sandbox."
    },
    diagnostics: {
      reference: null,
      current: null,
      comparison: null,
      twinSeparation: null
    },
    camera: {
      center: { x: 0, y: 0 },
      zoom: 180
    },
    ui: {
      paused: true,
      held: false, // whether the button Today of a nebula stopped the clock, and not the visitor
      along: 0, // the place in a row of things in one scale
      ...FIRST_LOOK,
      selectedBodyId: null,
      adding: false,
      following: false,
      speedTest: false, // whether the map shows how fast the page runs
      measuring: false, // whether the Measure panel is open
      zone: false, // whether the habitable zone is drawn
      solver: null, // the way to compute gravity the user has chosen, or null: each map opens with its own, see rules.js
      moons: "large", // off, large or all
      beauty: true, // whether the graphics card draws what can glow
      simple: false, // whether it does so with less detail and fewer pixels, for a slow device
      real: false, // whether sizes and distances around a planet are drawn in one scale
      rhythm: false, // whether the place in the rings that keeps time with Mimas is marked
      sizes: false, // whether sizes are in proportion
      newObject: null,
      hint: "",
      speed: APP_CONFIG.simulation.defaultSpeed
    }
  };
}
