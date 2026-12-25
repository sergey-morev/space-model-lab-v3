const TAP_DISTANCE = 8;
const HOLD_MS = 500; // a finger resting this long asks for the menu, like the right button of a mouse

// Turns mouse and touch input into callbacks in canvas pixels. One finger drags or taps;
// two fingers cancel that and pinch: onPinch gets the zoom factor and both middle points.
// The right button or a resting finger asks for a menu: onMenu gets the place on the canvas and on the page, and says whether there is one.
export function initPointer(canvas, { onStart, onMove, onEnd, onCancel, onPinch, onMenu }) {
  const fingers = new Map();
  let active = null;
  let holding = 0;

  function askMenu(event) {
    clearTimeout(holding);
    if (!onMenu(pointOf(event), { x: event.clientX, y: event.clientY })) return;
    if (active) onCancel();
    active = null;
  }

  function pointOf(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / (rect.width || 1),
      y: (event.clientY - rect.top) * canvas.height / (rect.height || 1)
    };
  }

  function pinchOf([a, b]) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || fingers.size === 2) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, pointOf(event));
    clearTimeout(holding);
    if (fingers.size === 2) {
      if (active) onCancel();
      active = null;
    } else {
      active = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
      onStart(pointOf(event));
      if (event.pointerType !== "mouse") holding = setTimeout(() => askMenu(event), HOLD_MS);
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!fingers.has(event.pointerId)) return;
    if (fingers.size === 2) {
      const before = pinchOf([...fingers.values()]);
      fingers.set(event.pointerId, pointOf(event));
      const after = pinchOf([...fingers.values()]);
      onPinch(after.size / before.size, before, after);
      return;
    }
    fingers.set(event.pointerId, pointOf(event));
    if (active?.id !== event.pointerId) return;
    active.dragged ||= Math.hypot(event.clientX - active.x, event.clientY - active.y) >= TAP_DISTANCE;
    if (!active.dragged) return;
    clearTimeout(holding);
    onMove(pointOf(event));
  });
  canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (!active?.dragged && fingers.size < 2) askMenu(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    clearTimeout(holding);
    fingers.delete(event.pointerId);
    if (active?.id !== event.pointerId) return;
    active = null;
    onEnd();
  });
  canvas.addEventListener("pointercancel", (event) => {
    clearTimeout(holding);
    fingers.delete(event.pointerId);
    if (active?.id !== event.pointerId) return;
    active = null;
    onCancel();
  });

  return { pointOf };
}
