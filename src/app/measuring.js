// What the Measure panel does: the stopwatch, a planet at a chosen distance, an exact mass for the star.
import { describe, setMass } from "../objects/catalog.js";
import { MAX_BODIES, placeBody } from "../simulation/edit.js";
import { FARTHEST, clearStopwatch, closest, createMeasure, freePlace, pressStopwatch, starOf, stepMeasure } from "../simulation/measure.js";
import { fits } from "../simulation/rules.js";

const short = (value) => Number(value.toPrecision(3)).toLocaleString("en-US");

export function createMeasuring(state, { view, edit, select, objectOf, changeObject }) {
  const say = (hint) => { state.ui.hint = hint; };

  return {
    // Follows the selected body while the panel is open.
    follow() {
      const { simulation, ui } = state;
      if (!ui.measuring || !simulation.measurable || !ui.selectedBodyId) {
        simulation.measure = null;
      } else if (simulation.measure?.id !== ui.selectedBodyId) {
        simulation.measure = createMeasure(ui.selectedBodyId);
        stepMeasure(simulation);
      }
    },
    onToggleMeasure() {
      state.ui.measuring = !state.ui.measuring;
      if (state.ui.measuring) say("Choose a body in the panel or on the map. Fast planets are easiest at speed 1, zoomed in.");
    },
    onPick: select,
    onStopwatch() {
      if (state.simulation.measure) state.simulation.measure = pressStopwatch(state.simulation);
    },
    onClear() {
      if (state.simulation.measure) state.simulation.measure = clearStopwatch(state.simulation.measure);
    },
    onAddAt(au) {
      const { simulation, ui } = state;
      const star = starOf(simulation);
      const [least, most] = star ? [closest(simulation, star) * simulation.au, FARTHEST * simulation.au] : [0, 0];
      if (!star) return say("Add a star first.");
      if (simulation.bodies.length >= MAX_BODIES) return say(`The limit is ${MAX_BODIES} bodies. Delete one first.`);
      if (!fits(ui.newObject, simulation)) return say("Choose another object in the list beside Add body.");
      if (!(au >= least && au <= most)) return say(`On this map a new orbit can be ${short(least * 1.005)} to ${short(most)} AU wide.`);
      const place = freePlace(simulation.bodies, star, au / simulation.au);
      const { bodies, heavy } = placeBody(simulation, ui.newObject, place);
      edit(bodies);
      const added = bodies.at(-1);
      select(added.id);
      ui.adding = false;
      if (!view.sees(added.position)) view.fit();
      return say(heavy ? `So heavy that it starts at rest, ${au} AU from ${star.name}, and pulls everything.` : `${added.name} starts at the speed of a round orbit, ${au} AU from ${star.name}. Time starts from zero.`);
    },
    onSetMass(suns) {
      const star = starOf(state.simulation);
      const before = star && objectOf(star.id);
      const object = before && setMass(before, suns);
      if (!object) return say("Mass has to be a number above zero, and this body has to have a mass slider that moves.");
      changeObject(star.id, object);
      const { mass } = describe(object);
      const reached = Math.abs(mass / suns - 1) < 1e-6;
      return say(`${reached ? "" : "That is outside of what such an object can weigh. "}${star.name} now weighs ${short(mass)} Suns. Everything keeps its speed, so orbits change shape. Measuring starts over.`);
    }
  };
}
