import { APP_CONFIG } from "../src/config.js";
import { integrateStep } from "../src/physics/integrator.js";
import { screenToWorld, worldToScreen } from "../src/render/camera.js";
import { createTickClock } from "../src/simulation/clock.js";
import { compareInvariantSnapshot, createInvariantSnapshot } from "../src/simulation/diagnostics.js";
import {
  COLORS, MAX_BODIES, SCENES, circularOrbitVelocity, decodeBodies, encodeBodies, largestSeparation, makeTwin
} from "./world.js";

const TRAIL_LIMIT = 500;
const TAP_PIXELS = 8;
const THROW_SPEED = 1.5; // velocity per unit of dragged world length
const MAX_FRAME_WORK_MS = 12;

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const context = canvas.getContext("2d");
const clock = createTickClock();
const camera = { center: { x: 0, y: 0 }, zoom: 180 };

let bodies = [];
let twin = null;
let start = [];
let startTwin = false;
let reference = null;
let trails = [];
let steps = 0;
let running = true;
let selected = -1;
let drag = null;
let hint = "";

const viewport = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });
const radiusOf = (mass) => 3.5 + 7 * Math.cbrt(Math.min(mass, 2));
const colorOf = (index) => COLORS[index % COLORS.length];

// Every edit starts a new experiment: time, trails, twin and energy reference restart together.
function begin(nextBodies, withTwin) {
  bodies = nextBodies;
  start = nextBodies;
  startTwin = withTwin;
  twin = withTwin ? makeTwin(nextBodies) : null;
  reference = createInvariantSnapshot(nextBodies);
  trails = nextBodies.map(() => []);
  steps = 0;
  selected = -1;
  clock.reset();
  $("twin").setAttribute("aria-pressed", String(withTwin));
}

function setRunning(value) {
  running = value;
  clock.reset();
  $("play").textContent = running ? "Pause" : "Play";
}

function fit() {
  const { width, height } = viewport();
  if (!bodies.length || !width || !height) return;
  const xs = bodies.map((item) => item.position.x);
  const ys = bodies.map((item) => item.position.y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  camera.center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  camera.zoom = clampZoom(0.7 * Math.min(width / Math.max(right - left, 1.5), height / Math.max(bottom - top, 1.5)));
}

const clampZoom = (zoom) => Math.min(2000, Math.max(5, zoom));

function loadScene(id) {
  const scene = SCENES[id];
  hint = scene.hint;
  begin(scene.bodies(), Boolean(scene.twin));
  fit();
  setRunning(true);
}

function advance(count) {
  const deadline = performance.now() + MAX_FRAME_WORK_MS;
  for (let i = 0; i < count; i += 1) {
    bodies = integrateStep(bodies).bodies;
    if (twin) twin = integrateStep(twin).bodies;
    steps += 1;
    if (steps % 10 === 0) {
      trails.forEach((trail, index) => {
        trail.push(bodies[index].position);
        if (trail.length > TRAIL_LIMIT) trail.shift();
      });
    }
    // A slow device runs slower instead of freezing; physics steps are never enlarged.
    if (performance.now() > deadline) break;
  }
}

function draftBody() {
  const mass = Number($("mass").value);
  const dx = drag.to.x - drag.from.x;
  const dy = drag.to.y - drag.from.y;
  const position = screenToWorld(drag.from, camera, viewport());
  const tapped = Math.hypot(dx, dy) < TAP_PIXELS;
  const velocity = tapped
    ? circularOrbitVelocity(bodies, position, mass)
    : { x: THROW_SPEED * dx / camera.zoom, y: THROW_SPEED * dy / camera.zoom };
  return { mass, position, velocity };
}

function bodyAt(point) {
  let best = -1;
  let bestDistance = 18;
  bodies.forEach((item, index) => {
    const at = worldToScreen(item.position, camera, viewport());
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function drawPath(points, color, width) {
  if (points.length < 2) return;
  context.beginPath();
  points.forEach((point, index) => {
    const at = worldToScreen(point, camera, viewport());
    if (index) context.lineTo(at.x, at.y);
    else context.moveTo(at.x, at.y);
  });
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function drawBody(item, color, hollow) {
  const at = worldToScreen(item.position, camera, viewport());
  context.beginPath();
  context.arc(at.x, at.y, radiusOf(item.mass), 0, 2 * Math.PI);
  if (hollow) {
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.stroke();
  } else {
    context.fillStyle = color;
    context.fill();
  }
  return at;
}

function drawDraft() {
  const draft = draftBody();
  let future = [...bodies, draft];
  const path = [draft.position];
  // The forecast uses the real step size, so it matches what happens after release.
  const deadline = performance.now() + 6;
  for (let i = 1; i <= 1500 && performance.now() < deadline; i += 1) {
    future = integrateStep(future).bodies;
    if (i % 10 === 0) path.push(future[future.length - 1].position);
  }
  drawPath(path, "#ffffff70", 1);
  drawBody(draft, "#ffffff", false);
  drawPath([draft.position, screenToWorld(drag.to, camera, viewport())], "#8edbc8", 2);
}

function draw() {
  const { width, height } = viewport();
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = APP_CONFIG.canvas.background;
  context.fillRect(0, 0, width, height);
  trails.forEach((trail, index) => drawPath(trail, `${colorOf(index)}60`, 1.2));
  bodies.forEach((item, index) => {
    const at = drawBody(item, colorOf(index), false);
    if (index === selected) {
      context.beginPath();
      context.arc(at.x, at.y, radiusOf(item.mass) + 5, 0, 2 * Math.PI);
      context.strokeStyle = "#ffffff";
      context.lineWidth = 1;
      context.stroke();
    }
  });
  twin?.forEach((item, index) => drawBody(item, colorOf(index), true));
  if (drag && drag.hit < 0 && bodies.length < MAX_BODIES) drawDraft();
}

function updateReadout() {
  const drift = compareInvariantSnapshot(reference, createInvariantSnapshot(bodies)).relativeEnergyDrift;
  // Energy near zero makes a relative drift meaningless, for example with one body at rest.
  const measurable = Math.abs(reference.totalEnergy) > 1e-9;
  const broken = measurable && !(drift <= APP_CONFIG.tolerances.relativeEnergyDrift);
  $("time").textContent = `Time ${(steps * APP_CONFIG.physics.timeStep).toFixed(2)}`;
  $("count").textContent = `Bodies ${bodies.length} / ${MAX_BODIES}`;
  $("drift").textContent = !measurable ? "Energy drift —"
    : `Energy drift ${drift.toExponential(1)}${broken ? " · too close an encounter, do not trust this run" : ""}`;
  $("drift").className = broken ? "warn" : "";
  $("apart").textContent = twin ? `Twin separation ${largestSeparation(bodies, twin).toFixed(4)}` : "";
  $("remove").disabled = selected < 0;
  $("hint").textContent = hint;
}

const pointOf = (event) => {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};

canvas.addEventListener("pointerdown", (event) => {
  if (drag || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  const point = pointOf(event);
  drag = { id: event.pointerId, from: point, to: point, hit: bodyAt(point) };
});
canvas.addEventListener("pointermove", (event) => {
  if (drag?.id === event.pointerId) drag.to = pointOf(event);
});
canvas.addEventListener("pointerup", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag.to = pointOf(event);
  if (drag.hit >= 0) selected = selected === drag.hit ? -1 : drag.hit;
  else if (bodies.length >= MAX_BODIES) hint = `The sandbox holds ${MAX_BODIES} bodies. Delete one first.`;
  else begin([...bodies, draftBody()], Boolean(twin));
  drag = null;
  clock.reset();
});
canvas.addEventListener("pointercancel", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  clock.reset();
});
const zoomBy = (factor) => { camera.zoom = clampZoom(camera.zoom * factor); };
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomBy(Math.exp(-event.deltaY * 0.001));
}, { passive: false });

$("play").addEventListener("click", () => setRunning(!running));
$("restart").addEventListener("click", () => begin(start, startTwin));
$("scene").addEventListener("change", () => loadScene($("scene").value));
$("twin").addEventListener("click", () => begin(bodies, !twin));
$("remove").addEventListener("click", () => begin(bodies.filter((_, index) => index !== selected), Boolean(twin)));
$("clear").addEventListener("click", () => {
  hint = "Empty space. Tap to place a body, drag to throw it.";
  begin([], false);
});
$("zoom-in").addEventListener("click", () => zoomBy(1.25));
$("zoom-out").addEventListener("click", () => zoomBy(0.8));
$("fit").addEventListener("click", fit);
$("share").addEventListener("click", async () => {
  const url = new URL(location.href);
  url.hash = start.length ? `${startTwin ? "twin" : "start"}=${encodeBodies(start)}` : "";
  history.replaceState(null, "", url);
  try {
    await navigator.clipboard.writeText(url.href);
    hint = "Link copied. It opens this start, not the current moment.";
  } catch {
    hint = "Copy the link from the address bar. It opens this start.";
  }
});

function loadLink() {
  const match = /^#(start|twin)=(.+)$/.exec(location.hash);
  if (!match) return false;
  let shared = null;
  try {
    shared = decodeBodies(decodeURIComponent(match[2]));
  } catch { /* malformed escape: treated as an invalid link */ }
  if (!shared) return false;
  hint = "Opened from a link.";
  begin(shared, match[1] === "twin");
  fit();
  return true;
}

function frame(nowMs) {
  // A gesture holds the world still without touching the toolbar, which could reflow under the finger.
  if (running && !drag) advance(clock.advance(nowMs) * Number($("speed").value));
  draw();
  updateReadout();
  requestAnimationFrame(frame);
}

for (const [id, scene] of Object.entries(SCENES)) $("scene").add(new Option(scene.name, id));
if (!loadLink()) loadScene("orbit");
window.addEventListener("hashchange", loadLink);
requestAnimationFrame(frame);
