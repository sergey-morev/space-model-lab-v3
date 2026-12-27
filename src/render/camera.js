// Between places on the map and pixels. The y axis of a map runs up on the screen, as on paper: we look from the north,
// and planets circle counterclockwise (D-v3-118). Pixels count downwards. So whatever is drawn by a direction or a speed
// of the map, and not by places alone, has to turn its y around: onScreen does that.
export const onScreen = ({ x, y }) => ({ x, y: -y });

export function createCamera(overrides = {}) {
  return {
    center: { x: 0, y: 0, ...(overrides.center ?? {}) },
    zoom: overrides.zoom ?? 180
  };
}

export function worldToScreen(point, camera, viewport) {
  const width = viewport?.width ?? 0;
  const height = viewport?.height ?? 0;
  const zoom = camera?.zoom ?? 1;
  const center = camera?.center ?? { x: 0, y: 0 };

  return {
    x: width / 2 + (point.x - center.x) * zoom,
    y: height / 2 - (point.y - center.y) * zoom
  };
}

export function screenToWorld(point, camera, viewport) {
  const width = viewport?.width ?? 0;
  const height = viewport?.height ?? 0;
  const zoom = camera?.zoom ?? 1;
  const center = camera?.center ?? { x: 0, y: 0 };

  return {
    x: (point.x - width / 2) / zoom + center.x,
    y: (height / 2 - point.y) / zoom + center.y
  };
}
