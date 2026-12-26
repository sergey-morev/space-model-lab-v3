# Changes

One entry for each release. The reasons behind single changes are in [docs/DECISION_LOG.md](docs/DECISION_LOG.md).

A number has three parts. The first belongs to the name, Space Model Lab v3. The second grows when visitors get something new, the third when something is only repaired. The day of a release stands beside it on GitHub.

## 3.0.1

Repairs after the first release.

* The Moon circles the Earth again, and every planet has its own clock for its moons.
* Gas flows from a body to the black hole and gets narrower on its way, before the body is torn apart. It no longer shows up behind the body.
* A neutron star, a pulsar or a small black hole that falls into a giant hole adds nearly all of its mass. Before, half of it was lost.
* When two neutron stars merge, the message also names the gas that was thrown out.
* The page says that half of a torn body feeds the hole, with sources, and that the beams of pulsars and the fields of magnetars are only drawn.

## 3.0.0

The first release. Two earlier marks, v0-review and v0.2-observable-cockpit, were points for reviewers in July 2026.

What a visitor can do:

* Open ready-made scenes, from planets and stars to galaxies and clusters of galaxies, or start with an empty map.
* Drag, throw, add, copy and delete bodies, and share the start as a link.
* Change age, mass, size and other traits of an object, linked by simple relations or each on its own.
* Watch bodies being torn apart, merging and colliding, light bent by black holes, and nebulae that grow with the years.
* Choose how gravity is computed: Newton, a more precise Newton, or Newton with Einstein's first correction.
* Measure distances and times by hand, for example for Kepler's third law.
* Start with the short guide, How to play.

What stands behind it:

* [docs/SOURCES.md](docs/SOURCES.md) lists the sources, how far each was read, and which numbers are our own choice.
* Automatic checks run on every pull request and on main: the physics, the scenes, and the page in a real browser.
* The changes were audited before the release by models from more than one company. The owner decided what to repair.

Known limits:

* It is a flat teaching model, not a forecast. Positions do not match any date.
* Sizes are not to scale. Where torn-off gas goes and how light bends is computed in a simple way. Glow, colors and surfaces are drawn.
* The distances at which bodies are torn apart or join are chosen for the map. Ordinary bodies can join before they would touch, and keep all their mass.
* With the simple Newton, orbits slowly turn by themselves, far more than real ones do. Newton, precise reduces this.
* Einstein's correction is only the first one. It switches itself off in very strong gravity.
* Many papers were read as abstracts or extracts, not in full. The list of sources says which.
