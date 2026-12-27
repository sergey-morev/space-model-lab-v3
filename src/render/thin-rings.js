// Thin rings around a planet seen from above, for Uranus and Neptune: true places, lines never thinner than one can see.
// The numbers of each planet stand in its own file. Rings that lie close together fade from afar until there is room for
// them side by side, or they would look like one bright band. Rings of dust are wide and soft, and always hardly there.
const LINE = 1.1; // pixels of the page: the least width of a ring
const ROOM = 24; // pixels of the page that the narrow rings together need to be seen well
const GREY = "#c3ccd2";

const number = (value) => value.toFixed(6);
const tint = (hex) => `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(", ")})`;

// rings: from inside out, with name, middle and width in km, how much of a line is seen, dust or not, a color if it has one,
// and whether its name stands inside of it. mean: the radius in km of a ball as large as the planet.
export function createThinRings(id, rings, mean) {
  const narrow = rings.filter(({ dust }) => !dust);
  const band = narrow.at(-1).at - narrow[0].at; // km

  return {
    // For the plain drawing. km: how many of them one radius of the body stands for. ratio: pixels of the canvas for one of the page.
    draw(c, { x, y, r, km = mean, ratio = 1 }) {
      c.save();
      const clear = Math.min(1, band / km * r / (ROOM * ratio));
      for (const { at, wide, seen, dust, color = GREY } of rings) {
        c.beginPath();
        c.arc(x, y, at / km * r, 0, 2 * Math.PI);
        c.globalAlpha = seen * (dust ? 1 : clear);
        c.strokeStyle = color;
        c.lineWidth = Math.max(wide / km * r, LINE * ratio);
        c.stroke();
      }
      c.restore();
    },

    // The names stand below their rings, or above them, as soon as there is room before the next one. scale: pixels for one km.
    drawNames(c, { x, y }, scale, { ratio, above }) {
      c.save();
      c.font = `600 ${11 * ratio}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineWidth = 3 * ratio;
      c.strokeStyle = "#0a1216";
      c.fillStyle = "#dcecf0";
      rings.forEach(({ name, at, wide, inside }, i) => {
        const [before, next] = [rings[i - 1], rings[i + 1]];
        const broad = wide * scale > 20 * ratio; // then the name fits inside
        // An inner name shares its gap with the one before it. The last ring has all the room it wants, but not from afar.
        const room = inside ? (at - before.at - before.wide / 2) / 2 : next ? next.at - next.wide / 2 - at : at - before.at;
        if (!broad && !(room * scale > 15 * ratio)) return;
        const line = y + (above ? -1 : 1) * (at * scale + (broad ? 0 : inside ? -8 * ratio : 8 * ratio));
        c.strokeText(name, x, line);
        c.fillText(name, x, line);
      });
      c.restore();
    },

    // For the shader of planets: a function <id>Rings. far and pixel: from the middle, and the width of a pixel of the page, in 100,000 km.
    shader: `
const vec4 ${id}Threads[${rings.length}] = vec4[${rings.length}](${rings.map(({ at, wide, seen, dust }) => `vec4(${number(at / 1e5)}, ${number(wide / 2e5)}, ${number(seen)}, ${dust ? "1.0" : "0.0"})`).join(", ")});
const vec3 ${id}Tones[${rings.length}] = vec3[${rings.length}](${rings.map(({ color = GREY }) => tint(color)).join(", ")});
vec4 ${id}Rings(float far, float pixel) {
  vec4 sum = vec4(0.0);
  float clear = min(1.0, ${number(band / 1e5)} / (${ROOM.toFixed(1)} * pixel));
  for (int i = 0; i < ${rings.length}; i++) {
    vec4 one = ${id}Threads[i];
    float half_ = max(one.y, ${(LINE / 2).toFixed(2)} * pixel);
    float soft = one.w > 0.5 ? 0.7 * half_ : 0.5 * pixel;
    float here = one.z * (one.w > 0.5 ? 1.0 : clear) * (1.0 - smoothstep(half_ - soft, half_ + soft, abs(far - one.x)));
    sum += vec4(${id}Tones[i], 1.0) * here * (1.0 - sum.a);
  }
  return sum;
}`
  };
}
