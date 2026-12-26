// The Moon as seen from the northern half of the Earth: the waxing Moon is lit on the right. From the southern half it looks turned over.
const COLORS = { dark: "#34383f", lit: "#e9e4d8" };

// Half the width of the bright part in the middle of the disc, from -1 for new Moon to 1 for full Moon, counted from the center.
export const edgeOf = (lit) => 2 * lit - 1;

export function drawPhase(context, { width, height }, { lit, waxing }) {
  const [x, y, r] = [width / 2, height / 2, 0.47 * Math.min(width, height)];
  const edge = edgeOf(lit);
  context.clearRect(0, 0, width, height);
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.fillStyle = COLORS.dark;
  context.fill();
  context.save();
  context.translate(x, y);
  context.scale(waxing ? 1 : -1, 1);
  context.beginPath();
  context.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); // the side that faces the Sun
  context.ellipse(0, 0, Math.abs(edge) * r, r, 0, Math.PI / 2, 1.5 * Math.PI, edge < 0); // back along the edge of the night
  context.fillStyle = COLORS.lit;
  context.fill();
  context.restore();
}
