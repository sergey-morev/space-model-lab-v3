import { createRenderer } from "../render/renderer.js";
import { frameOf, rowOf } from "../simulation/lineup.js";
import { lookFrame } from "../simulation/hole-look.js";
import { rayFrame } from "../simulation/light-path.js";
import { arrange } from "../simulation/still.js";

// A tall picture in the size of a phone story. Top and bottom stay free of objects, because apps cover them.
const [WIDTH, HEIGHT] = [1080, 1920];
const RATIO = 2.6;

export function drawPicture(state, { title, trails, mapSize, glyphTime }) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const renderer = createRenderer(canvas, { glyphTime, ratio: RATIO, trails, picture: true });
  if (state.simulation.lineup) {
    renderer.draw(state, frameOf(rowOf(state.simulation), state.ui.along ?? 0, { width: WIDTH, height: HEIGHT }));
  } else if (state.simulation.rays || state.simulation.look) {
    renderer.draw(state, (state.simulation.rays ? rayFrame : lookFrame)({ width: WIDTH, height: HEIGHT }));
  } else if (state.simulation.still) {
    const { bodies, zoom } = arrange(state.simulation.bodies, { width: WIDTH - 60, height: 1360 });
    renderer.draw({ ...state, simulation: { ...state.simulation, bodies } }, { center: { x: 0, y: 40 / zoom }, zoom });
  } else {
    renderer.draw(state, { ...state.camera, zoom: state.camera.zoom * WIDTH / Math.min(mapSize.width, mapSize.height) });
  }
  const context = canvas.getContext("2d");
  if (!state.simulation.still) {
    // A soft shade keeps the words readable above moving bodies.
    for (const [from, to] of [[330, 190], [HEIGHT - 260, HEIGHT - 190]]) {
      const shade = context.createLinearGradient(0, from, 0, to);
      shade.addColorStop(0, "#09090900");
      shade.addColorStop(1, "#090909");
      context.fillStyle = shade;
      context.fillRect(0, Math.min(from, to === 190 ? 0 : from), WIDTH, to === 190 ? 330 : 260);
    }
  }
  context.textAlign = "center";
  context.fillStyle = "#f2f2f2";
  context.font = "600 68px system-ui, sans-serif";
  context.fillText(title, WIDTH / 2, 235, WIDTH - 80);
  context.fillStyle = "#8edbc8";
  context.font = "32px system-ui, sans-serif";
  context.fillText("Space Model Lab", WIDTH / 2, HEIGHT - 170);
  context.fillStyle = "#a5a5a5";
  context.font = "26px system-ui, sans-serif";
  context.fillText("sergey-morev.github.io/space-model-lab-v3", WIDTH / 2, HEIGHT - 128);
  return canvas;
}

// Offers the picture to the phone's share sheet, or downloads it.
export async function savePicture(canvas, name) {
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
