// The table with the results of all speed tests, made for one screenshot of a phone.

// Physics and drawing together, as a share of all time. Unlike milliseconds per frame it can be compared between 30 and 60 frames.
export const busyShare = ({ physics, drawing, rate }) => (physics + drawing) * rate / 1000;
const percent = (share) => `${(100 * share).toFixed(0)}%`;
export const cellsOf = (row) => [row.rate.toFixed(0), row.longest.toFixed(0), row.physics.toFixed(1), row.drawing.toFixed(1), percent(busyShare(row)), row.kept === null ? "n/a" : percent(row.kept)];

export function noteOf({ running, index, name, total, rows, stopped }) {
  if (running) return `Test ${index + 1} of ${total}: ${name}. Please do not touch the page.`;
  if (stopped) return "Stopped, because something on the page was changed. Run it again.";
  const capped = rows.length > 0 && rows.every(({ rate, kept, physics, drawing }) => Math.abs(rate - 30) < 2 && kept > 0.97 && busyShare({ rate, physics, drawing }) < 0.7);
  return `Done.${capped ? " 30 frames everywhere with time to spare: the phone may be saving power." : ""}`;
}

export function initSpeedTable(document, { onRun, onClose }) {
  const element = (id) => document.getElementById(id);
  const body = element("speed-rows");
  let shown = 0;
  element("speed-test-all").addEventListener("click", onRun);
  element("speed-again").addEventListener("click", onRun);
  element("speed-close").addEventListener("click", onClose);
  const add = (tag, text, parent) => parent.appendChild(Object.assign(document.createElement(tag), { textContent: text }));

  return function update(series) {
    const { running, rows, stopped, speed } = series;
    const panel = element("speed-table");
    panel.hidden = !running && !stopped && rows.length === 0;
    if (panel.hidden) return;
    const note = noteOf(series);
    if (element("speed-note").textContent !== note) element("speed-note").textContent = note;
    element("speed-again").hidden = running;
    if (shown === rows.length) return;
    body.replaceChildren();
    for (const row of rows) {
      const line = document.createElement("tr");
      const name = add("th", row.name, line);
      name.scope = "row";
      add("small", row.what, name);
      for (const cell of cellsOf(row)) add("td", cell, line);
      body.append(line);
    }
    shown = rows.length;
    element("speed-device").textContent = `Speed ${speed}, map ${element("space-canvas").width} × ${element("space-canvas").height} pixels.`;
  };
}
