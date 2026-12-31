// The jet of the galaxy M87 as we see it on the sky (D-v3-141). It is only drawn: it has no mass, pushes nothing and nothing feels it.
const LIGHT_YEARS_PER_KILOPARSEC = 3261.56;

export const M87_JET = Object.freeze({
  lightYears: 5000, // the part seen in visible light
  up: 18, // degrees above the right side of the map, with north at the top: position angle 288 degrees
  width: 6.5, // degrees, between the places where it is half as bright as in the middle; measured up to the brightest knot
  // Bright knots: measured distance from the middle in light-years, and how bright each is drawn, which is our choice.
  knots: Object.freeze([[0.07, 0.8], [0.29, 0.6], [0.5, 0.45], [0.7, 0.5], [0.89, 0.45], [0.99, 1], [1.1, 0.8], [1.23, 0.55], [1.44, 0.6]].map(([kiloparsecs, light]) => Object.freeze([kiloparsecs * LIGHT_YEARS_PER_KILOPARSEC, light])))
});

// The galaxy and the hole in its middle. toScale: the map can show it as long as it is; beside its hole that is impossible.
const OWNERS = { m87: { kind: "galaxy", toScale: true }, "m87-hole": { kind: "supermassive", toScale: false } };

export function jetOf(object) {
  const owner = Object.hasOwn(OWNERS, object?.named ?? "") ? OWNERS[object.named] : null;
  return owner && owner.kind === object.kind ? { ...M87_JET, toScale: owner.toScale } : null;
}
