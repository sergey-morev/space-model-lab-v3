# Space Model Lab v3

Space Model Lab v3 is both:

* an educational browser-based 2D Newtonian N-body sandbox
* a controlled multi-agent LLM development case study with reproducible baseline verification

It runs in the browser: pick a ready-made scene, move bodies around and watch what gravity does. By default gravity is a softened Newtonian force with a fixed-step Velocity Verlet integrator. Where it makes sense, a menu offers a more precise way to compute it and Einstein's first correction; a few scenes start with the correction. Scenes may add effects on top, such as energy loss to gravitational waves or the pull of dark matter, and say so. Live readouts show how well energy and momentum are conserved. [docs/SOURCES.md](docs/SOURCES.md) lists where the numbers come from and which are our own choices.

## Why This Is Reviewable

The project is small on purpose.

The value is not only the canvas demo. The repository is structured so reviewers can inspect the physics boundary, run a headless invariant baseline, and read the decision trail behind accepted changes.

Changes are governed through decision logs, human-in-the-loop approval, single-writer git discipline, commit packets, approval gates, and receipts with observed validation results.

The public review path is based on the live page, observed baseline verification, and decision records, not trust in screenshots or claims.

## Live Public Page

GitHub Pages public preview:

```text
https://sergey-morev.github.io/space-model-lab-v3/
```

Choose a scene, drag a body and see how the system responds. Hints on the page explain the rest.

![Space Model Lab in the browser: a black hole with a glowing disc, a stream of torn-off gas, a star and a planet.](assets/cockpit-preview.png)

The **Beauty** switch lets the graphics card draw glowing stars, planets, discs of gas and nebulae. It changes only the drawing, never the physics. Where bodies and torn-off gas are is computed; how they look is painted. Without WebGL 2, or with the switch off, the page uses a plain drawing.

Ordinary bodies do not collide: they pass through each other. Near a black hole or a neutron star they are torn apart, and two such compact bodies merge when they touch. This holds in every scene where bodies move, at distances chosen for the picture. Galaxies have their own tabs and rules: heavy centers pull, stars follow as weightless points, and overlapping galaxies slow down and merge. In clusters of galaxies most of the pull comes from invisible mass, which is spread out and has a force of its own. Around giants the clock also runs slower, and the page shows by how much.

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

The model uses normalized educational units. Real systems are built from published masses and periods, but the page is not real ephemeris data, date-accurate astronomy, or a solar system with bodies drawn to scale.

## How This Project Is Built

This repository was built through a gated multi-agent LLM workflow.

Roles are separated: architecture/review, PM/audit, and execution. The human PI approves commits explicitly. Before a commit, the execution agent reports a COMMIT PACKET with scope, changed files, validation, risk, diff stat, and proposed message. Accepted work returns a receipt with commit hash and validation results.

This discipline is observed in the repository through source documents, decision logs, commit history, and baseline output.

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
