// A small chart on a canvas: sharp on every screen, one line in one color.
export function drawChart(canvas, { color, line }, trace) {
  const ratio = window.devicePixelRatio || 1;
  const [width, height] = [canvas.clientWidth, canvas.clientHeight].map((size) => Math.max(1, Math.round(size * ratio)));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  context.beginPath();
  trace(context, width, height);
  context.strokeStyle = color;
  context.lineWidth = line * ratio;
  context.lineJoin = "round";
  context.stroke();
}
