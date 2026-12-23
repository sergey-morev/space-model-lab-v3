import { worldToScreen } from "./camera.js";
import { drawGlyph, reachOf } from "./glyphs.js";
import { drawBeltChart } from "./belt-chart.js";
import { drawMoons } from "./moons-view.js";
import { growth, largestOf, relativeRadius } from "./proportions.js";
import { drawBirthplace } from "./gas.js";
import { drawNebula } from "./nebula.js";
import { createSky } from "./sky.js";
import { drawZone } from "./zone.js";
import { bendersOf, bentPoint } from "../simulation/lens.js";
import { lampsOf, tailOf } from "../simulation/starlight.js";
import { sizesOf } from "../simulation/rocks.js";
import { NEBULAE } from "../simulation/nebulae.js";

const TRAIL_LIMIT = 150;
const RIPPLE_CHUNK = 6;
const STAR_BASE_COUNT = 120;
const STAR_MAX_COUNT = 240;

export function createRenderer(canvas, { glyphTime = () => 0, ratio: fixedRatio = null, trails = new Map(), picture = false } = {}) {
  const context = canvas.getContext("2d");
  const drawSky = createSky();
  let lastTrailStep = -1;
  let starCache = {
    width: 0,
    height: 0,
    stars: []
  };

  function pixelRatio() {
    if (fixedRatio) return fixedRatio;
    const cssWidth = canvas.clientWidth || canvas.width || 1;
    return Math.max(1, canvas.width / cssWidth);
  }

  let crowded = []; // kinds drawn smaller: galaxies of a cluster and stars of a crowd, because there are many, and black holes before a far sky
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

  function createSeededRandom(seed) {
    let value = seed >>> 0;

    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function ensureStarfield() {
    if (starCache.width === canvas.width && starCache.height === canvas.height) {
      return;
    }

    const count = Math.min(
      STAR_MAX_COUNT,
      Math.max(STAR_BASE_COUNT, Math.floor((canvas.width * canvas.height) / 9500))
    );
    const random = createSeededRandom(1337 + canvas.width * 17 + canvas.height * 31);
    const stars = [];

    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * canvas.width,
        y: random() * canvas.height,
        radius: 0.35 + random() * 1.15,
        alpha: 0.16 + random() * 0.62
      });
    }

    starCache = {
      width: canvas.width,
      height: canvas.height,
      stars
    };
  }

  // holes: black holes on the screen, each with the radius of its ring.
  function clear(holes) {
    const gradient = context.createRadialGradient(
      canvas.width * 0.45,
      canvas.height * 0.38,
      0,
      canvas.width * 0.5,
      canvas.height * 0.5,
      Math.max(canvas.width, canvas.height) * 0.72
    );
    gradient.addColorStop(0, "#101010");
    gradient.addColorStop(0.55, "#090909");
    gradient.addColorStop(1, "#050505");

    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    ensureStarfield();
    context.save();
    for (const star of starCache.stars) {
      const radius = star.radius * pixelRatio();
      const { x, y, hole, stretch } = holes.length ? bentPoint(star, holes) : star;
      context.globalAlpha = star.alpha;
      context.beginPath();
      if (stretch > 1.15) {
        // Close to a hole a star is pulled into an arc around it.
        const [angle, away] = [Math.atan2(y - hole.y, x - hole.x), Math.hypot(x - hole.x, y - hole.y)];
        const half = Math.min(0.7, stretch * radius / away);
        context.arc(hole.x, hole.y, away, angle - half, angle + half);
        context.strokeStyle = "#dddddd";
        context.lineWidth = 1.6 * radius;
        context.lineCap = "round";
        context.stroke();
        continue;
      }
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = "#dddddd";
      context.fill();
    }
    context.restore();
  }

  function updateTrails(state) {
    if (state.simulation.stepCount === lastTrailStep) {
      return;
    }

    lastTrailStep = state.simulation.stepCount;

    for (const body of state.simulation.bodies) {
      const points = trails.get(body.id) ?? [];
      points.push({ x: body.position.x, y: body.position.y });

      if (points.length > TRAIL_LIMIT) {
        points.splice(0, points.length - TRAIL_LIMIT);
      }

      trails.set(body.id, points);
    }
  }

  function drawTrails(state, camera) {
    if (!picture) updateTrails(state);

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const body of state.simulation.bodies) {
      const points = trails.get(body.id);
      if (!points || points.length < 2) {
        continue;
      }

      const ratio = pixelRatio();
      context.strokeStyle = body.trail ?? body.color ?? "#e6edf5";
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

  // Gravitational waves leave a pair as a two-armed spiral. Older waves are farther out and fainter.
  function drawRipples({ waves, time }, camera) {
    const { history, merged, config } = waves;
    const size = { width: canvas.width, height: canvas.height };
    const ratio = pixelRatio();
    const origin = worldToScreen(merged?.position ?? camera.waveCenter, camera, size);
    const far = Math.hypot(size.width, size.height);
    const first = history.findIndex((item) => (time - item.time) * config.ripple * camera.zoom < far);
    context.save();
    context.strokeStyle = "#8edbc8";
    context.lineWidth = 1.5 * ratio;
    for (let i = Math.max(0, first); first >= 0 && i < history.length - 1; i += RIPPLE_CHUNK) {
      const chunk = history.slice(i, i + RIPPLE_CHUNK + 1);
      if (chunk[0].strength < 0.004) continue;
      const reach = (time - chunk[0].time) * config.ripple;
      context.globalAlpha = Math.min(0.8, 1.1 * chunk[0].strength) / (1 + 0.35 * reach);
      for (const arm of [0, Math.PI]) {
        context.beginPath();
        for (let k = 0; k < chunk.length - 1; k += 1) {
          // Fast turns get extra points between samples, so that the spiral stays round.
          const turn = Math.atan2(Math.sin(chunk[k + 1].angle - chunk[k].angle), Math.cos(chunk[k + 1].angle - chunk[k].angle));
          const parts = Math.max(1, Math.min(12, Math.ceil(Math.abs(turn) / 0.08)));
          for (let part = k ? 1 : 0; part <= parts; part += 1) {
            const sent = chunk[k].time + (chunk[k + 1].time - chunk[k].time) * part / parts;
            const angle = chunk[k].angle + turn * part / parts + arm;
            const radius = (time - sent) * config.ripple * camera.zoom;
            context.lineTo(origin.x + radius * Math.cos(angle), origin.y + radius * Math.sin(angle));
          }
        }
        context.stroke();
      }
    }
    // Two neutron stars also throw out a cloud that glows gold for much longer.
    const cloud = merged?.thrown ? 1 - (time - merged.time) / 6 : 0;
    if (cloud > 0) {
      const radius = (1.05 - cloud ** 3) * 0.9 * config.ripple * camera.zoom;
      const gold = context.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius);
      gold.addColorStop(0, "#ffd98a");
      gold.addColorStop(0.6, "#e08a4a");
      gold.addColorStop(1, "#7a3cff00");
      context.globalAlpha = 0.6 * cloud;
      context.fillStyle = gold;
      context.beginPath();
      context.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    const flash = merged ? 1 - (time - merged.time) / 0.6 : 0;
    if (flash > 0) {
      const radius = (1.6 - flash) * 0.37 * config.ripple * camera.zoom;
      const glow = context.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.3, "#bff3e6");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      context.globalAlpha = 0.75 * flash;
      context.fillStyle = glow;
      context.beginPath();
      context.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  // Gas that was torn off. It turns from its own color to orange, white and blue as it heats up.
  function drawGas({ debris }, camera) {
    const size = { width: canvas.width, height: canvas.height };
    const ratio = pixelRatio();
    context.save();
    context.globalCompositeOperation = "lighter";
    for (const { x, y, heat, bound, color } of debris) {
      const at = worldToScreen({ x, y }, camera, size);
      const width = (heat > 0.6 ? 2.4 : 3) * ratio;
      context.globalAlpha = bound ? 0.45 + 0.4 * heat : 0.35;
      context.fillStyle = heat < 0.12 ? color : heat < 0.45 ? "#ff8a3d" : heat < 0.75 ? "#ffd9a0" : "#bcd8ff";
      context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
    }
    context.restore();
  }

  // Blue: invisible mass. Pink: hot gas. The same colors as in the famous picture of the Bullet Cluster.
  function drawCluster({ bodies, cluster }, camera) {
    const size = { width: canvas.width, height: canvas.height };
    const cloud = ({ x, y }, reach, color, strength) => {
      const at = worldToScreen({ x, y }, camera, size);
      const radius = Math.max(1, reach * camera.zoom);
      const glow = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
      glow.addColorStop(0, `${color}ff`);
      glow.addColorStop(0.35, `${color}88`);
      glow.addColorStop(1, `${color}00`);
      context.globalAlpha = strength;
      context.fillStyle = glow;
      context.fillRect(at.x - radius, at.y - radius, 2 * radius, 2 * radius);
    };
    context.save();
    context.globalCompositeOperation = "lighter";
    for (const { position, core } of bodies.filter((body) => body.core)) cloud(position, 2.6 * core, "#3f5fe0", 0.5);
    for (const gas of cluster.clouds) cloud(gas, 2.2 * gas.size, "#ff5f93", 0.5);
    const width = 1.6 * pixelRatio();
    context.globalAlpha = 0.8;
    context.fillStyle = "#ffdcae";
    for (const { x, y } of cluster.small) {
      const at = worldToScreen({ x, y }, camera, size);
      context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
    }
    context.restore();
  }

  // Stars of galaxies: the inner ones are old and yellow, the others have the color of their galaxy.
  function drawStars(stars, camera, breadth = 1.7) {
    const size = { width: canvas.width, height: canvas.height };
    const width = breadth * pixelRatio();
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.75;
    for (const { x, y, color, inner } of stars) {
      const at = worldToScreen({ x, y }, camera, size);
      context.fillStyle = inner ? "#ffe9c9" : color;
      context.fillRect(at.x - width / 2, at.y - width / 2, width, width);
    }
    context.restore();
  }

  // Asteroids are dots. Grains close to Earth burn up in its air: drawn as streaks along their path.
  function drawRocks({ points }, camera) {
    drawStars(points, camera, camera.zoom > 55 * pixelRatio() ? 1.6 : 1); // finer dots on wide maps
    const size = { width: canvas.width, height: canvas.height };
    for (const { x, y, vx, vy, lit } of points) {
      if (!lit) continue;
      const at = worldToScreen({ x, y }, camera, size);
      const long = 13 * pixelRatio() / (Math.hypot(vx, vy) || 1);
      drawLine([{ x: at.x - long * vx, y: at.y - long * vy }, at], "#fff3d0", 1.6);
    }
  }

  // The inner disc flares up when gas falls in.
  function drawFlare(body, heat, camera) {
    const screen = projectBody(body, camera);
    const radius = bodyScreenRadius(body) * (2.5 + 3 * heat);
    const glow = context.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius);
    glow.addColorStop(0, "#dcebff");
    glow.addColorStop(0.45, "#ffb066");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.save();
    context.globalAlpha = 0.85 * Math.min(1, heat);
    context.fillStyle = glow;
    context.beginPath();
    context.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    context.fill();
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
      context.arc(screen.x, screen.y, radius * reachOf(body.glyph) + 7 * ratio, 0, Math.PI * 2);
      context.strokeStyle = "#eaf6ff";
      context.lineWidth = 1.5 * ratio;
      context.stroke();
    }

    context.restore();
    drawGlyph(context, camera.cores && body.object?.kind === "galaxy" ? "core" : body.glyph ?? (central ? "star" : "rocky"), {
      x: screen.x, y: screen.y, r: radius, ratio, color, progress: body.progress ?? 0, time: glyphTime(), tail: tailsOn(body, camera)
    });
  }

  function drawLabels(bodies, camera) {
    const ratio = pixelRatio();
    const padding = 3 * ratio;
    const margin = 6 * ratio;
    const projected = bodies.map((body) => ({ body, screen: projectBody(body, camera), radius: bodyScreenRadius(body) * reachOf(body.glyph) }));
    const occupied = projected.map(({ screen, radius }) => ({
      x: screen.x - radius - padding, y: screen.y - radius - padding,
      width: 2 * (radius + padding), height: 2 * (radius + padding)
    }));
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
      * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

    context.save();
    context.textBaseline = "top";
    // Selected labels get first choice. Placement uses screen rectangles only;
    // it never changes world state, hit targets, or body projection.
    projected.sort((a, b) => Number(b.body.id === camera.selectedBodyId) - Number(a.body.id === camera.selectedBodyId));
    for (const { body, screen, radius } of projected) {
      if (screen.x < 0 || screen.x > canvas.width || screen.y < 0 || screen.y > canvas.height) continue;
      const selected = body.id === camera.selectedBodyId;
      const label = body.name ?? body.id ?? "body";
      context.font = `${(selected ? 13 : 12) * ratio}px system-ui, sans-serif`;
      const width = Math.min(canvas.width - 2 * margin, context.measureText(label).width + 2 * padding);
      const height = 18 * ratio;
      let placement;
      let leastOverlap = Infinity;
      for (const offset of [0, -1, 1, -2, 2, -3, 3]) {
        for (const side of [1, -1]) {
          const candidate = {
            x: Math.max(margin, Math.min(canvas.width - margin - width,
              side > 0 ? screen.x + radius + 7 * ratio : screen.x - radius - 7 * ratio - width)),
            y: Math.max(margin, Math.min(canvas.height - margin - height, screen.y - height / 2 + offset * height)),
            width, height
          };
          const area = occupied.reduce((sum, box) => sum + overlap(candidate, box), 0);
          if (area < leastOverlap) {
            placement = candidate;
            leastOverlap = area;
          }
          if (area === 0) break;
        }
        if (leastOverlap === 0) break;
      }
      occupied.push(placement);
      const anchor = {
        x: Math.max(placement.x, Math.min(placement.x + width, screen.x)),
        y: Math.max(placement.y, Math.min(placement.y + height, screen.y))
      };
      context.globalAlpha = 0.45;
      context.strokeStyle = body.color ?? "#c7d3e1";
      context.lineWidth = ratio;
      context.beginPath();
      context.moveTo(screen.x, screen.y);
      context.lineTo(anchor.x, anchor.y);
      context.stroke();
      context.globalAlpha = selected ? 1 : 0.85;
      context.lineWidth = 3 * ratio;
      context.strokeStyle = "#090909";
      context.fillStyle = "#d3dce8";
      context.strokeText(label, placement.x + padding, placement.y + padding, width - 2 * padding);
      context.fillText(label, placement.x + padding, placement.y + padding, width - 2 * padding);
    }
    context.restore();
  }

  function drawBarycenterMarker(state, camera) {
    const barycenter = state.diagnostics?.current?.barycenter;
    if (!barycenter?.finite) {
      return;
    }

    const ratio = pixelRatio();
    const screen = worldToScreen(barycenter, camera, {
      width: canvas.width,
      height: canvas.height
    });
    const radius = 6 * ratio;
    const arm = 10 * ratio;

    context.save();
    context.globalAlpha = 0.86;
    context.strokeStyle = "#8fe3ff";
    context.lineWidth = Math.max(1, ratio);
    context.beginPath();
    context.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    context.moveTo(screen.x - arm, screen.y);
    context.lineTo(screen.x - radius * 0.45, screen.y);
    context.moveTo(screen.x + radius * 0.45, screen.y);
    context.lineTo(screen.x + arm, screen.y);
    context.moveTo(screen.x, screen.y - arm);
    context.lineTo(screen.x, screen.y - radius * 0.45);
    context.moveTo(screen.x, screen.y + radius * 0.45);
    context.lineTo(screen.x, screen.y + arm);
    context.stroke();
    context.restore();
  }

  // Small arrows at the edge point to bodies outside the view.
  function drawOffscreenMarkers(bodies, camera) {
    const ratio = pixelRatio();
    const inset = 14 * ratio;
    const middle = { x: canvas.width / 2, y: canvas.height / 2 };
    context.save();
    for (const body of bodies) {
      const screen = projectBody(body, camera);
      if (screen.x >= 0 && screen.x <= canvas.width && screen.y >= 0 && screen.y <= canvas.height) continue;
      const dx = screen.x - middle.x;
      const dy = screen.y - middle.y;
      const scale = Math.min((middle.x - inset) / Math.abs(dx || 1e-9), (middle.y - inset) / Math.abs(dy || 1e-9));
      context.setTransform(1, 0, 0, 1, middle.x + dx * scale, middle.y + dy * scale);
      context.rotate(Math.atan2(dy, dx));
      context.beginPath();
      context.moveTo(8 * ratio, 0);
      context.lineTo(-5 * ratio, 6 * ratio);
      context.lineTo(-5 * ratio, -6 * ratio);
      context.fillStyle = body.color ?? "#e6edf5";
      context.fill();
    }
    context.restore();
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

  function drawLine(points, color, width) {
    context.save();
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });
    context.strokeStyle = color;
    context.lineWidth = width * pixelRatio();
    context.stroke();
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

  // The optional gesture overlay holds a world-space forecast path and a screen-space throw arrow.
  function draw(state, camera, overlay = null) {
    const renderCamera = {
      ...camera,
      cores: Boolean(state.simulation.discs), selectedBodyId: state.ui.selectedBodyId
    };
    crowded = state.simulation.clusters ? ["galaxy"] : state.simulation.crowded ? ["star"] : state.simulation.lens ? ["black-hole", "supermassive", "quasar"] : [];
    relative = state.ui.sizes && state.simulation.sizable ? { largest: largestOf(state.simulation.bodies), zoom: camera.zoom / pixelRatio() } : null;
    if (state.simulation.lens) {
      drawSky(context, state.simulation, camera);
    } else {
      clear(state.simulation.bending ? bendersOf(state.simulation.bodies).map((body) => ({ ...projectBody(body, renderCamera), ring: 3.4 * bodyScreenRadius(body) })) : []);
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
      drawZone(context, state.simulation.bodies, state.simulation.lightAu, renderCamera, { width: canvas.width, height: canvas.height }, pixelRatio());
    }
    if (state.simulation.waves) {
      const { barycenter } = state.diagnostics.current;
      drawRipples(state.simulation, { ...renderCamera, waveCenter: barycenter });
    }
    drawTrails(state, renderCamera);
    if (!picture && !nebula && !state.simulation.lens) drawBarycenterMarker(state, renderCamera); // under the bodies, so it hides none
    if (state.simulation.cluster) drawCluster(state.simulation, renderCamera);
    if (state.simulation.discs) drawStars(state.simulation.discs.stars, renderCamera);
    if (state.simulation.crowd) drawStars(state.simulation.crowd.points, renderCamera, 2);
    if (state.simulation.rocks) drawRocks(state.simulation.rocks, renderCamera);
    if (state.simulation.tides) {
      drawGas(state.simulation.tides, renderCamera);
      for (const body of state.simulation.bodies) {
        const heat = state.simulation.tides.heat.get(body.id);
        if (heat > 0.02) drawFlare(body, heat, renderCamera);
      }
    }
    if (state.simulation.moony && state.ui.moons !== "off") {
      drawMoons(context, state.simulation, state.ui.moons, {
        screenOf: (body) => projectBody(body, camera), radiusOf: bodyScreenRadius, reachOf, ratio: pixelRatio(), zoom: camera.zoom / pixelRatio(), growth: growth(camera.zoom / pixelRatio()), selected: state.ui.selectedBodyId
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
      drawLine(overlay.path.map((point) => worldToScreen(point, camera, size)), "#ffffff80", 1);
      if (overlay.arrow) {
        drawLine(overlay.arrow, "#8edbc8", 2);
      }
    }
    // Where there are many bodies, only a few are named, and the one that is selected. In a shared link every body counts as added.
    const { clusters, names } = state.simulation;
    const fewAdded = state.simulation.bodies.filter(({ id }) => id.startsWith("added-")).length <= 5;
    const named = ({ id, mass }) => id === state.ui.selectedBodyId || (fewAdded && id.startsWith("added-")) || (clusters ? mass >= 1e12 : !names || names.includes(id) || mass >= 1e5);
    drawLabels(state.simulation.bodies.filter(named), renderCamera);
    if (picture) return;
    drawOffscreenMarkers(state.simulation.bodies, renderCamera);
    if (state.simulation.rocks?.config.chart) drawBeltChart(context, sizesOf(state.simulation, state.simulation.rocky.au), { width: canvas.width, height: canvas.height }, pixelRatio());
  }

  function resetPresentation() {
    trails.clear();
    lastTrailStep = -1;
  }

  return { draw, findBodyAtPoint, resetPresentation, trails };
}
