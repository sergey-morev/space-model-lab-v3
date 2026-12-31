PROJECT_SOURCE.md - Space Model Lab v3

Status: ACTIVE CANONICAL PROJECT SOURCE
Project line: Space Model Lab v3
Mode: clean-room rebuild with visual inheritance
Source marker: SML-V3-CANONICAL
Date: 2026-06-23
Revision: 2026-12-31 (D-v3-144)

---

1. Purpose

This file defines the active project direction for Space Model Lab v3.

It is the highest-level source document for the project.

All other source documents, prompts, and implementation work must remain consistent with this file.

00_READ_FIRST.md is the repo-local recovery capsule for new Codex or new-chat runs.

It is a recovery pointer and milestone summary, not a replacement for this canonical project source.

---

2. Project identity

Space Model Lab v3 is a small, browser-based, 2D Newtonian gravity sandbox.

It is designed as an inspectable scientific toy-lab:

* visual
* educational
* deterministic enough for engineering verification
* architecturally clean
* small enough for human review
* safe for staged AI-assisted implementation

The product should feel like a compact scientific cockpit, not a game engine, not a wallpaper, and not an overclaimed astronomy simulator.

---

3. Core direction

v3 is a clean-room rebuild.

The project keeps the useful product direction and hard engineering lessons, but the implementation starts fresh.

The active foundation is:

* clean source documents
* small module boundaries
* headless physics verification
* narrow Codex tasks
* no legacy implementation carryover
* no broad AI rewrite

The project should proceed through small accepted steps, not through one-shot generation.

---

4. What v3 is

v3 is:

* a 2D Newtonian N-body sandbox
* a browser canvas application
* a visually clear orbit playground
* a small engineering system with explicit boundaries
* a project designed for staged AI-assisted implementation
* a system with a headless physics-contract baseline

v3 should support:

* bodies moving under gravity
* visual trails if simple
* camera zoom
* play/pause/reset
* speed control
* simple body inspection
* readable physics diagnostics
* source-level verification

---

5. What v3 is not

v3 is not:

* a real astronomical prediction system
* a NASA ephemeris tool
* a full relativistic simulator (Einstein's first correction can be chosen, and light is bent for display; D-v3-055, D-v3-065)
* a black-hole simulator (heavy bodies are drawn as black holes, but gravity stays Newtonian; D-v3-043, D-v3-045 and D-v3-049 add approximate wave losses, mergers and torn bodies)
* an eclipse predictor
* a mission planner
* a 3D engine
* a collision physics engine
* a framework showcase
* a benchmark of visual complexity

Any future expansion must be explicitly decided and documented before implementation.

---

6. Primary engineering principle

Physics must be independent from presentation.

Physics must not depend on:

* canvas size
* viewport size
* browser window size
* devicePixelRatio
* CSS layout
* camera zoom
* render scale
* UI panel state
* mouse state
* keyboard state

Physics state is world state.

Render state is presentation state.

Camera state is projection state.

UI state is interaction state.

This boundary is mandatory.

---

7. Physics direction

The core physics model is simple 2D Newtonian N-body gravity.

Expected model:

* world-space positions
* world-space velocities
* mass-based gravitational acceleration
* fixed timestep
* gravitational softening in world units
* Velocity Verlet / Kick-Drift-Kick style integration
* centralized initial presets
* collisions are not part of the core; on maps of planets, stars and black holes bodies that touch become one (D-v3-049, D-v3-097)

The physics model must be honest about its limits.

It may be educational and approximate.

It must not claim real ephemeris accuracy.

---

8. Baseline direction

The project baseline is a headless physics-contract baseline.

It must run through Node.

Expected command:

node src/dev/baseline.js

The baseline must not require:

* browser
* DOM
* canvas
* CSS
* screenshots
* CDP
* remote browser debugging
* manual visual inspection

The baseline must check physical contracts and numerical sanity.

Primary checks:

* no NaN
* no Infinity
* stable body count
* stable timestep count
* bounded relative energy drift
* bounded momentum drift
* bounded angular momentum drift
* repeatable report for the same initial state and same engine path
* no viewport/render/camera dependency

Position hashes may be secondary diagnostics.

Pixel hashes are not a physics baseline.

---

9. Source authority

The active source set is defined by:

* PROJECT_SOURCE.md
* MANIFEST.md
* docs/DECISION_LOG.md
* docs/LESSONS_INHERITED.md
* docs/PHYSICS_CONTRACT.md
* docs/ARCHITECTURE.md
* docs/ACCEPTANCE_CRITERIA.md
* approved prompts under prompts/
* implementation files under the approved source tree

Only one active version of each canonical file may exist.

---

10. Implementation style

v3 implementation should be:

* plain JavaScript modules first
* no framework by default
* no build system by default
* no TypeScript by default
* no Web Worker by default
* no premature optimization
* no speculative files
* no placeholder modules for undecided behavior
* package.json allowed only as minimal Node runtime metadata for ES module execution (type module; no dependencies, devDependencies, build, framework, or test tooling)

The first usable system should be small, readable, and verifiable.

Complexity must be earned by later decisions.

---

11. Repository shape

MANIFEST.md, section 7, lists every file. The structure should stay small unless an accepted decision changes it.

---

12. Forbidden early behavior

The following must not be implemented without explicit future decision:

* collision behavior
* merge behavior
* bounce behavior
* absorption behavior
* fragmentation
* event horizon behavior
* black-hole-specific physics
* wormholes
* relativistic effects beyond those listed in docs/PHYSICS_CONTRACT.md, "What the code does now"
* real ephemerides, beyond the start of moons on one fixed day listed in docs/PHYSICS_CONTRACT.md
* eclipse prediction
* mission planning
* 3D
* Barnes-Hut
* Web Worker
* framework migration
* TypeScript migration
* screenshot-based baseline
* browser-automation baseline

Do not create files that imply these behaviors.

---

13. Codex role

Codex is an executor, not the architect.

Codex tasks must be narrow.

Every Codex prompt must include:

* intended working directory
* root confirmation requirement
* stop-if-wrong-root instruction
* allowed files
* forbidden files
* exact scope
* acceptance checks
* report requirements
* stop condition

Codex must not:

* broaden scope
* invent architecture
* add future features
* create speculative modules
* implement multiple stages at once
* continue after the requested task is complete

---

14. Review rule

Review must use observed evidence.

Accepted evidence:

* actual file tree
* actual file contents
* import boundaries
* command output
* baseline PASS/FAIL report
* visible browser behavior after source and baseline checks

Weak evidence:

* "looks good"
* "should work"
* "implemented"
* "tested" without concrete output

Use precise status labels:

* ACCEPTED
* ACCEPTED WITH LIMITATIONS
* REJECTED
* DEFERRED
* NOT CHECKED

---

15. Product tone

The visual identity should be:

* dark
* scientific
* calm
* readable
* cockpit-like
* educational
* not cluttered
* not toy-like in a childish way
* not overdesigned before the core works

The first priority is not visual polish.

The first priority is a clean, inspectable, working system.

---

16. Success definition

Space Model Lab v3 is moving correctly when:

* source authority is singular
* file tree is small
* physics is independent from render/UI/camera
* simulation can run headlessly
* baseline verifies physics contracts
* browser rendering shows the same world state
* UI controls do not implement physics
* Codex tasks remain narrow
* no speculative features are added early

The project fails if it becomes a large impressive prototype with hidden coupling.

---

17. Current state

The page is public at https://sergey-morev.github.io/space-model-lab-v3/ and is served from the root of main. The newest entries in docs/DECISION_LOG.md describe what it does now; the README holds the accepted baseline metrics.

Constraints that still hold:

* normalized Newtonian 2D gravity with G=1, dt=0.001 and softening=0.001
* Velocity Verlet / Kick-Drift-Kick integration with fixed integer steps per 60 Hz tick (D-v3-032)
* no real ephemerides: the moons of six planets and of Pluto start from places of NASA for 1 January 2000 and are computed here from then on (D-v3-110, D-v3-114, D-v3-119, D-v3-122, D-v3-124, D-v3-125, D-v3-126); compact bodies tear others apart and merge (D-v3-049), ordinary bodies that touch become one, without fragments (D-v3-097)
* Newton's law is the default, computed the precise way on maps with real distances (D-v3-131); Einstein's first correction can be chosen (D-v3-065), and the tab Bent light shows lensing
* a black hole or quasar on the page is a heavy Newtonian body with a drawing (D-v3-038)
* no framework, dependencies, build system or packaging
* the working root is the checked-out repository root

---

18. Active decision

Space Model Lab v3 proceeds as a clean-room rebuild with visual inheritance.

The project prioritizes:

* clean source
* explicit boundaries
* invariant-based baseline
* small implementation steps
* staged review
* no legacy implementation carryover
* no one-shot AI rewrite

This file is the active project source.
