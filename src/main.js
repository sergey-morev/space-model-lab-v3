import { APP_CONFIG } from "./config.js";
import { SOLVERS, solverOf } from "./physics/solvers/index.js";
import { resetSimulation } from "./simulation/reset.js";
import { stepSimulation } from "./simulation/step.js";
import { createTickClock, stepsPerTick } from "./simulation/clock.js";
import { compareInvariantSnapshot, createInvariantSnapshot, computeRelativeMotion } from "./simulation/diagnostics.js";
import {
  MAX_BODIES, addBody, decodeBodies, encodeBodies, largestSeparation, makeTwin, moveBody, removeBody, resettles, setObject, settlePoints
} from "./simulation/edit.js";
import { clusterFor, crowdFor, discsFor, fits, prepare, rocksFor, rulesOf, tidesFor } from "./simulation/rules.js";
import { clusterEnergy, moveCluster } from "./simulation/clusters.js";
import { refreshDiscs } from "./simulation/discs.js";
import { RETIRED, SCENES, getScene } from "./simulation/scenes.js";
import { createCamera, screenToWorld } from "./render/camera.js";
import { createRenderer } from "./render/renderer.js";
import { arrange } from "./simulation/still.js";
import { NEBULAE, ageCenter, storyAt, yearsOf } from "./simulation/nebulae.js";
import { lampsOf, lightAt, warm, warmPlanets } from "./simulation/starlight.js";
import { paceOf } from "./simulation/pace.js";
import { createWaves, radiate } from "./simulation/waves.js";
import { PALETTE, describe, inferObject, link, separate, setSlider } from "./objects/catalog.js";
import { moonDays } from "./simulation/moons.js";
import { initControls } from "./ui/controls.js";
import { initObjectPanel } from "./ui/object-panel.js";
import { initPointer } from "./ui/pointer.js";
import { drawPicture, savePicture } from "./ui/picture.js";
import { initNebulaPanel } from "./ui/nebula-panel.js";
import { createSound } from "./ui/sound.js";
import { initLensPanel } from "./ui/lens-panel.js";
import { initSolverGuide } from "./ui/solver-guide.js";
import { initWavePanel } from "./ui/wave-panel.js";

const MIN_SPEED = 1;
const MAX_SPEED = 30;
const MIN_CAMERA_ZOOM = 0.2;
const MAX_CAMERA_ZOOM = 4000;
const CAMERA_ZOOM_FACTOR = 1.25;
const CAMERA_FIT_MARGIN = 0.42;
const THROW_SPEED = 1.5; // velocity per unit of dragged world length
const FORECAST_STEPS = 1500;
const MAX_FORECAST_MS = 6;
const MAX_STEPPING_MS = 12;
const LIFE_SECONDS = 24; // a whole star life, when played
const LIFE_REST_MS = 4000; // before lives in a still scene start over

const canvas = document.getElementById("space-canvas");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const glyphTime = () => (reducedMotion ? 0 : performance.now() / 1000);
const renderer = createRenderer(canvas, { glyphTime });
const state = resetSimulation();
state.camera = createCamera(state.camera);
state.ui.newObject = PALETTE.find((item) => item.id === document.getElementById("object-kind").value).object;
const tickClock = createTickClock();

let start = { bodies: [], twin: false };
let gesture = null;
let owedSteps = 0; // part of a step still to come, at slow speeds
let lateFrames = 0; // in a row, in which the steps did not fit into the time of a frame
let warned = false;
let showering = false; // whether Earth is inside a stream of grains
let life = null; // { ids, lastMs, restMs } while lives are played; an id is null for the object not yet added
const inferred = new Map(); // objects guessed for bodies that came with a mass only
let cameraAdjusted = false;
let pixelRatio = 1;

const viewport = () => ({ width: canvas.width, height: canvas.height });
const clampZoom = (zoom) => Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoom));

function snapshotOf(bodies) {
  const snapshot = createInvariantSnapshot(bodies, { softeningLength: solverOf(state.simulation).softeningLength });
  if (state.simulation.clusters) snapshot.totalEnergy = clusterEnergy(bodies);
  snapshot.relativeMotionByBodyId = computeRelativeMotion(bodies);
  return snapshot;
}

function updateDiagnosticsCurrent() {
  const current = snapshotOf(state.simulation.bodies);
  state.diagnostics.current = current;
  const { reference } = state.diagnostics;
  const comparison = compareInvariantSnapshot(reference, current);
  // Energy carried away by waves or by the stars of merging galaxies is not an error of the simulation.
  const radiated = state.simulation.waves?.radiated ?? state.simulation.discs?.lost;
  state.diagnostics.comparison = radiated
    ? { ...comparison, relativeEnergyDrift: Math.abs((current.totalEnergy + radiated - reference.totalEnergy) / reference.totalEnergy) }
    : comparison;
  state.diagnostics.twinSeparation = state.simulation.twin
    ? largestSeparation(state.simulation.bodies, state.simulation.twin)
    : null;
}

function select(id) {
  if (id !== state.ui.selectedBodyId) state.ui.following = false;
  state.ui.selectedBodyId = id;
}

const bodyById = (id) => state.simulation.bodies.find((body) => body.id === id);

function objectOf(id) {
  const body = bodyById(id);
  if (!body) return state.ui.newObject;
  if (body.object) return body.object;
  if (inferred.get(id)?.mass !== body.mass) inferred.set(id, inferObject(body.mass));
  const light = lightOn(body);
  if (light) inferred.set(id, warm(inferred.get(id), light.flux));
  return inferred.get(id);
}

// Starlight on a body, or null in scenes without a length scale for it.
function lightOn(body, bodies = state.simulation.bodies) {
  const { lightAu } = state.simulation;
  return body && lightAu ? lightAt(lampsOf(bodies.filter((item) => item.id !== body.id)), lightAu, body.position) : null;
}

// Changing an object keeps time and motion going. The drift reference restarts,
// because energy is not conserved while a mass is being changed by hand.
function changeObject(id, object, { played = false } = {}) {
  if (object === objectOf(id)) return;
  if (!bodyById(id)) {
    state.ui.newObject = object;
    return;
  }
  const { simulation } = state;
  const before = bodyById(id);
  simulation.bodies = setObject(simulation.bodies, id, object);
  refreshDiscs(simulation.discs, before, bodyById(id));
  if (simulation.twin) simulation.twin = setObject(simulation.twin, id, object);
  // A played life is not an edit: Restart brings the star back as it was.
  if (!played) {
    start = { ...start, bodies: setObject(start.bodies, id, object) };
    simulation.edited = true;
  }
  simulation.bodies = warmPlanets(simulation.bodies, simulation.lightAu);
  setPace();
  restartDrift();
}

function restartDrift() {
  if (state.simulation.waves) state.simulation.waves.radiated = 0;
  if (state.simulation.discs) state.simulation.discs.lost = 0;
  state.diagnostics.reference = snapshotOf(state.simulation.bodies);
  updateDiagnosticsCurrent();
}

function playLife(nowMs) {
  if (!life) return;
  const elapsed = Math.min(100, Math.max(0, nowMs - (life.lastMs ?? nowMs)));
  life.lastMs = nowMs;
  const living = life.ids.filter((id) => (id === null || bodyById(id)) && objectOf(id).life !== null && objectOf(id).life < 1);
  if (living.length === 0) {
    if (!state.simulation.still || life.ids.length < 2) {
      life = null;
      return;
    }
    life.restMs = (life.restMs ?? 0) + elapsed;
    if (life.restMs < LIFE_REST_MS) return;
    life.restMs = 0;
    for (const id of life.ids) changeObject(id, setSlider(objectOf(id), "life", 0), { played: true });
    return;
  }
  if (elapsed === 0) return;
  for (const id of living) {
    const object = objectOf(id);
    changeObject(id, setSlider(object, "life", Math.min(1, object.life + elapsed / 1000 / LIFE_SECONDS)), { played: true });
  }
}

function setPace() {
  const { simulation } = state;
  simulation.pace = simulation.waves ? 1 : paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick);
}

// Every edit starts a new experiment: time, trails, twin and drift reference restart together.
// "before": weightless things that stay where they were, the gas and small galaxies of a cluster and the faint stars of a crowd.
function begin(given, twin, before = {}) {
  const bodies = prepare(given, state.simulation);
  state.simulation.bodies = bodies;
  start = { bodies, twin, cluster: clusterFor(state.simulation, before.cluster), crowd: crowdFor(state.simulation, before.crowd), rocks: rocksFor(state.simulation, before.rocks) };
  if (state.simulation.lens) state.simulation.lens.history = [];
  state.simulation.cluster = clusterFor(state.simulation, start.cluster);
  state.simulation.crowd = crowdFor(state.simulation, start.crowd);
  state.simulation.rocks = rocksFor(state.simulation, start.rocks);
  state.simulation.twin = twin ? makeTwin(bodies) : null;
  state.simulation.time = 0;
  state.simulation.stepCount = 0;
  if (state.simulation.waves) state.simulation.waves = createWaves(state.simulation.waves.config);
  state.simulation.tides = tidesFor(state.simulation, twin);
  state.simulation.discs = discsFor(state.simulation);
  showering = false;
  state.simulation.moonClock = 0;
  setPace();
  if (!bodies.some((body) => body.id === state.ui.selectedBodyId)) {
    select(null);
  }
  state.diagnostics.reference = snapshotOf(bodies);
  updateDiagnosticsCurrent();
  renderer.resetPresentation();
  tickClock.reset();
}

function edit(bodies, before = state.simulation) {
  state.simulation.edited = true;
  begin(bodies, Boolean(state.simulation.twin), before);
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
  if (state.simulation.still) {
    // Exhibits fill the map in whatever shape it has.
    const margin = 44 * (window.devicePixelRatio || 1);
    const { bodies: placed, zoom } = arrange(state.simulation.bodies, { width: canvas.width - margin / 2, height: canvas.height - margin });
    state.simulation.bodies = placed;
    Object.assign(state.camera, { center: { x: 0, y: -0.2 * margin / zoom }, zoom });
    cameraAdjusted = false;
    state.ui.following = false;
    return;
  }
  const { bodies } = state.simulation;
  const center = state.diagnostics.current?.barycenter;
  // With a lens or a nebula the middle of the map is the thing behind it, wherever the masses are.
  state.camera.center = center?.finite && !state.simulation.lens && !state.simulation.nebula ? { x: center.x, y: center.y } : { x: 0, y: 0 };
  const reach = Math.max(0.5, ...bodies.map((body) =>
    Math.hypot(body.position.x - state.camera.center.x, body.position.y - state.camera.center.y)));
  state.camera.zoom = clampZoom(CAMERA_FIT_MARGIN * Math.min(
    canvas.width / (view?.x ?? reach), canvas.height / (view?.y ?? reach)));
  cameraAdjusted = false;
  state.ui.following = false;
}

// Some scenes open with a star life already playing.
function playSceneLife(scene) {
  life = scene.life && !reducedMotion ? { ids: scene.life, lastMs: null } : null;
}

function showAbout({ about = "", source = null } = {}) {
  document.getElementById("scene-about").hidden = !about;
  document.getElementById("scene-about-text").textContent = about;
  document.getElementById("scene-source").parentElement.hidden = !source;
  if (source) {
    const link = document.getElementById("scene-source");
    link.textContent = source[0];
    link.href = source[1];
  }
}

// Moves a nebula to a year: its story, and the age of the pulsar inside.
function setNebulaYears(years) {
  const { simulation } = state;
  const { end, yearsPerUnit } = NEBULAE[simulation.nebula];
  simulation.time = Math.max(0, Math.min(end, years)) / yearsPerUnit;
  simulation.bodies = ageCenter(simulation.bodies, simulation.time * yearsPerUnit);
  state.ui.hint = storyAt(simulation.nebula, simulation.time * yearsPerUnit);
}
const nebulaYears = () => state.simulation.time * NEBULAE[state.simulation.nebula].yearsPerUnit;

function loadScene(id) {
  const scene = getScene(id);
  Object.assign(state.simulation, { presetId: scene.id, note: scene.note, edited: false, ...rulesOf(scene) });
  state.ui.sceneGroup = scene.group;
  showAbout(scene);
  select(null);
  state.ui.adding = Boolean(scene.adding);
  state.ui.zone = Boolean(scene.zone);
  state.ui.sizes = Boolean(scene.sizes);
  state.ui.hint = scene.hint;
  begin(scene.bodies, Boolean(scene.twin));
  playSceneLife(scene);
  if (scene.nebula) {
    select(scene.bodies[0].id);
    if (reducedMotion) setNebulaYears(NEBULAE[scene.nebula].today);
  }
  fitCamera(scene.view);
}

function loadLink() {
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
  Object.assign(state.simulation, { presetId: "shared-link", note: rules?.note ?? "Opened from a shared link.", edited: true, ...rulesOf(rules) });
  showAbout();
  select(null);
  life = null;
  state.ui.adding = false;
  state.ui.zone = Boolean(rules?.zone);
  state.ui.sizes = Boolean(rules?.sizes);
  state.ui.hint = "Opened from a link. Drag any body to a new place.";
  begin(bodies, match[1] === "twin");
  fitCamera();
  return true;
}

function clampSpeed(speed) {
  return Number.isFinite(speed) ? Math.max(MIN_SPEED, Math.min(MAX_SPEED, Math.trunc(speed))) : MIN_SPEED;
}

// The world point under "point" stays where it is; without a point the view center does.
function zoomBy(factor, point = null) {
  const before = state.camera.zoom;
  state.camera.zoom = clampZoom(before * factor);
  if (point) {
    const shift = 1 / before - 1 / state.camera.zoom;
    state.camera.center = {
      x: state.camera.center.x + (point.x - canvas.width / 2) * shift,
      y: state.camera.center.y + (point.y - canvas.height / 2) * shift
    };
  }
  cameraAdjusted = true;
}

function panBy(from, to) {
  state.camera.center = {
    x: state.camera.center.x - (to.x - from.x) / state.camera.zoom,
    y: state.camera.center.y - (to.y - from.y) / state.camera.zoom
  };
  cameraAdjusted = true;
}

// The bodies as they would be if the current gesture ended now.
function gestureResult() {
  if (state.simulation.still || state.simulation.nebula) return null;
  const { bodies } = state.simulation;
  if (gesture?.kind === "move" && gesture.dragged) {
    const at = screenToWorld(gesture.to, state.camera, viewport());
    return moveBody(bodies, gesture.bodyId, { x: at.x + gesture.grab.x, y: at.y + gesture.grab.y });
  }
  if (gesture?.kind === "add" && bodies.length < MAX_BODIES) {
    const velocity = gesture.dragged
      ? {
        x: THROW_SPEED / state.simulation.pace * (gesture.to.x - gesture.from.x) / state.camera.zoom,
        y: THROW_SPEED / state.simulation.pace * (gesture.to.y - gesture.from.y) / state.camera.zoom
      }
      : null;
    return addBody(bodies, state.ui.newObject, screenToWorld(gesture.from, state.camera, viewport()), velocity);
  }
  return null;
}

// Uses the real step size, so the line matches what happens after release.
function forecast(bodies, id) {
  const index = bodies.findIndex((body) => body.id === id);
  const path = [bodies[index].position];
  const deadline = performance.now() + MAX_FORECAST_MS;
  let future = bodies;
  const dt = APP_CONFIG.physics.timeStep * (state.simulation.waves ? 1 : paceOf(bodies, state.simulation.calm, state.simulation.heavy, state.simulation.quick));
  for (let step = 1; step <= FORECAST_STEPS && performance.now() < deadline; step += 1) {
    future = state.simulation.clusters ? moveCluster(future, dt) : solverOf(state.simulation).step(future, dt);
    if (state.simulation.waves) future = radiate(future, dt, state.simulation.waves.config).bodies;
    if (step % 10 === 0) {
      path.push(future[index].position);
    }
  }
  return path;
}

// What the camera keeps up with: the followed body, or the center of mass of a system.
// A lone body is left to fly past.
function cameraTarget() {
  const followed = state.ui.following && bodyById(state.ui.selectedBodyId);
  if (followed) return followed.position;
  const center = state.diagnostics.current.barycenter;
  return (state.simulation.bodies.length > 1 || state.simulation.tides?.events) && center.finite ? center : null;
}

function advance(steps) {
  const before = cameraTarget();
  const deadline = performance.now() + MAX_STEPPING_MS;
  const mergedBefore = state.simulation.waves?.merged;
  const eatenBefore = state.simulation.tides?.events;
  const joinedBefore = state.simulation.discs?.events;
  let late = false;
  for (let step = 0; step < steps; step += 1) {
    stepSimulation(state);
    if (state.simulation.twin) {
      state.simulation.twin = solverOf(state.simulation).step(state.simulation.twin, APP_CONFIG.physics.timeStep * state.simulation.pace);
    }
    // A slow device runs slower instead of freezing; physics steps are never enlarged.
    late = performance.now() > deadline;
    if (late) break;
  }
  lateFrames = late ? lateFrames + 1 : 0;
  if (lateFrames > 40 && !warned) {
    warned = true;
    state.ui.hint = state.simulation.rocks ? "This device cannot keep up, so time runs slower. Fewer asteroids, a simpler gravity or a lower speed help." : "This device cannot keep up, so time runs slower than the speed says.";
  }
  const merged = state.simulation.waves?.merged;
  if (merged !== mergedBefore) {
    state.ui.hint = `Merged into a ${merged.kind === "neutron" ? "neutron star" : "black hole"} of ${Number(merged.mass.toPrecision(2))} Suns. Press Restart to watch it again.`;
  }
  state.simulation.bodies = warmPlanets(state.simulation.bodies, state.simulation.lightAu);
  const { tides, discs, rocks } = state.simulation;
  if (rocks?.config.near && rocks.inside > 2 !== showering && (showering ? rocks.inside === 0 : true)) {
    showering = !showering;
    state.ui.hint = showering ? "Meteor shower: Earth is crossing the stream." : "Earth has left the stream. The next shower comes when it gets back here.";
  }
  const joined = discs?.events !== joinedBefore;
  if (joined) state.ui.hint = `${discs.last} have become one galaxy. Press Restart to watch it again.`;
  if (tides?.events !== eatenBefore) {
    state.ui.hint = tides.last.merged ? `${tides.last.name} and ${tides.last.eater} merged into one body of ${Number(tides.last.merged.toPrecision(3)).toLocaleString("en-US")} Suns. The rest left as gravitational waves.` : tides.last.whole ? `${tides.last.name} was swallowed whole.` : `${tides.last.name} was torn apart. Part of the gas escapes, the rest feeds the disc.`
      + (tides.last.collapsed ? " The neutron star grew too heavy and became a black hole." : "");
  }
  if (joined || merged !== mergedBefore || tides?.events !== eatenBefore) {
    if (state.ui.selectedBodyId && !bodyById(state.ui.selectedBodyId)) select(null);
    restartDrift();
  }
  updateDiagnosticsCurrent();
  const after = cameraTarget();
  if (before && after) {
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
      panBy(gesture.to, point);
    }
    gesture.to = point;
    gesture.dragged = true;
  },
  onEnd() {
    const { kind, dragged, bodyId } = gesture;
    const result = gestureResult();
    const place = screenToWorld(gesture.from, state.camera, viewport());
    const { bodies, crowd, rocks } = state.simulation;
    const newOrbits = result && kind === "add" && !dragged && resettles(bodies, state.ui.newObject, place);
    gesture = null;
    if (result) {
      const settled = (swarm) => swarm && { ...swarm, points: settlePoints(swarm.points, bodies, state.ui.newObject, place) };
      edit(result, newOrbits ? { ...state.simulation, crowd: settled(crowd), rocks: settled(rocks) } : state.simulation);
      select(kind === "add" ? result[result.length - 1].id : bodyId);
      if (kind === "add") {
        // One at a time, so dragging empty space moves the map again right away.
        state.ui.adding = false;
        state.ui.hint = newOrbits ? "So heavy that everything got a new orbit. Throw it in instead, and the orbits break."
          : "Its sliders are in the panel. Press Add body for another one.";
      }
    } else if (kind === "add") {
      state.ui.hint = `The limit is ${MAX_BODIES} bodies. Delete one first.`;
    } else if (!dragged) {
      select(bodyId ?? null);
    }
  },
  onCancel() {
    gesture = null;
  },
  onPinch(factor, from, to) {
    panBy(from, to);
    zoomBy(factor, to);
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (!gesture) {
    const body = renderer.findBodyAtPoint(state, state.camera, pointer.pointOf(event));
    canvas.style.cursor = body ? "grab" : state.ui.adding ? "crosshair" : "grab";
  } else {
    canvas.style.cursor = gesture.kind === "add" ? "crosshair" : "grabbing";
  }
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  // Trackpad pinches arrive as small steps with ctrlKey; some browsers count in lines.
  const delta = event.deltaY * (event.deltaMode === 1 ? 30 : 1) * (event.ctrlKey ? 8 : 1);
  zoomBy(Math.exp(-Math.max(-400, Math.min(400, delta)) * 0.001), pointer.pointOf(event));
}, { passive: false });

const groups = {};
for (const { id, group } of SCENES) (groups[group] ??= []).push(id);

function openScene(id) {
  // Drop a shared start from the address, so a reload does not bring it back.
  if (location.hash) history.replaceState(null, "", location.pathname);
  loadScene(id);
}

const controls = initControls({
  document,
  state,
  sceneIds: SCENES.map((scene) => scene.id),
  sceneGroups: groups,
  onTogglePaused() {
    state.ui.paused = !state.ui.paused;
  },
  onReset() {
    if (state.simulation.rules && !state.ui.adding) state.ui.hint = getScene(state.simulation.rules).hint;
    begin(start.bodies, start.twin, start);
    playSceneLife(state.simulation.edited ? {} : getScene(state.simulation.presetId));
    if (!cameraAdjusted || state.simulation.still) fitCamera(state.simulation.edited ? null : getScene(state.simulation.presetId).view);
  },
  onGroupChange(group) {
    if (group !== state.ui.sceneGroup || state.simulation.presetId === "shared-link") openScene(groups[group][0]);
  },
  onSceneChange: openScene,
  onSpeedChange(speed) {
    state.ui.speed = clampSpeed(speed);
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
      ? "Tap to put a body in orbit, or drag to throw it."
      : "Drag a body to move it. Drag empty space to move the map.";
  },
  onToggleFollow() {
    const body = bodyById(state.ui.selectedBodyId);
    state.ui.following = Boolean(body) && !state.ui.following;
    if (state.ui.following) {
      state.camera.center = { ...body.position };
      cameraAdjusted = true;
    }
  },
  onDelete() {
    if (state.ui.selectedBodyId) {
      edit(removeBody(state.simulation.bodies, state.ui.selectedBodyId));
    }
  },
  onToggleZone() {
    state.ui.zone = !state.ui.zone;
    if (!state.ui.zone) return;
    state.ui.hint = lampsOf(state.simulation.bodies).some((lamp) => lamp.inner)
      ? "Green: water could be liquid on a planet like Earth. Drag a planet in or out."
      : "Nothing here shines like a star, so there is no habitable zone.";
  },
  onToggleSizes() {
    state.ui.sizes = !state.ui.sizes;
    state.ui.hint = state.ui.sizes
      ? "Sizes compared: a body a thousand times wider is drawn ten times wider. The largest one sets the scale."
      : "Sizes made easy to see: small bodies are drawn much larger than they should be.";
  },
  onMoons(level) {
    state.ui.moons = level;
    if (level !== "off") state.ui.hint = `Zoom in on a planet${level === "all" ? ": small dots are moons of invented places" : ""}. Moons are drawn too close to it, and gravity of other bodies does not move them.`;
  },
  onMany(value) {
    const { simulation } = state;
    simulation.many = Number(value);
    [lateFrames, warned] = [0, false];
    start = { ...start, rocks: rocksFor({ ...simulation, bodies: start.bodies }) };
    simulation.rocks = rocksFor(simulation);
    showering = false;
    state.ui.hint = simulation.many > 1 ? "Five times as many. If time slows down, this device needs fewer." : simulation.many ? "The usual number of asteroids." : "Without asteroids the page has far less to compute.";
  },
  onSolver(id) {
    state.simulation.solver = id;
    [lateFrames, warned] = [0, false];
    restartDrift();
    const { name, price } = SOLVERS.find((solver) => solver.id === id);
    state.ui.hint = `${name}. ${price.split(". ")[0].replace(/\.$/, "")}. More in the panel: How gravity is computed.`;
  },
  onToggleTwin() {
    begin(state.simulation.bodies, !state.simulation.twin);
  },
  async onSavePicture() {
    const tab = document.getElementById(`scene-${state.simulation.presetId}`);
    const title = tab?.textContent ?? "My world";
    await savePicture(drawPicture(state, { title, trails: renderer.trails, mapSize: viewport(), glyphTime }), `space-model-lab-${state.simulation.presetId}`);
    state.ui.hint = "Picture ready: 1080 by 1920, the size of a story.";
  },
  async onShare() {
    const url = new URL(location.href);
    url.hash = start.bodies.length ? `${start.twin ? "twin" : state.simulation.rules ?? "start"}=${encodeBodies(start.bodies)}` : "";
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url.href);
      state.ui.hint = "Link copied. It opens this start, not the current moment.";
    } catch {
      state.ui.hint = "Copy the link from the address bar. It opens this start.";
    }
  }
});

const sound = createSound();
initSolverGuide(document, SOLVERS);
const updateWavePanel = initWavePanel(document, sound);
const updateLensPanel = initLensPanel(document);

const updateNebulaPanel = initNebulaPanel(document, setNebulaYears);

const objectPanel = initObjectPanel({
  document,
  onPick(item, silent = false) {
    state.ui.newObject = item.object;
    if (silent) return;
    select(null);
    state.ui.adding = true;
    state.ui.hint = `${item.name}: tap to put it in orbit, or drag to throw it.`;
  },
  onSlide(name, fraction) {
    const id = state.ui.selectedBodyId;
    if (name === "life") life = null;
    const years = name === "life" && id && state.simulation.nebula ? yearsOf(objectOf(id), fraction) : null;
    if (years !== null) {
      setNebulaYears(years); // a dead star and its cloud have one age
      return;
    }
    changeObject(id, setSlider(objectOf(id), name, fraction));
  },
  onLink() {
    const id = state.ui.selectedBodyId;
    const object = objectOf(id);
    changeObject(id, object.own ? link(object) : separate(object));
  },
  onPlayLife() {
    const id = state.ui.selectedBodyId;
    if (id && state.simulation.nebula) {
      setNebulaYears(0);
      state.ui.paused = false;
      return;
    }
    if (life?.ids.includes(id)) {
      life = null;
      return;
    }
    if (objectOf(id).life >= (objectOf(id).kind === "star" ? 1 : 0.8)) changeObject(id, setSlider(objectOf(id), "life", 0));
    life = { ids: [id], lastMs: null };
  }
});

function frame(nowMs) {
  resizeCanvas();

  playLife(nowMs);
  // Moving or adding a body holds the world still, moving the map does not. This works without touching
  // the toolbar, which could reflow under the finger.
  if (state.ui.paused || state.simulation.still || (gesture && gesture.kind !== "pan")) {
    tickClock.reset();
  } else {
    const ticks = tickClock.advance(nowMs);
    const perTick = stepsPerTick(clampSpeed(state.ui.speed));
    owedSteps += ticks * perTick;
    if (state.simulation.moony && state.simulation.daysPerUnit) {
      const { ticksPerSecond } = APP_CONFIG.simulation;
      state.simulation.moonClock += moonDays(ticks / ticksPerSecond, ticksPerSecond * perTick * APP_CONFIG.physics.timeStep * state.simulation.pace * state.simulation.daysPerUnit);
    }
    const steps = Math.floor(owedSteps);
    owedSteps -= steps;
    if (steps > 0 && state.simulation.nebula) {
      if (nebulaYears() < NEBULAE[state.simulation.nebula].end) {
        advance(steps);
        setNebulaYears(nebulaYears());
      }
    } else if (steps > 0) {
      advance(steps);
    }
  }

  const moved = gestureResult();
  const result = moved && prepare(moved, state.simulation);
  let shown = null;
  if (result) {
    const id = gesture.kind === "add" ? result[result.length - 1].id : gesture.bodyId;
    const preview = { ...state, simulation: { ...state.simulation, bodies: result, twin: null, discs: discsFor({ ...state.simulation, bodies: result }) }, ui: { ...state.ui, selectedBodyId: id } };
    const arrow = gesture.kind === "add" && gesture.dragged ? [gesture.from, gesture.to] : null;
    shown = result.find((body) => body.id === id);
    renderer.draw(preview, state.camera, { path: forecast(result, id), arrow });
  } else {
    renderer.draw(state, state.camera);
  }
  controls.updateInspector();
  const { waves } = state.simulation;
  const secondsPerUnit = state.simulation.daysPerUnit * 86400;
  updateWavePanel(state.simulation, secondsPerUnit);
  updateNebulaPanel(state.simulation);
  updateLensPanel(state.simulation);
  sound.update(waves && !state.ui.paused ? waves.frequency / secondsPerUnit * waves.config.pitch : 0, waves?.strength ?? 0);
  // While a planet is dragged, the panel shows what it would be at the new place.
  objectPanel.offer(state.simulation);
  const selected = shown?.object ? shown : bodyById(state.ui.selectedBodyId);
  objectPanel.update({
    waiting: !selected && Boolean(state.simulation.lightAu),
    light: lightOn(selected, result ?? undefined), object: selected?.object ?? objectOf(state.ui.selectedBodyId), title: selected?.name ?? "New body", placed: Boolean(selected),
    playing: Boolean(life?.ids.includes(state.ui.selectedBodyId)), time: glyphTime()
  });
  requestAnimationFrame(frame);
  window.smlStarted?.();
}

state.ui.paused = reducedMotion;
resizeCanvas();
if (!loadLink()) {
  loadScene(SCENES[0].id);
}
window.addEventListener("hashchange", loadLink);
requestAnimationFrame(frame);
