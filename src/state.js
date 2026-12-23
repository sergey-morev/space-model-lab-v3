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
      waves: null,
      tides: null,
      still: false,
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
      newObject: null,
      sceneGroup: "play",
      hint: "",
      speed: APP_CONFIG.simulation.defaultSpeed
    }
  };
}
