import { drawChart } from "./chart.js";

// The strip at the bottom of the map: the size of the ring, and how the light of a star behind the lens changes.
export function initLensPanel(document) {
  const panel = document.getElementById("lens-panel");
  const readout = document.getElementById("lens-readout");
  const canvas = document.getElementById("lens-trace");
  const count = (value) => Number(value.toPrecision(2)).toLocaleString("en-US");

  return function update({ lens, bodies }) {
    panel.hidden = !lens;
    if (!lens) return;
    const heaviest = Math.max(0, ...bodies.map((body) => body.mass));
    const au = lens.ring * lens.au * Math.sqrt(heaviest);
    const parts = [bodies.length ? `Einstein ring: ${au > 63241 ? `${count(au / 63241)} light-years` : `${count(au)} AU`} in radius` : "Nothing bends the light"];
    const star = lens.sky === "star";
    if (star && lens.history.length) parts.push(`the star looks ${lens.history.at(-1).light.toFixed(1)} times as bright`);
    const text = parts.join(" · ");
    if (readout.textContent !== text) readout.textContent = text;
    canvas.hidden = !star;
    if (!star) return;
    const last = Math.max(3, lens.history.at(-1)?.time ?? 0);
    const top = lens.history.reduce((most, { light }) => Math.max(most, light), 4);
    drawChart(canvas, { color: "#ffd59a", line: 1.5 }, (context, width, height) => {
      for (const { time, light } of lens.history) context.lineTo(time / last * width, height * (1 - 0.94 * light / top));
    });
  };
}
