# Space Model Lab v3 - Read First

Status: RECOVERY CAPSULE

A short starting point for anyone, human or agent, who opens this repository without context. It does not replace the canonical documents.

## What this is

A browser-based 2D Newtonian gravity sandbox in plain JavaScript: no framework, no dependencies, no build step. The [README](README.md) describes what it does. The public page is https://sergey-morev.github.io/space-model-lab-v3/ and shows the current `main`.

## Working root

The checked-out repository root. Do not assume any other local path.

## Run and check

```sh
node tools/serve-local.js
```

Then open `http://127.0.0.1:4173/`. On Windows, `start-space-model-lab.bat` does both. Opening `index.html` directly as a file does not work, because browsers block ES modules there.

```sh
node src/dev/baseline.js
```

This is the main physics check. Its accepted metrics are in the README. [checks.yml](.github/workflows/checks.yml) lists the full set of checks, which GitHub runs on every pull request and every push to `main`. Interface changes also need a look in a real browser.

## Rules that are easy to break

* Physics and simulation know nothing about the DOM, canvas, camera or interface.
* The renderer and interface never change bodies. Edits go through the pure functions in `src/simulation/edit.js`.
* The force law, integrator, time step, softening and the two accepted presets change only by an explicit decision.
* Units are normalized and educational. This is not real ephemeris data.
* A change that can apply to every scene applies to every scene. Shared rules live in `src/simulation/rules.js`. A scene is left out only with a reason written there, and `src/dev/parity-check.js` tries each rule in each scene. A new feature adds its own line to that check. What belongs to one scene stays in that scene.
* No dependencies, build step or packaging without a decision.

## If sources disagree

1. The files in the working tree and fresh check output
2. The newest entry in docs/DECISION_LOG.md on the subject
3. PROJECT_SOURCE.md
4. MANIFEST.md
5. The other documents in docs/

Older log entries and milestone sections describe the state at their date.

## Where details live

* Direction and limits: [PROJECT_SOURCE.md](PROJECT_SOURCE.md)
* List of files: [MANIFEST.md](MANIFEST.md)
* Decisions: [docs/DECISION_LOG.md](docs/DECISION_LOG.md)
* Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
* Acceptance: [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md)
* Physics contract: [docs/PHYSICS_CONTRACT.md](docs/PHYSICS_CONTRACT.md)
* Lessons: [docs/LESSONS_INHERITED.md](docs/LESSONS_INHERITED.md)
