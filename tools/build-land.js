// Writes src/render/land.js from the coastlines of Natural Earth, which are in the public domain.
// Run: node tools/build-land.js ne_110m_land.geojson
// The file: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
import { readFileSync, writeFileSync } from "node:fs";

const OFF = 0.4; // degrees a simplified coast may lie beside the given one
const LEAST = 4; // square degrees; smaller islands could not be seen

const rings = JSON.parse(readFileSync(process.argv[2], "utf8")).features.map(({ geometry }) => geometry.coordinates[0]);
const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)) / 2;
const besides = ([x, y], [a, b], [c, d]) => {
  const long = Math.hypot(c - a, d - b);
  return long ? Math.abs((c - a) * (b - y) - (a - x) * (d - b)) / long : Math.hypot(x - a, y - b);
};
// Douglas and Peucker: keep the farthest point of a stretch as long as it lies too far beside the straight line.
function simpler(points) {
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i += 1) {
    const off = besides(points[i], points[0], points.at(-1));
    if (off > far) [far, at] = [off, i];
  }
  return far > OFF ? [...simpler(points.slice(0, at + 1)).slice(0, -1), ...simpler(points.slice(at))] : [points[0], points.at(-1)];
}
const inside = ([x, y], ring) => ring.reduce((odd, [a, b], i) => {
  const [c, d] = ring[(i + 1) % ring.length];
  return (b > y) !== (d > y) && x < a + (y - b) / (d - b) * (c - a) ? !odd : odd;
}, false);

const ICE = [[0, -85], [-42, 72]]; // a place in Antarctica and one in Greenland
const land = rings.filter((ring) => areaOf(ring) > LEAST).map((ring) => {
  const half = ring.length >> 1;
  const coast = [...simpler(ring.slice(0, half + 1)).slice(0, -1), ...simpler(ring.slice(half)).slice(0, -1)];
  return { ice: ICE.some((place) => inside(place, ring)), coast: coast.flat().map((value) => Math.round(value * 10)) };
});
writeFileSync(new URL("../src/render/land.js", import.meta.url), `// Coastlines, made by tools/build-land.js from Natural Earth (public domain, naturalearthdata.com). Do not edit by hand.
// Each: longitude and latitude in turn, in tenths of a degree, east and north above 0. ICE: Greenland and Antarctica.
const read = (coasts) => coasts.map((text) => text.split(" ").map(Number));
export const ICE = read([
${land.filter(({ ice }) => ice).map(({ coast }) => `  "${coast.join(" ")}"`).join(",\n")}
]);
export const LAND = read([
${land.filter(({ ice }) => !ice).map(({ coast }) => `  "${coast.join(" ")}"`).join(",\n")}
]);
`);
console.log(`${land.length} coasts, ${land.reduce((sum, { coast }) => sum + coast.length / 2, 0)} points`);
