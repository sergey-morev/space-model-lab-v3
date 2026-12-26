// How the Earth looks, with and without Beauty (D-v3-117). Measured: the coasts, the tilt of the axis, and on the map of the
// Earth and the Moon where every place is at a given time. Drawn by hand: colors, deserts and clouds. Greenland and Antarctica are
// all white, and sea ice is left out. Sources in docs/SOURCES.md.
import { ICE, LAND } from "./land.js";

const DEGREE = Math.PI / 180;
export const TILT = 23.44 * DEGREE;
const SIDE = 20 * DEGREE; // longitude in front where the Earth does not turn: Africa and Europe

// How far the Earth has turned against the stars, in turns, days after 1 January 2000 at noon (TDB, 64 seconds ahead of our clocks).
export const turnedAt = (days) => 0.7790572732640 + 1.00273781191135448 * (days - 64.184 / 86400);

// The place on the ground at a point of the drawn disc. x to the right, y down, z towards us; all in radii.
// above: seen as the map is seen. Its y runs down, so we look from the south, and everything circles clockwise.
// Otherwise from the side with north up, as in pictures. turned: radians.
export function placeAt({ x, y, z }, { above, turned }) {
  if (above) {
    const [north, along] = [y * Math.sin(TILT) - z * Math.cos(TILT), y * Math.cos(TILT) + z * Math.sin(TILT)];
    return { longitude: Math.atan2(along, x) - turned, latitude: Math.asin(Math.max(-1, Math.min(1, north))) };
  }
  const [across, up] = [x * Math.cos(TILT) - y * Math.sin(TILT), -x * Math.sin(TILT) - y * Math.cos(TILT)];
  return { longitude: Math.atan2(across, z) - turned, latitude: Math.asin(Math.max(-1, Math.min(1, up))) };
}

// The other way round: where a place is on the disc.
export function pointOf(longitude, latitude, { above, turned }) {
  const [angle, flat, up] = [longitude + turned, Math.cos(latitude), Math.sin(latitude)];
  if (above) {
    const along = flat * Math.sin(angle);
    return { x: flat * Math.cos(angle), y: along * Math.cos(TILT) + up * Math.sin(TILT), z: along * Math.sin(TILT) - up * Math.cos(TILT) };
  }
  const across = flat * Math.sin(angle);
  return { x: across * Math.cos(TILT) - up * Math.sin(TILT), y: -across * Math.sin(TILT) - up * Math.cos(TILT), z: flat * Math.cos(angle) };
}

// Plain drawing of the ground, inside a disc that is already there.
export function drawGround(c, x, y, r, view = { above: false, turned: -SIDE }) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.clip();
  for (const [coasts, color] of [[LAND, "#6f8f56"], [ICE, "#eef3f6"]]) {
    c.fillStyle = color;
    for (const coast of coasts) {
      const points = [];
      for (let i = 0; i < coast.length; i += 2) points.push(pointOf(coast[i] / 10 * DEGREE, coast[i + 1] / 10 * DEGREE, view));
      if (!points.some(({ z }) => z > 0)) continue;
      c.beginPath();
      for (const point of points) {
        const push = point.z > 0 ? 1 : 1 / Math.max(1e-6, Math.hypot(point.x, point.y)); // what lies behind goes to the edge
        c.lineTo(x + r * push * point.x, y + r * push * point.y);
      }
      c.fill();
    }
  }
  c.restore();
}

// A flat map of land (red) and ice (green) for the graphics card: longitude from -180 to 180, north at the top.
const [WIDE, HIGH] = [1024, 512];
export function groundTexture(gl) {
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH });
  const c = canvas.getContext("2d");
  c.fillStyle = "#000000";
  c.fillRect(0, 0, WIDE, HIGH);
  for (const [coasts, color] of [[LAND, "#ff0000"], [ICE, "#ffff00"]]) {
    c.fillStyle = color;
    for (const coast of coasts) {
      c.beginPath();
      for (let i = 0; i < coast.length; i += 2) c.lineTo((coast[i] + 1800) / 3600 * WIDE, (900 - coast[i + 1]) / 1800 * HIGH);
      c.fill();
    }
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

// For the shader of planets. The same places as placeAt. n: the point of the disc, turned: radians, wide: radius in pixels.
const number = (value) => value.toFixed(5);
export const EARTH_SHADER = `
uniform sampler2D ground;
const vec2 AXIS = vec2(${number(Math.cos(TILT))}, ${number(Math.sin(TILT))});
vec3 earth(vec3 n, float turned_, bool above, float fine, float wide, out float wet) {
  vec3 q = above ? vec3(n.x, n.y * AXIS.x + n.z * AXIS.y, n.y * AXIS.y - n.z * AXIS.x)
    : vec3(n.z, n.x * AXIS.x - n.y * AXIS.y, -n.x * AXIS.y - n.y * AXIS.x);
  float around = atan(q.y, q.x) - turned_;
  q = vec3(length(q.xy) * vec2(cos(around), sin(around)), q.z); // fixed to the ground, north along z
  float latitude = asin(clamp(q.z, -1.0, 1.0));
  vec2 place = vec2(fract(around / 6.2831853 + 0.5), 0.5 - latitude / 3.1415927);
  vec2 found = textureLod(ground, place, max(0.0, log2(${number(WIDE / Math.PI / 2)} / wide))).rg;
  float land = smoothstep(0.35, 0.65, found.r);
  float ice = smoothstep(0.35, 0.65, found.g);
  float grain = mix(0.5, rough(5.0 * q + 2.0), fine);
  vec3 sea = own.rgb * vec3(0.24, 0.42, 0.66) * (0.9 + 0.2 * grain);
  float dry = exp(-pow((abs(latitude) - 0.42) / 0.16, 2.0)) * smoothstep(0.3, 0.6, grain); // deserts lie near 24 degrees
  vec3 soil = mix(vec3(0.24, 0.40, 0.17), vec3(0.72, 0.58, 0.36), clamp(dry + 0.5 * (grain - 0.4), 0.0, 1.0));
  soil = mix(soil, vec3(0.42, 0.42, 0.30), smoothstep(0.95, 1.2, abs(latitude)));
  vec3 tone = mix(sea, soil, land);
  tone = mix(tone, vec3(0.90, 0.94, 0.97) * (0.92 + 0.12 * grain), ice);
  float cloud = fine * smoothstep(0.54, 0.76, rough(vec3(3.2 * q.xy, 5.5 * q.z) + 0.012 * time + 1.4 * noise(2.0 * q + 4.0)));
  wet = (1.0 - land) * (1.0 - cloud);
  return mix(tone, vec3(0.97), 0.62 * cloud);
}`;
