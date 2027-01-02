import { APP_CONFIG } from "./config.js";
import { SOLVERS } from "./physics/solvers/index.js";
import { FIRST_LOOK } from "./state.js";
import { resetSimulation } from "./simulation/reset.js";
import { isHalo } from "./simulation/clusters.js";
import { MAX_BODIES, copyBody, removeBody } from "./simulation/edit.js";
import { radiusOnMap } from "./simulation/contact.js";
import { roundOrbits } from "./simulation/round.js";
import { rulesOf } from "./simulation/rules.js";
import { SCENES, getScene } from "./simulation/scenes.js";
import { compareHint, paleBodies } from "./simulation/compare.js";
import { createCamera } from "./render/camera.js";
import { createRenderer } from "./render/renderer.js";
import { zoneSeen } from "./render/zone.js";
import { yearsOf } from "./simulation/nebulae.js";
import { PALETTE, asPublished, link, separate, setSlider } from "./objects/catalog.js";
import { initControls } from "./ui/controls.js";
import { initObjectPanel } from "./ui/object-panel.js";
import { drawPicture, savePicture } from "./ui/picture.js";
import { initMeasurePanel } from "./ui/measure-panel.js";
import { initHowToPlay } from "./ui/how-to-play.js";
import { initMenus } from "./ui/menus.js";
import { initNebulaPanel } from "./ui/nebula-panel.js";
import { createSound } from "./ui/sound.js";
import { initLigoPanel } from "./ui/ligo-panel.js";
import { initRayPanel } from "./ui/ray-panel.js";
import { initHolePanel } from "./ui/hole-panel.js";
import { NAMES, STRAIGHT, tiltText } from "./simulation/hole-look.js";
import { MANY_RAYS, rayText } from "./simulation/light-path.js";
import { initLineupPanel } from "./ui/lineup-panel.js";
import { initLensPanel } from "./ui/lens-panel.js";
import { initSolverGuide } from "./ui/solver-guide.js";
import { countText, initSpeedPanel } from "./ui/speed-panel.js";
import { initSpeedTable } from "./ui/speed-table.js";
import { initTidePanel } from "./ui/tide-panel.js";
import { initTurnPanel } from "./ui/turn-panel.js";
import { initWavePanel } from "./ui/wave-panel.js";
import { initWorldBar } from "./ui/world-bar.js";
import { initBodyMenu } from "./ui/body-menu.js";
import { initGestures } from "./app/gestures.js";
import { createLigo } from "./app/ligo.js";
import { createLineupRide } from "./app/lineup-ride.js";
import { createLives } from "./app/lives.js";
import { createMeasuring } from "./app/measuring.js";
import { createNews } from "./app/news.js";
import { createOpening } from "./app/opening.js";
import { readVersion, versionText } from "./app/page-version.js";
import { moonPhase } from "./simulation/moon-phase.js";
import { tideOn } from "./simulation/ocean-tides.js";
import { createComeClose } from "./app/come-close.js";
import { clampSpeed, createPassing } from "./app/passing.js";
import { createPlanetWorlds } from "./app/planet-worlds.js";
import { createRingRhythm } from "./app/ring-rhythm.js";
import { createTrueSizes } from "./app/true-sizes.js";
import { createSmoothness } from "./app/smoothness.js";
import { SPEED, createSpeedSeries } from "./app/speed-series.js";
import { createSpeedometer } from "./app/speedometer.js";
import { createSwitches } from "./app/switches.js";
import { createView } from "./app/view.js";
import { createWorld } from "./app/world.js";

const CAMERA_ZOOM_FACTOR = 1.25;

const canvas = document.getElementById("space-canvas");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const glyphTime = () => (reducedMotion ? 0 : performance.now() / 1000);
const renderer = createRenderer(canvas, { glyphTime });
const state = resetSimulation();
state.camera = createCamera(state.camera);
state.ui.newObject = PALETTE.find((item) => item.id === document.getElementById("object-kind").value).object;
const view = createView(canvas, state);
const news = createNews(state);

const world = createWorld(state, {
  onBegin(goesOn) {
    news.forgetShower();
    renderer.resetPresentation(goesOn ? [...state.simulation.bodies, ...paleBodies(state.simulation)] : null);
    passing.rest();
  }
});
const { begin, bodyById, changeObject, edit, objectOf, restartDrift, select } = world;
const lives = createLives({ state, bodyById, objectOf, changeObject });
const opening = createOpening(state, { world, view, lives, reducedMotion });
const { loadLink, loadScene, openFirst, openScene, playSceneLife, runAgain, setNebulaYears, share, showToday } = opening;
const passing = createPassing(state, { world, view, news, setNebulaYears });

const planetWorlds = createPlanetWorlds(state, { world, view, opening, lives, passing, news, renderer });
const comeClose = createComeClose(state, { world, view, opening });
const ringRhythm = createRingRhythm(state, { view });
const trueSizes = createTrueSizes(state, { renderer });
const updateWorldBar = initWorldBar(document, { onEnter: planetWorlds.enter, onBack: planetWorlds.back, onClose: comeClose.press, onRhythm: ringRhythm.press, onReal: trueSizes.press });

const bodyMenu = initBodyMenu(document);
const gestures = initGestures({ canvas, state, view, edit, select, openMenu: bodyMenu.open, findBody: (point) => renderer.findBodyAtPoint(state, state.camera, point) });

const sceneName = () => document.getElementById("scene-name").textContent;

const switches = createSwitches(state, {
  restartDrift,
  refillRocks() {
    world.refillRocks();
    news.forgetShower();
  },
  restring: world.restring,
  lawChosen: world.lawChosen,
  loadChanged: passing.judgeAnew,
  zoneSeen: () => zoneSeen(state.simulation.bodies, state.simulation.lightAu, state.camera, view.size(), window.devicePixelRatio || 1, renderer.radiusOf)
});

const controls = initControls({
  document,
  state,
  sceneIds: SCENES.map((scene) => scene.id),
  onTogglePaused() {
    state.ui.paused = !state.ui.paused;
    state.ui.held = false;
  },
  onReset() {
    runAgain();
    if (state.simulation.rules && !state.ui.adding) state.ui.hint = getScene(state.simulation.rules).hint;
    const start = world.start();
    begin(start.bodies, start.twin, start);
    playSceneLife(state.simulation.edited ? {} : getScene(state.simulation.presetId));
    if (state.simulation.twinLaw) state.ui.hint = compareHint(state.simulation);
    if (!view.isAdjusted() || state.simulation.still) view.fitScene();
    lineupRide.restart();
    Object.assign(state.ui, FIRST_LOOK);
  },
  onSceneChange(id) {
    openScene(id);
    ligo.startAnew();
  },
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
    // Choosing an object already switches adding on, so the first press after a choice leaves it on.
    state.ui.adding = state.ui.picked || !state.ui.adding;
    state.ui.picked = false;
    state.ui.hint = state.ui.adding
      ? "Tap to add a body: a light one starts on a round orbit, a heavy one at rest. Or drag to throw it."
      : "Drag a body to move it. Drag empty space to move the map.";
  },
  onToggleFollow() {
    const body = bodyById(state.ui.selectedBodyId);
    state.ui.following = Boolean(body) && !state.ui.following;
    if (state.ui.following) view.centerOn(body.position);
  },
  onDelete() {
    const body = bodyById(state.ui.selectedBodyId);
    if (!body) return;
    edit(removeBody(state.simulation.bodies, body.id));
    if (isHalo(body)) state.ui.hint = "The blue mass is gone, and with it the pull of its hot gas. The pink cloud stays only as a picture: it pulls nothing now.";
  },
  onDuplicate() {
    const body = bodyById(state.ui.selectedBodyId);
    if (!body) return;
    const gap = Math.max(0.3, 110 * (window.devicePixelRatio || 1) / state.camera.zoom, 3 * radiusOnMap(body, state.simulation.au));
    const copied = copyBody(state.simulation, body.id, gap);
    if (!copied) {
      state.ui.hint = `The limit is ${MAX_BODIES} bodies. Delete one first.`;
      return;
    }
    edit(copied.bodies);
    select(copied.bodies.at(-1).id);
    state.ui.hint = copied.crowded ? "Three or more heavy bodies rarely stay together: some will be thrown out, in nature too."
      : copied.pair ? "Here is the copy. The two circle each other, and all others keep their speeds."
      : "Here is the copy. Drag it where you want it.";
  },
  onRound() {
    const { simulation } = state;
    const round = roundOrbits(simulation.bodies);
    if (!round) return;
    edit(round.bodies, { ...simulation, crowd: round.settle(simulation.crowd), rocks: round.settle(simulation.rocks) });
    state.ui.hint = "Everything got a round orbit, in the place where it was. Heavy neighbors can still disturb it. In nature nobody does this: it is your push.";
  },
  ...switches,
  onToggleTwin() {
    world.toggleTwin();
  },
  onToggleCompare() {
    world.toggleComparison();
    passing.judgeAnew();
  },
  async onSavePicture() {
    const title = sceneName();
    await savePicture(drawPicture(state, { title, trails: renderer.trails, mapSize: view.size(), glyphTime }), `space-model-lab-${state.simulation.presetId}`);
    state.ui.hint = "Picture ready: 1080 by 1920, the size of a story.";
  },
  onShare: share
});

const measuring = createMeasuring(state, { view, edit, select, objectOf, changeObject });
const updateMeasurePanel = initMeasurePanel({ document, state, ...measuring });
initMenus(document);

const speedometer = createSpeedometer(APP_CONFIG.simulation);
const updateSpeedPanel = initSpeedPanel(document);
let beforeTests = null; // what to bring back after the tests
const speedSeries = createSpeedSeries({
  apply(test) {
    passing.judgeAnew();
    Object.assign(state.ui, { solver: test.solver, speed: SPEED, paused: false });
    state.simulation.many = test.many;
    loadScene(test.scene);
    speedometer.clear();
  },
  holds: (test) => state.simulation.presetId === test.scene && state.simulation.solver === test.solver && state.simulation.many === test.many
    && state.ui.speed === SPEED && !state.ui.paused && !state.simulation.edited && !state.simulation.twin && !gestures.holdsBody(),
  describe: () => countText(state.simulation),
  restore() {
    const { ui, many, used, scene, edited, own } = beforeTests;
    state.simulation.many = many;
    Object.assign(state.ui, ui);
    if (scene !== "shared-link" || !loadLink({ solver: used, many })) loadScene(scene);
    state.ui.speed = ui.speed; // a link opens at a speed of its own
    if (edited && scene !== "shared-link") {
      Object.assign(state.simulation, { edited: true, solver: used });
      begin(own.bodies, own.twin, own);
      view.fit();
    }
  },
  letGo(test) {
    const { ui, many } = beforeTests;
    const { simulation } = state;
    const { hint } = state.ui;
    const scene = simulation.presetId === test.scene ? null : getScene(simulation.presetId);
    const open = scene ?? getScene(test.scene);
    const before = ui.solver ?? rulesOf(open).solver;
    const chosen = state.ui.solver !== test.solver; // by the visitor, during the test
    if (!open.solver && simulation.solver === test.solver && before !== test.solver) switches.onSolver(before); // other scenes have a way of their own
    if (!chosen) state.ui.solver = ui.solver;
    if (simulation.many === test.many && many !== test.many) switches.onMany(many);
    if (!scene && state.ui.speed === SPEED) state.ui.speed = ui.speed; // another scene opens at a speed of its own
    state.ui.hint = hint;
  }
});
const updateSpeedTable = initSpeedTable(document, {
  onRun() {
    planetWorlds.back(); // the tests open scenes of their own, and bring back the large map
    const { solver, speed, paused } = state.ui;
    const { many, presetId, edited, solver: used } = state.simulation;
    beforeTests = { ui: { solver, speed, paused }, many, used, scene: presetId, edited, own: world.start() };
    speedSeries.start();
    readVersion().then((version) => { document.getElementById("speed-version").textContent = versionText(version); });
  },
  onClose: speedSeries.close
});

const sound = createSound();
const updateSolverGuide = initSolverGuide(document, SOLVERS);
const updateTurnPanel = initTurnPanel(document);
const updateTidePanel = initTidePanel(document);
const updateWavePanel = initWavePanel(document, sound);
const ligo = createLigo(state);
const updateLigoPanel = initLigoPanel(document, ligo);
const updateLensPanel = initLensPanel(document);

const lineupRide = createLineupRide(state, { view, select, reducedMotion });
const updateLineupPanel = initLineupPanel(document, { onSlide: lineupRide.slide, onNext: lineupRide.next });
const updateRayPanel = initRayPanel(document, {
  onAim(aim) {
    state.ui.aim = aim;
  },
  onMany() {
    state.ui.manyRays = !state.ui.manyRays;
    state.ui.hint = state.ui.manyRays ? MANY_RAYS : getScene("light-ray").hint;
  }
});
const sayLook = (text) => { state.ui.hint = text ?? getScene("hole-look").hint; };
const updateHolePanel = initHolePanel(document, {
  onTilt(tilt) {
    state.ui.tilt = tilt;
  },
  onNames() {
    state.ui.holeNames = !state.ui.holeNames;
    sayLook(state.ui.holeNames ? NAMES : null);
  },
  onStraight() {
    state.ui.straight = !state.ui.straight;
    sayLook(state.ui.straight ? STRAIGHT : null);
  }
});
const updateNebulaPanel = initNebulaPanel(document, { onYears: setNebulaYears, onToday: showToday });

const objectPanel = initObjectPanel({
  document,
  onPick(item, silent = false) {
    state.ui.newObject = item.object;
    if (silent) return;
    select(null);
    state.ui.adding = true;
    state.ui.picked = true;
    state.ui.hint = `${item.name}: tap to add it, or drag to throw it.`;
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
  onPublished() {
    const id = state.ui.selectedBodyId;
    lives.stop();
    changeObject(id, asPublished(objectOf(id)) ?? objectOf(id));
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

const watchSmoothness = createSmoothness(state);

function frame(nowMs) {
  view.resize();
  if (!speedSeries.state().running) watchSmoothness(nowMs); // the test loads the device on purpose

  let kept = null; // ticks carried out, for the speed test
  const begun = performance.now();
  lives.play(nowMs);
  lineupRide.play(nowMs);
  measuring.follow();
  // Moving or adding a body holds the world still, moving the map does not. This works without touching
  // the toolbar, which could reflow under the finger.
  if (state.ui.paused || state.simulation.still || gestures.holdsBody()) {
    passing.rest();
  } else {
    kept = passing.move(nowMs);
  }

  const computed = performance.now();
  const preview = gestures.preview();
  renderer.draw(preview?.state ?? state, state.camera, preview?.overlay);
  const drawn = performance.now();
  controls.updateInspector();
  updateWorldBar(planetWorlds.look(), comeClose.offer(), ringRhythm.offer(), trueSizes.offer());
  const { waves } = state.simulation;
  const secondsPerUnit = state.simulation.daysPerUnit * 86400;
  updateWavePanel(state.simulation, secondsPerUnit);
  updateLigoPanel(ligo.look());
  updateNebulaPanel(state.simulation);
  updateLineupPanel(lineupRide.look());
  updateRayPanel(state.simulation.rays ? { aim: state.ui.aim, many: state.ui.manyRays, text: rayText(state.ui.aim) } : null);
  const { tilt, straight, holeNames } = state.ui;
  updateHolePanel(state.simulation.look ? { tilt, straight, names: holeNames, text: tiltText(tilt, straight) } : null);
  updateLensPanel(state.simulation);
  updateTurnPanel(state.simulation, state.ui.solver, state.ui.selectedBodyId);
  const { simulation: seen } = preview?.state ?? state;
  updateTidePanel(tideOn(seen), moonPhase(seen), !document.getElementById("turn-panel").hidden);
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
    light: world.lightOn(selected, preview?.bodies), object: selected?.object ?? objectOf(state.ui.selectedBodyId), title: selected?.name ?? "New body", placed: Boolean(selected),
    playing: lives.isPlaying(state.ui.selectedBodyId), time: glyphTime()
  });
  requestAnimationFrame(frame);
  window.smlStarted?.();
}

state.ui.paused = reducedMotion;
initHowToPlay(document, new URLSearchParams(location.search).has("how"));
const askedTest = new URLSearchParams(location.search).get("speed"); // ?speed shows the numbers, ?speed=all runs all tests
state.ui.speedTest = askedTest !== null && askedTest !== "all";
view.resize();
openFirst(SCENES[0].id);
if (askedTest === "all") document.getElementById("speed-test-all").click();
window.addEventListener("hashchange", () => loadLink());
requestAnimationFrame(frame);
