# Space Model Lab v3

Space Model Lab v3 is both:

* an educational browser-based 2D Newtonian N-body sandbox
* a controlled multi-agent LLM development case study with reproducible baseline verification

It runs in the browser: pick a ready-made scene, move bodies around and watch what gravity does. Maps with real distances compute Newton's gravity to eighth order, invented ones with a softened force and a fixed-step Velocity Verlet integrator. Where it makes sense, a menu offers the other ways and Einstein's first correction; a few scenes start with the correction. On four maps Compare runs the same start by Einstein and by Newton at once. Scenes may add effects on top, such as energy loss to gravitational waves or the pull of dark matter, and say so. Live readouts show how well energy and momentum are conserved. [docs/SOURCES.md](docs/SOURCES.md) lists where the numbers come from and which are our own choices.

## Why This Is Reviewable

The project is small on purpose.

The value is not only the canvas demo. The repository is structured so reviewers can inspect the physics boundary, run a headless invariant baseline, and read the decision trail behind accepted changes.

Every change now goes through a pull request with automatic checks, which the owner merges. Accepted decisions are written down in the decision log.

The public review path is based on the live page, observed baseline verification, and decision records, not trust in screenshots or claims.

## Live Public Page

GitHub Pages public preview:

```text
https://sergey-morev.github.io/space-model-lab-v3/
```

Choose a scene, drag a body and see how the system responds. [How to play](https://sergey-morev.github.io/space-model-lab-v3/?how) opens a short guide on the page.

![Space Model Lab in the browser: a black hole with a glowing disc, a stream of torn-off gas, a star and a planet.](assets/cockpit-preview.png)

The **Beauty** switch lets the graphics card draw glowing stars, planets, discs of gas and nebulae. It changes only the drawing, never the physics. Where bodies and torn-off gas are is computed; how they look is painted. Without WebGL 2, or with the switch off, the page uses a plain drawing.

Ordinary bodies that meet become one, with all their mass; in nature they may also break up, or graze each other and part. On wide maps they join well before they would touch, because the time step cannot follow them closer and true sizes would hardly ever meet. Near a black hole or a neutron star they are torn apart, and two such compact bodies merge when they touch. This holds in every scene of planets, stars and black holes where bodies move, at distances chosen for the picture. Galaxies have their own scenes and rules: heavy centers pull, stars follow as weightless points, and overlapping galaxies slow down and merge. In clusters of galaxies most of the pull comes from invisible mass, which is spread out and has a force of its own. Around giants the sandbox plays more slowly, so that the eye can follow, and the page shows by how much. This is not the slowing of time in relativity.

On maps of the Solar System a button leads to Jupiter and its four large moons, a map of its own with true distances; the large map waits meanwhile. There a moon that comes too close to the planet is torn apart, at the distance published for bodies without firmness, and its pieces spread into a ring; a button brings the moon close and puts it back. The Earth there has its real coasts, turns by the clock of the map, and has day and night; the phase of the Moon is shown as we see it. Saturn has a world of its own as well, with six moons from Mimas to Titan; they start where they were on 1 January 2000 and stay within two degrees of the positions computed by NASA for two years. Its rings have their measured width there, and a button marks the place in them where a piece of ice goes around about twice while Mimas does it once, computed from the orbit of Mimas: the bright B ring ends there. Closer in one sees the hexagon around its north pole at its measured place and size. Uranus has one with five moons. It lies on its side, so seen from the north, as all maps here are, it turns clockwise and its moons go clockwise; for two years they stay within one degree of NASA. Its thin rings are at their measured places, drawn wider and brighter than they are. Neptune has one with Triton, the only large moon that circles against the turning of its planet, and little Proteus, which does not. Pluto has one with Charon: both circle a marked point in the empty space between them, and four small moons circle both. Mars has one with Phobos and Deimos; for two years they stay within about a degree of the positions computed by NASA. That Phobos slowly falls is told there, not shown. The Earth and the Moon have such a world too. The Sun is outside that map but pulls on both, and with it the Moon stays within a third of a degree of the positions computed by NASA for two years; without it the Moon would be 57 degrees ahead after one. The sea on the Earth rises there on two sides, with its height in meters, as it would on a calm Earth covered by water; spring and neap tides fall on the days of new, full and half Moon.

GitHub Pages is the public presentation path. It is served from the root of `main` and does not replace local baseline validation.

## Run Locally

Node.js is required.

There are no dependencies, devDependencies, build step, or bundler.

Cross-platform local server:

```sh
node tools/serve-local.js
```

Windows launcher:

```bat
start-space-model-lab.bat
```

Alternative npm script:

```sh
npm run preview
```

Then open:

```text
http://127.0.0.1:4173/
```

Direct `file://` launch of `index.html` is not the canonical path for this ES-module app.

## Verify The Baseline

```sh
node src/dev/baseline.js
```

This is the main physics check. The other checks live in `src/dev/`; [checks.yml](.github/workflows/checks.yml) lists the full set, which GitHub runs on every pull request and every push to `main`.

Accepted baseline metrics:

```text
final status: PASS
relative energy drift: 4.290851857533e-11
momentum drift: 7.808913380318e-20
relative angular momentum drift: 3.213114654476e-15
```

The baseline checks three things: conserved invariants, pairwise accelerations against hand-derived Newtonian values, and orbital motion against Kepler's angular rate. Invariants alone are not enough: a frozen or force-free world conserves them too. The other checks cover a longer three-body run, the interface and the scenes. A fault-injection check tests the physics checks themselves: it breaks the physics on purpose in temporary copies and requires every fault to be caught. The checks, not the screenshot, are the main evidence that the project is more than a visual demo.

The model uses normalized educational units. Real systems are built from published masses and periods, but apart from the start of the worlds of Mars, of Jupiter, of Saturn, of Uranus, of Neptune, of Pluto and of the Earth, taken from NASA for 1 January 2000, the page is not real ephemeris data, date-accurate astronomy, or a solar system with bodies drawn to scale.

## Releases And Citing

[CHANGELOG.md](CHANGELOG.md) says what each release brings and where the limits are. To cite the project, use [CITATION.cff](CITATION.cff) or the button "Cite this repository" on GitHub.

## How This Project Is Built

Large language models write the code, the checks and the documents. Other models, some of them from other companies, review and audit the result.

The owner, a human, chooses what is built, looks at the page, decides what to repair and merges the pull requests. Commits carry the owner's name by choice, so the history does not show which model wrote what.

What you can check for yourself: the decision log, the pull requests, the automatic checks and the baseline output.

## For Reviewers

Suggested route:

1. Open the live public page.
2. Run the app locally if you want to inspect the no-dependency launch path.
3. Run the baseline, or the full set of checks.
4. Inspect the governance and architecture docs.

Read first:

* [00_READ_FIRST.md](00_READ_FIRST.md)
* [PROJECT_SOURCE.md](PROJECT_SOURCE.md)
* [MANIFEST.md](MANIFEST.md)
* [docs/DECISION_LOG.md](docs/DECISION_LOG.md)
* [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
* [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md)
* [docs/PHYSICS_CONTRACT.md](docs/PHYSICS_CONTRACT.md)

Reviewer questions:

* Can you reproduce the baseline metrics?
* Are physics, simulation, render, and UI boundaries clear?
* Is the governance useful, or is it becoming process theater?
* Is this README sufficient to understand the project in 60 seconds?
* Do selection, reference values and invariants stay consistent across restarts, scene changes and camera zoom?
