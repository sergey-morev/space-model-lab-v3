import { APP_CONFIG } from "./config.js";
import { SOLVERS, solverOf } from "./physics/solvers/index.js";
import { resetSimulation } from "./simulation/reset.js";
import { stepSimulation } from "./simulation/step.js";
import { createTickClock, stepsPerTick } from "./simulation/clock.js";
import { compareInvariantSnapshot, createInvariantSnapshot, computeRelativeMotion } from "./simulation/diagnostics.js";
import { decodeBodies, encodeBodies, largestSeparation, makeTwin, removeBody, setObject } from "./simulation/edit.js";
import { clusterFor, crowdFor, discsFor, fits, prepare, rocksFor, rulesOf, tidesFor } from "./simulation/rules.js";
import { clusterEnergy } from "./simulation/clusters.js";
import { refreshDiscs } from "./simulation/discs.js";
import { RETIRED, SCENES, getScene } from "./simulation/scenes.js";
import { createCamera } from "./render/camera.js";
import { createRenderer } from "./render/renderer.js";
import { NEBULAE, ageCenter, storyAt, yearsOf } from "./simulation/nebulae.js";
import { lampsOf, lightAt, warm, warmPlanets } from "./simulation/starlight.js";
import { createTurning } from "./simulation/turning.js";
import { paceOf } from "./simulation/pace.js";
import { createWaves } from "./simulation/waves.js";
import { PALETTE, inferObject, link, separate, setSlider } from "./objects/catalog.js";
import { moonDays } from "./simulation/moons.js";
import { initControls } from "./ui/controls.js";
import { initObjectPanel } from "./ui/object-panel.js";
import { drawPicture, savePicture } from "./ui/picture.js";
import { initMeasurePanel } from "./ui/measure-panel.js";
import { initMoreMenu } from "./ui/more-menu.js";
import { initNebulaPanel } from "./ui/nebula-panel.js";
import { createSound } from "./ui/sound.js";
import { initLensPanel } from "./ui/lens-panel.js";
import { initSolverGuide } from "./ui/solver-guide.js";
import { countText, initSpeedPanel } from "./ui/speed-panel.js";
import { initSpeedTable } from "./ui/speed-table.js";
import { initTurnPanel } from "./ui/turn-panel.js";
import { initWavePanel } from "./ui/wave-panel.js";
import { initGestures } from "./app/gestures.js";
import { createLives } from "./app/lives.js";
import { createMeasuring } from "./app/measuring.js";
import { createNews } from "./app/news.js";
import { readVersion, versionText } from "./app/page-version.js";
import { SPEED, createSpeedSeries } from "./app/speed-series.js";
import { createSpeedometer } from "./app/speedometer.js";
import { createSwitches } from "./app/switches.js";
import { createView } from "./app/view.js";

const MIN_SPEED = 1;
const MAX_SPEED = 30;
const CAMERA_ZOOM_FACTOR = 1.25;
const MAX_STEPPING_MS = 12;

const canvas = document.getElementById("space-canvas");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const glyphTime = () => (reducedMotion ? 0 : performance.now() / 1000);
const renderer = createRenderer(canvas, { glyphTime });
const state = resetSimulation();
state.camera = createCamera(state.camera);
state.ui.newObject = PALETTE.find((item) => item.id === document.getElementById("object-kind").value).object;
const tickClock = createTickClock();
const view = createView(canvas, state);
const news = createNews(state);

let start = { bodies: [], twin: false };
let owedSteps = 0; // part of a step still to come, at slow speeds
let lateFrames = 0; // in a row, in which the steps did not fit into the time of a frame
let warned = false;
const inferred = new Map(); // objects guessed for bodies that came with a mass only

function snapshotOf(bodies) {
  const snapshot = createInvariantSnapshot(bodies, { softeningLength: solverOf(state.simulation).softeningLength });
  if (state.simulation.clusters) snapshot.totalEnergy = clusterEnergy(bodies);
  Object.assign(snapshot, solverOf(state.simulation).invariants?.(bodies, state.simulation));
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
  state.simulation.turning = null;
  state.simulation.measure = null;
  if (state.simulation.waves) state.simulation.waves.radiated = 0;
  if (state.simulation.discs) state.simulation.discs.lost = 0;
  state.diagnostics.reference = snapshotOf(state.simulation.bodies);
  updateDiagnosticsCurrent();
}

const lives = createLives({ state, bodyById, objectOf, changeObject });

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
  news.forgetShower();
  state.simulation.turning = null;
  state.simulation.measure = null;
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

// Some scenes open with a star life already playing.
const playSceneLife = (scene) => lives.start(reducedMotion ? null : scene.life);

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
  Object.assign(state.simulation, { presetId: scene.id, note: scene.note, edited: false, ...rulesOf(scene), solver: scene.solver ?? state.ui.solver });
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
  view.fit(scene.view);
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
  Object.assign(state.simulation, { presetId: "shared-link", note: rules?.note ?? "Opened from a shared link.", edited: true, ...rulesOf(rules), solver: rules?.solver ?? state.ui.solver });
  showAbout();
  select(null);
  lives.stop();
  state.ui.adding = false;
  state.ui.zone = Boolean(rules?.zone);
  state.ui.sizes = Boolean(rules?.sizes);
  state.ui.hint = "Opened from a link. Drag any body to a new place.";
  begin(bodies, match[1] === "twin");
  view.fit();
  return true;
}

function clampSpeed(speed) {
  return Number.isFinite(speed) ? Math.max(MIN_SPEED, Math.min(MAX_SPEED, Math.trunc(speed))) : MIN_SPEED;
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
  const watched = state.ui.selectedBodyId ?? state.simulation.watch;
  if (watched && state.simulation.turning?.id !== watched) state.simulation.turning = createTurning(watched);
  const before = cameraTarget();
  const deadline = performance.now() + MAX_STEPPING_MS;
  const marks = news.marks();
  let late = false;
  let done = 0;
  for (; done < steps && !late; done += 1) {
    stepSimulation(state);
    if (state.simulation.twin) {
      state.simulation.twin = solverOf(state.simulation).step(state.simulation.twin, APP_CONFIG.physics.timeStep * state.simulation.pace, state.simulation);
    }
    // A slow device runs slower instead of freezing; physics steps are never enlarged.
    late = performance.now() > deadline;
  }
  lateFrames = late ? lateFrames + 1 : 0;
  if (lateFrames > 40 && !warned) {
    warned = true;
    state.ui.hint = state.simulation.rocks ? "This device cannot keep up, so time runs slower. Fewer asteroids, a simpler gravity or a lower speed help." : "This device cannot keep up, so time runs slower than the speed says.";
  }
  state.simulation.bodies = warmPlanets(state.simulation.bodies, state.simulation.lightAu);
  if (news.tell(marks)) {
    if (state.ui.selectedBodyId && !bodyById(state.ui.selectedBodyId)) select(null);
    restartDrift();
  }
  updateDiagnosticsCurrent();
  const after = cameraTarget();
  if (before && after) view.follow(before, after);
  return done;
}

const gestures = initGestures({ canvas, state, view, edit, select, findBody: (point) => renderer.findBodyAtPoint(state, state.camera, point) });

const groups = {};
for (const { id, group } of SCENES) (groups[group] ??= []).push(id);

function openScene(id) {
  // Drop a shared start from the address, so a reload does not bring it back.
  if (location.hash) history.replaceState(null, "", location.pathname);
  loadScene(id);
}

const sceneName = () => document.getElementById(`scene-${state.simulation.presetId}`)?.textContent ?? "My world";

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
    if (!view.isAdjusted() || state.simulation.still) view.fitScene();
  },
  onGroupChange(group) {
    if (group !== state.ui.sceneGroup || state.simulation.presetId === "shared-link") openScene(groups[group][0]);
  },
  onSceneChange: openScene,
  onSpeedChange(speed) {
    state.ui.speed = clampSpeed(speed);
  },
  onZoomIn() {
    view.zoomBy(CAMERA_ZOOM_FACTOR);
  },
  onZoomOut() {
    view.zoomBy(1 / CAMERA_ZOOM_FACTOR);
  },
  onFit() {
    view.fit();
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
    if (state.ui.following) view.centerOn(body.position);
  },
  onDelete() {
    if (state.ui.selectedBodyId) {
      edit(removeBody(state.simulation.bodies, state.ui.selectedBodyId));
    }
  },
  ...createSwitches(state, {
    restartDrift,
    refillRocks() {
      start = { ...start, rocks: rocksFor({ ...state.simulation, bodies: start.bodies }) };
      state.simulation.rocks = rocksFor(state.simulation);
      news.forgetShower();
    },
    restring() {
      if (!state.simulation.crowded?.rings) return;
      start = { ...start, crowd: crowdFor({ ...state.simulation, bodies: start.bodies }) };
      state.simulation.crowd = crowdFor(state.simulation);
    },
    loadChanged() {
      [lateFrames, warned] = [0, false];
    }
  }),
  onToggleTwin() {
    begin(state.simulation.bodies, !state.simulation.twin);
  },
  async onSavePicture() {
    const title = sceneName();
    await savePicture(drawPicture(state, { title, trails: renderer.trails, mapSize: view.size(), glyphTime }), `space-model-lab-${state.simulation.presetId}`);
    state.ui.hint = "Picture ready: 1080 by 1920, the size of a story.";
  },
  async onShare() {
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
});

const measuring = createMeasuring(state, { view, edit, select, objectOf, changeObject });
const updateMeasurePanel = initMeasurePanel({ document, state, ...measuring });
initMoreMenu(document);

const speedometer = createSpeedometer(APP_CONFIG.simulation);
const updateSpeedPanel = initSpeedPanel(document);
let beforeTests = null; // what to bring back after the tests
const speedSeries = createSpeedSeries({
  apply(test) {
    [lateFrames, warned] = [0, false];
    Object.assign(state.ui, { solver: test.solver, speed: SPEED, paused: false });
    state.simulation.many = test.many;
    loadScene(test.scene);
    speedometer.clear();
  },
  holds: (test) => state.simulation.presetId === test.scene && state.simulation.solver === test.solver && state.simulation.many === test.many
    && state.ui.speed === SPEED && !state.ui.paused && !state.simulation.edited && !state.simulation.twin && !gestures.holdsBody(),
  describe: () => countText(state.simulation),
  restore() {
    const { ui, many, scene, edited, own } = beforeTests;
    state.simulation.many = many;
    Object.assign(state.ui, ui);
    if (scene !== "shared-link" || !loadLink()) loadScene(scene);
    if (edited && scene !== "shared-link") {
      state.simulation.edited = true;
      begin(own.bodies, own.twin, own);
      view.fit();
    }
  }
});
const updateSpeedTable = initSpeedTable(document, {
  onRun() {
    const { solver, speed, paused } = state.ui;
    const { many, presetId, edited } = state.simulation;
    beforeTests = { ui: { solver, speed, paused }, many, scene: presetId, edited, own: start };
    speedSeries.start();
    readVersion().then((version) => { document.getElementById("speed-version").textContent = versionText(version); });
  },
  onClose: speedSeries.close
});

const sound = createSound();
const updateSolverGuide = initSolverGuide(document, SOLVERS);
const updateTurnPanel = initTurnPanel(document);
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
    if (name === "life") lives.stop();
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
    if (lives.isPlaying(id)) {
      lives.stop();
      return;
    }
    if (objectOf(id).life >= (objectOf(id).kind === "star" ? 1 : 0.8)) changeObject(id, setSlider(objectOf(id), "life", 0));
    lives.start([id]);
  }
});

function frame(nowMs) {
  view.resize();

  let kept = null; // ticks carried out, for the speed test
  const begun = performance.now();
  lives.play(nowMs);
  measuring.follow();
  // Moving or adding a body holds the world still, moving the map does not. This works without touching
  // the toolbar, which could reflow under the finger.
  if (state.ui.paused || state.simulation.still || gestures.holdsBody()) {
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
    kept = ticks;
    if (steps > 0 && state.simulation.nebula) {
      if (nebulaYears() < NEBULAE[state.simulation.nebula].end) {
        advance(steps);
        setNebulaYears(nebulaYears());
      }
    } else if (steps > 0) {
      kept -= (steps - advance(steps)) / perTick;
    }
  }

  const computed = performance.now();
  const preview = gestures.preview();
  renderer.draw(preview?.state ?? state, state.camera, preview?.overlay);
  const drawn = performance.now();
  controls.updateInspector();
  const { waves } = state.simulation;
  const secondsPerUnit = state.simulation.daysPerUnit * 86400;
  updateWavePanel(state.simulation, secondsPerUnit);
  updateNebulaPanel(state.simulation);
  updateLensPanel(state.simulation);
  updateTurnPanel(state.simulation);
  measuring.follow();
  updateMeasurePanel();
  updateSolverGuide(state.simulation);
  const testing = speedSeries.state().running;
  if (!state.ui.speedTest && !testing) speedometer.clear();
  const reading = state.ui.speedTest || testing ? speedometer.frame(nowMs, { ticks: kept, physics: computed - begun, drawing: drawn - computed }) : null;
  updateSpeedPanel(state, reading, sceneName());
  speedSeries.frame(nowMs, reading);
  updateSpeedTable(speedSeries.state());
  sound.update(waves && !state.ui.paused ? waves.frequency / secondsPerUnit * waves.config.pitch : 0, waves?.strength ?? 0);
  // While a planet is dragged, the panel shows what it would be at the new place.
  objectPanel.offer(state.simulation);
  const selected = preview?.held.object ? preview.held : bodyById(state.ui.selectedBodyId);
  objectPanel.update({
    waiting: !selected && Boolean(state.simulation.lightAu),
    light: lightOn(selected, preview?.bodies), object: selected?.object ?? objectOf(state.ui.selectedBodyId), title: selected?.name ?? "New body", placed: Boolean(selected),
    playing: lives.isPlaying(state.ui.selectedBodyId), time: glyphTime()
  });
  requestAnimationFrame(frame);
  window.smlStarted?.();
}

state.ui.paused = reducedMotion;
const askedTest = new URLSearchParams(location.search).get("speed"); // ?speed shows the numbers, ?speed=all runs all tests
state.ui.speedTest = askedTest !== null && askedTest !== "all";
view.resize();
if (!loadLink()) {
  loadScene(SCENES[0].id);
}
if (askedTest === "all") document.getElementById("speed-test-all").click();
window.addEventListener("hashchange", loadLink);
requestAnimationFrame(frame);
