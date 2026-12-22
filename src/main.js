import { APP_CONFIG } from "./config.js";
import { integrateStep } from "./physics/integrator.js";
import { resetSimulation } from "./simulation/reset.js";
import { stepSimulation } from "./simulation/step.js";
import { createTickClock } from "./simulation/clock.js";
import { compareInvariantSnapshot, createInvariantSnapshot, computeRelativeMotion } from "./simulation/diagnostics.js";
import {
  MAX_BODIES, addBody, decodeBodies, encodeBodies, largestSeparation, makeTwin, moveBody, removeBody
} from "./simulation/edit.js";
import { SCENES, getScene } from "./simulation/scenes.js";
import { createCamera, screenToWorld } from "./render/camera.js";
import { createRenderer } from "./render/renderer.js";
import { initControls } from "./ui/controls.js";
import { initPointer } from "./ui/pointer.js";

const MIN_STEPS_PER_TICK = 1;
const MAX_STEPS_PER_TICK = 30;
const MIN_CAMERA_ZOOM = 10;
const MAX_CAMERA_ZOOM = 4000;
const CAMERA_ZOOM_FACTOR = 1.25;
const CAMERA_FIT_MARGIN = 0.42;
const THROW_SPEED = 1.5; // velocity per unit of dragged world length
const FORECAST_STEPS = 1500;
const MAX_FORECAST_MS = 6;
const MAX_STEPPING_MS = 12;

const canvas = document.getElementById("space-canvas");
const renderer = createRenderer(canvas);
const state = resetSimulation();
state.camera = createCamera(state.camera);
const tickClock = createTickClock();

let start = { bodies: [], twin: false };
let gesture = null;
let cameraAdjusted = false;
let pixelRatio = 1;

const viewport = () => ({ width: canvas.width, height: canvas.height });
const clampZoom = (zoom) => Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoom));

function snapshotOf(bodies) {
  const snapshot = createInvariantSnapshot(bodies);
  snapshot.relativeMotionByBodyId = computeRelativeMotion(bodies);
  return snapshot;
}

function updateDiagnosticsCurrent() {
  const current = snapshotOf(state.simulation.bodies);
  state.diagnostics.current = current;
  state.diagnostics.comparison = compareInvariantSnapshot(state.diagnostics.reference, current);
  state.diagnostics.twinSeparation = state.simulation.twin
    ? largestSeparation(state.simulation.bodies, state.simulation.twin)
    : null;
}

// Every edit starts a new experiment: time, trails, twin and drift reference restart together.
function begin(bodies, twin) {
  start = { bodies, twin };
  state.simulation.bodies = bodies;
  state.simulation.twin = twin ? makeTwin(bodies) : null;
  state.simulation.time = 0;
  state.simulation.stepCount = 0;
  if (!bodies.some((body) => body.id === state.ui.selectedBodyId)) {
    state.ui.selectedBodyId = null;
  }
  state.diagnostics.reference = snapshotOf(bodies);
  updateDiagnosticsCurrent();
  renderer.resetPresentation();
  tickClock.reset();
}

function edit(bodies) {
  state.simulation.edited = true;
  begin(bodies, Boolean(state.simulation.twin));
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor((rect.width || 960) * ratio));
  const height = Math.max(1, Math.floor((rect.height || 640) * ratio));
  if (canvas.width === width && canvas.height === height) {
    return;
  }

  canvas.width = width;
  canvas.height = height;
  state.camera.zoom = clampZoom(state.camera.zoom * ratio / pixelRatio);
  pixelRatio = ratio;
  // A view chosen by hand survives a resize, such as a phone address bar sliding away.
  if (!cameraAdjusted) {
    fitCamera(state.simulation.edited ? null : getScene(state.simulation.presetId).view);
  }
}

function fitCamera(view) {
  const { bodies } = state.simulation;
  const center = state.diagnostics.current?.barycenter;
  state.camera.center = center?.finite ? { x: center.x, y: center.y } : { x: 0, y: 0 };
  const reach = Math.max(0.5, ...bodies.map((body) =>
    Math.hypot(body.position.x - state.camera.center.x, body.position.y - state.camera.center.y)));
  state.camera.zoom = clampZoom(CAMERA_FIT_MARGIN * Math.min(
    canvas.width / (view?.x ?? reach), canvas.height / (view?.y ?? reach)));
  cameraAdjusted = false;
}

function loadScene(id) {
  const scene = getScene(id);
  Object.assign(state.simulation, { presetId: scene.id, note: scene.note, edited: false });
  state.ui.selectedBodyId = null;
  state.ui.adding = Boolean(scene.adding);
  state.ui.hint = scene.hint;
  begin(scene.bodies, Boolean(scene.twin));
  fitCamera(scene.view);
}

function loadLink() {
  const match = /^#(start|twin)=(.+)$/.exec(location.hash);
  let bodies = null;
  try {
    bodies = match && decodeBodies(decodeURIComponent(match[2]));
  } catch {
    // A malformed escape is treated as an invalid link.
  }
  if (!bodies) {
    return false;
  }
  Object.assign(state.simulation, { presetId: "shared-link", note: "Opened from a shared link.", edited: true });
  state.ui.selectedBodyId = null;
  state.ui.adding = false;
  state.ui.hint = "Opened from a link. Drag any body to a new place.";
  begin(bodies, match[1] === "twin");
  fitCamera();
  return true;
}

function clampStepsPerTick(speed) {
  return Number.isFinite(speed)
    ? Math.max(MIN_STEPS_PER_TICK, Math.min(MAX_STEPS_PER_TICK, Math.trunc(speed)))
    : MIN_STEPS_PER_TICK;
}

function zoomBy(factor) {
  state.camera.zoom = clampZoom(state.camera.zoom * factor);
  cameraAdjusted = true;
}

// The bodies as they would be if the current gesture ended now.
function gestureResult() {
  const { bodies } = state.simulation;
  if (gesture?.kind === "move" && gesture.dragged) {
    const at = screenToWorld(gesture.to, state.camera, viewport());
    return moveBody(bodies, gesture.bodyId, { x: at.x + gesture.grab.x, y: at.y + gesture.grab.y });
  }
  if (gesture?.kind === "add" && bodies.length < MAX_BODIES) {
    const velocity = gesture.dragged
      ? {
        x: THROW_SPEED * (gesture.to.x - gesture.from.x) / state.camera.zoom,
        y: THROW_SPEED * (gesture.to.y - gesture.from.y) / state.camera.zoom
      }
      : null;
    return addBody(bodies, state.ui.newBodyMass, screenToWorld(gesture.from, state.camera, viewport()), velocity);
  }
  return null;
}

// Uses the real step size, so the line matches what happens after release.
function forecast(bodies, id) {
  const index = bodies.findIndex((body) => body.id === id);
  const path = [bodies[index].position];
  const deadline = performance.now() + MAX_FORECAST_MS;
  let future = bodies;
  for (let step = 1; step <= FORECAST_STEPS && performance.now() < deadline; step += 1) {
    future = integrateStep(future).bodies;
    if (step % 10 === 0) {
      path.push(future[index].position);
    }
  }
  return path;
}

function advance(steps) {
  const before = state.diagnostics.current.barycenter;
  const deadline = performance.now() + MAX_STEPPING_MS;
  for (let step = 0; step < steps; step += 1) {
    stepSimulation(state);
    if (state.simulation.twin) {
      state.simulation.twin = integrateStep(state.simulation.twin).bodies;
    }
    // A slow device runs slower instead of freezing; physics steps are never enlarged.
    if (performance.now() > deadline) break;
  }
  updateDiagnosticsCurrent();
  // Keep a drifting system in view. A lone body is left to fly past.
  const after = state.diagnostics.current.barycenter;
  if (state.simulation.bodies.length > 1 && before.finite && after.finite) {
    state.camera.center = {
      x: state.camera.center.x + after.x - before.x,
      y: state.camera.center.y + after.y - before.y
    };
  }
}

const pointer = initPointer(canvas, {
  onStart(point) {
    const body = renderer.findBodyAtPoint(state, state.camera, point);
    gesture = { kind: body ? "move" : state.ui.adding ? "add" : "pan", from: point, to: point, dragged: false };
    if (body) {
      const at = screenToWorld(point, state.camera, viewport());
      gesture.bodyId = body.id;
      gesture.grab = { x: body.position.x - at.x, y: body.position.y - at.y };
    }
  },
  onMove(point) {
    if (gesture.kind === "pan") {
      state.camera.center = {
        x: state.camera.center.x - (point.x - gesture.to.x) / state.camera.zoom,
        y: state.camera.center.y - (point.y - gesture.to.y) / state.camera.zoom
      };
      cameraAdjusted = true;
    }
    gesture.to = point;
    gesture.dragged = true;
  },
  onEnd() {
    const { kind, dragged, bodyId } = gesture;
    const result = gestureResult();
    gesture = null;
    tickClock.reset();
    if (result) {
      state.ui.selectedBodyId = kind === "add" ? result[result.length - 1].id : bodyId;
      edit(result);
    } else if (kind === "add") {
      state.ui.hint = `The limit is ${MAX_BODIES} bodies. Delete one first.`;
    } else if (!dragged) {
      state.ui.selectedBodyId = bodyId ?? null;
    }
  },
  onCancel() {
    gesture = null;
    tickClock.reset();
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (!gesture) {
    const body = renderer.findBodyAtPoint(state, state.camera, pointer.pointOf(event));
    canvas.style.cursor = body ? "grab" : state.ui.adding ? "crosshair" : "default";
  } else {
    canvas.style.cursor = gesture.kind === "add" ? "crosshair" : "grabbing";
  }
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomBy(Math.exp(-event.deltaY * 0.001));
}, { passive: false });

const controls = initControls({
  document,
  state,
  sceneIds: SCENES.map((scene) => scene.id),
  onTogglePaused() {
    state.ui.paused = !state.ui.paused;
  },
  onReset() {
    begin(start.bodies, start.twin);
    if (!cameraAdjusted) fitCamera(state.simulation.edited ? null : getScene(state.simulation.presetId).view);
  },
  onSceneChange(id) {
    // Drop a shared start from the address, so a reload does not bring it back.
    if (location.hash) history.replaceState(null, "", location.pathname);
    loadScene(id);
  },
  onSpeedChange(speed) {
    state.ui.speed = clampStepsPerTick(speed);
  },
  onZoomIn() {
    zoomBy(CAMERA_ZOOM_FACTOR);
  },
  onZoomOut() {
    zoomBy(1 / CAMERA_ZOOM_FACTOR);
  },
  onFit() {
    fitCamera();
  },
  onToggleAdding() {
    state.ui.adding = !state.ui.adding;
    state.ui.hint = state.ui.adding
      ? "Tap empty space for a body in orbit, or drag to throw one."
      : "Drag any body to a new place. Drag empty space to look around.";
  },
  onMassChange(mass) {
    state.ui.newBodyMass = mass;
  },
  onDelete() {
    if (state.ui.selectedBodyId) {
      edit(removeBody(state.simulation.bodies, state.ui.selectedBodyId));
    }
  },
  onToggleTwin() {
    begin(state.simulation.bodies, !state.simulation.twin);
  },
  async onShare() {
    const url = new URL(location.href);
    url.hash = start.bodies.length ? `${start.twin ? "twin" : "start"}=${encodeBodies(start.bodies)}` : "";
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url.href);
      state.ui.hint = "Link copied. It opens this start, not the current moment.";
    } catch {
      state.ui.hint = "Copy the link from the address bar. It opens this start.";
    }
  }
});

function frame(nowMs) {
  resizeCanvas();

  // A gesture holds the world still without touching the toolbar, which could reflow under the finger.
  if (state.ui.paused || gesture) {
    tickClock.reset();
  } else {
    const steps = tickClock.advance(nowMs) * clampStepsPerTick(state.ui.speed);
    if (steps > 0) {
      advance(steps);
    }
  }

  const result = gestureResult();
  if (result) {
    const id = gesture.kind === "add" ? result[result.length - 1].id : gesture.bodyId;
    const preview = { ...state, simulation: { ...state.simulation, bodies: result, twin: null }, ui: { ...state.ui, selectedBodyId: id } };
    const arrow = gesture.kind === "add" && gesture.dragged ? [gesture.from, gesture.to] : null;
    renderer.draw(preview, state.camera, { path: forecast(result, id), arrow });
  } else {
    renderer.draw(state, state.camera);
  }
  controls.updateInspector();
  requestAnimationFrame(frame);
}

state.ui.paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
resizeCanvas();
if (!loadLink()) {
  loadScene(SCENES[0].id);
}
window.addEventListener("hashchange", loadLink);
requestAnimationFrame(frame);
