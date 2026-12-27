import { speedText, stepsPerTick } from "../simulation/clock.js";
import { APP_CONFIG } from "../config.js";
import { hasMoons } from "../simulation/moons.js";
import { canRound } from "../simulation/round.js";
import { comparable } from "../simulation/apart.js";
import { twinFits } from "../simulation/rules.js";

export function initControls(options) {
  const {
    document,
    state,
    onTogglePaused,
    onReset,
    sceneIds,
    onSceneChange,
    sceneGroups = {},
    onGroupChange,
    onSpeedChange,
    onZoomIn,
    onZoomOut,
    onFit,
    onToggleAdding,
    onToggleFollow,
    onDelete,
    onDuplicate,
    onToggleTwin,
    onToggleCompare = () => {},
    onToggleZone,
    onToggleSizes,
    onRound,
    onToggleBeauty,
    onToggleSpeedTest,
    onMoons,
    onMany,
    onSolver,
    onShare,
    onSavePicture
  } = options;

  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const node = document.getElementById(id);
      if (!node) {
        throw new Error(`Missing UI element: ${id}`);
      }
      elements.set(id, node);
    }
    return elements.get(id);
  }

  function text(id, value) {
    const node = element(id);
    const next = String(value);
    if (node.textContent !== next) {
      node.textContent = next;
    }
  }

  function formatValue(value, digits = 6) {
    return Number.isFinite(value) ? value.toFixed(digits) : "n/a";
  }

  function formatScientific(value, digits = 6) {
    if (!Number.isFinite(value)) {
      return "n/a";
    }
    return value === 0 ? "0" : value.toExponential(digits);
  }

  // Real systems have a real clock.
  function formatRealTime(days, inSeconds) {
    if (inSeconds) return `${(days * 86400).toFixed(3)} seconds`;
    if (days >= 3.6525e8) return `${(days / 3.6525e8).toLocaleString("en-US", { maximumFractionDigits: 0 })} million years`;
    const [value, unit] = days >= 730 ? [days / 365.25, "years"] : days >= 3 ? [days, "days"] : [days * 24, "hours"];
    return `${value.toFixed(1)} ${unit}`;
  }

  function formatStatus(value) {
    return typeof value === "string" ? value.replaceAll("_", " ").toLowerCase() : "unknown";
  }

  const toggleButton = element("toggle-run");
  const speedControl = element("speed-control");
  speedControl.value = String(state.ui.speed);

  toggleButton.addEventListener("click", () => {
    onTogglePaused();
    updateInspector();
  });
  element("reset-sim").addEventListener("click", () => {
    onReset();
    updateInspector();
  });
  for (const id of sceneIds) {
    element(`scene-${id}`).addEventListener("click", () => {
      onSceneChange(id);
      updateInspector();
    });
  }
  for (const group of Object.keys(sceneGroups)) {
    element(`group-${group}`).addEventListener("click", () => {
      onGroupChange(group);
      updateInspector();
    });
  }
  for (const [id, handler] of [
    ["fit-view", onFit], ["toggle-adding", onToggleAdding], ["delete-body", onDelete], ["duplicate-body", onDuplicate], ["round-orbits", onRound], ["toggle-follow", onToggleFollow], ["toggle-twin", onToggleTwin], ["toggle-compare", onToggleCompare], ["toggle-zone", onToggleZone], ["toggle-sizes", onToggleSizes], ["toggle-beauty", onToggleBeauty], ["toggle-speed-test", onToggleSpeedTest]
  ]) {
    element(id).addEventListener("click", () => {
      handler();
      updateInspector();
    });
  }
  for (const [id, handler] of [["moons-level", onMoons], ["rocks-level", onMany], ["gravity-solver", onSolver]]) {
    element(id).addEventListener("change", () => {
      handler(element(id).value);
      updateInspector();
    });
  }
  element("share-link").addEventListener("click", onShare);
  element("save-picture").addEventListener("click", () => onSavePicture());
  speedControl.addEventListener("input", () => {
    onSpeedChange(Number(speedControl.value));
    speedControl.value = String(state.ui.speed);
    updateInspector();
  });
  element("zoom-in").addEventListener("click", () => {
    onZoomIn();
    updateInspector();
  });
  element("zoom-out").addEventListener("click", () => {
    onZoomOut();
    updateInspector();
  });

  // On a phone the scenes lie in a row that is wider than the screen. The one just opened is brought into view, sideways only.
  let shown = null;
  function bringIntoView(id) {
    if (id === shown) return;
    shown = id;
    if (!sceneIds.includes(id)) return;
    const button = element(`scene-${id}`);
    for (const row of [button.parentElement, button.parentElement?.parentElement]) {
      if (!row?.getBoundingClientRect) continue;
      const [own, seen] = [button.getBoundingClientRect(), row.getBoundingClientRect()];
      if (own.left < seen.left || own.right > seen.right) row.scrollLeft += (own.left + own.right - seen.left - seen.right) / 2;
    }
  }

  function updateInspector() {
    const simulation = state.simulation;
    const selectedBody = state.ui.selectedBodyId
      ? simulation.bodies.find((body) => body.id === state.ui.selectedBodyId)
      : null;
    const selectedLabel = selectedBody ? selectedBody.name ?? selectedBody.id : "none";
    const diagnostics = state.diagnostics ?? {};
    for (const id of sceneIds) {
      element(`scene-${id}`).setAttribute("aria-pressed", String(id === simulation.presetId));
    }
    for (const [group, ids] of Object.entries(sceneGroups)) {
      const open = group === state.ui.sceneGroup;
      element(`group-${group}`).setAttribute("aria-pressed", String(open));
      for (const id of ids) element(`scene-${id}`).hidden = !open;
    }
    bringIntoView(simulation.presetId);
    text("scene-hint", state.ui.hint ?? "");
    element("toggle-adding").setAttribute("aria-pressed", String(Boolean(state.ui.adding)));
    element("toggle-zone").setAttribute("aria-pressed", String(Boolean(state.ui.zone)));
    element("toggle-zone").disabled = !simulation.lightAu;
    // Switches appear where they have something to switch.
    element("moons-level").hidden = !(simulation.moony && hasMoons(simulation.bodies));
    element("gravity-solver").hidden = !simulation.solvable;
    element("rocks-level").hidden = !simulation.rocky;
    element("toggle-sizes").hidden = !simulation.sizable;
    element("toggle-sizes").setAttribute("aria-pressed", String(Boolean(state.ui.sizes)));
    element("toggle-beauty").hidden = !simulation.beautiful;
    element("toggle-beauty").setAttribute("aria-pressed", String(Boolean(state.ui.beauty)));
    element("toggle-twin").setAttribute("aria-pressed", String(Boolean(simulation.twin && !simulation.twinLaw)));
    element("toggle-compare").hidden = !comparable(simulation);
    element("toggle-compare").setAttribute("aria-pressed", String(Boolean(simulation.twinLaw)));
    const fixed = Boolean(simulation.still || simulation.nebula);
    element("toggle-twin").disabled = !twinFits(simulation);
    // Exhibits stay in place: they can be studied and changed, but not moved or removed.
    for (const id of ["toggle-adding", "object-kind", "share-link"]) element(id).disabled = fixed;
    element("toggle-run").disabled = Boolean(simulation.still);
    for (const id of ["delete-body", "duplicate-body"]) element(id).disabled = !selectedBody || fixed;
    element("round-orbits").disabled = fixed || !canRound(simulation.bodies);
    element("toggle-follow").disabled = !selectedBody || fixed;
    element("toggle-follow").setAttribute("aria-pressed", String(Boolean(selectedBody && state.ui.following)));
    // A relative drift means nothing when the reference energy is close to zero.
    const drift = diagnostics.comparison?.relativeEnergyDrift;
    element("accuracy-warning").hidden = !(Math.abs(diagnostics.reference?.totalEnergy) > 1e-9
      && !(drift <= APP_CONFIG.tolerances.relativeEnergyDrift));
    const relative = diagnostics.current?.relativeMotionByBodyId?.[selectedBody?.id];
    const hasReference = relative?.valid && relative.referenceBodyId !== null;
    text("body-reference", hasReference ? `${relative.referenceName} (${relative.referenceBodyId})` : "none / n/a");
    text("body-reference-distance", hasReference ? formatValue(relative.distance) : "n/a");
    text("body-reference-speed", hasReference ? formatValue(relative.speed) : "n/a");
    const mode = state.ui.paused ? "Paused" : "Running";
    const slowed = simulation.pace < 1 && !simulation.galaxies && simulation.lens?.sky !== "galaxy" ? `, slowed ${Number((1 / simulation.pace).toPrecision(2)).toLocaleString("en-US")} times` : "";
    const time = simulation.pace < 1 ? String(Number(simulation.time.toPrecision(3))) : formatValue(simulation.time, 3);
    const zoom = formatValue(state.camera.zoom, 0);

    text("toggle-run-label", state.ui.paused ? "Play" : "Pause");
    toggleButton.setAttribute("aria-pressed", String(!state.ui.paused));
    toggleButton.title = state.ui.paused ? "Play simulation" : "Pause simulation";
    element("play-icon").toggleAttribute("hidden", !state.ui.paused);
    element("pause-icon").toggleAttribute("hidden", state.ui.paused);
    text("speed-value", speedText(state.ui.speed));
    speedControl.setAttribute("aria-valuetext", speedText(state.ui.speed));
    for (const [id, value] of [["speed-control", state.ui.speed], ["rocks-level", simulation.many]]) if (element(id).value !== String(value)) element(id).value = String(value);
    text("zoom-value", zoom);

    text("metric-energy", formatScientific(diagnostics.current?.totalEnergy, 10));
    text("metric-energy-drift", formatScientific(diagnostics.comparison?.relativeEnergyDrift));
    text("metric-momentum", formatScientific(diagnostics.current?.momentumMagnitude));
    text("metric-angular-drift", formatScientific(diagnostics.comparison?.relativeAngularMomentumDrift));

    element("selection-empty").hidden = Boolean(selectedBody);
    element("selection-details").hidden = !selectedBody;
    element("selection-indicator").classList.toggle("selected", Boolean(selectedBody));
    if (selectedBody) {
      const x = selectedBody.position?.x;
      const y = selectedBody.position?.y;
      const vx = selectedBody.velocity?.x;
      const vy = selectedBody.velocity?.y;
      const speed = Number.isFinite(vx) && Number.isFinite(vy) ? Math.hypot(vx, vy) : NaN;
      const distance = Number.isFinite(x) && Number.isFinite(y) ? Math.hypot(x, y) : NaN;

      text("body-name", selectedLabel);
      text("body-role", selectedBody.role ?? "n/a");
      text("body-id", selectedBody.id ?? "n/a");
      text("body-mass", formatScientific(selectedBody.mass, 4));
      text("body-distance", formatValue(distance));
      text("body-speed", formatValue(speed));
      text("body-position-x", formatValue(x));
      text("body-position-y", formatValue(y));
      text("body-velocity-x", formatValue(vx));
      text("body-velocity-y", formatValue(vy));
      text("body-radius", formatValue(selectedBody.visualRadius, 1));
      text("body-color", selectedBody.color ?? "n/a");
      const swatch = element("body-color-swatch");
      swatch.style.backgroundColor = "#888888";
      if (typeof selectedBody.color === "string") {
        swatch.style.backgroundColor = selectedBody.color;
      }
    }

    text("simulation-status", formatStatus(simulation.status));
    text("simulation-mode", mode);
    element("simulation-mode").classList.toggle("running", !state.ui.paused);
    text("simulation-preset", `${simulation.presetId ?? "unknown"}${simulation.edited ? " (edited)" : ""}`);
    text("simulation-twin", formatValue(diagnostics.twinSeparation, 4));
    text("simulation-bodies", simulation.bodies.length);
    text("simulation-time", time);
    text("simulation-steps", simulation.stepCount);
    text("simulation-speed", Number(stepsPerTick(state.ui.speed).toPrecision(2)));
    text("simulation-zoom", zoom);
    text("simulation-selected", selectedBody ? `${selectedLabel} (${selectedBody.id})` : "none");
    text("simulation-note", simulation.note ?? "Headless invariant baseline available through node src/dev/baseline.js.");

    text("footer-mode", mode);
    element("run-status-dot").classList.toggle("paused", state.ui.paused);
    text("footer-time", (simulation.daysPerUnit ? formatRealTime(simulation.bodies.length ? simulation.time * simulation.daysPerUnit : 0, Boolean(simulation.waves)) : time) + slowed);
    text("footer-steps", simulation.stepCount);
    text("footer-bodies", simulation.bodies.length);
    text("footer-selected", selectedLabel);
  }

  updateInspector();
  return { updateInspector };
}
