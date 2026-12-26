// Plays the life of one object, or of several at once.
import { setSlider } from "../objects/catalog.js";

const LIFE_SECONDS = 24; // a whole star life, when played
const LIFE_REST_MS = 4000; // before lives in a still scene start over

export function createLives({ state, bodyById, objectOf, changeObject }) {
  let life = null; // { ids, lastMs, restMs } while lives are played; an id is null for the object not yet added

  function play(nowMs) {
    if (!life) return;
    const elapsed = Math.min(100, Math.max(0, nowMs - (life.lastMs ?? nowMs)));
    life.lastMs = nowMs;
    const living = life.ids.filter((id) => (id === null || bodyById(id)) && objectOf(id).life !== null && objectOf(id).life < 1);
    if (living.length === 0) {
      if (!state.simulation.still || life.ids.length < 2) {
        life = null;
        return;
      }
      life.restMs = (life.restMs ?? 0) + elapsed;
      if (life.restMs < LIFE_REST_MS) return;
      life.restMs = 0;
      for (const id of life.ids) changeObject(id, setSlider(objectOf(id), "life", 0), { played: true });
      return;
    }
    if (elapsed === 0) return;
    for (const id of living) {
      const object = objectOf(id);
      changeObject(id, setSlider(object, "life", Math.min(1, object.life + elapsed / 1000 / LIFE_SECONDS)), { played: true });
    }
  }

  return {
    play,
    start: (ids) => { life = ids ? { ids, lastMs: null } : null; },
    stop: () => { life = null; },
    // Whose lives are played, to start them again later.
    leave: () => life?.ids ?? null,
    isPlaying: (id) => Boolean(life?.ids.includes(id))
  };
}
