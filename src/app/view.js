// What the map shows: size of the canvas, zoom and center. Projection only, no body is ever touched,
// except that exhibits are placed anew in the shape of the map.
import { screenToWorld } from "../render/camera.js";
import { radiusOf } from "../simulation/discs.js";
import { getScene } from "../simulation/scenes.js";
import { lookFrame } from "../simulation/hole-look.js";
import { rayFrame } from "../simulation/light-path.js";
import { frameOf, rowOf, zoomLimits } from "../simulation/lineup.js";
import { arrange } from "../simulation/still.js";

const MIN_CAMERA_ZOOM = 0.2;
const MAX_CAMERA_ZOOM = 4000;
const CAMERA_FIT_MARGIN = 0.42;

export function createView(canvas, state) {
  let adjusted = false; // whether a hand has changed the view
  let pixelRatio = 1;
  const size = () => ({ width: canvas.width, height: canvas.height });
  function clampZoom(zoom) {
    const [least, most] = state.simulation.lineup ? zoomLimits(rowOf(state.simulation), size()) : [MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM];
    return Math.max(least, Math.min(most, zoom));
  }

  function fit(view) {
    const { bodies, still, lineup, rays, look, lens, nebula, through } = state.simulation;
    adjusted = false;
    state.ui.following = false;
    if (lineup) {
      Object.assign(state.camera, frameOf(rowOf(state.simulation), state.ui.along ?? 0, size()));
      return;
    }
    if (rays || look) {
      Object.assign(state.camera, (rays ? rayFrame : lookFrame)(size()));
      return;
    }
    if (still) {
      // Exhibits fill the map in whatever shape it has.
      const margin = 44 * (window.devicePixelRatio || 1);
      const { bodies: placed, zoom } = arrange(bodies, { width: canvas.width - margin / 2, height: canvas.height - margin });
      state.simulation.bodies = placed;
      Object.assign(state.camera, { center: { x: 0, y: 0.2 * margin / zoom }, zoom });
      return;
    }
    const center = state.diagnostics.current?.barycenter;
    // With a lens or a nebula the middle of the map is the thing behind it, wherever the masses are.
    state.camera.center = center?.finite && !lens && !nebula ? { x: center.x, y: center.y } : { x: 0, y: 0 };
    // Galaxies seen from above start over each other, so their discs count, not only their middles.
    const rim = through ? 2 * Math.max(...bodies.map(radiusOf), 0) : 0;
    const reach = Math.max(0.5, rim, ...bodies.map((body) =>
      Math.hypot(body.position.x - state.camera.center.x, body.position.y - state.camera.center.y)));
    state.camera.zoom = clampZoom(CAMERA_FIT_MARGIN * Math.min(
      canvas.width / (view?.x ?? reach), canvas.height / (view?.y ?? reach)));
  }

  // The view a scene asks for, unless its bodies were edited.
  const fitScene = () => fit(state.simulation.edited ? null : getScene(state.simulation.presetId).view);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.floor((rect.width || 960) * ratio));
    const height = Math.max(1, Math.floor((rect.height || 640) * ratio));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    state.camera.zoom = clampZoom(state.camera.zoom * ratio / pixelRatio);
    pixelRatio = ratio;
    // A view chosen by hand survives a resize, such as a phone address bar sliding away.
    if (!adjusted) fitScene();
  }

  // The world point under "point" stays where it is; without a point the view center does.
  function zoomBy(factor, point = null) {
    const before = state.camera.zoom;
    state.camera.zoom = clampZoom(before * factor);
    if (point) {
      const shift = 1 / before - 1 / state.camera.zoom;
      state.camera.center = {
        x: state.camera.center.x + (point.x - canvas.width / 2) * shift,
        y: state.camera.center.y - (point.y - canvas.height / 2) * shift
      };
    }
    adjusted = true;
  }

  function panBy(from, to) {
    state.camera.center = {
      x: state.camera.center.x - (to.x - from.x) / state.camera.zoom,
      y: state.camera.center.y + (to.y - from.y) / state.camera.zoom
    };
    adjusted = true;
  }

  function centerOn(position) {
    state.camera.center = { ...position };
    adjusted = true;
  }

  // Keeps up with something that moved. This is not a choice by hand.
  function follow(before, after) {
    state.camera.center = {
      x: state.camera.center.x + after.x - before.x,
      y: state.camera.center.y + after.y - before.y
    };
  }

  // Whether this place is on the visible part of the map.
  const sees = ({ x, y }) => Math.abs(x - state.camera.center.x) * state.camera.zoom < canvas.width / 2 && Math.abs(y - state.camera.center.y) * state.camera.zoom < canvas.height / 2;

  // For a visit elsewhere: this view, and later the same one again, also if the map has changed its shape meanwhile.
  const leave = () => ({ center: { ...state.camera.center }, zoom: state.camera.zoom, adjusted, pixelRatio, ...size() });
  function comeBack(left) {
    Object.assign(state.camera, { center: { ...left.center }, zoom: clampZoom(left.zoom * pixelRatio / left.pixelRatio) });
    adjusted = left.adjusted;
    if (!adjusted && (left.width !== canvas.width || left.height !== canvas.height)) fitScene();
  }

  return { leave, comeBack, size, sees, fit, fitScene, resize, zoomBy, panBy, centerOn, follow, isAdjusted: () => adjusted, worldAt: (point) => screenToWorld(point, state.camera, size()) };
}
