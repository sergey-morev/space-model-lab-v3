// A black hole with a disc of many small glowing grains, drawn by the graphics card, in every scene (D-v3-077, D-v3-083).
// A drawing: where the grains are is made up, and so are their colors. How they look from the side is not:
// light bends by the approximation of Beloborodov (2002), and the side that comes toward us is brighter.
// All lengths below are in Schwarzschild radii of the drawn hole, unless they are called pixels.
import { worldToScreen } from "./camera.js";
import { drawJets } from "./glyphs.js";
import { build, listOf, register, rgb, surfaceFor } from "./surface.js";

export const INNER = 3; // the disc ends here, at the last stable orbit of a hole that does not spin
const OUTER = 9;
export const SHADOW = 1.5 * Math.sqrt(3); // light that passes closer than this never leaves
const TILT = 1.4; // radians; 0 would be the view from above, as on the rest of the map
const GRAINS = 26000;
const LARGER = 1.7; // the hole and what is close to it, compared with the map: otherwise a few pixels on the whole map
const PER_PIECE = 26; // grains for one piece of torn-off gas
const FIELDS = 12; // numbers for one piece

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;      // of the map, in pixels
uniform float share;    // pixels of the surface for one of the map
uniform vec2 hole;      // on the canvas, in pixels
uniform float unit;     // pixels in one Schwarzschild radius, 0 for a star that is no hole
uniform float ratio;
uniform float grain;    // pixels
uniform float strength;
out vec3 light;

float chance(uint n) {
  n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 0x27d4eb2du; n ^= n >> 15u;
  return float(n & 0xffffffu) / 16777216.0;
}

// From dark red far out to nearly white at the edge.
vec3 glowOf(float heat) {
  vec3 low = mix(vec3(0.55, 0.10, 0.02), vec3(1.0, 0.42, 0.10), smoothstep(0.0, 0.45, heat));
  return mix(low, vec3(1.0, 0.86, 0.66), smoothstep(0.4, 1.0, heat));
}

// Where a grain at "flat" on the map is seen, when the disc is tilted and its light is bent.
// cos(alpha) = 1 - (1 - cos(psi)) (1 - 1 / r), good for r of 2 and more.
vec2 seen(vec2 flat_, float tilt) {
  float r = max(2.0, length(flat_));
  vec3 at = vec3(flat_.x, flat_.y * cos(tilt), flat_.y * sin(tilt)) / max(length(flat_), 1e-4);
  float open = 1.0 - 1.0 / r;
  float cosine = 1.0 - (1.0 - at.z) * open;
  float reach = r * sqrt(max(0.0, 1.0 - cosine * cosine) / open);
  return at.xy / max(length(at.xy), 1e-4) * reach;
}

// How much the light gains on the side that comes and loses on the side that goes, for a round orbit, counterclockwise as on the map:
// the near half runs to the right, so the left side comes. across: to the right.
float shift(float r, float across, float tilt) {
  return sqrt(max(0.05, 1.0 - 1.5 / r)) / (1.0 + sqrt(0.5 / (r * r * r)) * across * sin(tilt));
}

void place(vec2 pixels, float width) {
  gl_Position = vec4(2.0 * pixels.x / size.x - 1.0, 1.0 - 2.0 * pixels.y / size.y, 0.0, 1.0);
  gl_PointSize = width * share;
}
`;

// Grains live for a few seconds in small clumps. The inner ones run faster, so every clump is drawn out into a streak.
const DISC = `${COMMON}
uniform float time;
void main() {
  uint id = uint(gl_VertexID);
  uint clump = id / 40u;
  float life = 5.0 + 5.0 * chance(clump * 7u + 1u);
  float turns = time / life + chance(clump * 7u + 2u);
  float age = fract(turns);
  uint birth = clump * 31u + uint(floor(turns)) * 7919u;
  float r = mix(${INNER.toFixed(1)}, ${OUTER.toFixed(1)}, pow(chance(birth + 3u), 1.5)) + 0.7 * (chance(id * 3u + 5u) - 0.5);
  r = max(${INNER.toFixed(1)} + 0.25 * chance(id * 5u + 1u), r - 0.35 * age);
  float angle = 6.2831853 * chance(birth + 4u) + 0.7 * (chance(id * 3u + 6u) - 0.5) - 7.0 * (age * life + 20.0) * pow(r, -1.5);
  vec2 at = seen(r * vec2(cos(angle), sin(angle)), ${TILT});
  float gain = shift(r, at.x, ${TILT});
  float heat = pow(${INNER.toFixed(1)} / r, 1.1);
  float shimmer = 0.65 + 0.35 * sin(time * (2.0 + 3.0 * chance(id + 9u)) + 6.28 * chance(id + 11u));
  float fade = sin(3.14159 * age) * smoothstep(${OUTER.toFixed(1)}, ${(OUTER - 3).toFixed(1)}, r);
  light = strength * glowOf(heat * mix(0.75, 1.25, clamp(gain - 0.4, 0.0, 1.0))) * (0.25 + 1.6 * heat * heat) * gain * gain * shimmer * fade;
  place(hole + unit * at, grain);
}`;

// Torn-off gas. Every piece computed by the simulation becomes a short streak of grains along its path.
const GAS = `${COMMON}
layout(location = 0) in vec4 piece; // place and speed seen from the hole, in pixels and pixels per unit of time
layout(location = 1) in vec4 look;  // its own color, and its heat; below 0 for gas that gets away
layout(location = 2) in vec4 self;  // its number, which never changes, how far it has settled into a round orbit, 1 to 0 while it goes out, and how many times farther out it is drawn
uniform float frame;                // unit of time that passes in one frame
uniform float pull;                 // mass of the hole, in pixels cubed per unit of time squared
uniform float trail;                // unit of time
uniform float time;
void main() {
  uint id = uint(self.x) * ${PER_PIECE}u + uint(gl_VertexID);
  float back = trail * chance(id * 3u + 1u);
  float far = max(length(piece.xy), 1.0);
  float near_ = pull * self.w * self.w * self.w; // the pull where the piece is drawn
  vec2 path = piece.xy - piece.zw * back - 0.5 * near_ * piece.xy / (far * far * far) * back * back;
  // Gas in a round orbit may jump so far from one frame to the next that the eye sees jerks instead of a turn.
  // There its grains keep their computed distance but circle at the pace of the drawn disc.
  float jump = sqrt(near_ / (far * far * far)) * frame;
  if (unit > 0.0 && chance(id * 3u + 11u) < self.y * smoothstep(0.07, 0.2, jump)) {
    float turn = 6.2831853 * chance(id * 3u + 12u) + sign(piece.x * piece.w - piece.y * piece.z) * 7.0 * time * pow(max(far / unit, ${INNER.toFixed(1)}), -1.5);
    path = far * vec2(cos(turn), sin(turn));
  }
  float speed = max(length(piece.zw), 1e-3);
  float side = chance(id * 3u + 2u) + chance(id * 3u + 3u) - 1.0;
  path += vec2(-piece.w, piece.z) / speed * side * (2.0 * ratio + 0.035 * far);
  // Drawn hotter close to the hole than the simulation says, so that a stream lights up as it falls in.
  float near = unit > 0.0 ? exp(-far / (22.0 * unit)) : 0.0;
  float heat = max(look.w, 0.75 * near);
  float gain = 1.0;
  if (unit > 0.0) {
    vec2 flat_ = path / unit;
    float r = length(flat_);
    // Far out the gas lies on the map as computed; near the hole it goes over into the tilted disc. Gas that still falls
    // does so only at the edge of the shadow, or the flow from a star would break off halfway.
    float tilt = ${TILT} * (1.0 - smoothstep(mix(1.5, ${INNER.toFixed(1)} + 1.5, self.y), mix(3.2, ${(1.6 * OUTER).toFixed(1)}, self.y), r));
    vec2 at = mix(flat_, seen(flat_, tilt), smoothstep(0.0, 0.3, tilt));
    gain = mix(1.0, shift(max(r, 2.0), at.x, tilt), smoothstep(0.0, 0.3, tilt));
    path = unit * at;
  }
  // Waves of light and color run along the stream.
  float wave = sin(9.0 * back / trail - 5.0 * time + 0.35 * self.x);
  float shimmer = 0.7 + 0.45 * wave * chance(id * 3u + 7u);
  vec3 own = mix(mix(look.rgb, vec3(1.0, 0.45, 0.22), 0.45), vec3(0.55, 0.72, 1.0), 0.3 + 0.3 * wave);
  light = strength * mix(own, glowOf(0.25 + 0.75 * heat), smoothstep(0.05, 0.45, heat)) * (0.7 + 1.1 * heat + 1.6 * near) * gain * gain * shimmer
    * (1.0 - 0.8 * back / trail) * (look.w < 0.0 ? 1.5 : 1.0) * self.z;
  place(hole + path, grain);
}`;

const SOFT = `#version 300 es
precision mediump float;
in vec3 light;
out vec4 color;
void main() {
  vec2 from = 2.0 * gl_PointCoord - 1.0;
  float far = dot(from, from);
  if (far > 1.0) discard;
  color = vec4(light * exp(-3.0 * far) * (1.0 - far), 1.0);
}`;

// The programs of this file and the list of pieces, made once for a drawing surface.
register("holes", (gl) => {
  const made = { disc: build(gl, DISC, SOFT), gas: build(gl, GAS, SOFT), empty: gl.createVertexArray() };
  return { ...made, pieces: listOf(gl, [4, 4, 4]) };
});

const SPREAD = 0.4; // the least brightness of stretched gas, which lies over the drawn disc and would burn out to white
const QUASAR = 2.2; // how much brighter its disc is drawn
export const isHole = (body) => body.glyph === "black-hole" || body.glyph === "quasar";

// Pixels in one Schwarzschild radius: gas disappears at the edge of the disc, and a hole is never smaller than its plain drawing.
// A quasar is drawn large already, with the dark middle of its plain drawing.
// large: with Sizes on, a giant hole is wide enough already.
export function unitOf(body, radius, { inner, zoom, large }) {
  const plain = radius / SHADOW;
  if (body.glyph === "quasar") return 0.75 * plain;
  return large ? Math.max(plain, inner * zoom / INNER) : LARGER * Math.max(plain, inner * zoom / INNER);
}

// On wide maps the hole and its disc are drawn far larger than the place where gas disappears, so the gas would stay hidden
// behind the hole. Near the hole distances are stretched until gas on its last turn runs along the edge of the drawn disc.
// Outside, the gas is where it was computed, or it would show up behind the star that it comes from.
// Returns the stretched place and speed, seen from the hole, and how many times farther out the place is (across).
// most: how many times distances grow at the hole. inner: where gas disappears.
const CALM = 1.5; // from so many times the edge of the drawn disc on, nothing is stretched
export function stretch({ x, y, vx, vy }, most, inner) {
  const [edge, calm] = [most * inner, CALM * most * inner];
  const r = Math.hypot(x, y) || 1e-9;
  if (most <= 1 || r >= calm) return { x, y, vx, vy, across: 1 };
  const along = r < inner ? most : (calm - edge) / (calm - inner);
  const across = r < inner ? most : (edge + (r - inner) * along) / r;
  const inward = (x * vx + y * vy) / r ** 2 * (along - across);
  return { x: x * across, y: y * across, vx: vx * across + x * inward, vy: vy * across + y * inward, across };
}
// How far the disc reaches, compared with the shadow.
export const DISC_REACH = OUTER / SHADOW;

// holes: { body, unit }, see unitOf.
let settledBefore = new Map(); // by the number of a piece
const hosts = new Map(); // what held gas last, by id

// frameTime: time of the simulation that passes in one frame. jets: how far those of a quasar reach, in radii of its shadow.
export function drawBeauty(context, { tides, bodies, ahead = 0 }, holes, camera, { ratio, time, frameTime = 0, jets = 8, simple = false, radiusOf = () => 0 }) {
  if (!holes.length && !tides?.debris.length) {
    settledBefore = new Map();
    return; // nothing glows here, and laying an empty surface over the map takes time
  }
  const { gl, share, size, show, tools: { disc, gas, empty, pieces } } = surfaceFor(context.canvas, "holes", { cover: 1, simple });
  gl.blendFunc(gl.ONE, gl.ONE);
  const units = new Map(holes.map(({ body, unit }) => [body.id, unit]));
  const common = (body) => {
    const { x, y } = worldToScreen(body.position, camera, size);
    return { size: [size.width, size.height], hole: [x, y], unit: units.get(body.id) ?? 0, ratio, share };
  };

  for (const { body } of holes) {
    const base = common(body);
    const area = 12 * OUTER * base.unit ** 2; // about what the disc covers, in pixels
    // progress: how far the disc has faded. A quiet hole keeps a faint one, so that it can be found.
    const light = (body.glyph === "quasar" ? QUASAR : 1) * (1 - 0.85 * (body.progress ?? 0)) * (0.8 + 0.8 * Math.min(1, tides?.heat.get(body.id) ?? 0));
    gl.bindVertexArray(empty);
    // Fine grains, and over them fewer and wider ones as a soft glow.
    const fine = Math.min(GRAINS, Math.ceil(1.6 * area / ratio ** 2 / 40) * 40);
    const wide = Math.min(28 * ratio, Math.max(9 * ratio, 1.6 * base.unit)); // limited, because wide grains cost the most
    for (const [count, grain, bright] of [[fine, 2.4 * ratio, 2.6], [1200, wide, 0.9]]) {
      disc.use({ ...base, time, grain, strength: light * bright * area / (count * grain ** 2) });
      gl.drawArrays(gl.POINTS, 0, count);
    }
  }

  const settledNow = new Map();
  const byHost = group(tides?.debris ?? []);
  for (const [id, list] of byHost) {
    const host = bodies.find((body) => body.id === id) ?? hosts.get(id);
    if (!host) continue;
    const unit = units.get(id) ?? host.unit;
    // Gas that has lost its hole goes out around the place where the hole was.
    hosts.set(id, { id, position: host.position, velocity: { x: 0, y: 0 }, mass: 0, unit });
    const { inner } = tides.config;
    const most = Math.max(1, (unit ? INNER * unit : host.glyph ? 1.5 * radiusOf(host) : 0) / (inner * camera.zoom));
    const data = new Float32Array(FIELDS * list.length);
    list.forEach((piece, i) => {
      const { x, y, vx, vy, across } = stretch({
        x: piece.x + ahead * piece.vx - host.position.x, y: piece.y + ahead * piece.vy - host.position.y,
        vx: piece.vx - host.velocity.x, vy: piece.vy - host.velocity.y
      }, most, inner);
      // Grows while the piece moves round the hole and not to or from it.
      const round = Math.abs(x * vx + y * vy) < 0.35 * Math.hypot(x, y) * Math.hypot(vx, vy);
      const settled = Math.max(0, Math.min(1, (settledBefore.get(piece.number) ?? 0) + (round ? 0.025 : -0.05)));
      settledNow.set(piece.number, settled);
      data.set([x * camera.zoom, -y * camera.zoom, vx * camera.zoom, -vy * camera.zoom,
        ...rgb(piece.color), piece.bound ? piece.heat : -1, piece.number, settled,
        (piece.fade ?? 1) * Math.max(SPREAD, 1 / across), across], FIELDS * i);
    });
    gl.bindVertexArray(pieces.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, pieces.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    for (const [count, grain, strength] of [[PER_PIECE, 2.6 * ratio, 0.4], [5, 13 * ratio, 0.24]]) {
      const base = { ...common(host), unit: unit ?? 0 };
      // On a small disc the same grains lie closer together, and most of all around a neutron star.
      const crowd = base.unit ? Math.min(1, (base.unit / (16 * ratio)) ** 1.2) : 0.3;
      gas.use({ ...base, grain, strength: strength * crowd, pull: host.mass * camera.zoom ** 3, trail: 0.025, time, frame: frameTime });
      gl.drawArraysInstanced(gl.POINTS, 0, count, list.length);
    }
  }
  settledBefore = settledNow;

  context.save();
  for (const { body } of holes) {
    const { hole: [x, y], unit } = common(body);
    const radius = SHADOW * unit;
    const halo = context.createRadialGradient(x, y, 0.8 * radius, x, y, 5.5 * radius);
    halo.addColorStop(0, "#ff8a3c22");
    halo.addColorStop(0.35, "#ff6a200c");
    halo.addColorStop(1, "#ff5a1000");
    context.fillStyle = halo;
    context.fillRect(x - 5.5 * radius, y - 5.5 * radius, 11 * radius, 11 * radius);
    if (body.glyph === "quasar") drawJets(context, { x, y, length: jets * radius, light: 1 - (body.progress ?? 0), time });
    const dark = context.createRadialGradient(x, y, 0.9 * radius, x, y, 1.12 * radius);
    dark.addColorStop(0, "#000000");
    dark.addColorStop(1, "#00000000");
    context.fillStyle = dark;
    context.fillRect(x - 2 * radius, y - 2 * radius, 4 * radius, 4 * radius);
    // Light that went around the hole: a thin ring at the edge of the shadow, brighter on the side that comes toward us.
    const ring = context.createLinearGradient(x + radius, y, x - radius, y);
    ring.addColorStop(0, "#ffb36a50");
    ring.addColorStop(1, "#ffe9ccf0");
    context.strokeStyle = ring;
    context.lineWidth = Math.max(ratio, 0.07 * unit);
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.stroke();
  }
  context.globalCompositeOperation = "lighter";
  show(context);
  context.restore();
}

function group(pieces) {
  const found = new Map();
  for (const piece of pieces) (found.get(piece.host) ?? found.set(piece.host, []).get(piece.host)).push(piece);
  return found;
}
