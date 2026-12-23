import { worldToScreen } from "./camera.js";
import { drawGlyph, reachOf } from "./glyphs.js";
import { drawBeltChart } from "./belt-chart.js";
import { SHADOW, drawBeauty, glowsNow, isHole, unitOf } from "./beauty.js";
import { drawMoons } from "./moons-view.js";
import { growth, largestOf, relativeRadius } from "./proportions.js";
import { createBackdrop } from "./backdrop.js";
import { drawCluster, drawFlare, drawGas, drawLine, drawRipples, drawRocks, drawStars } from "./effects.js";
import { drawBirthplace } from "./gas.js";
import { drawBarycenterMarker, drawLabels, drawOffscreenMarkers, withHeight } from "./labels.js";
import { drawNebula } from "./nebula.js";
import { createSky } from "./sky.js";
import { drawZone } from "./zone.js";
import { timePerTick } from "../simulation/clock.js";
import { shown } from "../simulation/ahead.js";
import { bendersOf } from "../simulation/lens.js";
import { pairOf } from "../simulation/measure.js";
import { lampsOf, tailOf } from "../simulation/starlight.js";
import { sizesOf } from "../simulation/rocks.js";
import { NEBULAE } from "../simulation/nebulae.js";

const TRAIL_LIMIT = 150;

export function createRenderer(canvas, { glyphTime = () => 0, ratio: fixedRatio = null, trails = new Map(), picture = false } = {}) {
  const context = canvas.getContext("2d");
  const drawSky = createSky();
  const clear = createBackdrop();
  let lastTrailStep = -1;
  let leftBehind = 0; // trails without a body so far
  function pixelRatio() {
    if (fixedRatio) return fixedRatio;
    const cssWidth = canvas.clientWidth || canvas.width || 1;
    return Math.max(1, canvas.width / cssWidth);
  }

  let crowded = []; // kinds drawn smaller: galaxies of a cluster and stars of a crowd, because there are many, and black holes before a far sky
  let glowing = null; // the holes drawn with beauty, by id, with the radius of their shadow in pixels
  let relative = null; // { largest, zoom } while sizes are drawn in proportion
  function bodyScreenRadius(body) {
    if (relative) return relativeRadius(body, relative.largest, relative.zoom) * pixelRatio();
    return Math.max(3, (body.visualRadius ?? 4) * (crowded.includes(body.object?.kind) ? 0.45 : 1)) * pixelRatio();
  }

  function projectBody(body, camera) {
    return worldToScreen(body.position, camera, {
      width: canvas.width,
      height: canvas.height
    });
  }

  function updateTrails(state) {
    if (state.simulation.stepCount === lastTrailStep) {
      return;
    }

    lastTrailStep = state.simulation.stepCount;
    const limit = state.simulation.trail ?? TRAIL_LIMIT;
    leaveBehind(state.simulation.bodies);

    for (const body of state.simulation.bodies) {
      const trail = trails.get(body.id) ?? { points: [] };
      Object.assign(trail, { color: body.trail ?? body.color ?? "#e6edf5", hole: isHole(body) });
      trail.points.push({ x: body.position.x, y: body.position.y });
      if (trail.points.length > limit) trail.points.splice(0, trail.points.length - limit);
      trails.set(body.id, trail);
    }
    // What was left behind goes out from its far end.
    for (const [id, trail] of trails) {
      if (!trail.past) continue;
      trail.points.shift();
      if (trail.points.length < 2) trails.delete(id);
    }
  }

  // Trails of bodies that are gone or were put elsewhere stay on the map until they have gone out.
  function leaveBehind(bodies) {
    const places = new Map(bodies.map(({ id, position }) => [id, position]));
    for (const [id, trail] of [...trails]) {
      if (trail.past || (places.has(id) && !trail.cut)) continue;
      trails.delete(id);
      leftBehind += 1;
      trails.set(`past ${leftBehind}`, { ...trail, past: true });
    }
  }

  function drawTrails(state, camera) {

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const { points, color, hole } of trails.values()) {
      if (points.length < 2 || (hole && state.ui.beauty && state.simulation.beautiful)) continue;

      const ratio = pixelRatio();
      context.strokeStyle = color;
      context.lineWidth = Math.max(1, ratio);

      for (let i = 1; i < points.length; i += 1) {
        const previous = worldToScreen(points[i - 1], camera, {
          width: canvas.width,
          height: canvas.height
        });
        const current = worldToScreen(points[i], camera, {
          width: canvas.width,
          height: canvas.height
        });
        const fade = i / points.length;

        context.globalAlpha = 0.04 + fade * 0.28;
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(current.x, current.y);
        context.stroke();
      }
    }

    context.restore();
  }

  // Exhibits: each drawing fills its cell, with the name underneath.
  function drawExhibits(bodies, camera) {
    const cell = camera.zoom;
    const unit = cell / 108;
    context.save();
    context.textAlign = "center";
    context.textBaseline = "top";
    for (const body of bodies) {
      const at = projectBody(body, camera);
      const y = at.y - 0.07 * cell;
      const scale = unit * ({ supernova: 0.45, nebula: 0.6, protostar: 1.2, comet: 0.6, magnetar: 1.05, quasar: 1 }[body.glyph] ?? 1.25);
      if (body.id === camera.selectedBodyId && !picture) {
        context.beginPath();
        context.roundRect(at.x - 0.48 * cell, at.y - 0.54 * cell, 0.96 * cell, 1.08 * cell, 0.06 * cell);
        context.strokeStyle = "#8edbc8";
        context.lineWidth = 1.5 * pixelRatio();
        context.stroke();
      }
      drawGlyph(context, body.glyph, { x: at.x, y, r: body.visualRadius * scale, ratio: scale, color: body.color, progress: body.progress ?? 0, time: glyphTime() });
      const font = Math.min(0.105 * cell, 15 * pixelRatio());
      context.font = `${font}px system-ui, sans-serif`;
      context.fillStyle = "#e4e4e4";
      context.fillText(body.name, at.x, at.y + 0.35 * cell, 0.96 * cell);
      if (body.caption) {
        context.fillStyle = "#9a9a9a";
        context.fillText(body.caption, at.x, at.y + 0.35 * cell + 1.25 * font, 0.96 * cell);
      }
    }
    context.restore();
  }

  function tailsOn(body, camera) {
    const found = body.glyph === "comet" && camera.lamps && tailOf(camera.lamps, body);
    return found ? { angle: Math.atan2(found.away.y, found.away.x), lean: found.lean } : undefined;
  }

  function drawBody(body, camera) {
    const ratio = pixelRatio();
    const screen = projectBody(body, camera);
    const color = body.color ?? "#e6edf5";
    const radius = bodyScreenRadius(body);
    const selected = body.id === camera.selectedBodyId;
    const central = body.mass >= 0.1;
    const haloRadius = radius + (selected ? 14 * ratio : central ? 12 * ratio : 6 * ratio);

    context.save();
    context.globalCompositeOperation = "screen";
    const glow = context.createRadialGradient(screen.x, screen.y, radius * 0.25, screen.x, screen.y, haloRadius);
    glow.addColorStop(0, color);
    glow.addColorStop(0.45, color);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.beginPath();
    context.arc(screen.x, screen.y, haloRadius, 0, Math.PI * 2);
    context.globalAlpha = selected ? 0.42 : central ? 0.34 : 0.2;
    context.fillStyle = glow;
    if (reachOf(body.glyph) === 1) context.fill(); // a disc brings its own light

    context.globalCompositeOperation = "source-over";
    if (selected) {
      context.globalAlpha = 1;
      context.beginPath();
      context.arc(screen.x, screen.y, (glowing?.get(body.id) ?? radius) * reachOf(body.glyph) + 7 * ratio, 0, Math.PI * 2);
      context.strokeStyle = "#eaf6ff";
      context.lineWidth = 1.5 * ratio;
      context.stroke();
    }

    context.restore();
    if (glowing?.has(body.id)) return;
    drawGlyph(context, camera.cores && body.object?.kind === "galaxy" ? "core" : body.glyph ?? (central ? "star" : "rocky"), {
      x: screen.x, y: screen.y, r: radius, ratio, color, progress: body.progress ?? 0, time: glyphTime(), tail: tailsOn(body, camera)
    });
  }

  function drawTwin(bodies, camera) {
    const ratio = pixelRatio();
    context.save();
    context.lineWidth = 1.5 * ratio;
    for (const body of bodies) {
      const screen = projectBody(body, camera);
      context.beginPath();
      context.arc(screen.x, screen.y, bodyScreenRadius(body), 0, Math.PI * 2);
      context.strokeStyle = body.trail ?? body.color ?? "#e6edf5";
      context.stroke();
    }
    context.restore();
  }

  function findBodyAtPoint(state, camera, point) {
    let nearestBody = null;
    let nearestDistance = Infinity;

    for (const body of state.simulation.bodies) {
      const screen = projectBody(body, camera);
      const hitRadius = state.simulation.still ? 0.5 * camera.zoom : Math.max(bodyScreenRadius(body) * reachOf(body.glyph) + 8 * pixelRatio(), 12 * pixelRatio());
      const distance = Math.hypot(point.x - screen.x, point.y - screen.y);

      if (distance <= hitRadius && distance < nearestDistance) {
        nearestBody = body;
        nearestDistance = distance;
      }
    }

    return nearestBody;
  }

  // Where the body stood when the stopwatch was started, seen from what it circles.
  function drawStopwatchMark(simulation, camera, ratio) {
    const { mark } = simulation.measure ?? {};
    const pair = mark && pairOf(simulation);
    if (!pair) return;
    const from = pair.center.position;
    const size = { width: canvas.width, height: canvas.height };
    context.save();
    context.setLineDash([5 * ratio, 5 * ratio]);
    drawLine(context, [from, { x: from.x + 1.15 * mark.x, y: from.y + 1.15 * mark.y }].map((point) => worldToScreen(point, camera, size)), "#8edbc8b0", ratio);
    context.restore();
  }

  // The optional gesture overlay holds a world-space forecast path and a screen-space throw arrow.
  function draw(given, camera, overlay = null) {
    if (!picture && !given.simulation.still) updateTrails(given);
    const state = { ...given, simulation: shown(given.simulation) };
    const { ahead } = state.simulation;
    const ratio = pixelRatio();
    const renderCamera = {
      ...camera,
      cores: Boolean(state.simulation.discs), selectedBodyId: state.ui.selectedBodyId
    };
    crowded = state.simulation.clusters ? ["galaxy"] : state.simulation.crowded?.count ? ["star"] : state.simulation.lens ? ["black-hole", "supermassive", "quasar"] : [];
    relative = state.ui.sizes && state.simulation.sizable ? { largest: largestOf(state.simulation.bodies), zoom: camera.zoom / ratio } : null;
    if (state.simulation.lens) {
      drawSky(context, state.simulation, camera);
    } else {
      clear(canvas, state.simulation.bending ? bendersOf(state.simulation.bodies).map((body) => ({ ...projectBody(body, renderCamera), ring: 3.4 * bodyScreenRadius(body) })) : [], ratio);
    }
    if (state.simulation.lightAu && state.simulation.bodies.some((body) => body.glyph === "comet")) renderCamera.lamps = lampsOf(state.simulation.bodies);
    if (state.simulation.still) {
      drawExhibits(state.simulation.bodies, renderCamera);
      return;
    }
    const { nebula, time } = state.simulation;
    if (nebula) {
      const center = worldToScreen({ x: 0, y: 0 }, renderCamera, { width: canvas.width, height: canvas.height });
      (NEBULAE[nebula].gas ? drawBirthplace : drawNebula)(context, nebula, time * NEBULAE[nebula].yearsPerUnit, center, camera.zoom);
    }
    if (state.ui.zone && state.simulation.lightAu) {
      drawZone(context, state.simulation.bodies, state.simulation.lightAu, renderCamera, { width: canvas.width, height: canvas.height }, ratio);
    }
    if (state.simulation.waves) {
      const { barycenter } = state.diagnostics.current;
      drawRipples(context, state.simulation, { ...renderCamera, waveCenter: barycenter }, ratio);
    }
    const beauty = state.ui.beauty && state.simulation.beautiful && glowsNow();
    glowing = null;
    drawTrails(state, renderCamera);
    if (!picture) drawStopwatchMark(state.simulation, camera, ratio);
    if (!picture && !nebula && !state.simulation.lens && !beauty) drawBarycenterMarker(context, state.diagnostics?.current?.barycenter, renderCamera, ratio); // under the bodies, so it hides none
    if (state.simulation.cluster) drawCluster(context, state.simulation, renderCamera, ratio);
    if (state.simulation.discs) drawStars(context, state.simulation.discs.stars, renderCamera, ratio, undefined, ahead);
    if (state.simulation.crowd) drawStars(context, state.simulation.crowd.points, renderCamera, ratio, 2, ahead);
    if (state.simulation.rocks) drawRocks(context, state.simulation.rocks, renderCamera, ratio, ahead);
    if (beauty) {
      const holes = state.simulation.bodies.filter(isHole).map((body) => ({ body, radius: bodyScreenRadius(body) }));
      drawBeauty(context, state.simulation, holes, renderCamera, { ratio, time: glyphTime(), frameTime: timePerTick(state.ui.speed, state.simulation.pace) });
      glowing = new Map(holes.map(({ body, radius }) => [body.id, SHADOW * unitOf(radius, state.simulation.tides?.config.inner ?? 0, camera.zoom)]));
    } else if (state.simulation.tides) {
      drawGas(context, state.simulation.tides, renderCamera, ratio, ahead);
      for (const body of state.simulation.bodies) {
        const heat = state.simulation.tides.heat.get(body.id);
        if (heat > 0.02) drawFlare(context, projectBody(body, renderCamera), bodyScreenRadius(body), heat);
      }
    }
    if (state.simulation.moony && state.ui.moons !== "off") {
      drawMoons(context, state.simulation, state.ui.moons, {
        screenOf: (body) => projectBody(body, camera), radiusOf: bodyScreenRadius, reachOf, ratio, zoom: camera.zoom / ratio, growth: growth(camera.zoom / ratio), selected: state.ui.selectedBodyId
      });
    }
    for (const body of state.simulation.bodies) {
      drawBody(body, renderCamera);
    }
    if (state.simulation.twin) {
      drawTwin(state.simulation.twin, renderCamera);
    }
    if (overlay) {
      const size = { width: canvas.width, height: canvas.height };
      drawLine(context, overlay.path.map((point) => worldToScreen(point, camera, size)), "#ffffff80", ratio);
      if (overlay.arrow) {
        drawLine(context, overlay.arrow, "#8edbc8", 2 * ratio);
      }
    }
    // Where there are many bodies, only a few are named, and the one that is selected. In a shared link every body counts as added.
    const { clusters, names } = state.simulation;
    const fewAdded = state.simulation.bodies.filter(({ id }) => id.startsWith("added-")).length <= 5;
    const named = ({ id, mass }) => id === state.ui.selectedBodyId || (fewAdded && id.startsWith("added-")) || (clusters ? mass >= 1e12 : !names || names.includes(id) || mass >= 1e5);
    const marks = { ratio, selectedId: state.ui.selectedBodyId, screenOf: (body) => projectBody(body, renderCamera), radiusOf: (body) => (glowing?.has(body.id) ? 1.45 * glowing.get(body.id) : bodyScreenRadius(body)), plain: (body) => !glowing?.has(body.id) };
    drawLabels(context, state.simulation.bodies.filter(named).map((body) => withHeight(body, state.simulation.bodies)), marks);
    if (picture) return;
    drawOffscreenMarkers(context, state.simulation.bodies, marks);
    if (state.simulation.rocks?.config.chart) drawBeltChart(context, sizesOf(state.simulation, state.simulation.rocky.au), { width: canvas.width, height: canvas.height }, ratio);
  }

  // bodies: those of a map that goes on after an edit, or null for a new one.
  function resetPresentation(bodies = null) {
    if (!bodies) trails.clear();
    for (const { id, position } of bodies ?? []) {
      const trail = trails.get(id);
      const last = trail?.points.at(-1);
      if (last && (last.x !== position.x || last.y !== position.y)) trail.cut = true; // it was put elsewhere
    }
    lastTrailStep = -1;
  }

  return { draw, findBodyAtPoint, resetPresentation, trails };
}
