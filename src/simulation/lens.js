// Light passing a mass is bent, by 4GM/(c²b) at distance b (Einstein 1915). A mass between us and something far away
// therefore works as a lens. Everything here is in the plane of the map, where the lens is; the sky behind it
// is measured where straight lines of sight would cross that plane.
const KM_PER_SUN = 5.9065; // 4GM/c² for one Sun
const KM_PER_AU = 149597870.7;
const AU_PER_PARSEC = 206264.806;
const HISTORY = 4000;

// Radius of the Einstein ring in AU: the picture of a point exactly behind the mass. Distances from us in parsecs.
export const ringAu = (mass, near, far) => Math.sqrt(KM_PER_SUN * mass / KM_PER_AU * near * (1 - near / far) * AU_PER_PARSEC);
// How far light is bent, in arcseconds, when it passes at "km".
export const bendArcseconds = (mass, km) => KM_PER_SUN * mass / km * 206264.806;

// near, far: distances of the lens and of the sky behind it in parsecs. sky: the picture there, "galaxy" or "star".
export const createLens = (config, au) => ({ ...config, au, ring: ringAu(1, config.near, config.far) / au, history: [] });

export const lensesOf = (bodies, { ring }) => bodies.map(({ position, mass }) => ({ x: position.x, y: position.y, square: ring * ring * mass }));

// Which point of the sky is seen at a point of the map. Works for any number of masses.
export function seenAt(x, y, lenses) {
  let [skyX, skyY] = [x, y];
  for (const lens of lenses) {
    const [dx, dy] = [x - lens.x, y - lens.y];
    const pull = lens.square / (dx * dx + dy * dy + 1e-12);
    skyX -= pull * dx;
    skyY -= pull * dy;
  }
  return [skyX, skyY];
}

// One mass: where a point at distance "away" from it is seen, on its own side and on the other one.
export function imagesOf(away, ring) {
  const root = Math.sqrt(away * away + 4 * ring * ring);
  return [(root + away) / 2, (root - away) / 2];
}
// How much brighter it looks, both pictures together; u is its distance from the mass in ring radii.
export const brighter = (u) => (u * u + 2) / (u * Math.sqrt(u * u + 4));

// The star behind sits in the middle of the map. Its light counts for the mass that bends it most.
export function lightOf(bodies, lens) {
  const near = lensesOf(bodies, lens).map(({ x, y, square }) => Math.hypot(x, y) / Math.sqrt(square));
  return near.length ? brighter(Math.max(1e-3, Math.min(...near))) : 1;
}
export function stepLens({ bodies, lens, time }) {
  if (lens.sky !== "star") return;
  lens.history.push({ time, light: lightOf(bodies, lens) });
  if (lens.history.length > 2 * HISTORY) lens.history = lens.history.filter((_, i) => i % 2); // older points thin out
}

// On all other maps the stars of the backdrop bend around black holes too. The ring there is drawn far too large.
const HOLES = new Set(["black-hole", "supermassive", "quasar"]);
export const bendersOf = (bodies) => bodies.filter((body) => HOLES.has(body.object?.kind));
export function bentPoint(point, holes) {
  let [x, y, most] = [point.x, point.y, null];
  for (const hole of holes) {
    const [dx, dy] = [point.x - hole.x, point.y - hole.y];
    const away = Math.max(1e-6, Math.hypot(dx, dy));
    const [seen] = imagesOf(away, hole.ring);
    x += dx / away * (seen - away);
    y += dy / away * (seen - away);
    if (!most || seen / away > most.stretch) most = { hole, stretch: seen / away };
  }
  return { x, y, ...most };
}
