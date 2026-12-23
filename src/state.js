import { APP_CONFIG } from "./config.js";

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
      daysPerUnit: null,
      pace: 1, // how fast the clock runs; below 1 around giants, see pace.js
      heavy: 0, // mass the clock always counts with
      calm: 50, // mass up to which the clock runs as always
      nearTides: null, // distances at which bodies are torn apart; null where the rule does not apply
      waves: null,
      tides: null,
      galaxies: false, // whether this is a map of galaxies
      merging: false, // whether they merge
      discs: null, // their stars, see discs.js
      clusters: false, // whether this is a map of a cluster of galaxies
      cluster: null, // its gas and small galaxies, see clusters.js
      bending: true, // whether stars of the backdrop bend around black holes
      lens: null, // a far sky seen through the masses on the map, see lens.js
      crowded: null, // number and reach of faint stars around the giant black hole
      crowd: null, // these stars, see crowd.js
      names: null, // ids of the bodies with a name on the map; null means all
      solver: "newton", // how gravity is computed, see physics/solvers
      solvable: true, // whether this map lets one choose
      many: 1, // how many times the usual number of asteroids; 0 for none
      moony: false, // whether moons may be drawn on this map
      moonClock: 0, // days the moons have moved
      sizable: false, // whether sizes can be drawn in proportion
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
      selectedBodyId: null,
      adding: false,
      following: false,
      zone: false, // whether the habitable zone is drawn
      moons: "large", // off, large or all
      sizes: false, // whether sizes are in proportion
      newObject: null,
      sceneGroup: "play",
      hint: "",
      speed: APP_CONFIG.simulation.defaultSpeed
    }
  };
}
