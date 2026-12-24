// The one drawing surface of the graphics card. Browsers allow only a few, so everything that glows shares it.

// A program for the graphics card. Its text is checked at once, but it is put together only when it is first used: without
// a graphics card that takes a second or so for each, and most maps need only one or two.
export function build(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  let linked = false;
  const link = () => {
    linked = true;
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) || gl.isContextLost()) return;
    console.error("Beauty is off:", gl.getProgramInfoLog(program));
    shared.lost = true; // from the next frame on the plain drawing is used
  };
  const names = new Map();
  const place = (name) => (names.has(name) ? names : names.set(name, gl.getUniformLocation(program, name))).get(name);
  return {
    use(values) {
      if (!linked) link();
      gl.useProgram(program);
      for (const [name, value] of Object.entries(values)) {
        if (Array.isArray(value)) gl.uniform2f(place(name), ...value);
        else gl.uniform1f(place(name), value);
      }
    }
  };
}

export const rgb = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);

// A buffer of rows, one for each thing to draw. widths: how many numbers go into each input of the program.
// each: 1 if a row stands for a whole shape, 0 if it is one point.
export function listOf(gl, widths, each = 1) {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const row = 4 * widths.reduce((sum, width) => sum + width, 0);
  let from = 0;
  widths.forEach((width, at) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, width, gl.FLOAT, false, row, from);
    gl.vertexAttribDivisor(at, each);
    from += 4 * width;
  });
  return { array, buffer };
}

// Kinds of drawing, each with a function that makes its programs. They register when their file is loaded.
const kinds = new Map();
export const register = (kind, prepare) => kinds.set(kind, prepare);

let shared;

function open() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const surface = { canvas, gl, lost: false, tools: {} };
  const prepare = () => {
    for (const [kind, make] of kinds) surface.tools[kind] = make(gl);
    gl.enable(gl.BLEND);
  };
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); surface.lost = true; });
  canvas.addEventListener("webglcontextrestored", () => { prepare(); surface.lost = false; });
  prepare();
  return surface;
}

// Whether this browser can draw it. Tries once.
export function canGlow() {
  if (shared === undefined) {
    try {
      shared = open();
    } catch (error) {
      console.warn("Beauty is off:", error.message);
      shared = null;
    }
  }
  return Boolean(shared);
}

// A phone may take the drawing surface away for a while, for example when the page was in the background.
export const glowsNow = () => canGlow() && !shared.lost;

// The surface, empty, with the programs of one kind of drawing. Positions are given in pixels of the map.
// cover: 1 for a black ground, 0 for a clear one. simple: with half as many pixels each way, for a slow device;
// grains are then share times as wide in pixels of the surface. show copies the result to the map, before the next kind is drawn.
export function surfaceFor({ width, height }, kind, { cover, simple = false }) {
  const { canvas, gl, tools } = shared;
  const share = simple ? 0.5 : 1;
  const [wide, high] = [Math.ceil(width * share), Math.ceil(height * share)];
  if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high });
  gl.viewport(0, 0, wide, high);
  gl.clearColor(0, 0, 0, cover);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { gl, share, size: { width, height }, tools: tools[kind], show: (context) => context.drawImage(canvas, 0, 0, width, height) };
}
