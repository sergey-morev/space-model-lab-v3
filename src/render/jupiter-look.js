// How Jupiter looks, with and without Beauty (D-v3-112). Measured: its shape, the lean of its axis, the edges of the two dark
// belts and of the bright zone between them, and place and size of the Great Red Spot. Drawn by hand: every color, the fainter
// stripes nearer to the poles, and all swirls. Nothing here is weather that was computed, and nothing here acts on the map.
// Sources in docs/SOURCES.md. Latitudes in degrees as seen from the center of the planet, south above 0 as y on the screen.
// Maps of Jupiter often give the other kind, the tilt of the ground. On so flat a planet the two differ by up to 3.8 degrees.
const KM = Object.freeze({ mean: 69911, equator: 71492, pole: 66854 });
const DEGREE = Math.PI / 180;
export const LEAN = 3.13 * DEGREE;
export const WIDE = KM.equator / KM.mean; // the drawing in radii of a ball with the same volume
export const TALL = KM.pole / KM.mean;

const fromCenter = (tilt) => Math.atan((KM.pole / KM.equator) ** 2 * Math.tan(tilt * DEGREE)) / DEGREE;

// From, to, and how dark: 1 for the two great belts, below 0 for a bright zone.
export const BELTS = Object.freeze([
  [-15.2, -6, 1], [6, 17.4, 0.85], [-6, 6, -0.7], // North Equatorial Belt, South Equatorial Belt, Equatorial Zone
  [-21.3, -15.2, -0.45], [17.4, fromCenter(26.5), -0.45], // tropical zones
  [-27, -21.3, 0.5], [27, 31, 0.45], [-37, -32, 0.35], [36, 40, 0.3] // fainter stripes, by hand
]);
export const SPOT = Object.freeze({ at: fromCenter(22.5), wide: 14000 / KM.mean, high: 11000 / KM.mean }); // 2018

// Height on a ball that is then pressed flat to the shape of Jupiter, 0 at the equator and 1 at the south pole.
export function heightOf(latitude) {
  const tan = Math.tan(latitude * DEGREE) * WIDE / TALL;
  return tan / Math.sqrt(1 + tan * tan);
}

const number = (value) => value.toFixed(4);
const place = heightOf(SPOT.at);
const round = Math.sqrt(1 - place * place); // how much shorter a circle of latitude is there than the equator

// For the shader of planets. skin: the point on the ball, which has turned with the planet.
export const JUPITER_SHADER = `
const vec2 PRESSED = vec2(${number(WIDE)}, ${number(TALL)});
const float JUPITER_LEAN = ${number(LEAN)};
const vec3 belts[${BELTS.length}] = vec3[${BELTS.length}](${BELTS.map(([from, to, dark]) => `vec3(${number(heightOf(from))}, ${number(heightOf(to))}, ${number(dark)})`).join(", ")});
vec3 jupiter(vec3 skin, float edge, float fine) {
  float around = atan(skin.x, skin.z);
  vec2 storm = vec2(around * ${number(round * WIDE)}, (skin.y - ${number(place)}) * ${number(TALL / round)}) / vec2(${number(SPOT.wide / 2)}, ${number(SPOT.high / 2)});
  float far = length(storm);
  float swirl = 0.0;
  float grain = 0.5;
  if (fine > 0.0) {
    vec3 q = vec3(5.0 * skin.x, 26.0 * skin.y, 5.0 * skin.z);
    vec3 bend = vec3(0.0, 1.6 * (noise(4.0 * skin + 0.02 * time) - 0.5), 0.0);
    grain = rough(q + bend + 3.0);
    swirl = 0.035 * (rough(vec3(9.0 * skin.x, 5.0 * skin.y, 9.0 * skin.z) + 0.03 * time) - 0.5);
    swirl *= smoothstep(1.0, 1.8, far);
  }
  float line = skin.y + fine * swirl;
  float soft = max(0.012, 0.8 * edge);
  float dark = 0.0;
  for (int i = 0; i < ${BELTS.length}; i++) dark += belts[i].z * smoothstep(belts[i].x - soft, belts[i].x + soft, line) * (1.0 - smoothstep(belts[i].y - soft, belts[i].y + soft, line));
  dark += 0.55 * smoothstep(0.55, 0.95, abs(skin.y)); // greyer towards the poles
  dark += fine * 0.9 * (grain - 0.5);
  float room = 1.0 - smoothstep(1.0, 1.45, far); // a bright collar, pressed into the belt north of the spot
  dark = mix(dark, -0.6, room);
  vec3 cream = mix(own.rgb, vec3(1.0, 0.95, 0.87), 0.62);
  vec3 brown = own.rgb * vec3(0.80, 0.62, 0.50);
  vec3 tone = mix(cream, brown, clamp(0.38 + 0.52 * dark, 0.0, 1.0));
  tone = mix(tone, vec3(0.62, 0.58, 0.55), 0.45 * smoothstep(0.6, 1.0, abs(skin.y)));
  float rim = 1.6 * edge / ${number(SPOT.high / 2)};
  float turns = 0.5 + 0.5 * sin(9.0 * far - 2.0 * atan(storm.y, storm.x));
  vec3 red = own.rgb * vec3(0.98, 0.56, 0.42) * mix(1.0, 0.88 + 0.22 * turns, fine);
  return mix(tone, red, 1.0 - smoothstep(1.0 - rim, 1.0 + rim, far));
}`;
