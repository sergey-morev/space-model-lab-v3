// The experiment on the map: its bodies, the start it goes back to, and the numbers measured against that start.
import { comparable } from "../simulation/apart.js";
import { solverOf } from "../physics/solvers/index.js";
import { inferObject } from "../objects/catalog.js";
import { LAW, compareHint, lawName, makeCopy, otherLaw } from "../simulation/compare.js";
import { compareInvariantSnapshot, computeRelativeMotion, createInvariantSnapshot } from "../simulation/diagnostics.js";
import { refreshDiscs } from "../simulation/discs.js";
import { largestSeparation, makeTwin, setObject } from "../simulation/edit.js";
import { energyOf, extraEnergyOf } from "../simulation/mover.js";
import { paceOf } from "../simulation/pace.js";
import { clusterFor, crowdFor, discsFor, prepare, rocksFor, tidesFor, wavesFor } from "../simulation/rules.js";
import { lampsOf, lightAt, warm, warmPlanets } from "../simulation/starlight.js";

// onBegin is called after every new start, with true if the map goes on after an edit.
export function createWorld(state, { onBegin }) {
  let start = { bodies: [], twin: false };
  const inferred = new Map(); // objects guessed for bodies that came with a mass only

  function snapshotOf(bodies) {
    const snapshot = createInvariantSnapshot(bodies, { softeningLength: solverOf(state.simulation).softeningLength });
    snapshot.totalEnergy = energyOf(bodies, state.simulation) ?? snapshot.totalEnergy;
    Object.assign(snapshot, solverOf(state.simulation).invariants?.(bodies, state.simulation));
    snapshot.totalEnergy += extraEnergyOf(bodies, state.simulation);
    snapshot.relativeMotionByBodyId = computeRelativeMotion(bodies);
    return snapshot;
  }

  function updateDiagnosticsCurrent() {
    const current = snapshotOf(state.simulation.bodies);
    state.diagnostics.current = current;
    const { reference } = state.diagnostics;
    const comparison = compareInvariantSnapshot(reference, current);
    // Energy carried away by waves, by the stars of merging galaxies, by the pull of a Sun outside the map or by a turning planet that is not round is not an error of the simulation.
    const radiated = state.simulation.waves?.radiated ?? state.simulation.discs?.lost ?? -state.simulation.outsideWork;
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

  // Starlight on a body, or null in scenes without a length scale for it.
  function lightOn(body, bodies = state.simulation.bodies) {
    const { lightAu } = state.simulation;
    return body && lightAu ? lightAt(lampsOf(bodies.filter((item) => item.id !== body.id)), lightAu, body.position) : null;
  }

  function objectOf(id) {
    const body = bodyById(id);
    if (!body) return state.ui.newObject;
    if (body.object) return body.object;
    if (inferred.get(id)?.mass !== body.mass) inferred.set(id, inferObject(body.mass));
    const light = lightOn(body);
    if (light) inferred.set(id, warm(inferred.get(id), light.flux));
    return inferred.get(id);
  }

  function setPace() {
    const { simulation } = state;
    simulation.pace = simulation.waves ? 1 : paceOf(simulation.bodies, simulation.calm, simulation.heavy, simulation.quick);
  }

  function restartDrift() {
    state.simulation.turning = null;
    state.simulation.measure = null;
    if (state.simulation.waves) state.simulation.waves.radiated = 0;
    if (state.simulation.discs) state.simulation.discs.lost = 0;
    state.simulation.outsideWork = 0;
    state.diagnostics.reference = snapshotOf(state.simulation.bodies);
    updateDiagnosticsCurrent();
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
    if (simulation.waves) simulation.waves.heard = null; // another pair: the detector listens anew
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

  // Every edit starts a new experiment: time, twin and drift reference restart together.
  // twin: false, true for a second map with one body moved, or LAW for a second map by another law of gravity.
  // "before": weightless things that stay where they were, such as the small galaxies of a cluster and the faint stars of a crowd.
  // After an edit it is the whole simulation, and the Sun outside the map, torn-off gas, waves, stars of galaxies, moons and trails go on as well.
  function begin(given, twin, before = {}, goesOn = false) {
    const bodies = prepare(given, state.simulation);
    state.simulation.bodies = bodies;
    start = { bodies, twin, cluster: clusterFor(state.simulation, before.cluster), crowd: crowdFor(state.simulation, before.crowd), rocks: rocksFor(state.simulation, before.rocks), clockBefore: (before.clockBefore ?? 0) + (before.time ?? 0) };
    if (state.simulation.lens) state.simulation.lens.history = [];
    state.simulation.cluster = clusterFor(state.simulation, start.cluster);
    state.simulation.crowd = crowdFor(state.simulation, start.crowd);
    state.simulation.rocks = rocksFor(state.simulation, start.rocks);
    state.simulation.twin = twin === LAW ? makeCopy(bodies) : twin ? makeTwin(bodies) : null;
    Object.assign(state.simulation, twin === LAW ? { twinLaw: otherLaw(state.simulation), twinTurning: null } : { twinLaw: null, twinTurning: null, lawBefore: null });
    state.simulation.apart = null;
    state.simulation.time = 0;
    Object.assign(state.simulation, { clockBefore: start.clockBefore, outsideWork: 0 }); // the Sun goes on where it was, the clock starts anew
    state.simulation.stepCount = 0;
    state.simulation.owed = 0;
    state.simulation.waves = wavesFor(state.simulation, before);
    state.simulation.tides = tidesFor(state.simulation, twin, before);
    state.simulation.discs = discsFor(state.simulation, before);
    state.simulation.turning = null;
    state.simulation.measure = null;
    state.simulation.moonClocks = before.moonClocks ?? null;
    setPace();
    if (!bodies.some((body) => body.id === state.ui.selectedBodyId)) {
      select(null);
    }
    state.diagnostics.reference = snapshotOf(bodies);
    updateDiagnosticsCurrent();
    onBegin(goesOn);
  }

  function lawBack() {
    if (state.simulation.lawBefore) state.simulation.solver = state.simulation.lawBefore;
  }

  function compareAnew() {
    begin(state.simulation.bodies, LAW);
    state.ui.hint = compareHint(state.simulation);
  }

  return {
    begin, bodyById, changeObject, lightOn, objectOf, restartDrift, select, updateDiagnosticsCurrent,
    start: () => start,
    // For a visit elsewhere: the start of this map, and later the same start again.
    leave: () => start,
    comeBack: (left) => { start = left; },
    edit(bodies, before = state.simulation) {
      state.simulation.edited = true;
      begin(bodies, state.simulation.twinLaw ? LAW : Boolean(state.simulation.twin), { ...before }, true);
    },
    // Sets a second map beside this one, or takes it away: a new start from what is there now.
    toggleTwin() {
      const { bodies, twin, twinLaw, clockBefore, time } = state.simulation;
      if (twinLaw) lawBack();
      begin(bodies, !twin || Boolean(twinLaw), { clockBefore, time });
    },
    // The same with a second map that follows another law. Where nobody has chosen a law, Einstein is the one in color.
    // The simple way of computing stays: the precise one beside it shows its errors.
    toggleComparison() {
      const { simulation } = state;
      if (simulation.twinLaw) {
        lawBack();
        begin(simulation.bodies, false);
        state.ui.hint = `The pale copy is gone. What is left moves by ${lawName(solverOf(simulation).id)}.`;
        return;
      }
      const { id } = solverOf(simulation);
      if (id === "precise" && !state.ui.solver) Object.assign(simulation, { lawBefore: simulation.solver, solver: "einstein" });
      compareAnew();
    },
    // After another choice of the law both start again together.
    lawChosen() {
      if (!state.simulation.twinLaw) return;
      state.simulation.lawBefore = null;
      if (comparable(state.simulation)) compareAnew();
      else begin(state.simulation.bodies, false);
    },
    // Gives the map its asteroids anew, now and for the next restart.
    refillRocks() {
      start = { ...start, rocks: rocksFor({ ...state.simulation, bodies: start.bodies }) };
      state.simulation.rocks = rocksFor(state.simulation);
    },
    // The same for strings of faint stars that follow the orbits of one law.
    restring() {
      if (!state.simulation.crowded?.rings) return;
      start = { ...start, crowd: crowdFor({ ...state.simulation, bodies: start.bodies }) };
      state.simulation.crowd = crowdFor(state.simulation);
    }
  };
}
