// Asteroids and grains of a meteor stream drawn by the graphics card (D-v3-084).
// Computed: where each one is, and from which side the Sun lights it. Made up: sizes, shapes, turning and the haze around them.
import { pointAhead } from "../simulation/ahead.js";
import { sunOf } from "../simulation/rocks.js";
import { worldToScreen } from "./camera.js";
import { build, listOf, register, rgb, surfaceFor } from "./surface.js";

const FIELDS = 9; // numbers for one rock
const SMALLEST = 1.1; // pixels of the page, across
const LARGEST = 4.6;
const BESIDE_CERES = 0.75; // Ceres is the largest body of the belt, so no rock is drawn wider than this part of it

const PLACE = `#version 300 es
precision highp float;
layout(location = 0) in vec3 place; // middle in pixels, width in pixels
layout(location = 1) in vec4 look;  // color, number from 0 to 1
layout(location = 2) in vec2 lamp;  // direction to the Sun
uniform vec2 size;
uniform float share;
uniform float wider;
uniform float least;   // pixels: no drawing is smaller, it gets fainter instead
out vec4 own;
out vec2 sun;
out float wide;
out float faint;
void main() {
  own = look; sun = lamp;
  wide = max(place.z * wider, least);
  faint = min(1.0, place.z * wider / wide);
  gl_Position = vec4(2.0 * place.x / size.x - 1.0, 1.0 - 2.0 * place.y / size.y, 0.0, 1.0);
  gl_PointSize = wide * share;
}`;

// A lumpy stone that turns slowly, lit by the Sun.
const STONE = `#version 300 es
precision highp float;
in vec4 own;
in vec2 sun;
in float wide;
in float faint;
uniform float time;
out vec4 color;
void main() {
  vec2 at = 2.0 * gl_PointCoord - 1.0;
  at.y = -at.y;
  float turn = 6.2831853 * own.w + time * (0.25 + 0.6 * fract(own.w * 37.0)) * (fract(own.w * 91.0) < 0.5 ? -1.0 : 1.0);
  float angle = atan(at.y, at.x) - turn;
  float a = 6.2831853 * fract(own.w * 53.0);
  float edge = 0.76 + 0.13 * sin(2.0 * angle + a) + 0.06 * sin(3.0 * angle + 2.0 * a) + 0.04 * sin(5.0 * angle - a);
  float far = length(at) / edge;
  float soft = 3.0 / wide;
  float cover = 1.0 - smoothstep(1.0 - soft, 1.0 + 0.3 * soft, far);
  if (cover <= 0.0) discard;
  float bulge = sqrt(max(0.0, 1.0 - min(far * far, 1.0)));
  vec3 up = normalize(vec3(at / edge + 0.22 * vec2(sin(4.0 * angle + a), cos(3.0 * angle - a)) * bulge, bulge + 0.12));
  float lit = max(0.0, dot(up, normalize(vec3(sun, 0.55))));
  vec3 shade = own.rgb * (0.16 + 1.25 * lit);
  color = vec4(shade, 1.0) * cover * faint;
}`;

const HAZE = `#version 300 es
precision mediump float;
in vec4 own;
in float faint;
uniform float strength;
out vec4 color;
void main() {
  vec2 at = 2.0 * gl_PointCoord - 1.0;
  float far = dot(at, at);
  if (far > 1.0) discard;
  color = vec4(own.rgb * strength * exp(-3.0 * far) * (1.0 - far), 0.0); // adds light and covers nothing
}`;

register("rocks", (gl) => ({ stones: build(gl, PLACE, STONE), haze: build(gl, PLACE, HAZE), list: listOf(gl, [3, 4, 2], 0) }));

// A number from 0 to 1 that has nothing to do with the place of the rock.
const chanceOf = (number) => {
  const mixed = Math.sin(12.9898 * (number + 1)) * 43758.5453;
  return mixed - Math.floor(mixed);
};
// Many small ones and few large ones, always the same for one rock.
const widthOf = (chance) => Math.min(LARGEST, SMALLEST * (1 - chance) ** -0.55);

// radiusOf: how large a body is drawn.
export function drawRockLight(context, { rocks: { points, config }, bodies }, camera, { ratio, radiusOf, time, ahead = 0, simple = false }) {
  if (!points.length) return;
  const { gl, share, size, show, tools: { stones, haze, list } } = surfaceFor(context.canvas, "rocks", { cover: 0, simple });
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const middle = worldToScreen(sunOf(bodies)?.position ?? { x: 0, y: 0 }, camera, size);
  const ceres = bodies.find((body) => body.object?.named === "ceres");
  const limit = ceres ? 2 * BESIDE_CERES * radiusOf(ceres) : LARGEST * ratio;
  const near = Math.min(1.5, Math.max(0.6, (camera.zoom / ratio / 55) ** 0.4)); // finer on wide maps
  const data = new Float32Array(FIELDS * points.length);
  points.forEach((point, i) => {
    const { x, y } = worldToScreen(pointAhead(point, ahead), camera, size);
    const away = Math.hypot(middle.x - x, middle.y - y) || 1;
    const chance = chanceOf(point.number);
    const wide = config.stream ? SMALLEST * (1 + chance) * near * ratio : Math.min(limit, widthOf(chance) * near * ratio);
    data.set([x, y, wide, ...rgb(point.color), chance, (middle.x - x) / away, -(middle.y - y) / away], FIELDS * i);
  });
  gl.bindVertexArray(list.array);
  gl.bindBuffer(gl.ARRAY_BUFFER, list.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
  const base = { size: [size.width, size.height], share };
  const glow = (wider, least, strength) => {
    haze.use({ ...base, wider, least: least * ratio, strength });
    gl.drawArrays(gl.POINTS, 0, points.length);
  };
  if (config.stream) {
    // Grains of a stream are as small as sand: only their shine is seen.
    glow(9, 14, 0.025);
    glow(1.8, 2.4, 0.35);
  } else {
    glow(4, 9, 0.14);
    stones.use({ ...base, wider: 1, least: 1.5 * ratio, time });
    gl.drawArrays(gl.POINTS, 0, points.length);
  }
  show(context);
}
