// Scenes that show objects side by side. Nothing pulls on anything there, so objects can be compared in peace.
const TALL = 1.14; // a cell is a little taller than wide, to leave room for the name

// Places bodies in the grid that gives the biggest cells. One cell is one world unit wide.
export function arrange(bodies, { width, height }) {
  let columns = 1;
  let zoom = 0;
  for (let count = 1; count <= bodies.length; count += 1) {
    const cell = Math.min(width / count, height / (Math.ceil(bodies.length / count) * TALL));
    if (cell > zoom) [columns, zoom] = [count, cell];
  }
  const rows = Math.ceil(bodies.length / columns);
  return {
    zoom,
    bodies: bodies.map((body, i) => {
      const row = Math.floor(i / columns);
      const inRow = row === rows - 1 ? bodies.length - row * columns : columns;
      return { ...body, position: { x: i - row * columns - (inRow - 1) / 2, y: (row - (rows - 1) / 2) * TALL } };
    })
  };
}
