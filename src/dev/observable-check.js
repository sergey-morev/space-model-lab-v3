import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  compareInvariantSnapshot,
  computeBarycenter,
  computeRelativeMotion,
  createInvariantSnapshot
} from "../simulation/diagnostics.js";
import { initControls } from "../ui/controls.js";
import { resetSimulation } from "../simulation/reset.js";
import { createTickClock } from "../simulation/clock.js";
import { BASELINE_PRESET_ID, HIERARCHY_PRESET_ID } from "../simulation/presets.js";
import { SCENES } from "../simulation/scenes.js";

const EPSILON = 1e-12;
const SCENE_IDS = SCENES.map((scene) => scene.id);

function assertNear(actual, expected, message) {
  assert.ok(
    Math.abs(actual - expected) <= EPSILON,
    `${message}: expected ${expected}, received ${actual}`
  );
}

function createBody(overrides = {}) {
  return {
    id: overrides.id ?? "body",
    name: overrides.name ?? "Body",
    role: overrides.role ?? "test",
    mass: overrides.mass ?? 1,
    position: {
      x: overrides.position?.x ?? 0,
      y: overrides.position?.y ?? 0
    },
    velocity: {
      x: overrides.velocity?.x ?? 0,
      y: overrides.velocity?.y ?? 0
    },
    acceleration: {
      x: overrides.acceleration?.x ?? 0,
      y: overrides.acceleration?.y ?? 0
    },
    visualRadius: overrides.visualRadius ?? 4,
    color: overrides.color ?? "#ffffff"
  };
}

function assertBarycenterBehavior() {
  const equalMass = computeBarycenter([
    createBody({ mass: 1, position: { x: -1, y: 0 } }),
    createBody({ mass: 1, position: { x: 1, y: 0 } })
  ]);

  assert.equal(equalMass.finite, true);
  assertNear(equalMass.x, 0, "equal-mass barycenter x");
  assertNear(equalMass.y, 0, "equal-mass barycenter y");

  const weighted = computeBarycenter([
    createBody({ mass: 3, position: { x: 0, y: 0 } }),
    createBody({ mass: 1, position: { x: 4, y: 0 } })
  ]);

  assert.equal(weighted.finite, true);
  assertNear(weighted.x, 1, "weighted barycenter x");
  assertNear(weighted.y, 0, "weighted barycenter y");

  const zeroMass = computeBarycenter([
    createBody({ mass: 0, position: { x: -1, y: 0 } }),
    createBody({ mass: 0, position: { x: 1, y: 0 } })
  ]);

  assert.equal(zeroMass.finite, false);
  assert.equal(zeroMass.totalMass, 0);

  const nonFiniteMass = computeBarycenter([
    createBody({ mass: Infinity, position: { x: 0, y: 0 } })
  ]);
  assert.equal(nonFiniteMass.finite, false);

  const nonFinitePosition = computeBarycenter([
    createBody({ mass: 1, position: { x: NaN, y: 0 } })
  ]);
  assert.equal(nonFinitePosition.finite, false);
}

function assertInvariantSnapshotBehavior() {
  const bodies = [
    createBody({ id: "a", mass: 3, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0.1 } }),
    createBody({ id: "b", mass: 1, position: { x: 4, y: 0 }, velocity: { x: 0, y: -0.3 } })
  ];
  const before = JSON.stringify(bodies);
  const snapshot = createInvariantSnapshot(bodies);
  const after = JSON.stringify(bodies);

  assert.equal(after, before, "createInvariantSnapshot must not mutate bodies");
  assert.equal(typeof snapshot.totalEnergy, "number");
  assert.ok("totalMomentum" in snapshot);
  assert.equal(typeof snapshot.momentumMagnitude, "number");
  assert.equal(typeof snapshot.totalAngularMomentum, "number");
  assert.ok("finite" in snapshot);
  assert.ok("barycenter" in snapshot);
  assert.deepEqual(Object.keys(snapshot.barycenter).sort(), ["finite", "totalMass", "x", "y"]);
  assert.equal(snapshot.barycenter.finite, true);
  assertNear(snapshot.barycenter.x, 1, "snapshot barycenter x");
}

function assertComparisonBoundary() {
  const reference = createInvariantSnapshot([
    createBody({ id: "a", mass: 3, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0.1 } }),
    createBody({ id: "b", mass: 1, position: { x: 4, y: 0 }, velocity: { x: 0, y: -0.3 } })
  ]);
  const current = createInvariantSnapshot([
    createBody({ id: "a", mass: 3, position: { x: 0.1, y: 0 }, velocity: { x: 0, y: 0.1 } }),
    createBody({ id: "b", mass: 1, position: { x: 4.1, y: 0 }, velocity: { x: 0, y: -0.3 } })
  ]);
  const comparison = compareInvariantSnapshot(reference, current);

  assert.equal(Object.hasOwn(comparison, "barycenter"), false);
  assert.equal(Object.keys(comparison).some((key) => key.toLowerCase().includes("bary")), false);
  assert.ok("relativeEnergyDrift" in comparison);
  assert.ok("momentumDrift" in comparison);
  assert.ok("relativeAngularMomentumDrift" in comparison);
}

class FakeElement {
  constructor() {
    this.value = "";
    this.textContent = "";
    this.hidden = false;
    this.style = {};
    this.attributes = new Map();
    this.listeners = new Map();
    const classes = new Set();
    this.classList = {
      toggle(name, enabled) {
        if (enabled) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains(name) {
        return classes.has(name);
      }
    };
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  toggleAttribute(name, enabled) {
    if (enabled) {
      this.attributes.set(name, "");
    } else {
      this.attributes.delete(name);
    }
    return enabled;
  }
}

function createFakeDocument() {
  const markup = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const elements = new Map();
  for (const [, id] of markup.matchAll(/\bid="([^"]+)"/g)) {
    assert.equal(elements.has(id), false, `duplicate HTML id: ${id}`);
    if (id === "space-canvas") {
      continue;
    }
    elements.set(id, new FakeElement());
  }

  return {
    getElementById(id) {
      const element = elements.get(id);
      assert.ok(element, `missing fake DOM element: ${id}`);
      return element;
    },
    elements,
    markup
  };
}

function assertTelemetryRendering() {
  const fakeDocument = createFakeDocument();
  const state = {
    simulation: {
      bodies: [createBody({ id: "sun", name: "Sun", position: { x: 3, y: 4 }, velocity: { x: 0.3, y: 0.4 } })],
      status: "ready",
      presetId: "test-preset",
      time: 0,
      stepCount: 0,
      note: "observable-check fixture"
    },
    diagnostics: {
      reference: null,
      current: {
        totalEnergy: -1.25,
        totalMomentum: { x: 0, y: 0 },
        momentumMagnitude: 0,
        totalAngularMomentum: 0.5,
        barycenter: { x: 0, y: 0, totalMass: 1, finite: true },
        finite: true
      },
      comparison: {
        relativeEnergyDrift: 1e-8,
        relativeAngularMomentumDrift: 2e-9
      }
    },
    camera: {
      zoom: 180
    },
    ui: {
      paused: true,
      selectedBodyId: null,
      speed: 1
    }
  };

  let resetCalls = 0;
  const calls = [];
  const controls = initControls({
    document: fakeDocument,
    state,
    onTogglePaused() { state.ui.paused = !state.ui.paused; },
    onReset() { resetCalls += 1; },
    sceneIds: SCENE_IDS,
    onSceneChange() {},
    onFit() { calls.push("fit"); },
    onToggleAdding() { state.ui.adding = !state.ui.adding; },
    onToggleFollow() { calls.push("follow"); },
    onDelete() { calls.push("delete"); },
    onToggleTwin() { state.simulation.twin = state.simulation.twin ? null : []; },
    onShare() { calls.push("share"); },
    onSpeedChange(speed) { state.ui.speed = Math.max(1, Math.min(4, Math.trunc(speed))); },
    onZoomIn() { state.camera.zoom += 20; },
    onZoomOut() { state.camera.zoom -= 20; }
  });

  function node(id) { return fakeDocument.getElementById(id); }
  function assertText(id, expected) { assert.equal(node(id).textContent, expected, id); }
  function dispatch(id, type) {
    const listener = node(id).listeners.get(type);
    assert.ok(listener, `missing ${type} listener: ${id}`);
    listener();
  }

  for (const label of ["Invariant telemetry", "Energy", "Delta E / E", "|P|", "Delta L / L"]) {
    assert.ok(fakeDocument.markup.includes(label), `HTML telemetry label missing: ${label}`);
  }
  assertText("metric-energy", "-1.2500000000e+0");
  assertText("metric-energy-drift", "1.000000e-8");
  assertText("metric-momentum", "0");
  assertText("metric-angular-drift", "2.000000e-9");
  assert.equal(node("play-icon").attributes.has("hidden"), false);
  assert.equal(node("pause-icon").attributes.has("hidden"), true);
  assert.equal(node("selection-empty").hidden, false);
  assert.equal(node("selection-details").hidden, true);
  assertText("simulation-selected", "none");
  assert.equal(node("delete-body").disabled, true, "nothing to delete without a selection");

  state.ui.selectedBodyId = "sun";
  const beforeDisplay = structuredClone(state);
  controls.updateInspector();
  assert.deepEqual(state, beforeDisplay, "inspector must not mutate app or body state");
  assert.equal(node("selection-details").hidden, false);
  assert.equal(node("selection-empty").hidden, true);
  assertText("body-name", "Sun");
  assertText("body-distance", "5.000000");
  assertText("body-speed", "0.500000");
  assertText("body-position-x", "3.000000");
  assertText("body-velocity-y", "0.400000");

  // Stepping replaces body objects; the inspector must resolve the selected ID again.
  state.simulation.bodies = [createBody({ id: "sun", name: "Sun", position: { x: 0, y: 2 }, velocity: { x: 0, y: 1 } })];
  state.simulation.time = 0.25;
  state.simulation.stepCount = 250;
  state.diagnostics.current.totalEnergy = -1.2;
  controls.updateInspector();
  assertText("body-distance", "2.000000");
  assertText("body-speed", "1.000000");
  assertText("metric-energy", "-1.2000000000e+0");
  assertText("simulation-time", "0.250");
  assertText("footer-steps", "250");

  dispatch("toggle-run", "click");
  assertText("toggle-run-label", "Pause");
  assert.equal(node("toggle-run").attributes.get("aria-pressed"), "true");
  assert.equal(node("play-icon").attributes.has("hidden"), true);
  assert.equal(node("pause-icon").attributes.has("hidden"), false);
  dispatch("toggle-run", "click");
  assertText("toggle-run-label", "Play");
  assert.equal(node("toggle-run").attributes.get("aria-pressed"), "false");
  assert.equal(node("play-icon").attributes.has("hidden"), false);
  assert.equal(node("pause-icon").attributes.has("hidden"), true);

  node("speed-control").value = "4";
  dispatch("speed-control", "input");
  assert.equal(state.ui.speed, 4);
  assertText("speed-value", "4");
  assertText("simulation-speed", "0.29"); // below speed 10 each notch is almost twice as slow, see clock.js
  dispatch("zoom-in", "click");
  assert.equal(state.camera.zoom, 200);
  assertText("zoom-value", "200");
  dispatch("zoom-out", "click");
  assert.equal(state.camera.zoom, 180);
  dispatch("reset-sim", "click");
  assert.equal(resetCalls, 1, "Reset must call the composition callback");

  assert.equal(node("delete-body").disabled, false);
  dispatch("fit-view", "click");
  dispatch("delete-body", "click");
  dispatch("share-link", "click");
  dispatch("toggle-follow", "click");
  assert.deepEqual(calls, ["fit", "delete", "share", "follow"]);
  for (const id of ["toggle-adding", "toggle-twin"]) {
    assert.equal(node(id).attributes.get("aria-pressed"), "false");
    dispatch(id, "click");
    assert.equal(node(id).attributes.get("aria-pressed"), "true");
  }

  // The warning follows the accepted drift tolerance and stays quiet near zero energy.
  for (const [totalEnergy, relativeEnergyDrift, hidden] of [[-1, 1e-4, true], [-1, 1e-2, false], [-1, NaN, false], [0, 5, true]]) {
    state.diagnostics.reference = { totalEnergy };
    state.diagnostics.comparison.relativeEnergyDrift = relativeEnergyDrift;
    controls.updateInspector();
    assert.equal(node("accuracy-warning").hidden, hidden, `warning at energy ${totalEnergy}, drift ${relativeEnergyDrift}`);
  }

  state.diagnostics.current = null;
  state.diagnostics.comparison = null;
  state.simulation.bodies = [createBody({ id: "sun", mass: Infinity, position: { x: NaN, y: 1 }, velocity: { x: 0, y: Infinity }, visualRadius: NaN })];
  controls.updateInspector();
  for (const id of ["metric-energy", "metric-energy-drift", "metric-momentum", "metric-angular-drift", "body-mass", "body-distance", "body-speed", "body-radius"]) {
    assertText(id, "n/a");
  }
  state.ui.selectedBodyId = null;
  controls.updateInspector();
  assert.equal(node("selection-details").hidden, true);
  assert.equal(node("selection-empty").hidden, false);
  assertText("footer-selected", "none");
}

function runCheck(name, check) {
  check();
  console.log(`PASS: ${name}`);
}

function assertScenarioRendering() {
  const fakeDocument = createFakeDocument();
  const state = resetSimulation();
  const load = (id) => {
    state.simulation = resetSimulation(id).simulation;
    state.ui.paused = true;
    state.ui.selectedBodyId = null;
    const snapshot = createInvariantSnapshot(state.simulation.bodies);
    snapshot.relativeMotionByBodyId = computeRelativeMotion(state.simulation.bodies);
    state.diagnostics.reference = snapshot;
    state.diagnostics.current = snapshot;
    state.diagnostics.comparison = compareInvariantSnapshot(snapshot, snapshot);
  };
  load(BASELINE_PRESET_ID);
  // The accepted presets have no tabs on the page any more, so they get two of their own here.
  const presetIds = [BASELINE_PRESET_ID, HIERARCHY_PRESET_ID];
  for (const id of presetIds) fakeDocument.elements.set(`scene-${id}`, new FakeElement());
  let scenarioCalls = 0;
  const controls = initControls({
    document: fakeDocument, state,
    sceneIds: presetIds,
    onSceneChange(id) { scenarioCalls += 1; load(id); },
    onReset() { load(state.simulation.presetId); },
    onTogglePaused() { state.ui.paused = !state.ui.paused; },
    onSpeedChange(speed) { state.ui.speed = speed; },
    onZoomIn() {}, onZoomOut() {}, onFit() {}, onToggleAdding() {}, onToggleFollow() {}, onDelete() {}, onToggleTwin() {}, onShare() {}
  });
  const node = (id) => fakeDocument.getElementById(id);
  const dispatch = (id, type) => node(id).listeners.get(type)();
  const activeTabs = () => presetIds.filter((id) => node(`scene-${id}`).attributes.get("aria-pressed") === "true");
  assert.deepEqual(activeTabs(), [BASELINE_PRESET_ID]);
  state.ui.selectedBodyId = "sun";
  controls.updateInspector();
  assert.equal(node("body-reference").textContent, "none / n/a");
  assert.equal(node("body-reference-distance").textContent, "n/a");
  node("speed-control").value = "4";
  dispatch("speed-control", "input");
  state.ui.paused = false;
  dispatch(`scene-${HIERARCHY_PRESET_ID}`, "click");
  assert.equal(scenarioCalls, 1, "a tab routes through composition callback");
  assert.equal(state.ui.paused, true);
  assert.equal(state.ui.selectedBodyId, null);
  assert.equal(state.ui.speed, 4);
  assert.equal(node("simulation-preset").textContent, HIERARCHY_PRESET_ID);
  assert.equal(node("simulation-bodies").textContent, "3");
  assert.equal(node("simulation-steps").textContent, "0");
  assert.equal(node("metric-energy-drift").textContent, "0");
  for (const [id, reference] of [["planet", "Star (star)"], ["moon", "Planet (planet)"], ["star", "none / n/a"]]) {
    state.ui.selectedBodyId = id;
    const before = structuredClone(state);
    controls.updateInspector();
    assert.deepEqual(state, before);
    assert.equal(node("body-reference").textContent, reference);
    if (id !== "star") {
      const relative = state.diagnostics.current.relativeMotionByBodyId[id];
      assert.equal(node("body-reference-distance").textContent, relative.distance.toFixed(6));
      assert.equal(node("body-reference-speed").textContent, relative.speed.toFixed(6));
    } else {
      assert.equal(node("body-reference-distance").textContent, "n/a");
      assert.equal(node("body-reference-speed").textContent, "n/a");
    }
  }
  // Display consumes the derived snapshot rather than recalculating vectors.
  state.ui.selectedBodyId = "moon";
  state.diagnostics.current.relativeMotionByBodyId.moon.distance = 123;
  controls.updateInspector();
  assert.equal(node("body-reference-distance").textContent, "123.000000");
  state.diagnostics.current.relativeMotionByBodyId.moon.valid = false;
  controls.updateInspector();
  assert.equal(node("body-reference-distance").textContent, "n/a");
  dispatch("reset-sim", "click");
  assert.equal(state.simulation.presetId, HIERARCHY_PRESET_ID);
  assert.equal(state.ui.speed, 4);
  assert.equal(state.ui.selectedBodyId, null);
  assert.equal(node("body-reference-distance").textContent, "n/a");
  dispatch(`scene-${BASELINE_PRESET_ID}`, "click");
  assert.equal(node("simulation-bodies").textContent, "6");
  assert.deepEqual(activeTabs(), [BASELINE_PRESET_ID]);
}

function assertTickClock() {
  const seconds = 10;
  for (const refreshRate of [30, 59.94, 60, 75, 120, 144, 240]) {
    const clock = createTickClock();
    let ticks = 0;
    for (let frame = 0; frame <= refreshRate * seconds; frame += 1) {
      ticks += clock.advance(frame * 1000 / refreshRate);
    }
    assert.ok(Math.abs(ticks - 60 * seconds) <= 1, `${refreshRate} Hz display ran ${ticks} ticks in ${seconds} s`);
  }

  const jittered = createTickClock();
  jittered.advance(0);
  for (let frame = 1; frame <= 600; frame += 1) {
    const jitterMs = frame % 2 === 0 ? 3 : -3;
    assert.equal(jittered.advance(frame * 1000 / 60 + jitterMs), 1, "jitter must not skip or double ticks at 60 Hz");
  }

  const stalled = createTickClock();
  stalled.advance(0);
  assert.equal(stalled.advance(60_000), 6, "a long stall is capped at 100 ms");
  assert.equal(stalled.advance(59_000), 0, "a backwards timestamp adds no ticks");
  stalled.reset();
  assert.equal(stalled.advance(120_000), 0, "time spent paused is not replayed");
}

try {
  runCheck("computeBarycenter", assertBarycenterBehavior);
  runCheck("createInvariantSnapshot", assertInvariantSnapshotBehavior);
  runCheck("compareInvariantSnapshot barycenter boundary", assertComparisonBoundary);
  runCheck("invariant telemetry fake-DOM rendering", assertTelemetryRendering);
  runCheck("scenario routing and reference-relative fake-DOM rendering", assertScenarioRendering);
  runCheck("simulation rate independent of display refresh rate", assertTickClock);
  console.log("OBSERVABLE LAYER CHECK: PASS");
} catch (error) {
  console.error("OBSERVABLE LAYER CHECK: FAIL");
  console.error(error?.stack ?? error);
  process.exitCode = 1;
}
