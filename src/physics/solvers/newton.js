// The accepted core of the sandbox (integrator.js and gravity.js), called exactly as before.
import { APP_CONFIG } from "../../config.js";
import { integrateStep } from "../integrator.js";

const { gravitationalConstant, softeningLength } = APP_CONFIG.physics;

export const newton = Object.freeze({
  id: "newton",
  name: "Newton",
  what: "Newton's law of gravity, one step after another, all of the same length. Very close to a body the pull is softened a little, so that nothing flies off to infinity.",
  why: "Fast and steady: energy does not leak away over a long time. It is right for playing and for the shape of orbits.",
  limits: "Orbits slowly turn by themselves, far more than real ones do. For Mercury in the Solar System scene that is about 130 degrees per century. Very close encounters come out wrong, and a warning appears.",
  price: "The cheapest. Runs on any phone.",
  softeningLength,
  step: (bodies, dt) => integrateStep(bodies, { dt, gravitationalConstant, softeningLength }).bodies
});
