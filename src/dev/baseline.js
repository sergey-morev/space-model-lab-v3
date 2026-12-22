import { APP_CONFIG } from "../config.js";
import { computeAccelerations } from "../physics/gravity.js";
import { compareInvariantSnapshot, createInvariantSnapshot } from "../simulation/diagnostics.js";
import { getPreset, BASELINE_PRESET_ID } from "../simulation/presets.js";
import { resetSimulation } from "../simulation/reset.js";
import { stepSimulation } from "../simulation/step.js";

const physicsConfig = APP_CONFIG.physics;
const baselineConfig = APP_CONFIG.baseline;
const tolerances = APP_CONFIG.tolerances;

// Invariants only show self-consistency: a frozen, force-free or repulsive world
// conserves them too. These two oracles pin the force law and the motion itself.
const FORCE_LAW_TOLERANCE = 1e-12;
const ORBITAL_ANGLE_TOLERANCE = 1e-3;

// Hand-derived G=1 accelerations. Do not regenerate them from engine output.
const FORCE_LAW_FIXTURES = [
  {
    // 3-4-5 triangle: every pair acts, at distances 5, 3 and 4.
    softeningLength: 0,
    bodies: [
      { mass: 2, position: { x: 0, y: 0 } },
      { mass: 3, position: { x: 3, y: 4 } },
      { mass: 4, position: { x: 3, y: 0 } }
    ],
    expected: [
      { x: 9 / 125 + 4 / 9, y: 12 / 125 },
      { x: -6 / 125, y: -8 / 125 - 1 / 4 },
      { x: -2 / 9, y: 3 / 16 }
    ]
  },
  {
    // Separation 5 with softening 12: softened distance is exactly 13.
    softeningLength: 12,
    bodies: [
      { mass: 2, position: { x: 0, y: 0 } },
      { mass: 3, position: { x: 3, y: 4 } }
    ],
    expected: [
      { x: 9 / 2197, y: 12 / 2197 },
      { x: -6 / 2197, y: -8 / 2197 }
    ]
  }
];

function maxForceLawError() {
  return Math.max(...FORCE_LAW_FIXTURES.flatMap(({ softeningLength, bodies, expected }) => {
    const actual = computeAccelerations(bodies, { ...physicsConfig, softeningLength });
    return expected.map((vector, index) => (
      Math.hypot(actual[index].x - vector.x, actual[index].y - vector.y)
    ));
  }));
}

function relativeToCentral(bodies) {
  const [central, ...orbiters] = bodies;
  return orbiters.map((body) => ({
    x: body.position.x - central.position.x,
    y: body.position.y - central.position.y
  }));
}

function signedAngle(from, to) {
  return Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y);
}

// Orbiters start on circular orbits around unit mass with G=1, so Kepler gives
// a prograde angle of t / r^1.5. Perturbations are far below the tolerance.
function maxOrbitalAngleError(initialVectors, sweptAngles) {
  const elapsed = baselineConfig.stepCount * physicsConfig.timeStep;
  return Math.max(...initialVectors.map((vector, index) => {
    const expected = elapsed / Math.hypot(vector.x, vector.y) ** 1.5;
    return Math.abs(sweptAngles[index] - expected) / expected;
  }));
}

function formatNumber(value) {
  if (value === 0) {
    return "0";
  }
  if (!Number.isFinite(value)) {
    return String(value);
  }
  return value.toExponential(12);
}

function canonicalFinalState(state) {
  return JSON.stringify({
    time: state.simulation.time.toPrecision(17),
    stepCount: state.simulation.stepCount,
    bodies: state.simulation.bodies.map((body) => ({
      id: body.id,
      mass: body.mass.toPrecision(17),
      position: {
        x: body.position.x.toPrecision(17),
        y: body.position.y.toPrecision(17)
      },
      velocity: {
        x: body.velocity.x.toPrecision(17),
        y: body.velocity.y.toPrecision(17)
      }
    }))
  });
}

function runScenario() {
  const state = resetSimulation(BASELINE_PRESET_ID);
  const initialBodies = state.simulation.bodies;
  const initial = {
    bodyCount: initialBodies.length,
    stepCount: state.simulation.stepCount,
    ...createInvariantSnapshot(initialBodies, physicsConfig)
  };

  const initialVectors = relativeToCentral(initialBodies);
  const sweptAngles = initialVectors.map(() => 0);
  let previousVectors = initialVectors;

  for (let step = 0; step < baselineConfig.stepCount; step += 1) {
    stepSimulation(state);
    const vectors = relativeToCentral(state.simulation.bodies);
    vectors.forEach((vector, index) => {
      sweptAngles[index] += signedAngle(previousVectors[index], vector);
    });
    previousVectors = vectors;
  }

  const finalBodies = state.simulation.bodies;
  const final = {
    bodyCount: finalBodies.length,
    stepCount: state.simulation.stepCount,
    ...createInvariantSnapshot(finalBodies, physicsConfig)
  };

  const comparison = compareInvariantSnapshot(initial, final);

  return {
    state,
    initial,
    final,
    ...comparison,
    orbitalAngleError: maxOrbitalAngleError(initialVectors, sweptAngles),
    canonicalFinalState: canonicalFinalState(state)
  };
}

const preset = getPreset(BASELINE_PRESET_ID);
const runA = runScenario();
const runB = runScenario();
const forceLawError = maxForceLawError();
const repeatable = runA.canonicalFinalState === runB.canonicalFinalState;

const checks = [
  {
    label: "finite numeric state",
    pass: runA.initial.finite && runA.final.finite
  },
  {
    label: "stable body count",
    pass: runA.initial.bodyCount === runA.final.bodyCount
      && runA.final.bodyCount === preset.bodies.length
  },
  {
    label: "stable timestep count",
    pass: runA.initial.stepCount === 0
      && runA.final.stepCount === baselineConfig.stepCount
  },
  {
    label: "relative total energy drift <= 1e-3",
    pass: runA.relativeEnergyDrift <= tolerances.relativeEnergyDrift,
    detail: formatNumber(runA.relativeEnergyDrift)
  },
  {
    label: "total momentum drift <= 1e-9",
    pass: runA.momentumDrift <= tolerances.momentumDrift,
    detail: formatNumber(runA.momentumDrift)
  },
  {
    label: "relative angular momentum drift <= 1e-6",
    pass: runA.relativeAngularMomentumDrift <= tolerances.relativeAngularMomentumDrift,
    detail: formatNumber(runA.relativeAngularMomentumDrift)
  },
  {
    label: "repeatable report for same initial state and engine path",
    pass: repeatable
  },
  {
    label: "pairwise softened Newtonian acceleration error <= 1e-12",
    pass: forceLawError <= FORCE_LAW_TOLERANCE,
    detail: formatNumber(forceLawError)
  },
  {
    label: "relative Kepler orbital angle error <= 1e-3",
    pass: runA.orbitalAngleError <= ORBITAL_ANGLE_TOLERANCE,
    detail: formatNumber(runA.orbitalAngleError)
  },
  {
    label: "no render/camera/viewport dependency by construction",
    pass: true,
    detail: "baseline imports config, physics, and simulation modules only"
  }
];

console.log("SPACE MODEL LAB V3 PHYSICS BASELINE");
console.log(`Node version: ${process.version}`);
console.log(`baseline preset name: ${preset.name}`);
console.log(`G: ${physicsConfig.gravitationalConstant}`);
console.log(`dt: ${physicsConfig.timeStep}`);
console.log(`softening: ${physicsConfig.softeningLength}`);
console.log(`step count: ${baselineConfig.stepCount}`);
console.log(`shortest-period / timestep explanation: ${physicsConfig.timeStepNote}`);
console.log(`initial total energy: ${formatNumber(runA.initial.totalEnergy)}`);
console.log(`final total energy: ${formatNumber(runA.final.totalEnergy)}`);
console.log(`relative energy drift: ${formatNumber(runA.relativeEnergyDrift)}`);
console.log(`initial total momentum: (${formatNumber(runA.initial.totalMomentum.x)}, ${formatNumber(runA.initial.totalMomentum.y)})`);
console.log(`final total momentum: (${formatNumber(runA.final.totalMomentum.x)}, ${formatNumber(runA.final.totalMomentum.y)})`);
console.log(`momentum drift: ${formatNumber(runA.momentumDrift)}`);
console.log(`initial angular momentum: ${formatNumber(runA.initial.totalAngularMomentum)}`);
console.log(`final angular momentum: ${formatNumber(runA.final.totalAngularMomentum)}`);
console.log(`angular momentum drift: ${formatNumber(runA.angularMomentumDrift)}`);
console.log(`relative angular momentum drift: ${formatNumber(runA.relativeAngularMomentumDrift)}`);
console.log(`body count start/end: ${runA.initial.bodyCount}/${runA.final.bodyCount}`);
console.log(`timestep count start/end: ${runA.initial.stepCount}/${runA.final.stepCount}`);
console.log(`finite-state check: ${runA.initial.finite && runA.final.finite ? "PASS" : "FAIL"}`);
console.log(`repeatability check: ${repeatable ? "PASS" : "FAIL"}`);
console.log("import-boundary statement: no renderer, UI, main, camera, DOM, canvas, or viewport imports are used by this baseline.");

for (const check of checks) {
  const detail = check.detail ? ` - ${check.detail}` : "";
  console.log(`${check.pass ? "PASS" : "FAIL"}: ${check.label}${detail}`);
}

const failed = checks.filter((check) => !check.pass);
const finalStatus = failed.length === 0 ? "PASS" : "FAIL";
console.log(`final status: ${finalStatus}`);

if (failed.length > 0) {
  process.exitCode = 1;
}
