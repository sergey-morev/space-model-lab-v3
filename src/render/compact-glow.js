// What is left of dead stars, drawn by the graphics card (D-v3-086): white dwarfs, neutron stars, pulsars and magnetars.
// A drawing: glow, spots, beams and field lines are made up, and the stars are far too large. That a pulsar shines like
// a lighthouse, that neutron stars have hot spots and that fields close in loops is known. turn: the angle of the body, see bodies-glow.js.

export const COMPACT = { "white-dwarf": 0, neutron: 1, pulsar: 2, magnetar: 3 };
export const COMPACT_REACH = [3.4, 4.5, 8, 6.5]; // of the drawing, in radii

export const compactShader = (tools) => `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
flat in vec4 body;
flat in vec4 own;
flat in vec4 sun; // the last one is the angle of the body
uniform float time;
uniform float ratio;
uniform float detail;
out vec4 color;
${tools}
const float STAR = 0.8; // the star itself, in radii of the drawing
const vec3 WHITE = vec3(1.0);
// A soft line, 1 in the middle. Some devices return nonsense for the exponent of a huge number.
float line(float off) { return exp(-min(off * off, 40.0)); }
const float reach[4] = float[4](${COMPACT_REACH.map((value) => value.toFixed(2)).join(", ")});

// The star and the light around it. spots: how bright they are.
vec3 ball(vec2 p, float d, float angle, float spots, float glow, vec3 tint) {
  float edge = 0.8 / body.z;
  float inside = 1.0 - smoothstep(STAR - edge, STAR + edge, d);
  float z = sqrt(max(0.0, 1.0 - d * d / (STAR * STAR)));
  vec3 skin = vec3(p / max(d, STAR), z);
  skin.xy = turned(skin.xy, 0.3);
  skin.xz = turned(skin.xz, angle);
  float fine = detail * smoothstep(3.5, 11.0, body.z / ratio);
  float grain = mix(0.5, rough(3.2 * skin + own.w), fine);
  vec3 face = mix(tint, WHITE, 0.25 + 0.6 * z) * (0.55 + 0.45 * z) * (0.62 + 0.76 * grain);
  // One small round spot and one drawn out into an arc, both on the same half.
  float small = exp(-30.0 * (1.0 - dot(skin, normalize(vec3(0.75, 0.45, 0.5)))));
  float arc = line((dot(skin, normalize(vec3(-0.3, 1.0, -0.4))) - 0.72) / 0.07) * smoothstep(-0.2, 0.5, -skin.z);
  face += (WHITE - 0.4 * tint) * spots * (small + 0.7 * arc);
  float out_ = max(0.0, d - STAR);
  vec2 way = p / max(d, 1e-3);
  float rays = detail > 0.0 ? rough(vec3(3.0 * turned(way, 0.15 * angle), 0.25 * time + own.w)) : 0.5;
  vec3 halo = tint * glow * (0.95 * exp(-3.4 * out_) + 0.45 * exp(-1.2 * out_) * smoothstep(0.25, 0.8, rays)) + mix(tint, WHITE, 0.6) * 0.9 * exp(-14.0 * out_);
  return mix(halo, 1.9 * face, inside);
}

// Lines of a magnetic field, as if made of glowing wire: a cage that turns with the star.
vec3 cage(vec2 p, float d, float angle, float lean, vec3 tint, float speed) {
  vec2 q = turned(p, -lean);
  float light = 0.0;
  float width = max(0.045, 1.3 * ratio / body.z);
  for (int i = 0; i < 10; i++) {
    float place = angle + 0.6283185 * float(i);
    float c = cos(place);
    if (q.x * c <= 0.0 || abs(c) < 0.02) continue; // on the other side, or seen exactly from its edge
    vec2 flat_ = vec2(q.x / c, q.y);
    float r = max(length(flat_), 1e-3);
    float sine = flat_.x * flat_.x / (r * r);
    float size = 2.1 + 1.5 * float(i % 3); // where the line crosses the equator
    float off = abs(r - size * sine) * mix(1.0, abs(c), 0.75);
    float front = sin(place);
    float seen = front > 0.0 ? 1.0 : 0.4 * smoothstep(STAR - 0.05, STAR + 0.05, d);
    float flow = 0.5 + 0.5 * sin(6.0 * atan(flat_.y, abs(flat_.x)) - speed * time + 2.0 * float(i));
    light += (line(off / width) * (0.45 + 0.75 * flow * flow) + 0.16 * line(off / (5.0 * width))) * seen * smoothstep(0.6, 0.9, r);
  }
  return mix(tint, WHITE, 0.2) * light;
}

// Two opposite beams from the magnetic poles, which do not lie on the axis of the turn.
vec3 beams(vec2 p, float d, float angle) {
  vec2 axis = vec2(0.34, -0.94);
  vec3 pole = vec3(0.45 * axis + 0.89 * cos(angle) * vec2(-axis.y, axis.x), 0.89 * sin(angle));
  vec3 light = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 way = i == 0 ? pole : -pole;
    float along = max(0.0, dot(p, way.xy)) / max(dot(way.xy, way.xy), 0.04);
    float wide = 0.16 + 0.105 * along;
    float off = length(p - along * way.xy) / wide;
    float streaks = detail > 0.0 ? 0.65 + 0.7 * noise(vec3(1.3 * along - 5.0 * time, 3.0 * off, float(i) * 9.0)) : 1.0;
    float beam = (line(1.48 * off) + 0.8 * line(3.74 * off)) * exp(-0.26 * min(along, 100.0)) * smoothstep(0.0, 0.5, along) * streaks;
    if (way.z < 0.0) beam *= mix(0.3, 1.0, smoothstep(STAR - 0.05, STAR + 0.1, d));
    // Brighter while it points toward us, and gently, because pages must not flash.
    beam *= 0.75 + 0.6 * smoothstep(0.0, 0.9, way.z);
    light += mix(vec3(0.38, 0.68, 1.0), WHITE, 0.45 * exp(-0.6 * along)) * beam;
  }
  return light;
}

void main() {
  float d = length(at);
  float angle = sun.w;
  int kind = int(body.w);
  vec3 tint = pow(own.rgb, vec3(1.7));
  vec3 light;
  if (kind == 0) light = ball(at, d, angle, 0.0, 0.9, tint);
  else if (kind == 1) light = ball(at, d, angle, 0.9, 1.0, tint) + 0.25 * cage(at, d, angle, 0.3, tint, 1.0);
  else if (kind == 2) light = beams(at, d, angle) + ball(at, d, angle, 0.7, 0.8, tint);
  else light = cage(at, d, angle, 0.35 + 0.22 * sin(angle), tint, 3.0) + ball(at, d, angle, 0.9, 1.1, tint);
  float far = d / reach[kind];
  light *= 1.0 - smoothstep(0.7, 1.0, far);
  light = 1.0 - exp(-1.35 * light); // soft, so that nothing burns out
  color = vec4(light, max(light.r, max(light.g, light.b)));
}`;
