import { worldToScreen } from "./camera.js";
import { drawGlyph, drawShell, reachOf } from "./glyphs.js";
import { drawBeltChart } from "./belt-chart.js";
import { drawRockLight } from "./rocks-glow.js";
import { DISC_REACH, SHADOW, drawBeauty, isHole, unitOf } from "./beauty.js";
import { drawBodies, drawShells, glows } from "./bodies-glow.js";
import { drawShowcase } from "./showcase.js";
import { drawLineup, lineupThingAt } from "./lineup.js";
import { EDGE } from "../simulation/light-path.js";
import { createHoleView } from "./hole-view.js";
import { drawRays } from "./rays.js";
import { drawMoons } from "./moons-view.js";
import { drawSea } from "./sea.js";
import { growth, relativeRadius } from "./proportions.js";
import { createBackdrop } from "./backdrop.js";
import { drawCluster, drawDanger, drawFlare, drawGas, drawHexagonName, drawJoined, drawLine, drawRhythm, drawRingNames, drawRipples, drawRocks, drawStars, drawStones } from "./effects.js";
import { drawBirthplace } from "./gas.js";
import { drawBarycenterMarker, drawFarSun, drawLabels, drawOffscreenMarkers, withHeight } from "./labels.js";
import { drawNebula } from "./nebula.js";
import { drawNebulaGlow } from "./nebula-glow.js";
import { drawJet, drawJetName, jetOn } from "./jet.js";
import { createSky } from "./sky.js";
import { createSpin } from "./spin.js";
import { glowsNow } from "./surface.js";
import { drawZone } from "./zone.js";
import { timePerTick } from "../simulation/clock.js";
import { paleBodies } from "../simulation/compare.js";
import { recordTrails } from "./trails.js";
import { shown } from "../simulation/ahead.js";
import { sunAt } from "../simulation/far-sun.js";
import { tideOn } from "../simulation/ocean-tides.js";
import { rowOf } from "../simulation/lineup.js";
import { bendersOf } from "../simulation/lens.js";
import { pairOf } from "../simulation/measure.js";
import { lampsOf, tailOf } from "../simulation/starlight.js";
import { sizesOf } from "../simulation/rocks.js";
import { WIDE as SATURN_WIDE } from "./rings-look.js";
import { NEPTUNE_RINGS } from "./neptune-look.js";
import { URANUS_RINGS } from "./uranus-look.js";
import { kmOf, liesFlat, rhythmOf } from "../simulation/rings.js";
import { SOLID, dangerFor } from "../simulation/breakup.js";
import { radiusOnMap } from "../simulation/contact.js";
import { isEater, leftOf } from "../simulation/tides.js";
import { NEBULAE } from "../simulation/nebulae.js";

const DOT = 1.2; // pixels: the least radius of a body with true sizes
const THIN_RINGS = { uranus: URANUS_RINGS, neptune: NEPTUNE_RINGS };

export function createRenderer(canvas, { glyphTime = () => 0, ratio: fixedRatio = null, trails = new Map(), picture = false } = {}) {
  const context = canvas.getContext("2d");
  const drawSky = createSky();
  const clear = createBackdrop();
  const record = recordTrails(trails);
  const holeView = createHoleView({ whole: picture });
  const spin = createSpin(); // for the plain drawing
  let [sunPlace, turnedBy] = [null, null]; // of the frame being drawn: a Sun far outside the map, and how far bodies have turned under it
  function pixelRatio() {
    if (fixedRatio) return fixedRatio;
    const cssWidth = canvas.clientWidth || canvas.width || 1;
    return Math.max(1, canvas.width / cssWidth);
  }

  let crowded = []; // kinds drawn smaller: galaxies of a cluster and stars of a crowd, because there are many, and black holes before a far sky
  let glowing = null; // the holes drawn with beauty, by id, with the radius of their shadow in pixels
  let behind = false; // whether a nebula of the graphics card stands behind a star, which would hide the brightest part
  let painted = false; // whether the graphics card draws what can glow in this frame
  let tides = null; // of the frame being drawn
  let scale = { au: null, zoom: 1, flat: null, pair: null, real: false }; // of the frame being drawn, zoom in pixels of the canvas
  let relative = null; // { yardstick, zoom } while sizes are drawn in proportion
  // A body whose gas flows to a black hole gets smaller.
  const bodyScreenRadius = (body) => fullScreenRadius(body) * (tides?.shed.size ? Math.cbrt(leftOf(tides, body.id)) : 1);

  // A planet or a moon seen from very close is never drawn narrower than it is: rings and falling pieces have to end at its edge.
  // A planet with rings has its true size at any distance on the map of its moons, or it would cover them.
  // So has a pair, or it would cover the point between them that both circle. Asteroids beside it are dots.
  const isTrue = (body) => liesFlat(body, scale.flat) || Boolean(scale.pair?.includes(body.object?.named));
  // With true sizes everything is in one scale, and what would be too small to see is a dot. Black holes keep the size they are drawn with.
  const isReal = (body) => scale.real && !isEater(body) && radiusOnMap(body, scale.au) > 0;
  const fullScreenRadius = (body) => (isReal(body) ? Math.max(DOT * pixelRatio(), radiusOnMap(body, scale.au) * scale.zoom) : scale.pair && body.object?.kind === "asteroid" ? Math.max(2 * pixelRatio(), radiusOnMap(body, scale.au) * scale.zoom) : isTrue(body) ? Math.max(3 * pixelRatio(), radiusOnMap(body, scale.au) * scale.zoom) : SOLID.has(body.object?.kind) ? Math.max(chosenRadius(body), radiusOnMap(body, scale.au) * scale.zoom) : chosenRadius(body));

  function chosenRadius(body) {
    if (relative) {
      const radius = relativeRadius(body, relative.yardstick, relative.zoom);
      // In proportion to a star a black hole or a neutron star would be a dot, and its disc could not be seen.
      return (isEater(body) ? Math.max(radius, body.visualRadius ?? 4) : radius) * pixelRatio();
    }
    return Math.max(3, (body.visualRadius ?? 4) * (crowded.includes(body.object?.kind) || behind ? 0.45 : 1)) * pixelRatio();
  }

  function projectBody(body, camera) {
    return worldToScreen(body.position, camera, {
      width: canvas.width,
      height: canvas.height
    });
  }

  function drawTrails(state, camera) {
    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const [id, { points, color }] of trails) {
      if (points.length < 2) continue;
      const disc = glowing?.has(id) ? DISC_REACH * glowing.get(id) : 0; // the trail of a hole ends at its disc
      const middle = disc && projectBody(state.simulation.bodies.find((body) => body.id === id), camera);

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
        if (disc && Math.hypot(previous.x - middle.x, previous.y - middle.y) < disc) continue;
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
  function drawExhibits(bodies, camera, simple) {
    const cell = camera.zoom;
    const unit = cell / 108;
    if (painted) drawShowcase(context, bodies, camera, { ratio: pixelRatio(), time: glyphTime(), simple });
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
      if (!painted && body.shell) drawShell(context, body.shell, { x: at.x, y, ratio: 0.5 * unit });
      if (!painted) drawGlyph(context, body.glyph, { x: at.x, y, r: body.visualRadius * scale, ratio: scale, color: body.color, progress: body.progress ?? 0, time: glyphTime() });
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
    return found ? { angle: Math.atan2(-found.away.y, found.away.x), lean: -found.lean } : undefined;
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
    if (reachOf(body.glyph) === 1 && !(painted && glows(body))) context.fill(); // a disc brings its own light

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
    if (glowing?.has(body.id) || (painted && glows(body))) return;
    const night = sunPlace && Math.atan2(body.position.y - sunPlace.y, sunPlace.x - body.position.x);
    drawGlyph(context, camera.cores && body.object?.kind === "galaxy" ? "core" : body.glyph ?? (central ? "star" : "rocky"), {
      x: screen.x, y: screen.y, r: radius, ratio, color, progress: body.progress ?? 0, time: glyphTime(), tail: tailsOn(body, camera),
      ...(sunPlace && { night, view: { above: true, turned: turnedBy(body) } })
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
    if (state.simulation.lineup) return lineupThingAt(rowOf(state.simulation), camera, point, { width: canvas.width, height: canvas.height }, pixelRatio());
    let nearestBody = null;
    let nearestDistance = Infinity;

    for (const body of state.simulation.bodies) {
      const screen = projectBody(body, camera);
      const hitRadius = state.simulation.still ? (state.simulation.rays ? 1 : state.simulation.look ? EDGE : 0.5) * camera.zoom : Math.max(bodyScreenRadius(body) * reachOf(body.glyph) + 8 * pixelRatio(), 12 * pixelRatio());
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
    if (!picture && !given.simulation.still) record.update({ ...given.simulation, bodies: [...given.simulation.bodies, ...paleBodies(given.simulation)] });
    const ratio = pixelRatio();
    const now = shown(given.simulation);
    tides = now.tides;
    scale = { au: now.au, zoom: camera.zoom, flat: now.flat, pair: now.pair, real: Boolean(given.ui.real && now.turns) };
    // From above a planet with rings has a drawing of its own. km: how many of them one radius of it stands for on the screen.
    const bodies = scale.flat ? now.bodies.map((body) => (liesFlat(body, scale.flat) ? { ...body, glyph: body.object.named, km: kmOf(bodyScreenRadius(body) / camera.zoom, scale.au) } : body)) : now.bodies;
    const state = { ...given, simulation: { ...now, bodies } };
    const { ahead } = state.simulation;
    const renderCamera = {
      ...camera,
      cores: Boolean(state.simulation.discs), selectedBodyId: state.ui.selectedBodyId
    };
    crowded = state.simulation.clusters ? ["galaxy"] : state.simulation.crowded?.count ? ["star"] : state.simulation.lens ? ["black-hole", "supermassive", "quasar"] : [];
    relative = state.ui.sizes && state.simulation.sizable ? { yardstick: state.simulation.yardstick, zoom: camera.zoom / ratio } : null;
    if (state.simulation.lens) {
      drawSky(context, state.simulation, camera);
    } else {
      clear(canvas, state.simulation.bending ? bendersOf(state.simulation.bodies).map((body) => ({ ...projectBody(body, renderCamera), ring: 3.4 * bodyScreenRadius(body) })) : [], ratio);
    }
    if (state.simulation.lightAu && state.simulation.bodies.some((body) => body.glyph === "comet")) renderCamera.lamps = lampsOf(state.simulation.bodies);
    painted = state.ui.beauty && state.simulation.beautiful && glowsNow();
    behind = painted && Boolean(state.simulation.nebula);
    if (state.simulation.lineup) {
      drawLineup(context, rowOf(state.simulation), camera, { ratio, at: Math.round(state.ui.along ?? 0), selectedId: picture ? null : state.ui.selectedBodyId, painted, time: glyphTime(), simple: state.ui.simple });
      return;
    }
    if (state.simulation.rays) {
      drawRays(context, camera, { aim: state.ui.aim, many: state.ui.manyRays, ratio });
      return;
    }
    if (state.simulation.look) {
      const { tilt, straight, holeNames } = state.ui;
      holeView.draw(context, camera, { tilt, straight, names: holeNames, ratio });
      return;
    }
    if (state.simulation.still) {
      drawExhibits(state.simulation.bodies, renderCamera, state.ui.simple);
      return;
    }
    const { nebula, time } = state.simulation;
    if (nebula) {
      const center = worldToScreen({ x: 0, y: 0 }, renderCamera, { width: canvas.width, height: canvas.height });
      const years = time * NEBULAE[nebula].yearsPerUnit;
      const glow = (front) => drawNebulaGlow(context, nebula, years, center, camera.zoom, { time: glyphTime(), simple: state.ui.simple, front });
      if (painted) glow(false);
      (NEBULAE[nebula].gas ? drawBirthplace : drawNebula)(context, nebula, years, center, camera.zoom, painted);
      if (painted && NEBULAE[nebula].shrinks) glow(true); // its dust stands in front of the stars
    }
    if (state.ui.zone && state.simulation.lightAu) {
      drawZone(context, state.simulation.bodies, state.simulation.lightAu, renderCamera, { width: canvas.width, height: canvas.height }, ratio);
    }
    if (state.simulation.waves) {
      const { barycenter } = state.diagnostics.current;
      drawRipples(context, state.simulation, { ...renderCamera, waveCenter: barycenter }, ratio);
    }
    if (tides) drawJoined(context, tides.ripples, renderCamera, ratio, glyphTime());
    const isLarge = (body) => Boolean(relative) && relativeRadius(body, relative.yardstick, relative.zoom) > (body.visualRadius ?? 4);
    const holes = !painted ? [] : state.simulation.bodies.filter(isHole).map((body) => {
      const large = isLarge(body);
      return { body, large, unit: unitOf(body, bodyScreenRadius(body), { inner: state.simulation.tides?.config.inner ?? 0, zoom: camera.zoom, large }) };
    });
    glowing = painted ? new Map(holes.map(({ body, unit }) => [body.id, SHADOW * unit])) : null;
    const { barycenter } = state.diagnostics?.current ?? {};
    const center = barycenter && worldToScreen(barycenter, renderCamera, { width: canvas.width, height: canvas.height });
    // A planet of true size may be smaller than the mark, which would hide it.
    const hidden = center && scale.real && state.simulation.bodies.some((body) => isReal(body) && bodyScreenRadius(body) < 10 * ratio && Math.hypot(center.x - projectBody(body, renderCamera).x, center.y - projectBody(body, renderCamera).y) < 10 * ratio);
    const covered = center && holes.some(({ body, unit }) => Math.hypot(center.x - projectBody(body, renderCamera).x, center.y - projectBody(body, renderCamera).y) < DISC_REACH * SHADOW * unit);
    drawTrails(state, renderCamera);
    if (!picture) drawStopwatchMark(state.simulation, camera, ratio);
    if (!picture && !nebula && !state.simulation.lens && !covered && !hidden) drawBarycenterMarker(context, barycenter, renderCamera, ratio, now.pair && camera.zoom > 150 * ratio ? "center of mass" : "", now.bodies.find((body) => body.object?.named === now.pair?.[0])?.position.y < barycenter?.y); // under the bodies, so it hides none
    if (state.simulation.cluster) drawCluster(context, state.simulation, renderCamera, ratio);
    if (state.simulation.discs) drawStars(context, state.simulation.discs.stars, renderCamera, ratio, undefined, ahead);
    if (state.simulation.crowd) drawStars(context, state.simulation.crowd.points, renderCamera, ratio, 2, ahead);
    if (state.simulation.rocks) {
      if (painted) drawRockLight(context, state.simulation, renderCamera, { ratio, radiusOf: bodyScreenRadius, time: glyphTime(), ahead, simple: state.ui.simple });
      drawRocks(context, state.simulation.rocks, renderCamera, { ratio, ahead, dots: !painted });
    }
    if (painted) drawShells(context, state.simulation.bodies, renderCamera, { ratio, time: glyphTime(), simple: state.ui.simple }); // under the holes
    const jets = state.simulation.bodies.map((body) => jetOn(body, projectBody(body, renderCamera), { radius: glowing?.get(body.id) ?? bodyScreenRadius(body), zoom: camera.zoom, stars: Boolean(state.simulation.discs), ratio })).filter(Boolean);
    for (const jet of jets) if (!jet.toScale) drawJet(context, jet, ratio); // under the hole
    if (painted) {
      drawBeauty(context, state.simulation, holes, renderCamera, { ratio, time: glyphTime(), simple: state.ui.simple, radiusOf: bodyScreenRadius, frameTime: timePerTick(state.ui.speed, state.simulation.pace) });
    } else if (state.simulation.tides) {
      drawGas(context, state.simulation.tides, renderCamera, ratio, ahead);
    }
    if (state.simulation.tides) {
      for (const body of state.simulation.bodies) {
        if (glowing?.has(body.id)) continue; // its disc lights up by itself
        const heat = state.simulation.tides.heat.get(body.id);
        if (heat > 0.02) drawFlare(context, projectBody(body, renderCamera), bodyScreenRadius(body), painted ? 0.4 * heat : heat); // glowing gas brings much of the light itself
      }
    }
    if (state.simulation.moony && state.ui.moons !== "off") {
      drawMoons(context, state.simulation, state.ui.moons, {
        screenOf: (body) => projectBody(body, camera), radiusOf: bodyScreenRadius, reachOf, ratio, zoom: camera.zoom / ratio, growth: growth(camera.zoom / ratio), selected: state.ui.selectedBodyId
      });
    }
    const tide = tideOn(state.simulation);
    if (tide && !tide.dry) drawSea(context, tide, projectBody(tide.earth, renderCamera), bodyScreenRadius(tide.earth), ratio); // under the Earth
    const { sun, clockBefore } = state.simulation;
    sunPlace = sun ? sunAt(sun, clockBefore + time) : null;
    const days = state.simulation.turns ? (clockBefore + time) * state.simulation.daysPerUnit : null; // around a planet the clock runs slowly enough to see real turns
    turnedBy = sun && !painted ? spin(state.simulation.bodies, glyphTime(), days) : null;
    if (painted) drawBodies(context, state.simulation.bodies, renderCamera, {
      days, sun: sunPlace,
      ratio, time: glyphTime(), radiusOf: bodyScreenRadius, simple: state.ui.simple });
    if (!painted) {
      for (const body of state.simulation.bodies.filter(({ shell }) => shell)) drawShell(context, body.shell, { ...projectBody(body, renderCamera), ratio });
    }
    for (const body of state.simulation.bodies) {
      drawBody(body, renderCamera);
    }
    for (const jet of jets) if (jet.toScale) drawJet(context, jet, ratio); // over the glow of the galaxy
    if (tides?.stones.length) drawStones(context, tides, renderCamera, ratio, ahead);
    const ringed = state.simulation.bodies.find((body) => body.glyph === "saturn");
    const danger = dangerFor(state.simulation, state.ui.selectedBodyId);
    const chosen = danger && state.simulation.bodies.find((body) => body.id === state.ui.selectedBodyId);
    if (danger && !picture) drawDanger(context, projectBody(danger.center, renderCamera), danger.radius * camera.zoom, bodyScreenRadius(danger.center) * (danger.center.km ? reachOf(danger.center.glyph) : 1), ratio, danger.km, projectBody(chosen, renderCamera));
    const rhythm = state.ui.rhythm && ringed && rhythmOf(state.simulation);
    if (rhythm) drawRhythm(context, projectBody(ringed, renderCamera), rhythm, { zoom: camera.zoom, reach: bodyScreenRadius(ringed) * reachOf("saturn"), ratio, above: !danger || projectBody(chosen, renderCamera).y <= projectBody(ringed, renderCamera).y });
    if (ringed) drawRingNames(context, projectBody(ringed, renderCamera), bodyScreenRadius(ringed) / ringed.km, ratio);
    if (ringed) drawHexagonName(context, projectBody(ringed, renderCamera), bodyScreenRadius(ringed) * SATURN_WIDE, ratio);
    const threaded = state.simulation.bodies.find((body) => body.glyph in THIN_RINGS);
    if (threaded) THIN_RINGS[threaded.glyph].drawNames(context, projectBody(threaded, renderCamera), bodyScreenRadius(threaded) / threaded.km, { ratio, above: Boolean(danger) && projectBody(chosen, renderCamera).y <= projectBody(threaded, renderCamera).y });
    const pale = paleBodies(state.simulation);
    if (state.simulation.twin) {
      drawTwin(state.simulation.twinLaw ? pale : state.simulation.twin, renderCamera);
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
    const marks = { ratio, selectedId: state.ui.selectedBodyId, screenOf: (body) => projectBody(body, renderCamera), radiusOf: (body) => (glowing?.has(body.id) ? 1.45 * glowing.get(body.id) : bodyScreenRadius(body)), plain: (body) => body !== ringed && !glowing?.has(body.id) };
    // The copy gets its name once the two can be told apart.
    const parted = pale.filter((body, i) => { const [a, b] = [body, state.simulation.bodies[i]].map((item) => projectBody(item, renderCamera)); return Math.hypot(a.x - b.x, a.y - b.y) > 14 * ratio; });
    drawLabels(context, [...state.simulation.bodies.filter(named).map((body) => withHeight(body, state.simulation.bodies)), ...parted], { ...marks, taken: jets.flatMap((jet) => drawJetName(context, jet, ratio)) });
    if (picture) return;
    drawOffscreenMarkers(context, state.simulation.bodies, marks);
    if (sun) drawFarSun(context, marks.screenOf({ position: sunPlace }), ratio);
    if (state.simulation.rocks?.config.chart) drawBeltChart(context, sizesOf(state.simulation, state.simulation.rocky.au), { width: canvas.width, height: canvas.height }, ratio);
  }

  return { draw, findBodyAtPoint, radiusOf: bodyScreenRadius, resetPresentation: record.reset, leaveTrails: record.leave, trailsBack: record.comeBack, trails };
}
