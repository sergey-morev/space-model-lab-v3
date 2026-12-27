// Worlds of single planets, entered from a large map. While a visitor is inside, the large map is put aside whole:
// nothing touches it and it costs no work, so it goes on exactly where it was left. Nothing done inside acts on it.
// A world is a scene of its own. Another planet needs one more line here.
const WORLDS = Object.freeze({
  earth: { scene: "earth-moon", enter: "Visit the Earth and the Moon", hint: "Drag the Moon closer: the sea rises, drawn far too high here. The large map waits; the yellow arrow points to the Sun." },
  mars: { scene: "mars-moons", enter: "Visit Mars and its moons", hint: "Mars and its two small moons. The large map waits, and nothing here acts on it. Phobos goes around more than three times a day." },
  jupiter: { scene: "jupiter-moons", enter: "Visit Jupiter and its moons", hint: "Jupiter's own world. The large map waits, and nothing here acts on it. Select a moon, then drag it inside the dashed circle: it is torn apart." },
  saturn: { scene: "saturn-moons", enter: "Visit Saturn and its moons", hint: "Saturn's own world, with six of its moons. The large map waits, and nothing here acts on it. Drag a moon close to Saturn: it is torn apart." },
  uranus: { scene: "uranus-moons", enter: "Visit Uranus and its moons", hint: "Everything goes clockwise here, and that is real: Uranus lies on its side. The large map waits, and nothing here acts on it." },
  neptune: { scene: "neptune-moons", enter: "Visit Neptune and its moons", hint: "Triton goes against little Proteus and against Neptune itself, and that is real. The large map waits, and nothing here acts on it." },
  pluto: { scene: "pluto-moons", enter: "Visit Pluto and Charon", hint: "Pluto and Charon circle the cross between them, and four small moons circle both. The large map waits, and nothing here acts on it." }
});
// What belongs to the map a visitor leaves. Beauty, moons and the object chosen for adding stay as they are now.
const OF_THE_MAP = ["selectedBodyId", "following", "adding", "picked", "zone", "rhythm", "sizes", "sceneGroup", "speed", "paused", "solver", "measuring"];
const SPEED = 10; // Io goes around in about ten seconds, our Moon in about 25; at 1 the moons would seem to stand still
const CLOSE = 0.5; // the way to the heaviest body is longer than this part of the map

export function createPlanetWorlds(state, { world, view, opening, lives, passing, news, renderer }) {
  let waiting = null; // the large map, while a visitor is inside

  const isClose = (body) => {
    const heaviest = state.simulation.bodies.reduce((most, other) => (other.mass > most.mass ? other : most));
    const { width, height } = view.size();
    const away = Math.hypot(body.position.x - heaviest.position.x, body.position.y - heaviest.position.y);
    // Pluto is that far away on the whole Solar System too, so the view must also be nearer to the planet than to the Sun.
    const { center } = state.camera;
    const off = ({ position }) => Math.hypot(position.x - center.x, position.y - center.y);
    return heaviest === body || (away * state.camera.zoom > CLOSE * Math.min(width, height) && off(body) < off(heaviest));
  };

  // The planet whose world can be entered now: on view, and selected or seen from close by.
  function offered() {
    const { bodies, moony, au } = state.simulation;
    if (waiting || !moony || !au) return null;
    const near = bodies.filter((body) => Object.hasOwn(WORLDS, body.object?.named ?? "") && view.sees(body.position)
      && (body.id === state.ui.selectedBodyId || isClose(body)));
    const { center } = state.camera;
    const away = ({ id, position }) => (id === state.ui.selectedBodyId ? -1 : Math.hypot(position.x - center.x, position.y - center.y));
    return near.length ? WORLDS[near.sort((a, b) => away(a) - away(b))[0].object.named] : null;
  }

  // Opening any other scene or a link is a way out too, and then there is no way back.
  function forgetIfLeft() {
    if (waiting && state.simulation.presetId !== waiting.inside) waiting = null;
  }

  return {
    enter() {
      forgetIfLeft();
      const planet = offered();
      if (!planet) return;
      waiting = {
        inside: planet.scene,
        simulation: state.simulation, diagnostics: state.diagnostics,
        ui: Object.fromEntries(OF_THE_MAP.map((key) => [key, state.ui[key]])),
        world: world.leave(), view: view.leave(), opening: opening.leave(), lives: lives.leave(),
        trails: renderer.leaveTrails()
      };
      state.simulation = { ...state.simulation };
      state.diagnostics = { ...state.diagnostics };
      passing.judgeAnew();
      opening.openScene(planet.scene);
      Object.assign(state.ui, { speed: SPEED, hint: planet.hint });
    },

    back() {
      forgetIfLeft();
      if (!waiting) return;
      const left = waiting;
      waiting = null;
      Object.assign(state, { simulation: left.simulation, diagnostics: left.diagnostics });
      Object.assign(state.ui, left.ui);
      world.comeBack(left.world);
      opening.comeBack(left.opening);
      lives.start(left.lives);
      renderer.trailsBack(left.trails);
      view.comeBack(left.view);
      news.forgetShower();
      passing.judgeAnew();
      passing.rest();
      state.ui.hint = "The large map goes on from where you left it.";
    },

    // For the page: what to offer, and how many days have passed inside.
    look() {
      forgetIfLeft();
      const { time, daysPerUnit } = state.simulation;
      return { enter: offered()?.enter ?? null, days: waiting ? time * daysPerUnit : null };
    }
  };
}
