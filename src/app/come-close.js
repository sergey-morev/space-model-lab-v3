// Brings a moon next to the place where its planet would tear it apart, and the view with it. On the usual view that
// place is a few pixels wide and lies under the planet, which is drawn too big. The same button puts the moon back.
import { APP_CONFIG } from "../config.js";
import { limitOf } from "../simulation/breakup.js";
import { FASTEST, SLOWEST, stepsPerTick } from "../simulation/clock.js";
import { getScene } from "../simulation/scenes.js";

const OUTSIDE = 1.35; // times the limit: safe, and one short pull away from it
const CLOSE = 2; // closer than this many limits the moon counts as brought close
const TURN = 8; // seconds on the screen for one turn, or a little more: slow enough to take hold of the moon
const FILLS = 0.27; // of the shorter side of the map, from the planet to the moon
const RAISED = 0.04; // of the height of the map: the planet stands a little above the middle, away from the buttons

// The moon on a round orbit at this distance, in the same direction and with the same sense. Seen from outside the pair stays as it was:
// its center of mass keeps place and speed.
function roundAt(planet, moon, far) {
  const { gravitationalConstant: G, softeningLength } = APP_CONFIG.physics;
  const mass = planet.mass + moon.mass;
  const between = (key) => ["x", "y"].map((axis) => moon[key][axis] - planet[key][axis]);
  const [[x, y], [vx, vy]] = [between("position"), between("velocity")];
  const away = Math.hypot(x, y) || 1;
  const speed = Math.sign(x * vy - y * vx || 1) * far * Math.sqrt(G * mass / (far * far + softeningLength ** 2) ** 1.5);
  const place = { x: x / away * far, y: y / away * far };
  const motion = { x: -y / away * speed, y: x / away * speed };
  const put = (body, share) => {
    const at = (key, apart) => Object.fromEntries(["x", "y"].map((axis) => [axis, (planet.mass * planet[key][axis] + moon.mass * moon[key][axis]) / mass + share * apart[axis]]));
    return { ...body, position: at("position", place), velocity: at("velocity", motion) };
  };
  return { planet: put(planet, -moon.mass / mass), moon: put(moon, planet.mass / mass) };
}

export function createComeClose(state, { world, view, opening }) {
  let before = null; // the speed the visitor had chosen, and on which map; only as long as the moon stays close

  function pair() {
    const { rules, bodies, tides, au } = state.simulation;
    const names = rules && getScene(rules).close;
    if (!names || (before && before.scene !== rules)) before = null;
    if (!names) return null;
    const [planet, moon] = names.map((name) => bodies.find(({ object }) => object?.named === name));
    const limit = planet && moon ? limitOf(planet, moon, au) : 0;
    const near = !limit || Math.hypot(moon.position.x - planet.position.x, moon.position.y - planet.position.y) < CLOSE * limit;
    if (!near) before = null;
    if (!near && !tides) return null; // beside a second map nothing is torn apart, but a moon brought close before can go back
    return { planet, moon, limit, near, scene: rules, name: names[1] === "moon" ? "the Moon" : names[1][0].toUpperCase() + names[1].slice(1) };
  }

  return {
    // What the button says now, or null.
    offer() {
      const found = pair();
      return found && (found.near ? `Put ${found.name} back` : `Bring ${found.name} close`);
    },

    press() {
      const found = pair();
      if (!found) return;
      const { planet, moon, limit, near, scene } = found;
      if (near) {
        const speed = before?.speed ?? state.ui.speed;
        before = null;
        opening.openScene(scene);
        state.ui.speed = speed;
        return;
      }
      before = { scene, speed: state.ui.speed };
      const far = OUTSIDE * limit;
      const put = roundAt(planet, moon, far);
      state.ui.following = false;
      world.edit(state.simulation.bodies.map((body) => (body === planet ? put.planet : body === moon ? put.moon : body)));
      world.select(moon.id);
      const { width, height } = view.size();
      const zoom = FILLS * Math.min(width, height) / far;
      view.centerOn({ x: put.planet.position.x, y: put.planet.position.y - RAISED * height / zoom });
      view.zoomBy(zoom / state.camera.zoom);
      const turn = 2 * Math.PI * Math.sqrt(far ** 3 / (planet.mass + moon.mass));
      const { timeStep } = APP_CONFIG.physics;
      const seconds = (speed) => turn / (stepsPerTick(speed) * timeStep * state.simulation.pace * APP_CONFIG.simulation.ticksPerSecond);
      let speed = FASTEST;
      while (speed > SLOWEST && seconds(speed) < TURN) speed -= 1;
      state.ui.speed = speed;
      state.ui.hint = `${found.name[0].toUpperCase()}${found.name.slice(1)} is just outside the dashed circle now. Drag it inside: it is torn apart.`;
    }
  };
}
