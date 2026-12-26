// Where bodies have been, for the lines behind them. Drawing only: the simulation knows nothing of it.

const LIMIT = 150; // points

// trails: by the id of a body, or "past ..." for what was left behind.
export function recordTrails(trails) {
  let lastStep = -1;
  let leftBehind = 0; // trails without a body so far

  // Trails of bodies that are gone or were put elsewhere stay on the map until they have gone out.
  function leaveBehind(bodies) {
    const present = new Set(bodies.map(({ id }) => id));
    for (const [id, trail] of [...trails]) {
      if (trail.past || (present.has(id) && !trail.cut)) continue;
      trails.delete(id);
      leftBehind += 1;
      trails.set(`past ${leftBehind}`, { ...trail, past: true });
    }
  }

  return {
    update({ stepCount, bodies, trail: limit = null }) {
      if (stepCount === lastStep) return;
      lastStep = stepCount;
      leaveBehind(bodies);
      for (const body of bodies) {
        const trail = trails.get(body.id) ?? { points: [] };
        Object.assign(trail, { color: body.trail ?? body.color ?? "#e6edf5" });
        trail.points.push({ x: body.position.x, y: body.position.y });
        if (trail.points.length > (limit ?? LIMIT)) trail.points.splice(0, trail.points.length - (limit ?? LIMIT));
        trails.set(body.id, trail);
      }
      // What was left behind goes out from its far end.
      for (const [id, trail] of trails) {
        if (!trail.past) continue;
        trail.points.shift();
        if (trail.points.length < 2) trails.delete(id);
      }
    },

    // bodies: those of a map that goes on after an edit, or null for a new one.
    reset(bodies = null) {
      if (!bodies) trails.clear();
      for (const { id, position } of bodies ?? []) {
        const trail = trails.get(id);
        const last = trail?.points.at(-1);
        if (last && (last.x !== position.x || last.y !== position.y)) trail.cut = true; // it was put elsewhere
      }
      lastStep = -1;
    },

    // For a visit elsewhere: the lines of this map, and later the same ones again.
    leave: () => ({ lines: [...trails], lastStep, leftBehind }),
    comeBack(left) {
      trails.clear();
      for (const [id, trail] of left.lines) trails.set(id, trail);
      ({ lastStep, leftBehind } = left);
    }
  };
}
