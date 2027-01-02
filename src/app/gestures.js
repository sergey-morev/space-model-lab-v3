// Fingers and mouse on the map: moving, adding and throwing bodies, moving and zooming the map.
// While a body is held nothing in the simulation changes; a finished gesture becomes one edit.
import { APP_CONFIG } from "../config.js";
import { isHalo } from "../simulation/clusters.js";
import { MAX_BODIES, addBody, moveBody, placeBody } from "../simulation/edit.js";
import { moveBodies } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { discsFor, prepare, tidesFor } from "../simulation/rules.js";
import { isEater } from "../simulation/tides.js";
import { radiate } from "../simulation/waves.js";
import { initPointer } from "../ui/pointer.js";

const THROW_SPEED = 1.5; // velocity per unit of dragged world length
const FORECAST_STEPS = 1500;
const MAX_FORECAST_MS = 6;

export function initGestures({ canvas, state, view, findBody, edit, select, openMenu }) {
  let gesture = null;

  // On maps with a scale of their own a finger on a body moves the map.
  const alone = () => Boolean(state.simulation.rays || state.simulation.look); // one hole that is studied
  const pinned = () => Boolean(state.simulation.lineup) || alone();

  // The body under the finger. Invisible mass is a cloud: while one is being added, galaxies do not stand in its way.
  function bodyUnder(point) {
    const body = findBody(point);
    return state.ui.adding && isHalo({ object: state.ui.newObject }) && body && !isHalo(body) ? null : body;
  }

  // The bodies as they would be if the current gesture ended now.
  function result() {
    if (state.simulation.still || state.simulation.nebula) return null;
    const { bodies } = state.simulation;
    if (gesture?.kind === "move" && gesture.dragged) {
      const at = view.worldAt(gesture.to);
      return moveBody(bodies, gesture.bodyId, { x: at.x + gesture.grab.x, y: at.y + gesture.grab.y });
    }
    if (gesture?.kind === "add" && bodies.length < MAX_BODIES) {
      const velocity = gesture.dragged
        ? {
          x: THROW_SPEED / state.simulation.pace * (gesture.to.x - gesture.from.x) / state.camera.zoom,
          y: THROW_SPEED / state.simulation.pace * (gesture.from.y - gesture.to.y) / state.camera.zoom
        }
        : null;
      return addBody(bodies, state.ui.newObject, view.worldAt(gesture.from), velocity);
    }
    return null;
  }

  // Uses the real step size, so the line matches what happens after release.
  function forecast(bodies, id) {
    const index = bodies.findIndex((body) => body.id === id);
    const path = [bodies[index].position];
    const deadline = performance.now() + MAX_FORECAST_MS;
    const { waves, calm, heavy, quick } = state.simulation;
    const dt = APP_CONFIG.physics.timeStep * (waves ? 1 : paceOf(bodies, calm, heavy, quick));
    let future = bodies;
    for (let step = 1; step <= FORECAST_STEPS && performance.now() < deadline; step += 1) {
      future = moveBodies(future, dt, state.simulation, { time: state.simulation.time + (step - 1) * dt });
      if (waves) future = radiate(future, dt, waves.config).bodies;
      if (step % 10 === 0) path.push(future[index].position);
    }
    return path;
  }

  // What to draw while a body is held: a copy of the state as it would become, the held body, its path and the arrow of a throw.
  function preview() {
    const moved = result();
    if (!moved) return null;
    const bodies = prepare(moved, state.simulation);
    const id = gesture.kind === "add" ? bodies[bodies.length - 1].id : gesture.bodyId;
    const after = { ...state.simulation, bodies };
    const simulation = { ...after, twin: null, discs: discsFor(after, state.simulation), tides: state.simulation.tides && tidesFor(after, false, state.simulation) };
    return {
      bodies,
      held: bodies.find((body) => body.id === id),
      state: { ...state, simulation, ui: { ...state.ui, selectedBodyId: id } },
      overlay: { path: forecast(bodies, id), arrow: gesture.kind === "add" && gesture.dragged ? [gesture.from, gesture.to] : null }
    };
  }

  const pointer = initPointer(canvas, {
    onStart(point) {
      const body = bodyUnder(point);
      gesture = { kind: body && !pinned() ? "move" : state.ui.adding ? "add" : "pan", from: point, to: point, dragged: false, bodyId: body?.id };
      if (body && !pinned()) {
        const at = view.worldAt(point);
        gesture.grab = { x: body.position.x - at.x, y: body.position.y - at.y };
      }
    },
    onMove(point) {
      if (gesture.kind === "pan") view.panBy(gesture.to, point);
      gesture.to = point;
      gesture.dragged = true;
    },
    onEnd() {
      const { kind, dragged, bodyId } = gesture;
      const moved = result();
      const place = view.worldAt(gesture.from);
      const added = moved && kind === "add" ? moved[moved.length - 1] : null;
      const enlarged = added && state.ui.sizes && state.simulation.sizable && isEater(added) && added.mass < 1000;
      const placed = moved && kind === "add" && !dragged ? placeBody(state.simulation, state.ui.newObject, place) : null;
      gesture = null;
      if (moved) {
        edit(moved);
        select(kind === "add" ? moved[moved.length - 1].id : bodyId);
        if (kind === "add") {
          // One at a time, so dragging empty space moves the map again right away.
          state.ui.adding = false;
          const hint = placed?.adrift ? "There is no star here to hold it, so it hardly moves. Add a star, then press Round orbits: everything gets an orbit around it."
            : placed?.crowded ? "Three or more heavy bodies rarely stay together: some will be thrown out, in nature too."
            : placed?.heavy ? "So heavy that it pulls everything here from now on, and nobody gets a new orbit. Press Round orbits if you want calm ones."
            : enlarged ? "" : "Its sliders are in the panel. Press Add body for another one.";
          state.ui.hint = [hint, enlarged && "It is drawn far larger than in proportion, or you could not see it, and gas close to it is spread out in the picture only."].filter(Boolean).join(" ");
        }
      } else if (kind === "add") {
        state.ui.hint = `The limit is ${MAX_BODIES} bodies. Delete one first.`;
      } else if (!dragged && (bodyId || !alone())) { // the one hole stays chosen, nothing can be added beside it
        select(bodyId ?? null);
      }
    },
    onCancel() {
      gesture = null;
    },
    onMenu(point, place) {
      const body = state.simulation.still || state.simulation.nebula ? null : findBody(point);
      if (!body) return false;
      select(body.id);
      openMenu(body, place);
      return true;
    },
    onPinch(factor, from, to) {
      view.panBy(from, to);
      view.zoomBy(factor, to);
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!gesture) {
      const body = bodyUnder(pointer.pointOf(event));
      canvas.style.cursor = body ? "grab" : state.ui.adding ? "crosshair" : "grab";
    } else {
      canvas.style.cursor = gesture.kind === "add" ? "crosshair" : "grabbing";
    }
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    // Trackpad pinches arrive as small steps with ctrlKey; some browsers count in lines.
    const delta = event.deltaY * (event.deltaMode === 1 ? 30 : 1) * (event.ctrlKey ? 8 : 1);
    view.zoomBy(Math.exp(-Math.max(-400, Math.min(400, delta)) * 0.001), pointer.pointOf(event));
  }, { passive: false });

  // Moving or adding a body holds the world still, moving the map does not.
  return { preview, holdsBody: () => Boolean(gesture) && gesture.kind !== "pan" };
}
