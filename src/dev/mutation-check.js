// Verifies the verifiers: injects known physics faults into temporary copies
// of src/ and requires both physics checks to reject every one of them.
// The working tree is only read.
import { execFile } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const CHECKS = ["baseline.js", "hierarchy-check.js"];
const CHECK_TIMEOUT_MS = 120_000;

const GRAVITY = "src/physics/gravity.js";
const INTEGRATOR = "src/physics/integrator.js";
const SCALE = "const scale = gravitationalConstant * inverseDistanceCubed;";
const POTENTIAL = "potentialEnergy -= gravitationalConstant * bodyA.mass * bodyB.mass / softenedDistance;";

// Each edit is [file, exact source text, replacement].
const MUTATIONS = [
  { name: "bodies never move", edits: [
    [INTEGRATOR, "x: body.position.x + dt * halfVelocity.x", "x: body.position.x"],
    [INTEGRATOR, "y: body.position.y + dt * halfVelocity.y", "y: body.position.y"],
    [INTEGRATOR, "x: body.velocity.x + 0.5 * dt * acceleration.x", "x: body.velocity.x"],
    [INTEGRATOR, "y: body.velocity.y + 0.5 * dt * acceleration.y", "y: body.velocity.y"],
    [INTEGRATOR, "x: body.velocity.x + 0.5 * dt * nextAcceleration.x", "x: body.velocity.x"],
    [INTEGRATOR, "y: body.velocity.y + 0.5 * dt * nextAcceleration.y", "y: body.velocity.y"]
  ] },
  { name: "no gravity (force and potential)", edits: [
    [GRAVITY, SCALE, "const scale = 0;"],
    [GRAVITY, POTENTIAL, ""]
  ] },
  { name: "no gravity (force only)", edits: [
    [GRAVITY, SCALE, "const scale = 0;"]
  ] },
  { name: "repulsive gravity", edits: [
    [GRAVITY, SCALE, "const scale = -gravitationalConstant * inverseDistanceCubed;"],
    [GRAVITY, POTENTIAL, POTENTIAL.replace("-=", "+=")]
  ] },
  { name: "1/r force with matching potential", edits: [
    [GRAVITY, SCALE, "const scale = gravitationalConstant / distanceSquared;"],
    [GRAVITY, POTENTIAL, "potentialEnergy += gravitationalConstant * bodyA.mass * bodyB.mass * Math.log(softenedDistance);"]
  ] },
  { name: "doubled G", edits: [
    [GRAVITY, SCALE, "const scale = 2 * gravitationalConstant * inverseDistanceCubed;"],
    [GRAVITY, POTENTIAL, "potentialEnergy -= 2 * gravitationalConstant * bodyA.mass * bodyB.mass / softenedDistance;"]
  ] },
  { name: "orbiters ignore each other", edits: [
    [GRAVITY, SCALE, "const scale = i === 0 ? gravitationalConstant * inverseDistanceCubed : 0;"]
  ] },
  { name: "central body does not recoil", edits: [
    [GRAVITY, "const accelA = scale * bodyB.mass;", "const accelA = i === 0 ? 0 : scale * bodyB.mass;"]
  ] },
  { name: "forward Euler", edits: [
    [INTEGRATOR, "x: body.position.x + dt * halfVelocity.x", "x: body.position.x + dt * body.velocity.x"],
    [INTEGRATOR, "y: body.position.y + dt * halfVelocity.y", "y: body.position.y + dt * body.velocity.y"],
    [INTEGRATOR, "const nextAccelerations = computeAccelerations(driftedBodies, physicsConfig);", "const nextAccelerations = currentAccelerations;"]
  ] }
];

function applyEdit(directory, [file, before, after]) {
  const path = join(directory, file);
  const source = readFileSync(path, "utf8");
  // A stale anchor must stop the run, or an unmutated copy would be tested.
  if (source.split(before).length !== 2) {
    throw new Error(`Expected exactly one match in ${file}: ${before}`);
  }
  writeFileSync(path, source.replace(before, () => after));
}

function runCheck(directory, check) {
  return new Promise((resolve) => {
    execFile(process.execPath, [join(directory, "src/dev", check)], {
      cwd: directory,
      timeout: CHECK_TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024
    }, (error, stdout) => {
      if (!error) {
        resolve("PASS");
        return;
      }
      // Only a reported gate failure counts; a crash or timeout proves nothing.
      resolve(error.code === 1 && /^FAIL: /m.test(stdout) ? "FAIL" : "ERROR");
    });
  });
}

async function runCase({ name, edits, expected }) {
  const directory = mkdtempSync(join(tmpdir(), "sml-mutation-"));
  try {
    cpSync(join(ROOT, "src"), join(directory, "src"), { recursive: true });
    cpSync(join(ROOT, "package.json"), join(directory, "package.json"));
    edits.forEach((edit) => applyEdit(directory, edit));
    const results = [];
    for (const check of CHECKS) {
      results.push(await runCheck(directory, check));
    }
    return { name, results, pass: results.every((result) => result === expected) };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const cases = [
  { name: "control: unmodified source", edits: [], expected: "PASS" },
  ...MUTATIONS.map((mutation) => ({ ...mutation, expected: "FAIL" }))
];
const outcomes = new Array(cases.length);
let nextCase = 0;

async function worker() {
  while (nextCase < cases.length) {
    const index = nextCase;
    nextCase += 1;
    outcomes[index] = await runCase(cases[index]);
  }
}

try {
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), cases.length) }, worker));
  console.log("SPACE MODEL LAB V3 MUTATION CHECK");
  for (const { name, results, pass } of outcomes) {
    const detail = CHECKS.map((check, index) => `${check} ${results[index]}`).join(", ");
    console.log(`${pass ? "PASS" : "FAIL"}: ${name} - ${detail}`);
  }
  const passed = outcomes.every(({ pass }) => pass);
  console.log(`MUTATION CHECK: ${passed ? "PASS" : "FAIL"}`);
  process.exitCode = passed ? 0 : 1;
} catch (error) {
  console.error("MUTATION CHECK: FAIL");
  console.error(error?.stack ?? error);
  process.exitCode = 1;
}
