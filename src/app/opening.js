// Opens a scene or a shared link, and moves a nebula through its years.
import { yardstickOf } from "../render/proportions.js";
import { decodeBodies, dressAll, encodeBodies } from "../simulation/edit.js";
import { NEBULAE, ageCenter, storyAt } from "../simulation/nebulae.js";
import { fits, rulesOf, speedOf } from "../simulation/rules.js";
import { RETIRED, SCENES, getScene } from "../simulation/scenes.js";
import { showSources } from "../ui/source-links.js";

function showAbout({ about = "", source = null } = {}) {
  document.getElementById("scene-about").hidden = !about;
  document.getElementById("scene-about-text").textContent = about;
  document.getElementById("scene-source").hidden = !source;
  if (source) showSources(document.getElementById("scene-source"), source);
}

export function createOpening(state, { world, view, lives, reducedMotion }) {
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

  function loadScene(id) {
    const scene = getScene(id);
    Object.assign(state.simulation, { presetId: scene.id, note: scene.note, edited: false, ...rulesOf(scene), solver: scene.solver ?? state.ui.solver });
    state.ui.sceneGroup = scene.group;
    showAbout(scene);
    world.select(null);
    state.ui.adding = Boolean(scene.adding);
    state.ui.zone = Boolean(scene.zone);
    state.ui.sizes = Boolean(scene.sizes);
    state.ui.hint = scene.hint;
    state.simulation.yardstick = yardstickOf(dressAll(scene.bodies));
    world.begin(scene.bodies, Boolean(scene.twin));
    playSceneLife(scene);
    if (scene.nebula) {
      world.select(scene.bodies[0].id);
      if (reducedMotion) setNebulaYears(NEBULAE[scene.nebula].today);
    }
    view.fit(scene.view);
  }

  return {
    loadScene, playSceneLife, setNebulaYears,

    openScene(id) {
      // Drop a shared start from the address, so a reload does not bring it back.
      if (location.hash) history.replaceState(null, "", location.pathname);
      loadScene(id);
      state.ui.speed = speedOf(getScene(id));
    },

    // Opens the start in the address. Returns false if there is none, or a broken one.
    loadLink() {
      const match = /^#([a-z0-9-]+)=(.+)$/.exec(location.hash);
      let bodies = null;
      try {
        bodies = match && decodeBodies(decodeURIComponent(match[2]));
      } catch {
        // A malformed escape is treated as an invalid link.
      }
      const plain = match && ["start", "twin"].includes(match[1]);
      const rules = match && [...SCENES, ...RETIRED].find((scene) => scene.id === (match[1] === "waves" ? "merger" : match[1]) && rulesOf(scene).rules);
      if (!bodies || (!plain && !rules) || !bodies.every((body) => fits(body.object ?? {}, rulesOf(rules)))) {
        return false;
      }
      Object.assign(state.simulation, { presetId: "shared-link", note: rules?.note ?? "Opened from a shared link.", edited: true, ...rulesOf(rules), solver: rules?.solver ?? state.ui.solver });
      showAbout();
      world.select(null);
      lives.stop();
      state.ui.adding = false;
      state.ui.zone = Boolean(rules?.zone);
      state.ui.sizes = Boolean(rules?.sizes);
      state.ui.speed = speedOf(rules);
      state.ui.hint = "Opened from a link. Drag any body to a new place.";
      state.simulation.yardstick = yardstickOf(dressAll(rules?.bodies ?? bodies)); // a link looks as the map it was copied from
      world.begin(bodies, match[1] === "twin");
      view.fit();
      return true;
    },

    // Puts the present start into the address and offers it for copying.
    async share() {
      const start = world.start();
      const url = new URL(location.href);
      url.search = "";
      url.hash = start.bodies.length ? `${start.twin ? "twin" : state.simulation.rules ?? "start"}=${encodeBodies(start.bodies)}` : "";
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
