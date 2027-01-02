// Opens a scene or a shared link, and moves a nebula through its years.
import { FIRST_LOOK } from "../state.js";
import { yardstickOf } from "../render/proportions.js";
import { compareHint } from "../simulation/compare.js";
import { dressAll } from "../simulation/edit.js";
import { NEBULAE, ageCenter, storyAt } from "../simulation/nebulae.js";
import { rulesOf, speedOf } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { showSources } from "../ui/source-links.js";
import { readStart, writeStart } from "./shared-start.js";

function showAbout({ about = "", source = null } = {}) {
  document.getElementById("scene-about").hidden = !about;
  document.getElementById("scene-about-text").textContent = about;
  document.getElementById("scene-source").hidden = !source;
  if (source) showSources(document.getElementById("scene-source"), source);
}

export function createOpening(state, { world, view, lives, reducedMotion }) {
  let origin = null; // the scene the bodies on the map came from, also after edits and links
  let told = null; // the scene the text beside the map is about; null after a link

  // Some scenes open with a star life already playing.
  const playSceneLife = (scene) => lives.start(reducedMotion ? null : scene.life);

  // Moves a nebula to a year: its story, and the age of the pulsar inside.
  function setNebulaYears(years) {
    const { simulation } = state;
    const { end, yearsPerUnit } = NEBULAE[simulation.nebula];
    simulation.time = Math.max(0, Math.min(end, years)) / yearsPerUnit;
    simulation.bodies = ageCenter(simulation.bodies, simulation.time * yearsPerUnit);
    state.ui.hint = storyAt(simulation.nebula, simulation.time * yearsPerUnit);
  }

  // Shows a nebula as it is today and holds it there. The next map, or a new start, runs again.
  function showToday() {
    setNebulaYears(NEBULAE[state.simulation.nebula].today);
    state.ui.held ||= !state.ui.paused;
    state.ui.paused = true;
  }

  function runAgain() {
    if (state.ui.held) state.ui.paused = false;
    state.ui.held = false;
  }

  function loadScene(id) {
    runAgain();
    const scene = getScene(id);
    const rules = rulesOf(scene);
    const same = state.simulation.presetId === scene.id; // a new start of the same map keeps its true sizes
    origin = scene.id;
    told = scene;
    Object.assign(state.simulation, { presetId: scene.id, note: scene.note, edited: false, ...rules, solver: scene.solver ?? state.ui.solver ?? rules.solver });
    showAbout(told);
    world.select(null);
    state.ui.adding = Boolean(scene.adding);
    state.ui.zone = Boolean(scene.zone);
    state.ui.rhythm = false;
    state.ui.along = 0;
    Object.assign(state.ui, FIRST_LOOK);
    state.ui.real = state.ui.real && same;
    state.ui.sizes = Boolean(scene.sizes);
    state.ui.hint = scene.hint;
    state.simulation.yardstick = yardstickOf(dressAll(scene.bodies));
    world.begin(scene.bodies, Boolean(scene.twin));
    playSceneLife(scene);
    if (scene.lineup) world.select(scene.lineup[0]);
    if (scene.rays || scene.look) world.select(scene.bodies[0].id);
    if (scene.nebula) {
      world.select(scene.bodies[0].id);
      if (reducedMotion) setNebulaYears(NEBULAE[scene.nebula].today);
    }
    view.fit(scene.view);
  }

  // Opens the start in the address. Returns false if there is none, or a broken one.
  // kept: a way of computing and a number of asteroids chosen after the link was opened.
  function loadLink(kept = {}) {
    const start = readStart(location.hash);
    if (!start) {
      if (location.hash) state.ui.hint = "This link cannot be opened. The map shows another start.";
      return false;
    }
    runAgain();
    const { scene, bodies, twin, sizes, zone, old, clockBefore } = start;
    const rules = rulesOf(scene);
    const { solver = scene?.solver ?? state.ui.solver ?? rules.solver, many = state.simulation.many } = { ...start, ...kept };
    origin = scene?.id ?? null;
    Object.assign(state.simulation, { presetId: "shared-link", note: scene?.note ?? "Opened from a shared link.", edited: true, ...rules, solver, many });
    told = null;
    showAbout();
    world.select(null);
    lives.stop();
    Object.assign(state.ui, { adding: !bodies.length, zone, rhythm: false, real: false, sizes, speed: speedOf(scene) });
    state.ui.hint = old ? "Opened from an older link, which does not say how gravity was computed."
      : bodies.length ? "Opened from a link. Drag any body to a new place." : "Opened from a link: an empty map. Tap it to place a body.";
    state.simulation.yardstick = yardstickOf(dressAll(scene?.bodies ?? bodies)); // a link looks as the map it was copied from
    world.begin(bodies, twin, { clockBefore });
    if (state.simulation.twinLaw) state.ui.hint = compareHint(state.simulation);
    view.fit();
    return true;
  }

  return {
    loadScene, playSceneLife, setNebulaYears, showToday, runAgain,

    openScene(id) {
      // Drop a shared start from the address, so a reload does not bring it back.
      if (location.hash) history.replaceState(null, "", location.pathname);
      loadScene(id);
      state.ui.speed = speedOf(getScene(id));
    },

    loadLink,

    // For a visit elsewhere: where the bodies came from, the text and the address, and later the same again.
    leave: () => ({ origin, told, hash: location.hash }),
    comeBack(left) {
      ({ origin, told } = left);
      showAbout(told ?? undefined);
      if (location.hash !== left.hash) history.replaceState(null, "", left.hash || location.pathname);
    },

    // The first thing on the map: the start in the address, or this scene if there is none.
    openFirst(id) {
      if (loadLink()) return;
      const { hint } = state.ui;
      loadScene(id);
      if (location.hash) state.ui.hint = hint;
    },

    // Puts the present start into the address and offers it for copying.
    async share() {
      const { many, solver } = state.simulation;
      const { sizes, zone } = state.ui;
      const hash = writeStart(origin, { solver, many, sizes, zone }, world.start());
      if (!hash) {
        state.ui.hint = "No link was copied: something here is too far away, too fast or too heavy for a link.";
        return;
      }
      const url = new URL(location.href);
      url.search = "";
      url.hash = hash;
      history.replaceState(null, "", url);
      try {
        await navigator.clipboard.writeText(url.href);
        state.ui.hint = "Link copied. It opens this start, not the current moment.";
      } catch {
        state.ui.hint = "Copy the link from the address bar. It opens this start.";
      }
    }
  };
}
