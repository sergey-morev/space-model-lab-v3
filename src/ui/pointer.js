const TAP_DISTANCE = 8;

// Turns one-finger or mouse input into start / move / end callbacks in canvas pixels.
export function initPointer(canvas, { onStart, onMove, onEnd, onCancel }) {
  let active = null;

  function pointOf(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / (rect.width || 1),
      y: (event.clientY - rect.top) * canvas.height / (rect.height || 1)
    };
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (active || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    active = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    onStart(pointOf(event));
  });
  canvas.addEventListener("pointermove", (event) => {
    if (active?.id !== event.pointerId) return;
    active.dragged ||= Math.hypot(event.clientX - active.x, event.clientY - active.y) >= TAP_DISTANCE;
    if (active.dragged) onMove(pointOf(event));
  });
  canvas.addEventListener("pointerup", (event) => {
    if (active?.id !== event.pointerId) return;
    active = null;
    onEnd();
  });
  canvas.addEventListener("pointercancel", (event) => {
    if (active?.id !== event.pointerId) return;
    active = null;
    onCancel();
  });

  return { pointOf };
}
