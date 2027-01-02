DECISION_LOG.md - Space Model Lab v3

Status: ACTIVE CANONICAL DECISION LOG
Project line: Space Model Lab v3
Mode: clean-room rebuild with visual inheritance
Source marker: SML-V3-CANONICAL
Date opened: 2026-06-23
Revision: every new entry carries its own date

---

1. Purpose

This file records accepted project decisions for Space Model Lab v3.

It is not a progress log.

It is not a migration diary.

It is not a place for speculative ideas.

Only decisions that constrain implementation, architecture, verification, source authority, or scope belong here.

---

2. Decision format

Each decision should include:

* decision ID
* status
* context
* decision
* rationale
* consequences
* not decided

Accepted status labels:

* ACCEPTED
* SUPERSEDED
* DEFERRED
* REJECTED

Use short operational records.

Do not turn decisions into essays.

---

D-v3-001 - Clean-room rebuild

Status: ACCEPTED
Date: 2026-06-23

Context

The project needs a clean, inspectable foundation.

The product direction is still valid: a visual educational gravity sandbox with a scientific cockpit feel.

The implementation strategy must avoid hidden coupling, source drift, and uncontrolled AI-assisted expansion.

Decision

Space Model Lab v3 is a clean-room rebuild with visual inheritance.

Implementation starts from the active v3 source documents and approved source tree.

Rationale

A small clean system is safer than continuing from a coupled prototype.

The useful inheritance is product direction and engineering lessons, not implementation carryover.

Consequences

v3 uses new source authority, new architecture boundaries, new acceptance criteria, and narrow Codex prompts.

Implementation must be built cleanly from the v3 source documents.

Not decided

This does not decide future advanced features.

This does not decide final visual polish.

---

D-v3-002 - One active source set

Status: ACCEPTED
Date: 2026-06-23

Context

The project requires a single source of truth.

Multiple active drafts create ambiguity for humans and Codex.

Decision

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

The current source collection uses the SML-V3-CANONICAL marker for active files.

Canonical repository paths do not include the marker.

Rationale

A single active source set prevents source drift.

Codex must not infer authority from inactive drafts or unapproved files.

Consequences

Only one active version of each canonical file may exist.

Files outside the active source set do not constrain implementation.

Not decided

This does not decide how future releases will be packaged.

---

D-v3-003 - No legacy implementation carryover

Status: ACCEPTED
Date: 2026-06-23

Context

v3 is a clean rebuild, not a continuation of old implementation structure.

Visual direction may be useful, but implementation coupling must not be carried forward.

Decision

v3 must not copy prior implementation code.

v3 may inherit:

* visual direction
* product intent
* engineering lessons
* known failure modes

v3 must not inherit implementation behavior by default.

Rationale

Clean-room rebuild loses value if old code or old behavior silently re-enters the system.

Consequences

All behavior must be re-specified through v3 source documents and re-implemented cleanly.

Codex must not copy implementation code from inactive sources.

Not decided

This does not prohibit manually restating useful lessons in v3 docs.

---

D-v3-004 - Physics is independent from presentation

Status: ACCEPTED
Date: 2026-06-23

Context

A trustworthy simulation must keep physical behavior separate from rendering and UI.

Presentation state must not affect physical state.

Decision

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

Rationale

Changing screen size, zoom, or layout must not change gravity, acceleration, timestep, radius, or motion.

Consequences

Physics modules must be runnable without browser APIs.

The headless baseline must not import render, UI, or browser main loop.

Any presentation-to-physics dependency is a regression.

Not decided

This does not decide final camera API or final renderer details.

---

D-v3-005 - Headless invariant-based baseline

Status: ACCEPTED
Date: 2026-06-23

Context

A visual simulation can look correct while the physics is wrong.

A brittle trajectory hash can fail on harmless refactors.

The baseline must verify meaningful contracts.

Decision

v3 uses a headless physics-contract baseline.

Expected command:

node src/dev/baseline.js

The baseline must not require:

* browser
* DOM
* canvas
* CSS
* screenshot comparison
* CDP
* remote browser debugging
* manual visual inspection

The primary oracle is invariant-based.

Required checks:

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

Pixel hashes are not accepted as the physics baseline.

Rationale

The baseline should catch real physics regressions without punishing harmless internal organization changes.

Consequences

Simulation must be runnable without browser modules.

Baseline output must be readable and report PASS/FAIL.

Not decided

Exact numeric tolerances are defined in the physics contract and may be adjusted only by explicit documentation.

---

D-v3-006 - Minimal Newtonian physics model

Status: ACCEPTED
Date: 2026-06-23

Context

The project needs honest limited physics, not overclaimed astronomy.

Decision

The core model is simple 2D Newtonian N-body gravity.

Required model properties:

* world-space positions
* world-space velocities
* mass-based pairwise gravity
* fixed timestep
* gravitational softening in world units
* Velocity Verlet / Kick-Drift-Kick style integration
* centralized educational preset

Rationale

This model is sufficient for a small educational gravity sandbox and remains inspectable.

Consequences

The project must not claim real astronomical prediction.

The model must remain explicit and verifiable.

Not decided

This does not decide future real ephemerides, advanced integrators, or performance optimizations.

---

D-v3-007 - No collision behavior without a future decision

Status: ACCEPTED
Date: 2026-06-23

Context

Collision behavior is a design and physics decision, not a small implementation detail.

Different collision policies imply different product behavior.

Decision

Do not implement collision behavior unless a future accepted decision authorizes it.

Forbidden without future decision:

* collision detection as physical behavior
* merge
* bounce
* absorption
* deletion on contact
* fragmentation
* event horizon capture
* radius-based physical contact

Do not create src/physics/collisions.js without future decision.

Rationale

Creating a collision module invites premature behavior.

The initial system should keep physical behavior minimal and explicit.

Consequences

Bodies may visually overlap in extreme scenarios.

Visual radius is presentation metadata only unless later decided otherwise.

Not decided

This does not decide the future collision model.

---

D-v3-008 - No black-hole, relativistic, or ephemeris claims by default

Status: ACCEPTED
Date: 2026-06-23

Context

The product may visually involve space and gravity, but it must not overclaim its physics.

Decision

Do not implement or claim:

* black-hole physics
* event horizons
* relativistic effects
* wormholes
* gravitational lensing
* real ephemerides
* eclipse prediction
* mission planning

unless a future accepted decision changes the physics scope.

Rationale

The project is an educational Newtonian sandbox, not a scientific prediction tool.

Consequences

The visual system can be attractive without making unsupported claims.

Future advanced features require explicit source updates.

Not decided

This does not prohibit future experimental presets if clearly labeled and documented.

---

D-v3-009 - Plain JavaScript first

Status: ACCEPTED
Date: 2026-06-23

Context

The project should stay inspectable and small.

Tooling can obscure the early architecture.

Decision

The initial implementation uses plain JavaScript modules.

Do not add by default:

* framework
* TypeScript
* bundler
* build system
* Web Worker
* state-management library
* test framework

Rationale

Small plain files are easier to inspect, review, and correct.

Complexity should be added only after the core architecture is accepted.

Consequences

The first source tree should run with minimal tooling.

Any future tooling migration requires explicit decision.

Not decided

This does not reject future TypeScript, build tooling, or performance work.

---

D-v3-010 - Codex is executor only

Status: ACCEPTED
Date: 2026-06-23

Context

AI-assisted implementation must not become uncontrolled architecture generation.

Codex needs precise task boundaries.

Decision

Codex is an executor, not the architect.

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

Rationale

Narrow task boundaries reduce source drift and hidden scope expansion.

Consequences

Codex work must happen in small reviewable increments.

Broad "make it work" prompts are rejected.

Not decided

This does not decide which future tasks Codex may perform.

---

D-v3-011 - Review uses observed evidence

Status: ACCEPTED
Date: 2026-06-23

Context

Claims of completion are weak without observed evidence.

The project needs verification discipline.

Decision

Review must rely on observed facts:

* file tree
* file contents
* import boundaries
* command output
* baseline PASS/FAIL report
* visible browser behavior after source and baseline checks

Weak evidence:

* "looks good"
* "should work"
* "probably fine"
* "implemented"
* "tested" without output

Accepted status labels:

* ACCEPTED
* ACCEPTED WITH LIMITATIONS
* REJECTED
* DEFERRED
* NOT CHECKED

Rationale

Observed evidence prevents false completion.

Consequences

Every Codex report must include what changed and what was checked.

Human review should verify rather than trust claims.

Not decided

This does not define a full CI system.

---

D-v3-012 - Manifest is permanent source control, not a progress tracker

Status: ACCEPTED
Date: 2026-06-23

Context

The manifest must remain useful beyond the initial scaffold.

Temporary stage-specific language makes it stale quickly.

Decision

The manifest defines the active source set and target source structure.

It must not become a temporary checklist or progress log.

Rationale

A stable manifest prevents long-term source drift.

Consequences

Implementation progress belongs in task reports, not in the manifest.

Not decided

This does not prohibit updating the manifest when the canonical source set changes.

---

D-v3-013 - Runtime and tool metadata are sanctioned

Status: ACCEPTED
Date: 2026-07-01

Context

Codex legitimately created package.json per codex_scaffold.md, but the canonical tree in MANIFEST, PROJECT_SOURCE, ARCHITECTURE, and ACCEPTANCE_CRITERIA did not list it. Tool metadata directories (.git/, .agents/) also exist in the repository root and are not source files. Docs must match legitimate repo reality, or every audit fails on known-good files.

Decision

package.json is part of the canonical tree as minimal Node runtime metadata: project name, private true, type module, optional baseline script. It must not introduce dependencies, devDependencies, build tooling, framework tooling, or test tooling.

Tool metadata directories (.git/, .agents/, similar tool caches) are allowed, are not source files, and are not listed in the canonical tree.

Rationale

The manifest must sanction what legitimately exists.

Consequences

MANIFEST, PROJECT_SOURCE, ARCHITECTURE, and ACCEPTANCE_CRITERIA list package.json with the constraint above. Audits must not flag sanctioned metadata as violations.

Not decided

Future tooling changes still require explicit decision per D-v3-009.

---

D-v3-014 - Stable repository root

Status: ACCEPTED
Date: 2026-07-01

Context

The scaffold was created inside an ephemeral dated agent-session directory. Wrong-root work is a known project risk; ephemeral roots multiply it across sessions.

Decision

The repository must live at a stable, explicitly chosen absolute path, not inside auto-generated session directories. Every Codex prompt must pin the exact absolute root path. Moving the root requires updating every pinned path and recording the move.

Rationale

Root confirmation is only meaningful against a stable intended root.

Consequences

The current session-directory location must be migrated to a stable path before the physics kernel task. codex_scaffold.md carries an explicit intended-working-directory block.

Not decided

The specific path is the owner's choice. Remote git hosting is not decided.

---

D-v3-015 - Publication boundary

Status: ACCEPTED
Date: 2026-07-01

Context

The previous project line maintained an explicit publication boundary against overclaiming the product. v3 physics documents forbid overclaim at the physics level, but no v3 decision covered public and product-level descriptions. This decision is a v3-native restatement, not a copy of the prior document.

Decision

Public and internal descriptions of the product must not claim: real astronomical prediction, real ephemerides, black-hole physics, relativistic physics, eclipse prediction, mission planning, or scientific-instrument status.

Allowed claim: approximate educational 2D Newtonian gravity sandbox.

Completion and capability claims in any public description follow the same observed-evidence rule as internal review (D-v3-011).

Rationale

Anti-overclaim doctrine must cover communication, not only implementation.

Consequences

README, page descriptions, and announcements are reviewable artifacts against this boundary.

Not decided

If the prior PUBLICATION_BOUNDARY document contains additional specifics worth keeping, they may be merged by a later revision.

---

D-v3-016 - Browser sandbox milestone accepted

Status: ACCEPTED
Date: 2026-07-04

Context

Tasks 2B, 3, 4B, and 4C established the first accepted browser-visible Space Model Lab v3 sandbox.

The accepted implementation has a normalized Newtonian physics kernel, a local browser preview, renderer-owned visual polish, and a read-only regression audit after polish.

Decision

Milestone 4C is accepted as the current project milestone.

Accepted constraints:

* physics/render separation remains mandatory
* visual polish is accepted only as presentation behavior
* renderer-owned bounded trails are accepted
* deterministic renderer-owned starfield is accepted
* local HTTP launch is the canonical browser preview path
* direct file:// launch is not the acceptance path

The accepted physics kernel remains:

* normalized Newtonian N-body
* G=1
* dt=0.001
* softening=0.001
* Velocity Verlet / Kick-Drift-Kick
* six-body educational preset
* no real ephemerides
* no collisions
* no GR, black holes, or lensing

Task 4C observed baseline status:

* final status PASS
* finite-state PASS
* repeatability PASS
* body count stable
* timestep count stable
* relative energy drift: 4.290851857533e-11
* momentum drift: 7.808913380318e-20
* relative angular momentum drift: 3.213114654476e-15

Rationale

The browser sandbox is now useful while preserving the original architecture rule: physics is world-state logic and presentation is separate.

Consequences

Future work must preserve the Task 4C boundary:

* renderer imports no physics or simulation modules
* renderer/UI/main do not assign body mass, position, velocity, or acceleration
* camera imports no physics or simulation modules
* trails and starfield do not affect physics
* browser preview should use http://127.0.0.1:4173/ or an equivalent local HTTP server

Known limitations

Git was unavailable in PATH during the Task 4C audit, so forbidden file change history was checked through file content inspection and the Task 4B report rather than git diff.

Risks to monitor:

* labels can crowd near Sun/Inner on narrow viewport
* glow radius can extend beyond hit radius
* higher speed increases visual trail density, while trail memory remains bounded
* local HTTP launch is required for reliable browser preview

Not decided

This does not authorize new physics, collision behavior, real ephemerides, frameworks, dependencies, build tooling, or a publication release.

---

D-v3-017 - Educational inspector refinement accepted

Status: ACCEPTED WITH LIMITATIONS
Date: 2026-07-05

Context

Task 5B refined the browser inspector after the accepted Task 4C browser sandbox milestone.

At the Task 5C milestone, the runtime preset remained the normalized educational N-body baseline:

* id: normalized-educational-nbody
* name: Normalized educational N-body baseline
* bodies: Sun, Inner, Second, Third, Fourth, Outer
* not real ephemeris data
* not date-accurate astronomy
* not NASA data
* not real solar-system scale

Decision

The educational inspector refinement is accepted.

Accepted constraints:

* derived inspector diagnostics are UI-only and read-only
* no preset numeric values changed
* no physics changes were accepted
* no simulation changes were accepted
* no approximate orbital period was added in this task
* selected body remains driven by state.ui.selectedBodyId
* UI must not import physics modules
* UI must not store derived diagnostics into body or state

Task 5C observed baseline status:

* final status PASS
* finite-state PASS
* repeatability PASS
* body count stable
* timestep count stable
* relative energy drift: 4.290851857533e-11
* momentum drift: 7.808913380318e-20
* relative angular momentum drift: 3.213114654476e-15

Rationale

The inspector can improve educational usefulness without becoming part of the physics engine, as long as all derived values remain display-only and are clearly labeled as normalized educational units.

Consequences

Future UI diagnostics must preserve the same boundary:

* read body values only
* compute display values locally
* do not write derived values into body or state
* do not imply real astronomy, real dates, NASA data, or real solar-system scale

Known limitations

Git was unavailable in PATH during the Task 5C audit.

The missing/non-finite inspector fallback was code-inspected, not forced in browser.

Not decided

This does not authorize body editing, dragging, collisions, real ephemerides, approximate orbital-period claims, new physics, frameworks, dependencies, or build tooling.

---

D-v3-018 - Local launch path accepted

Status: ACCEPTED WITH LIMITATIONS
Date: 2026-07-05

Context

Task 6B added a no-dependency local launch path for the ES-module browser app.

Task 6C audited that launch path after implementation.

Decision

The canonical launch path is now:

* double-click start-space-model-lab.bat on Windows
* the launcher starts tools/serve-local.js
* tools/serve-local.js serves the project through Node built-in HTTP modules
* the canonical browser URL is http://127.0.0.1:4173/

Direct file:// index.html is not an acceptance path.

Accepted constraints:

* no .exe packaging
* no Python launcher
* no Electron or Tauri
* no bundler
* no dependencies or devDependencies
* no build system
* no runtime app behavior changes
* no physics, simulation, renderer, UI, camera, index, styles, docs, or prompts changes were required for Task 6B implementation

Task 6C observed launch audit:

* tools/serve-local.js uses only Node built-in modules
* server binds 127.0.0.1
* server uses port 4173
* root / serves index.html
* /src/main.js is served with JavaScript MIME suitable for ES modules
* missing files return 404
* tested traversal attempts return 403
* .git, .agents, and .codex are blocked
* directory listing is not implemented
* start-space-model-lab.bat starts the server and leaves the terminal visible

Task 6C observed baseline status:

* final status PASS
* finite-state PASS
* repeatability PASS
* body count stable
* timestep count stable
* relative energy drift: 4.290851857533e-11
* momentum drift: 7.808913380318e-20
* relative angular momentum drift: 3.213114654476e-15

Known limitations

PowerShell execution policy may block npm run preview through npm.ps1.

Git was unavailable in PATH during the Task 6C audit.

Opening the external default browser from the .bat launcher was initiated, but direct observation of that external window was limited from the automation surface.

Not decided

This does not authorize .exe packaging, installers, Electron, Tauri, Python launchers, bundlers, dependencies, build tooling, or deployment.

---

D-v3-019 - Recovery capsule accepted

Status: ACCEPTED
Date: 2026-07-05

Context

After the accepted v0 local milestone, future Codex or new-chat runs need a compact repo-local recovery entrypoint.

The working tree remains the source of truth for implementation.

Decision

00_READ_FIRST.md is accepted as the repo-local recovery capsule.

Accepted constraints:

* 00_READ_FIRST.md is a read-first pointer for future recovery
* it summarizes the accepted v0 local milestone
* it records source priority order
* it points to canonical docs for deeper details
* it does not replace PROJECT_SOURCE.md, MANIFEST.md, or docs/
* it must not authorize runtime behavior changes
* it must not imply external ChatGPT source files exist in this repository unless they are present on disk

Rationale

The project has reached a stable v0 local milestone, and a small root-level recovery capsule reduces context loss without adding a new authority layer.

Consequences

Future docs-only recovery updates may use short validation:

* baseline PASS
* no src changes
* no dependencies
* canonical source markers remain present

Full read-only audits remain reserved for risky areas such as physics, simulation, main loop, state-affecting render/UI/camera changes, launcher/server code, package/dependency/build changes, and major canonical source rewrites.

Not decided

This does not authorize new physics, runtime feature work, packaging, dependencies, build tooling, or deployment.

---

D-v3-020 - Public recovery wording clarified

Status: ACCEPTED
Date: 2026-07-05

Context

After the initial public import, the recovery capsule and canonical docs still recorded the original local Codex workspace path.

That path is useful provenance for the v0 import, but it is not portable across future environments.

Decision

00_READ_FIRST.md remains the repo-local recovery capsule.

The local Codex workspace path is historical import context, not portable canon.

The portable canonical project root is the checked-out GitHub repository root after clone or pull.

Runtime was not changed.

Rationale

Public recovery guidance should help future agents work from a fresh checkout without assuming the original Windows path exists.

Consequences

Future agents should treat the repository root after clone or pull as the working root.

Local workspace paths may remain only when clearly labeled as historical or task-local context.

Not decided

This does not authorize runtime changes, launch-path changes, packaging, dependencies, build tooling, or deployment.

---

D-v3-021 - Public review positioning accepted

Status: ACCEPTED
Date: 2026-07-05

Context

T9A found no technical blockers for external technical review, but the README did not yet show the repository's main public differentiator.

The project is both a small educational physics sandbox and a reproducible, governed multi-agent LLM development case study.

Decision

README now presents the project as an educational Newtonian N-body sandbox and a gated multi-agent LLM workflow case study.

Baseline metrics are visible in README.

The reviewer route links to recovery, source, manifest, decision, architecture, acceptance, and physics contract documents.

Runtime was not changed.

Rationale

External reviewers should understand within 60 seconds that the repository is reviewable through observed baseline verification and governance, not only through a browser demo.

Consequences

The public entrypoint now exposes baseline verification, human-in-the-loop approval, single-writer git discipline, commit packet, approval gate, and receipt concepts.

Not decided

At D-v3-021, this did not configure GitHub Pages, add screenshots, create tags, add Actions, add features, change runtime behavior, or add dependencies.

GitHub Pages was later accepted by D-v3-026.

---

D-v3-022 - Public display labels clarified

Status: ACCEPTED
Date: 2026-07-06

Context

The current v0 cockpit is preparing for a future public screenshot, but the displayed body labels Inner, Second, Third, Fourth, and Outer look placeholder-like in a public README image.

Decision

Runtime-visible body display labels were changed to neutral educational labels:

* Sun
* Inner A
* Inner B
* Middle
* Outer A
* Outer B

Physics parameters and baseline behavior were not changed.

Real planet names were intentionally not used to avoid ephemeris, NASA-data, date-accurate astronomy, or real-solar-system overclaim.

Rationale

The screenshot-facing labels should be readable and public-friendly without implying real solar-system data.

Consequences

The change is display-label-only. Body ids, body count, masses, positions, velocities, visual radii, colors, timestep, gravity, softening, integrator, and baseline tolerances remain unchanged.

Not decided

Screenshot assets remain deferred.

At D-v3-022, GitHub Pages, Actions, features, and additional visual polish remained not decided. GitHub Pages was later accepted by D-v3-026.

---

D-v3-023 - v3 scientific observability scope boundary accepted

Status: ACCEPTED
Date: 2026-07-06

Context

After public README positioning, the v0-review tag, and display-label clarification, the project considered whether v3 should be closed and future visual work moved to v4.

The accepted correction is that v3 should not be frozen, but should remain narrowly scoped.

Decision

v3 remains the canonical educational Newtonian N-body cockpit.

v3 remains open for invariant observability and reviewer-facing scientific overlays.

In-scope v3 candidates include:

* live energy / relative drift readout
* momentum readout
* angular momentum readout
* barycenter / center-of-mass marker
* later energy mini-graph if separately approved

Higher-risk observability candidates such as time reversal and integrator race require separate D-records and audits.

Presets, broad UI playground controls, aesthetic/fantasy modes, pseudo-GR, black holes, garlands, cinematic visual drama, and speculative effects are deferred to v4 by default.

Presets may only enter v3 through an explicit future D-record exception.

Rationale

v3's differentiator is not visual hype. It is reviewable physics: baseline, invariants, architecture boundaries, and observed validation.

Observability overlays make the accepted baseline visible in the browser and therefore strengthen v3 rather than dilute it.

Aesthetic/experimental features would blur the reference artifact and belong in v4.

Consequences

Screenshot remains deferred until the cockpit visually communicates the scientific differentiator.

At D-v3-023, GitHub Pages remained deferred until after observability planning or a separate deployment decision. GitHub Pages was later accepted by D-v3-026.

Next intended task is T10A read-only observability planning audit.

T10A must answer where invariant calculations live, whether a shared diagnostics module is needed, and who owns the drift reference snapshot.

Not decided

No live telemetry implementation is accepted yet.

No diagnostics module is accepted yet.

No barycenter marker is accepted yet.

No oscilloscope, time reversal, integrator race, presets, screenshot, Actions, or v4 repo/branch strategy is accepted yet.

GitHub Pages was later accepted by D-v3-026.

---

D-v3-024 - Live invariant telemetry accepted

Status: ACCEPTED
Date: 2026-07-07

Context

D-v3-023 kept v3 open for invariant observability and reviewer-facing scientific overlays.

T10A found that invariant logic lived mostly inside src/dev/baseline.js, while browser UI did not show live invariant telemetry.

Decision

A shared pure diagnostics module was added at src/simulation/diagnostics.js.

The headless baseline now uses shared diagnostics logic.

The browser cockpit now displays read-only invariant telemetry:

* total energy
* relative energy drift since reset/reference
* total momentum magnitude
* relative angular momentum drift since reset/reference

Diagnostics are derived read-only values and do not mutate simulation bodies.

UI displays formatted diagnostics but does not compute invariant formulas.

Renderer remains independent from diagnostics.

Rationale

The v3 cockpit should communicate the accepted scientific differentiator directly in the browser: live invariant behavior, not only moving bodies.

Shared diagnostics prevents baseline/browser drift and keeps invariant formulas out of UI and renderer code.

Consequences

state.diagnostics owns reference/current/comparison diagnostic snapshots separately from simulation bodies.

Browser reset refreshes the reference snapshot.

The browser composition path updates current/comparison telemetry after fixed simulation steps.

Not decided

At D-v3-024, screenshot, GitHub Pages, barycenter marker, oscilloscope, time reversal, integrator race, presets, and v4 work remained not decided.

Barycenter was later accepted by D-v3-025.

GitHub Pages was later accepted by D-v3-026.

Screenshot, oscilloscope, time reversal, integrator race, presets, and v4 work remain not decided.

---

D-v3-025 - Barycenter marker accepted

Status: ACCEPTED
Date: 2026-07-07

Context

D-v3-023 accepted barycenter / center-of-mass visualization as an in-scope v3 scientific observability candidate.

T10C-A found that barycenter should be calculated in shared diagnostics and rendered only as a read-only marker.

Decision

A minimal barycenter marker was accepted as v3 scientific observability.

Barycenter is computed in shared diagnostics.

Barycenter is included in the invariant snapshot.

Renderer draws a read-only marker from diagnostics state.

Renderer does not compute barycenter.

UI does not compute barycenter.

Simulation bodies and physics state are not mutated.

The marker visualizes center-of-mass / conservation behavior.

The marker is not a real astronomical body and not an ephemeris object.

Rationale

In an isolated Newtonian system, center-of-mass behavior is a scientific diagnostic for conservation behavior.

The marker makes this behavior visible without adding a new preset, control surface, or visual-drama feature.

Consequences

The marker remains modest and diagnostic-only.

Camera projection remains render-only.

state.diagnostics.current.barycenter is the runtime source for marker drawing.

Not decided

Screenshot, oscilloscope, time reversal, integrator race, presets, broad controls, and v4 work remain not decided.

---

D-v3-026 - GitHub Pages public preview accepted

Status: ACCEPTED
Date: 2026-07-07

Context

After T10B live invariant telemetry and T10C barycenter marker, the browser cockpit became useful as a live public review artifact.

T11A found the repository structurally ready for GitHub Pages: root index.html exists, paths are relative, JavaScript imports are case-clean, and no build step is required.

Decision

GitHub Pages public preview is accepted.

The accepted Pages source configuration is branch main, folder / root.

The live URL is:

```text
https://sergey-morev.github.io/space-model-lab-v3/
```

The accepted deployed commit at the time of verification is:

```text
843ca0143b3fe644445f466297ea9871d1b36866
```

Pages deployment was confirmed successful.

The PI manually confirmed the live URL opens on phone.

The live cockpit includes T10B live invariant telemetry and T10C barycenter marker.

Rationale

A live interactive cockpit is a stronger public proof than a static screenshot.

Pages makes the accepted observable cockpit directly reviewable while preserving the local baseline as the verification authority.

Consequences

GitHub Pages is now the accepted public preview path.

Pages does not replace local baseline validation.

Screenshot remains deferred and optional.

Annotated tag remains the next step and is not created by this docs commit.

Not decided

No screenshot asset, Open Graph preview, GitHub Actions, new feature, new preset, v4 strategy, or Pages automation workflow is accepted by this decision.

---

D-v3-027 - Observable-layer verification harness accepted

Status: ACCEPTED
Date: 2026-07-07

Context

After v0.2 Observable Cockpit was tagged, the accepted observable layer needed a small regression net that does not expand the product surface.

The accepted observable layer includes T10B live invariant telemetry and T10C barycenter marker behavior.

Decision

A dependency-free headless observable-check runner is accepted:

```text
node src/dev/observable-check.js
```

The runner verifies accepted barycenter behavior.

The runner verifies invariant telemetry field rendering at module/fake-DOM level.

It does not replace real browser QA.

It does not replace node src/dev/baseline.js.

It adds no dependencies, framework, Actions, screenshots, assets, package script, or public feature.

It does not change physics, renderer, simulation behavior, UI implementation, Pages, or tags.

The v0.2-observable-cockpit tag remains unchanged.

Rationale

The observable cockpit now has accepted scientific display behavior. A small headless runner catches accidental regressions in barycenter diagnostics and telemetry field rendering before visual QA.

Consequences

The runner is a development verification artifact, not a runtime feature.

The runner must remain dependency-free and must not import renderer, main, canvas, browser tooling, or server modules.

Not decided

No screenshot, oscilloscope, time reversal, integrator race, new preset, GitHub Action, package script, or v4 work is accepted by this decision.

---

D-v3-028 - Professional cockpit presentation scope accepted

Status: ACCEPTED
Date: 2026-10-04

Context

The PI requested and authorized a black professional workspace inspired by desktop creative tools, while preserving the accepted educational Newtonian system and its scientific observability. Publication remains subject to the commit approval gate.

Decision

This is a narrow presentation exception to D-v3-023: the existing controls and diagnostics may be reorganized for readability without expanding the product surface.

The interface uses a compact command bar, a full workspace viewport, a structured read-only inspector, and a simulation status bar.

Invariant telemetry stays visible in the first inspector section. Selected-body values and simulation information have separate sections. The model remains explicitly labeled as normalized educational units, not real ephemeris data.

The inspector updates existing value nodes rather than replacing its contents every frame, preserving focus, disclosures, and scroll position.

The velocity label uses normalized units per simulation time: the integrator multiplies velocity by the fixed timestep. This corrects the previous units-per-step display label without changing numeric values.

The renderer background uses neutral black tones. Duplicate canvas title/status text moves into the workspace chrome; bodies, projection, selection, trails, and barycenter drawing are preserved.

The headless observable check is adapted to the structured inspector and extended to verify displayed values, selection updates, missing/non-finite fallbacks, callback routing, and display-only state boundaries.

Consequences

Physics, simulation, diagnostics, preset values, camera semantics, and the fixed-step main loop remain unchanged. No dependency, framework, build step, asset, deployment setting, or tag change is introduced.

Real browser verification and PI review are required before publication. The existing milestone tags remain frozen.

Not decided

No new preset, physics editor, broad controls, docking system, 3D simulation, cinematic mode, screenshot asset, graph, or v4 feature is authorized by this interface refinement.

---

D-v3-029 — Single hierarchical Star–Planet–Moon demonstrator scope accepted

Status: ACCEPTED
Date: 2026-10-04

Context

The owner approved the narrow scientific exception to D-v3-023 in WO-SML-2026-10-04-05 after the untuned feasibility probe passed.

Decision

Exactly one additional fixed scenario, normalized-star-planet-moon, is authorized. The original six-body baseline remains the default, with unchanged initial state and baseline runner. The pairwise softened Newtonian kernel, Velocity Verlet / Kick–Drift–Kick, G=1, dt=0.001 and softening=0.001 remain unchanged.

Planet references Star and Moon references Planet for read-only distance/speed observations. referenceBodyId never affects forces or evolution. A scenario switch or Reset pauses, creates fresh current-scenario bodies, clears selection and presentation trails, refits the camera and resets diagnostics while preserving fixed speed 1–4.

Rationale

A fixed hierarchy demonstrates nested relative motion, recoil and perturbations on the existing kernel. The frozen seed and every-step 50000-step checks make the finite-horizon claim reproducible.

Consequences

src/dev/hierarchy-check.js verifies the frozen seed, invariants, hierarchy bounds, prograde winding counts, repeatability and an isolated softened-pair analytic anchor. Scope is accepted; feature acceptance and publication remain subject to exact-SHA validation, independent audit and the merge gate.

Not decided

No long-term stability claim, preset library, editor, real ephemerides, 3D, GR, collision expansion, dependency, framework or renderer/camera redesign is authorized.

---

D-v3-030 - Bounded mobile polish and public preview packaging scope accepted

Status: ACCEPTED
Date: 2026-10-21

Context

The owner authorized the remaining label/mobile/readability and screenshot/OG backlog directly in the executor session after the accepted Star–Planet–Moon merge.

Decision

Render labels may use bounded screen-space placement to avoid clipping and label/body overlap, with modest leader lines. Mobile layout prioritizes the viewport and all four invariant values in the initial screen, readable values and 44px primary control targets. Canvas resize refits the existing camera without changing world state. The selector only synchronizes its value when needed.

A real browser screenshot at assets/cockpit-preview.png is authorized for the README and Open Graph / large-image card metadata. It is presentation evidence, not a physics oracle. No external asset dependency, tracking or build tooling is added.

Consequences

Physics, simulation, diagnostics, presets, fixed timestep, tolerances, camera projection and baseline runners remain unchanged. Browser validation must verify label bounds/intersections, reset/switch/zoom/resize behavior, responsive overflow, touch targets and telemetry visibility, alongside all three headless checks. Scope is accepted; merge/publication remains subject to review of the exact candidate.

Not decided

No new scientific scenario, force law, integrator, framework, camera mode, editor or v4 expansion is authorized.

---

D-v3-031 - Baseline physical-law checks scope accepted

Status: ACCEPTED
Date: 2026-12-22

Context

Nine deliberate physics faults were injected into a scratch copy. The invariant-only baseline still reported PASS for six: frozen bodies, no gravity, repulsive gravity, a 1/r force, doubled G and no orbiter-orbiter forces. hierarchy-check.js failed all nine. The baseline lines "gravity implementation active" and "integrator implementation active" called functions that always returned true.

Decision

The owner authorized closing this gap in the baseline. The two constant checks and their stub exports are removed. The baseline now also checks pairwise softened accelerations against hand-derived fixtures (error <= 1e-12) and each orbiter's swept angle against Kepler's rate (relative error <= 1e-3).

Consequences

With these checks the baseline fails all nine injected faults. The force law, integrator, presets, timestep, softening, existing tolerances and accepted baseline metrics are unchanged. No dependency or runtime feature is added. Scope is accepted; merge remains subject to review.

Not decided

The fault-injection script is not part of the repository.

---

D-v3-032 - Refresh-rate-independent simulation rate accepted

Status: ACCEPTED
Date: 2026-12-22

Context

The main loop ran a fixed number of steps per animation frame, so the same scenario ran about twice as fast on a 120 Hz display as on a 60 Hz display. Individual steps were still correct.

Decision

src/simulation/clock.js converts frame timestamps into whole 60 Hz ticks. Speed 1-4 now means fixed steps per tick, which preserves the previous rate on a 60 Hz display. At most 100 ms is caught up after a stall; paused and hidden time is not replayed.

Consequences

Browser time decides only how many ticks run and never becomes a physics dt. Force law, integrator, dt, presets and tolerances are unchanged. Displays slower than 10 frames per second run slower than real time because of the catch-up cap. observable-check.js covers refresh rates from 30 to 240 Hz, jitter, stalls and pause.

Not decided

No render interpolation is added, so motion updates at 60 Hz on faster displays.

---

D-v3-033 - Fault-injection check of the physics verifiers accepted

Status: ACCEPTED
Date: 2026-12-22

Context

D-v3-031 found the baseline gap with a fault-injection script that was not part of the repository, so reviewers could not repeat the experiment.

Decision

src/dev/mutation-check.js is added. It copies src/ to temporary directories, injects nine known physics faults and requires both baseline.js and hierarchy-check.js to report a failed gate for each. An unmodified control copy must pass. Crashes, timeouts and stale source anchors fail the run instead of counting as detections.

Consequences

Changing the mutated lines in gravity.js or integrator.js requires updating the matching fault. The script never writes to the working tree and adds no dependency or runtime feature. This supersedes the "Not decided" note in D-v3-031.

Not decided

Detecting these nine faults does not prove that every possible fault is detected.

---

D-v3-034 - Agent attribution disabled in commits and pull requests

Status: ACCEPTED
Date: 2026-12-22

Decision

.claude/settings.json turns off automatic agent attribution and session links in commits and pull requests. Private session links do not belong in public repository metadata.

Consequences

Existing public history is not rewritten. The file does not affect the application, physics or checks. It covers agent sessions that read project settings; other tools need their own configuration.

---

D-v3-035 - Experimental sandbox page kept outside the accepted cockpit

Status: ACCEPTED
Date: 2026-12-22

Context

D-v3-023 defers presets and playground controls to v4 unless a decision record makes an exception. The sandbox page was drafted on a separate branch and reached main through PR #6 together with other work, before this record existed. The owner then chose to keep it.

Decision

sandbox/ stays in main as an experimental page. It is an exception to D-v3-023 for that directory only. Inside it, scenes, placing and throwing bodies, twin runs and start links are allowed without a separate decision record.

Boundaries

* The sandbox may import from src/. Nothing in src/, index.html or styles.css may import or depend on the sandbox.
* It uses the accepted force law, integrator, time step and softening unchanged. Collisions remain excluded by D-v3-007.
* It is not acceptance evidence. The cockpit still has exactly two scenarios, and the accepted checks do not cover the sandbox. sandbox/check.js covers its scenes and link parsing only.
* Moving an idea into the cockpit needs its own branch, decision record and check.

Consequences

The page is publicly reachable on GitHub Pages. Removing the directory does not affect the cockpit.

---

D-v3-036 - Checks run automatically on GitHub

Status: ACCEPTED
Date: 2026-12-22

Context

The checks were run by hand, so a forgotten run could let a broken change reach the public page.

Decision

.github/workflows/checks.yml runs the four src/dev checks and sandbox/check.js on every pull request and on every push to main. It has read-only access, uses no secrets and installs no project dependencies. Third-party actions are pinned to exact commits.

Consequences

A failed check is visible on the pull request. It does not block merging unless the owner makes it a required check in the repository settings. The workflow does not deploy anything and does not cover browser layout or gestures.

---

D-v3-037 - One page with scene tabs and draggable bodies

Status: ACCEPTED
Date: 2026-12-22

Context

After D-v3-035 there were two pages with different scenes and controls. The owner found it unclear where to look and asked for a single page with tabs and for bodies that can be dragged to a new place.

Decision

The main page is the only page. Scenes are tabs, defined in src/simulation/scenes.js. Bodies can be dragged, added, thrown and deleted through the pure functions in src/simulation/edit.js. The separate sandbox page is removed; sandbox/index.html only redirects old links, including shared starts.

This supersedes D-v3-035 and the two-scenario limit of D-v3-029, and lifts the D-v3-023 deferral for scenes and body editing. The aesthetic, relativistic and speculative parts of D-v3-023 stay deferred, and collisions stay excluded by D-v3-007.

Boundaries

* Force law, integrator, time step, softening and both accepted presets are unchanged. The accepted checks still cover exactly those two presets.
* An edit replaces the body list and starts a new experiment: time, trails and the drift reference restart. Renderer and controls still never change bodies.
* A dragged or tapped light body gets a circular two-body orbit around the strongest puller. This is a convenience for play, not a stability claim.
* Added scenes and edited systems are not accepted scientific evidence. A warning appears when relative energy drift exceeds the accepted tolerance. A small drift does not prove accurate positions.

Consequences

Scenes start running, and speed is 1-30 fixed steps per tick with a default of 10. src/dev/scene-check.js replaces sandbox/check.js in the automatic run.

---

D-v3-038 - Space objects, star lives and map navigation

Status: ACCEPTED
Date: 2026-12-22

Context

The owner asked for real kinds of objects with sliders for mass, size, temperature and age, a short reference, a time-lapse of a star's life, and a map that can be moved to keep up with bodies.

Decision

src/objects/ describes planets, stars and stellar remnants with textbook approximations. Gravity uses only their mass, where one mass unit is one solar mass. src/render/glyphs.js draws them and src/ui/object-panel.js shows sliders and facts.

Boundaries

* Force law, integrator, time step, softening and both accepted presets are unchanged. Everything stays Newtonian: no horizon, lensing, magnetic force, gas dynamics or collisions.
* Changing an object keeps positions, velocities and time. Only the drift reference restarts, because energy is not conserved while a mass is changed by hand. This refines D-v3-037, where every edit restarts the experiment.
* A star's life runs on its own clock, unrelated to orbital time. Lost mass leaves the system at once.
* Stages and thresholds are simplified: 8 solar masses for a supernova, 20 for a black hole. Quasar masses are scaled down. Drawn sizes are compressed and symbolic.
* Bodies without an object are shown as the kind that fits their mass. This is a guess for display.

Consequences

Dragging empty space always moves the map without stopping the world, except while a new body is being placed. Added bodies are placed one at a time. src/dev/object-check.js joins the automatic run.

---

D-v3-039 - Documents reconciled with the repository

Status: ACCEPTED
Date: 2026-12-22

Context

The owner asked for a review after finding a personal local path in the public documents. The recovery capsule still described the July milestone, the file tree was repeated in three documents and incomplete in each, and the manifest referred to import files that are not in the repository.

Decision

* The local workspace path is removed from all documents. This supersedes the permission in D-v3-020 to keep it as history.
* The repository is the only source set. The SML-V3-CANONICAL marker from D-v3-002 no longer selects active files.
* MANIFEST.md, section 7, is the only file list.
* 00_READ_FIRST.md is short and points to details instead of repeating them. When sources disagree, a newer decision wins over an older document.
* The scaffold prompt is completed and kept only for history. The two prompts that were planned but never written are dropped.
* assets/cockpit-preview.png shows the current page. Its name stays, because published previews link to it.

Consequences

Older entries in this log and milestone sections in docs/ keep their original wording as a record of their date. Runtime is unchanged.

---

D-v3-040 - Phone layout puts sliders next to the map

Status: ACCEPTED
Date: 2026-12-22

Context

On a phone the controls took almost half of the screen, and the object sliders were below it, so their effect on the map could not be seen.

Decision

On narrow screens tabs and tools are single rows that scroll sideways, and the object sliders sit right under the map. On a phone held sideways the header and status bar are hidden and the panel stays beside the map. Only styles change.

Consequences

This supersedes the part of D-v3-030 that keeps four invariant values on the first phone screen: they are now below the sliders. The accuracy warning stays on the map. On the smallest phones the last slider may need a short scroll.

---

D-v3-041 - Real systems and scene groups

Status: ACCEPTED
Date: 2026-12-22

Context

The owner asked for ready-made scenes with the new objects and for real, published systems, without crowding the page.

Decision

Scenes are split into two groups, Playground and Real systems, and only one group is shown at a time. A supernova scene joins the playground. Nine real systems are built in src/simulation/real-systems.js from published masses, periods and eccentricities, each with a short text and a link to its source.

Boundaries

* Force law, integrator, time step, softening and both accepted presets are unchanged.
* Orbit sizes are not entered by hand. They follow from Kepler's third law, and scene-check compares them with the published sizes where a source was found.
* Orbits are drawn flat, and positions do not match any date. This is not an ephemeris.
* Colors and sizes come from the object catalogue, not from measurements of these stars.
* No relativity: the neutron stars and black holes here never spiral in. The distance between the two black holes is our choice.
* TIC 290061484 is drawn with circular orbits because its published eccentricities were not checked.

Consequences

Real systems show real time instead of simulation time in the status bar. A life that is played is no longer an edit, so Restart brings the star back.

---

D-v3-042 - Age for everything that ages

Status: ACCEPTED
Date: 2026-12-22

Context

The owner noticed that a star's mass hardly changed with age, and asked for an age slider on every object that can have one, with scales that suit each object.

Decision

* Planets, brown dwarfs, white dwarfs and neutron stars get an age slider with their own range of years. They cool with age; giant planets and brown dwarfs also shrink. The relations are in src/objects/aging.js.
* Stars lose mass: light ones as giants, heavy ones through winds all their life. The mass slider shows the mass now, and the text adds the mass at birth.
* What a star leaves behind keeps aging until the end of the slider.
* Every slider shows both ends of its scale.

Boundaries

* These are rounded textbook relations, for trends only. Mass loss of heavy stars is uncertain by about half in published models.
* For planets, stored temperature is what starlight alone gives; it is set by hand, not computed from the nearest star in the scene.
* Black holes and quasars have no age slider: nothing visible would change.
* Links made before this change still open.
* Force law, integrator, time step, softening and both accepted presets are unchanged.

---

D-v3-043 - Black hole merger with gravitational waves

Status: ACCEPTED
Date: 2026-12-22

Context

The owner approved a separate mode in which two black holes approach, merge and lose mass, and asked for the field guide to grow along with the page.

Decision

* One scene, Black hole merger, adds energy loss to gravitational waves on top of Newton's gravity. The rate for a circular orbit is the one derived by Peters in 1964. The code is in src/simulation/waves.js, outside src/physics.
* Two holes join at 2.5 G M / c^2. The distance was chosen so that GW150914 ends near its measured 250 Hz. Mass lost follows the exact limit for a tiny partner and 4.8% for equal holes without spin.
* src/dev/waves-check.js joins the automatic run. It compares the scene with Peters' formula and with the published GW150914: time from 35 Hz to the merger, final tone and final mass.
* The field guide gains entries on gravitational waves and telescopes, with links to sources.

Boundaries

* Every other scene stays purely Newtonian. The force law, integrator, time step, softening and both accepted presets are unchanged.
* Only black holes send out waves and merge. Spin, recoil, and the extra loss on uneven orbits are left out. The last orbits need Einstein's full theory.
* The ringing after the merger uses the tone and damping of a hole spinning at about 0.7 of the limit.
* Ripples and the flash are drawings. Real waves are invisible and would not fit on the map.
* The twin is switched off in this scene, and shared links keep the waves.

---

D-v3-044 - Objects side by side, pictures and self-repair

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for one tab with every object to tap, study and share as a picture, and for the three ways a star can end. After an update the page also failed for a while on the owner's laptop.

Decision

* A new group, Objects. All objects shows every kind; Three endings plays the lives of stars born with 1, 12 and 40 Suns side by side. Nothing moves or attracts in these scenes.
* Save picture makes a 1080 by 1920 image of any scene, with the page address. Phones open the share sheet, computers download the file.
* Star readouts name the remnant the star will leave.
* If the page fails to start, it fetches every file anew and reloads, twice at most, then shows a message. The likely cause of the failure is a browser mixing cached files of two releases. This was reproduced in a test, not observed on the laptop.

Boundaries

* Sizes on these tabs are symbolic. The borders between endings, 8 and 20 Suns, are simplified.
* The repair works from this release on: an older cached page does not contain it.

---

D-v3-045 - Events: torn bodies, discs, neutron star mergers, sound; center of the Galaxy

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for objects pulled into a black hole, a disc that heats up, discs of neutron stars, mergers of other objects, the sound of a merger, and stars around the center of the Galaxy.

Decision

* A new group, Events, holds the supernova and every scene that adds something to Newton's gravity.
* Torn apart: a body closer than a set distance to a black hole or neutron star is removed. Half of its mass goes to the eater, half is lost. A neutron star above 2.2 Suns becomes a black hole.
* Neutron star disc: a star feeds a lasting disc.
* Neutron star merger and Hole and neutron star use the wave loss of D-v3-043, with contact when the surfaces touch. Total masses follow GW170817 and GW200115.
* Sound plays the frequency of the waves; it starts only after a tap. The black hole merger is raised four times to be heard on small speakers.
* Center of the Galaxy joins Real systems: S2, S38 and S55 around 4.3 million Suns, compared in scene-check with the published period and size of S2.
* src/dev/tides-check.js joins the automatic run.

Boundaries

* Gas is a drawing: weightless points with friction, not a fluid. Distances for tearing are chosen for the picture, not computed from sizes.
* In the disc scene the drawn gas does not change the masses.
* How GW170817's mass was shared, its remnant and the 2.2 Sun limit are uncertain. 1.46 and 1.27 Suns is one split that fits the published ranges.
* Relativistic precession and light effects near the center of the Galaxy are left out. Orbits are drawn flat, not as seen from Earth.
* src/physics, the time step, softening and both accepted presets are unchanged.

---

D-v3-046 - Real masses for giants, a slower clock around them, age for every object

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked why quasars stopped at 200 Suns while real ones have millions and billions, and wanted them in the sandbox. The owner also asked that every slider change the drawing and that quasars get an age. The old limit existed because bodies near a real giant move too fast for the fixed step.

Decision

* Black holes go from 3 to 100,000 Suns, giant black holes from 100,000 to 50 billion, quasars from 1 million to 50 billion. Giant black hole joins the list of objects to add.
* Masses stay real; the clock slows down. Above 50 Suns, or above the heaviest body of the scene, the step is multiplied by (mass / limit)^-0.465. For gravity alone this does not change paths. A heavier giant still looks somewhat faster. The time readout tells how much the clock is slowed.
* The step is constant during an experiment and changes only when a mass is changed. The configured step of 0.001 and src/physics are unchanged.
* A giant added by a tap stays put and everything lighter starts to circle it. Bodies closer than 0.3 units to a giant are torn apart, as in D-v3-045.
* A quasar grows 2.7 times every 45 million years, shines for 100 million years, then fades to a quiet giant black hole. Its disc has a temperature that follows from mass and light.
* Black holes have an age: their disc fades.
* Drawn sizes of planets, stars and black holes differ more. Neutron stars change color with temperature. object-check requires every slider to change the drawing.

Boundaries

* Only the mass of neutron stars has no visible effect of its own, because their size hardly depends on it.
* The time a black hole's disc takes to fade is made up. The colors of quasar discs are exaggerated.
* A quasar is modelled with one feeding episode at the greatest steady rate. Real ones flicker.
* Gravity near giants is Newtonian. In scenes with real distances the horizon of a giant may be larger than the scene.
* Old links with a quasar open with at least 1 million Suns.

---

D-v3-047 - Nebulae that grow with the years

Status: ACCEPTED
Date: 2026-12-23

Context

The owner approved nebulae as a background with a short story, starting with the Crab and the Ring.

Decision

* A new group, Nebulae. One unit is one light-year. The cloud grows while the clock runs, with a timeline, a Today button and a line of history for each period.
* Crab: 11 light-years long in 2026. Its size grows as years^1.097, because threads traced back at today's speed meet in about 1140 and not in 1054. The resulting speed of the edge, about 1,900 km/s, is compared with published speeds in scene-check.
* Ring: 30 km/s along the long axis for 6,000 years, which gives 1.2 light-years.
* The dead star in the middle has the age of its cloud. One slider moves both. White dwarfs can now be as young as 100 years.
* The pictures are painted by code. No photographs are used.
* The field guide gains entries on nebulae with sources.

Boundaries

* Gravity plays no part in these scenes, so bodies cannot be added or moved there, and no link can be copied.
* The threads are invented; only size, speed, shape and dates follow published values. Published sizes and distances differ by tens of percent, and ages of the Ring from about 5,000 to 8,000 years.
* The future after 2026 continues today's growth. How fast the clouds dim is made up.
* The mass of the Ring's core is a typical one. The temperature of such a young core is held at the end of the slider, 150,000 K.

---

D-v3-048 - Starlight warms planets; the habitable zone

Status: ACCEPTED
Date: 2026-12-23

Context

The temperature of a planet was set by hand and ignored the stars next to it. The owner approved a habitable zone.

Decision

* Where stars shine, the temperature of a planet follows from their brightness and distance, all stars added up. It changes while the planet moves or is dragged. Its slider is locked there. This replaces the boundary in D-v3-042 that the temperature is set by hand.
* A Habitable zone button draws the belt where water could be liquid, with the limits of Kopparapu et al. 2013 (runaway and maximum greenhouse). Several stars share one zone, each weighted by its color.
* New scene Sun and planets: Mercury, Venus, Earth and Mars. The zone is on there, in Kepler-16 and in TRAPPIST-1.
* The stars of Kepler-16 and TRAPPIST-1 were too far along in their lives and so too bright. They are now young for their kind, as stars this light must be.
* scene-check compares the zone of the Sun, Earth, six planets of TRAPPIST-1 and Kepler-16 b with published values.
* The field guide gains three entries with sources.

Boundaries

* Light changes only temperature and color, never masses or motion. Physics files, configured step and accepted presets are unchanged.
* Every planet sends back 30% of the light. Rocky ones have air like Earth's, so the thick air of Venus and the thin air of Mars are not reproduced. Temperatures follow the light at once, without seasons or delay.
* The limits are published for stars of 2,600 to 7,200 K; others use the nearest end. Neutron stars and quasars heat planets but have no zone.
* In the playground one unit counts as the distance from Earth to the Sun, for light only.
* The age used for Kepler-16 is an assumption. An exploding star gives a billion Suns of light, a round figure.
* Old links open, but planets in them take the temperature their stars give.

---

D-v3-049 - The same rules in every scene; tabs ordered by scale

Status: ACCEPTED
Date: 2026-12-23

Context

The owner saw that a new black hole in the playground seemed to have no disc, and that changes made for one tab did not reach the others. The owner asked for a rule that a change which can apply everywhere does, for a review of all tabs, and for tabs in order.

What the review found

* The disc of a black hole was drawn, but the selection circle and the center-of-mass mark covered it.
* Bodies were torn apart only in two event scenes and near giants. Compact bodies merged only in the merger scenes and passed through each other elsewhere.
* Bodies of the playground had a mass and a color only, so they did not look or behave like stars and planets until a slider was moved.
* Cygnus X-1 was described as feeding a black hole, but showed no gas.
* In the center of the Galaxy stars jumped over the edge where they should be torn apart.

Decision

* Rule: a change that can apply to every scene applies to every scene. The shared rules are in src/simulation/rules.js. A scene is left out only with a reason written there. src/dev/parity-check.js tries every rule in every scene and joins the automatic run.
* Every body is a catalogue object in every scene, with the same drawing and sliders. The color it came with is kept for its trail.
* Near black holes and neutron stars bodies are torn apart in every scene where they move, and compact bodies merge when they touch. The merger scenes keep their own rule, objects side by side and nebulae have no motion.
* Cygnus X-1 has a gas stream and a disc. Black holes are drawn a little larger, and marks and labels stay outside of their discs.
* Groups in order of scale: Playground, Objects, Planets, Stars, Events, Galaxy center, Nebulae. Real systems is split into Planets, Stars and Galaxy center. On phones the groups and their scenes are two rows.

Boundaries

* This replaces the statement in D-v3-045 that only event scenes add these effects.
* The accepted presets are unchanged as data and move bit for bit as before, which parity-check confirms. Their bodies are now drawn as a star and planets instead of colored dots.
* The distances of tearing and merging are chosen for the picture. Merging outside the merger scenes is sudden, without the slow approach.
* With a twin running nothing is torn or merged, because the twin compares runs body by body.
* Addresses of shared links do not change.

---

D-v3-050 - Comets with tails that follow starlight

Status: ACCEPTED
Date: 2026-12-23

Context

The owner chose comets as the next step, with 67P/Churyumov-Gerasimenko and 3I/ATLAS.

Decision

* A comet is a catalogue object like any other: it can be added in every scene where bodies move, has sliders, a card in the field guide and a place among all objects.
* Starlight sets its temperature, as for planets, with a surface as dark as coal. Temperature decides how much ice turns into gas, and so the length of the tails. Gas points straight away from the light, dust lags behind the motion.
* The scene Comets shows 67P on its ellipse and 3I/ATLAS on its open path. Scene-check compares the size and period of the orbit, the closest distances and the speed far from the Sun with the published values.

Boundaries

* Gravity stays Newtonian. The push of escaping gas and the loss of mass are left out.
* The length of the tails is drawn, not to scale. The mass of 3I/ATLAS is a guess from its size and the density of 67P.
* Orbits are drawn flat and positions do not match any date.

---

D-v3-051 - The Solar System and its bodies as objects

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for our own Solar System, for its bodies in Add body on every tab where they fit, and for a record of all sources.

Decision

* Fourteen known bodies join the catalogue: the Sun, eight planets, the Moon, Ceres, Pluto, Halley's comet and 67P. They are ordinary objects with sliders that also keep their name, color and story, on the map and in shared links.
* The scene Solar System shows the planets, Ceres, Pluto and Halley's comet on orbits of published size and shape. Scene-check compares sizes and periods with the published ones. The gallery Sun and planets shows all fourteen side by side.
* docs/SOURCES.md lists where numbers and claims come from, how each was checked, and which values are our own choices. A new number with a source adds its row there.

Boundaries

* The Moon has no orbit of its own in a scene: at these scales it is too close to Earth for the softened force.
* Orbits are drawn flat, bodies far too big, and positions do not match any date.

---

D-v3-052 - Galaxies as a world of their own

Status: ACCEPTED
Date: 2026-12-23

Context

The owner chose galaxies as the next direction, in a place of their own, because planets make no sense at that scale.

Decision

* The last group of tabs holds galaxies. One unit is 50,000 light-years. The list of Add body offers only galaxies there, and no galaxies elsewhere. The rule and its reason are in rules.js.
* The method is that of Toomre and Toomre (1972): each galaxy is a heavy center under the usual force and integrator, and its stars are weightless points that feel all centers but not each other.
* Overlapping galaxies slow each other down, and two that are close and bound become one. The energy taken away is counted, so the accuracy readout stays meaningful.
* galaxies-check.js tests that a lone galaxy keeps its shape, that a disc turning along with a flyby loses more stars than one turning against it, that energy and momentum add up, and that mergers follow a first pass.

Boundaries

* The physics files, the time step and the tolerances are unchanged. Galaxies use the slower clock of D-v3-046.
* No gas, no dark matter halo, no tilt: everything is flat. The strength of the slowing, the moment of merging, the paths and some masses are our choices and are marked so.
* Head-on rings such as the Cartwheel and clusters of galaxies are not included.

---

D-v3-053 - Clusters of galaxies and invisible mass

Status: ACCEPTED
Date: 2026-12-23

Context

The owner chose clusters of galaxies as the next step. A cluster cannot be held together by the galaxies one can see, so dark matter has to be part of the model.

Decision

* The last group of tabs holds clusters. One unit is a million light-years. Scenes: the Coma cluster, the same galaxies without dark matter, the Bullet Cluster, and an empty map.
* Invisible mass is an object like any other: it can be added, dragged, thrown, changed with sliders, deleted and shared by link. It fits only on maps of clusters.
* It is spread out, so its pull follows a Plummer sphere in clusters.js. Galaxies pull each other with the unchanged integrator; the softening length passed to it on these maps is the size of a galaxy, 50,000 light-years. The two forces take turns within a step. The accuracy readout counts the energy of both.
* Hot gas is one cloud for each invisible mass. Gas is braked by gas, invisible mass and galaxies are not. Small galaxies are weightless points.
* clusters-check.js compares the mass and the speeds of Coma with published values, and tests that the cluster holds for five billion years, that it flies apart without invisible mass, and that the gas of the Bullet Cluster falls behind.

Boundaries

* The physics files, the time step and the tolerances are unchanged. rules.js names the reasons why galaxies in clusters neither merge nor show their stars.
* The mass of Coma is a published input and its core is chosen to match the published speeds, so neither is independent evidence. What the model shows by itself is that the cluster holds with this mass and flies apart without it.
* The strength of the braking and the places of single galaxies are our choices. The small cluster of the Bullet moves faster here than the published 2,600 km/s.
* Flat, without the growth of space, and invisible masses never merge. Dark matter does not age, so it has no age slider.
* A shared link keeps all bodies, but gas and small galaxies start anew around the invisible mass.

---

D-v3-054 - A crowd of stars around the giant black hole

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for a crowd of different stars around the black hole in the Galaxy center tab. One scene with three stars existed.

Decision

* A second scene in that tab holds sixteen named stars: thirteen young blue ones and three old red ones. The sizes and shapes of their orbits are those of Gillessen et al. 2017. Stars whose numbers could not be confirmed were left out.
* Around them move 320 weightless points for faint old stars. They get denser toward the hole as published, feel giants only, and are swallowed when they come too close (crowd.js).
* The periods are not typed in. They follow from the mass of the hole, and crowd-check.js compares all sixteen with the published ones: within 2%.
* The clock of this scene runs slower, so that S14 passes the hole in small enough steps.
* On maps with many bodies only a few are named, also after opening a shared link.
* S38 in the older scene was a blue star. It is an old red one, and is now drawn so.

Boundaries

* The physics files, the time step and the tolerances are unchanged.
* Orbits lie flat although the real ones are tilted in all directions. Starting places, directions around the hole, the number of points and most masses are invented; the masses of young stars stay within the published range.
* Einstein's corrections are left out, although for S2 they have been measured.
* A shared link keeps all bodies, but the faint stars start anew.

---

D-v3-055 - Light bent by a black hole

Status: ACCEPTED
Date: 2026-12-23

Context

The owner chose bent light from the list of ideas: stars behind a black hole should stretch into arcs.

Decision

* A new tab, Bent light, holds three scenes: a black hole before a galaxy, the lone black hole OGLE-2011-BLG-0462 before a star, and two black holes before a galaxy.
* The picture behind is painted once. Every point of the map then asks which point of that picture it shows, by the lens equation for weak bending (lens.js, sky.js). Arcs, double pictures and rings are results of it, not drawings.
* The size of the ring follows from the masses and two distances. For the lone black hole these and its speed are published, and its passage takes 283 days against the published 270.
* On all other maps with moving bodies the stars of the backdrop bend around black holes. Exceptions and their reasons are in rules.js.
* lens-check.js compares the bending at the edge of the Sun, the places of pictures and the brightness with independent sums.

Boundaries

* The physics files, the time step and the tolerances are unchanged. Light does not act on bodies.
* Weak bending only: no shadow of the hole, no light circling it. Space between us and the far sky is treated as flat.
* All bodies of a lens map are at one distance, so they are not bent themselves.
* On the other maps the ring is tied to the drawn size of the hole and is far too large. This is a drawing, not a measurement.
* The two pairs of a hole and a galaxy are invented. How closely the lone hole passes the star, and the size of the star, are choices.

---

D-v3-056 - Slow speeds and separate sliders

Status: ACCEPTED
Date: 2026-12-23

Context

The owner could not catch the inner planets even at speed 1, and asked for a switch in every tab that lets the sliders of an object move one by one.

Decision

* Speeds from 10 up are as before. Below 10 each notch is almost twice as slow as the one before, and speed 1 makes one step in 20 ticks. The time step never changes; fewer steps are made.
* A button, Linked, stands beside every object. While it is on, sliders move together as before. When it is off, each slider moves alone, and what was set by hand wins over physics (field "own" of an object).
* The values set by hand count everywhere: mass pulls, size and temperature set the starlight, a galaxy sets up its stars again. A planet with separate sliders is no longer warmed by its star.
* Linking again keeps mass and age, and physics sets the rest.
* Shared links carry separate values. parity-check.js tries all of this with every object of every scene.

Boundaries

* The switch belongs to one object, not to the whole map. New objects are linked.
* Where an object has no slider for its size, as a white dwarf or a black hole, mass still decides it.
* An object with separate sliders may not exist in nature, and the panel says so.

---

D-v3-057 - Three nebulae where stars are born

Status: ACCEPTED
Date: 2026-12-23

Context

The Nebulae tab held two clouds left by dying stars. The owner chose clouds where stars are born, and one of another galaxy.

Decision

* Orion Nebula and Tarantula are bubbles blown by a steady wind, which grow as time to the power 0.6. Their size and speed today are published; their ages are results: about 90,000 years and 1.2 million years. The second fits the published age of the cluster inside.
* The Pillars of Creation start today and wear away by the published loss of gas, in about 3 million years.
* The pictures are computed from noise (gas.js) and hold no parts of real photographs.
* A living star in the middle keeps its age while the cloud changes; a dead one ages with its cloud as before.

Boundaries

* All threads and small stars are invented, and young stars do not move.
* The Pillars sink evenly from their tips. A later study of the same team gives a rate three times slower; the scene says so.
* One star of 60 Suns stands for the cluster R136, because the slider for stars ends there. Theta-1 Orionis C is a pair, drawn as one star.
* Published widths of the Tarantula differ from 600 to more than 1,000 light-years; 650 is used.

---

D-v3-058 - Orbits after a heavy newcomer

Status: ACCEPTED
Date: 2026-12-23

Context

The owner put a black hole into the Solar System and found the gravity strange. The force was right, the start was not: the hole was given an orbit around the Sun and carried the center of mass away at almost its own speed, while the planets kept speeds that belong to a light Sun. Most were lost or torn apart.

Decision

* A body placed without a throw, with at least a tenth of the mass of its host, gives the others new circular orbits. What the host holds tightly stays with it, what is far from both circles the pair, the rest circles the heavier one.
* The center of mass keeps the motion it had. Faint stars and asteroids follow the same rule.
* A thrown body changes no speeds: it breaks orbits as a real visitor would. The page says so.
* The rule for giants, a thousand times heavier than all the rest, is now a case of this one.

Boundaries

* The force, the integrator and the time step are unchanged.
* Circular starts are our choice. In a system with two or three heavy bodies some orbits still break, as they do in nature.
* Maps of galaxies and clusters keep the motion they have.

---

D-v3-059 - Every scene has its own reason

Status: ACCEPTED
Date: 2026-12-23

Context

The owner found invented systems of nameless planets in the Playground, some of them doubles of real scenes, and asked to clear them, keep the best and add better ones.

Decision

* Playground: Passing star, Three-body problem, Figure eight, Your own. The first three now have a text and a source.
* Gone: Five planets (the Solar System does it with real ones), Moon (Moons of Jupiter), Two suns (Kepler-16), Intruder (Passing star), and Two black holes among stars (Black hole merger shows the same pair). Shared links to the last one still open.
* New: Moons of Jupiter, with real masses and periods and a clock 32 times faster. Inner planets is now called Habitable zone, after what it is for.
* The page opens with Passing star.

Boundaries

* The two accepted presets, normalized-educational-nbody and normalized-star-planet-moon, stay in presets.js unchanged, with their checks and tolerances. They have no tab any more. This replaces the wording of D-v3-029, PHYSICS_CONTRACT.md and ACCEPTANCE_CRITERIA.md that they are offered on the page.
* The passing star is invented; nothing like it is expected.

---

D-v3-060 - Asteroids and meteors

Status: ACCEPTED
Date: 2026-12-23

Context

The owner chose meteors and asteroids.

Decision

* A new kind of object, Asteroid, with Vesta and Phaethon as known ones, and the four large moons of Jupiter. They can be added to every map where bodies move.
* rocks.js: weightless points that feel the Sun, Jupiter and anything heavier. The belt with the Kirkwood gaps, Hildas and Trojans is in Asteroids, Solar System and Passing star. A chart shows the sizes of the orbits.
* Meteor shower: grains along the orbit of Phaethon; those near Earth are drawn as streaks.
* On the two widest maps of the Solar System bodies are torn apart at half the usual distance.
* rocks-check.js is the fourteenth check.

Boundaries

* The gaps are there from the start, because Jupiter needs far longer than a session to clear them. Their width, the number and places of all points and the shares of Hildas and Trojans are invented.
* On the flat map Earth meets the stream twice a year, in space once.
* The mass of Phaethon is a guess. Moons start on circles.
* The faint stars of D-v3-054 lay mostly on one side because two steps of their spread added up to one. They now lie on all sides.

---

D-v3-061 - Switches for moons, asteroids and sizes

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for moons at all planets, for switches so that a slow computer can drop them and a strong one can show more, and for sizes closer to nature. True sizes were turned down, because even the Sun would be smaller than a pixel; sizes should compare bodies instead.

Decision

* Moons: none, large or all. 21 with names, the other known ones as dots. They are a drawing on known circles, not bodies: the step of the Solar System is 15.6 hours, and Io goes around in 42.
* Asteroids: none, the usual number or five times as many. One asteroid now costs about eight times less to compute.
* Sizes: a body a thousand times wider is drawn ten times wider. On in the scenes of the Solar System, a switch everywhere else.
* If a device cannot keep up, the page says so once and names what helps.
* The switches follow the rules of D-v3-049, with reasons in rules.js. moons-check.js is the fifteenth check.

Boundaries

* Moons keep their real order and periods, but are drawn much too close to the planet, on circles, and no other body moves them. Their clock runs at most two days per second.
* Places of the small moons and all starting places are invented. Counts are those of NASA in 2026 and will grow.
* A shared link does not carry the switches.

---

D-v3-062 - Ways to compute gravity, first stage: precise Newton

Status: ACCEPTED
Date: 2026-12-23

Context

The owner asked for Einstein's physics in stages, on switches, in modules that can be taken out again. In the Solar System scene the accepted core turns the orbit of Mercury by about 133 degrees per century; Einstein's effect is 43 arcseconds. A more exact Newton has to come first.

Decision

* Each way to compute gravity is one file in src/physics/solvers with the same fields. Taking it out of the list in index.js takes it out of the sandbox.
* The accepted core stays the default and is not changed; the check compares it bit for bit.
* The second way is Newton without softening, with the composition of order eight by Kahan and Li (1997) and shorter steps in close encounters. Mercury then turns by less than 0.01 arcseconds per century.
* The page says for each way what it does, what it is for, what it cannot do and what it costs. The words live in the file of the solver.
* solvers-check.js is the sixteenth check.

Boundaries

* No relativity yet: D-v3-008 stays in force. The next stage needs a decision of its own.
* Asteroids and other dots, galaxies and clusters keep their simple force. Waves and tides act as before, on top.
* Direct hits stay beyond both ways. A step is cut into 64 pieces at most.
* A shared link does not carry the choice.

---

D-v3-063 - Tidying up: main.js, the renderer and the architecture document

Status: ACCEPTED
Date: 2026-12-23

Context

main.js and renderer.js had grown to 721 and 656 lines, the architecture document described the project of July, and vector.js was used by nothing. The owner asked to tidy this up before the next stage of gravity.

Decision

* main.js gives view, gestures, lives, news and switches to files of their own in src/app. renderer.js gives backdrop, effects and labels to files in src/render.
* docs/ARCHITECTURE.md is rewritten to say what is true now, and is much shorter. Its milestone records stay in the git history.
* src/physics/vector.js is removed. The accepted core never imported it.

Boundaries

* Nothing changes for the user. The old and the new version were replayed with the same artificial clock in all scenes and with the same gestures: 335 pictures and texts of the page are identical.

---

D-v3-064 - Boundaries checked by a program, versions compared, shorter acceptance criteria

Status: ACCEPTED
Date: 2026-12-23

Context

The architecture document had fallen behind because nothing compared it with the code, and the acceptance criteria still described the milestones of July. The owner asked to do what the last tidy-up had only proposed.

Decision

* layers-check.js reads the table of layers in docs/ARCHITECTURE.md and compares every import with it. It is the seventeenth check.
* tools/compare-versions.cjs replays two versions of the page and lists every picture and text that differ. It needs Playwright, which stays outside the project, so it is a tool and not a check.
* docs/ACCEPTANCE_CRITERIA.md is rewritten: what is true for every change, with the frozen numbers of the two accepted presets. The records of finished milestones stay in the git history.

Boundaries

* No tolerance is changed. Nothing changes for the user.

---

D-v3-065 - Einstein's correction as a third way to compute gravity

Status: ACCEPTED
Date: 2026-12-23

Context

Second stage of the owner's request for Einstein's physics in modules that can be taken out again. The first stage (D-v3-062) removed the false turn of orbits, so the true one can now be seen.

Decision

* This lifts D-v3-008 for one thing: the first correction of general relativity between all bodies, in src/physics/solvers/einstein.js. The accepted core, its presets and tolerances are unchanged, and it stays the default.
* The speed of light follows from the scale of each map. Nothing is exaggerated. Scenes without a true scale have a written reason in rules.js; invented scenes count one unit as 1 AU, as for starlight.
* The page compares energy with the energy that this law keeps, not with Newton's.
* A line at the bottom of the map shows how far the orbit of the selected body has turned and what the formula of 1915 gives. It works with every kind of gravity, so the false turn of the simple way is shown too.
* Two scenes. Mercury holds the planet alone with the Sun. Rosette holds an invented star close to the black hole of our Galaxy, where the turn can be seen. Both start with the correction switched on; the choice of the user returns in the other scenes.
* einstein-check.js is the eighteenth check: Mercury, S2 and the neutron stars of Hulse and Taylor against published numbers, and three bodies of similar weight against the conserved quantities of the theory, which come from a separate formula.

Boundaries

* It is a first correction. It is not used where gravity or squared speed exceeds a tenth in units of light, and the page says when that happens.
* The coefficients were not compared with a printed source line by line. The conserved quantities and the three published orbits stand for that until it is done.
* Weightless points, such as asteroids and the swarm of faint stars, follow Newton. Light, clocks, rotation and loss of energy to waves are not part of it.
* A black hole by the full theory, with its shadow, is a later stage and needs a decision of its own.

---

D-v3-066 - The first correction compared with print

Status: ACCEPTED
Date: 2026-12-23

Context

D-v3-065 left one thing open: the coefficients of Einstein's correction had not been compared with a printed source. The owner made this a condition for any publication.

Decision

* The source is Will, On incorporating post-Newtonian effects in N-body dynamics, Phys. Rev. D 89, 044043 (2014), equation (3.1), read in the author's version arXiv:1312.1289v3.
* einstein-check.js holds that equation as printed, and the other common form with accelerations in it, as the article on the Einstein-Infeld-Hoffmann equations in Wikipedia gives it. Both agree with the solver for random groups of 2 to 5 bodies to the precision of the numbers. Changing any one coefficient by 1 percent is noticed.
* The conserved energy and momentum agree with equations (3.2a) and (3.2b) of the same paper.
* No number in the solver changed. The page now says where the correction is switched off: at about five radii of the hole on a round orbit, at about ten in a fall.

Boundaries

* The journal printed an erratum to this paper, Phys. Rev. D 91, 029902 (2015). Its text was not available. An error in equation (3.1) is unlikely, because the second form agrees with it and the energy is conserved, but the erratum has to be read before publication.

---

D-v3-067 - Measuring by hand, and a menu for rarer buttons

Status: ACCEPTED
Date: 2026-12-23

Context

A lesson on Kepler's third law needs four things the page did not have: the distance of a planet from its star in AU, a stopwatch, a planet at a chosen distance and an exact mass for the star. The toolbar had no room left for them.

Decision

* The button Measure opens a panel. It shows the distance of the selected body from what it circles: now, smallest, largest, and halfway between those two once it has gone around. The page does not show the period or the ratio of the law: the student finds the full turn with the stopwatch and a dashed line that marks where the body stood at the start.
* A number field adds the object chosen beside Add body at a distance in AU, with the speed of a round orbit, in the emptiest direction. The smallest distance follows from the time step and from the distance at which bodies are torn apart. A second field sets the mass of the star.
* The panel works in every scene with a true scale where bodies circle each other, 19 now. The others have a written reason in rules.js.
* Measuring only reads the simulation. The motion with the panel open is the same to the last digit.
* Twin, Habitable zone, Copy link and Save picture move into the menu More.

Boundaries

* The speed of a round orbit is Newton's. Close to a giant black hole Einstein's correction makes that orbit visibly longer than round.
* A new mass leaves all speeds as they are, so orbits change shape: with two Suns the Earth moves between 0.33 and 1.02 AU. The law then holds for the average distance, with the ratio 0.5.

---

D-v3-068 - Speed test on the map

Status: ACCEPTED
Date: 2026-12-23

Context

What the ways to compute gravity cost has been measured on a computer only. The owner wants numbers from a real phone, taken as screenshots.

Decision

* The button Speed test in the menu More shows over the map: frames per second and the longest wait between two frames, the time for physics and for drawing in each frame, how fast time on the map runs compared with what it should, and the number of bodies and dots, the solver, the speed and the scene. It works in every scene. The hint line is hidden meanwhile, because on a phone there is no room for both.
* The same opens with ?speed at the end of the address. Copy link leaves that part out.
* The numbers cover the last three seconds and change once a second. Nothing is stored or sent.

Boundaries

* Frames alone hide a slow device, because the page leaves out steps to stay smooth. The share of time shows it.
* The time for drawing is what the program spends on it. Work of the graphics chip afterwards shows only in the frames.
* A browser may limit frames by itself, for example when the phone saves power.

---

D-v3-069 - All speed tests in one go

Status: ACCEPTED
Date: 2026-12-23

Context

Comparing the ways to compute gravity on a phone took five changes of controls and five screenshots. In the first try only one of them was made.

Decision

* Speed test, all in the menu More, or ?speed=all at the end of the address, runs five cases one after another, five seconds each: the Solar System by the three ways to compute gravity, by Einstein with five times as many asteroids, and the crowd of stars by Newton. One table shows the results.
* The first two seconds of a case are left out. A tab hidden during a case starts that case again.
* Afterwards the scene, its edits, the way to compute gravity, asteroids, speed and pause are as before. Time on the map starts from zero.
* If someone changes something during the test, it stops, says so, and leaves the page as that person set it.
* The column Busy is the share of time spent on physics and drawing. It can be compared between a phone that shows 60 frames and one that saves power and shows 30.

Boundaries

* The crowd of stars is measured by Newton. In that scene Einstein's correction applies to the heavy bodies only, not to the faint stars.

---

D-v3-070 - The swarm of faint stars by Einstein

Status: ACCEPTED
Date: 2026-12-23

Context

Einstein's correction left out all weightless points (D-v3-065). The owner wanted the swarm around the black hole of our Galaxy to follow it, provided that speed is measured on a phone first. It was: in all five cases of D-v3-069 a recent iPhone showed 60 frames per second and was busy for less than a fifth of the time.

Decision

* Where Einstein's correction is chosen, the faint stars around a giant black hole feel it. The law for a weightless point is a second function in einstein.js, compared in einstein-check.js with the one for bodies.
* In the crowd of stars this cannot be seen: an orbit there turns by less than one degree each time around. The page says so.
* In Rosette 192 faint stars are strung along four orbits that point the same way at first. The inner ones turn faster, so the four fan out. By Newton they keep their direction.
* The stars of a string are placed along the orbit that the chosen law gives, found by following one star around once. Placed by Newton's ellipse, the strings would dissolve. A change of the law strings them anew.
* The swarm is computed without making new lists at every step, which halves its cost by Newton.
* The speed test has a sixth case, the crowd of stars by Einstein.

Boundaries

* The four orbits and their stars are invented. No star is known so close to the hole.
* Asteroids, stars of galaxies, gas and debris follow Newton as before. The swarm feels only bodies of at least 100,000 Suns and pulls nothing.
* The strings turn 1 to 2 percent faster than the formula of 1915 gives, because that formula is itself a first approximation.
* The accepted core, its presets and all tolerances are unchanged.

---

D-v3-071 - The date of the page under the speed test

Status: ACCEPTED
Date: 2026-12-23

Context

Twice a screenshot of the speed test, taken minutes after an update, showed the page of before. Browsers keep files for a while, and nothing on the picture told the two pages apart.

Decision

* Under the table stands when the running copy of the page was put on the site, in the time zone of the reader. The date is the one the server sent with the file, so nobody has to keep a version number.
* At the start of the test the page also asks the site for the date of its latest copy. If that is newer, it says so.
* Without a connection, or where a server sends no date, nothing is claimed.

Boundaries

* The date is read from one file, src/main.js. That all files of the site carry the time of the update is how GitHub Pages works, not something the page checks.
* Nothing is sent anywhere but to the site of the page itself.

---

D-v3-072 - A ring galaxy, hit from above

Status: ACCEPTED

Date: 2026-12-23

Context:
Ring galaxies such as the Cartwheel form when a smaller galaxy goes through the middle of a disc, across its plane. The map is flat, and the field guide said that it could not show this.

Decision:

* One new scene in Galaxies, Cartwheel. You look at the disc from above.
* src/simulation/through.js: in this scene every galaxy also has a height over the map and a speed up or down. Galaxies pull as spread-out masses, so that one can go through the middle of the other. Their stars move in three dimensions too.
* src/simulation/mover.js picks the force of a map in one place; stepping and the forecast line both use it.
* The name of a galaxy says how high it is over the heaviest one. Shared links carry heights after a mark at the end of a row; links made before stay valid.
* The clock of the scene runs five times slower than in the other galaxy scenes, because the ring needs only 200 million years.
* Checked in galaxies-check.js: the place of the ring after 100 and 200 million years agrees within 10% with a second computation (one push, then every star on its own), and with finer steps.

Boundaries:

* Mass and path of the companion and the size of the disc before the hit are chosen, not fitted. No gas, so no new stars and no spokes; no dark matter.
* The ring reaches its present size after about 230 million years. Published models give less than 250 million, NASA speaks of about 400 million; the difference is stated in the scene.
* The other galaxy scenes keep their force and their paths; rules.js gives the reason.
* gravity.js, integrator.js, presets.js and all tolerances are unchanged.

---

D-v3-073 - What a new body circles

Status: ACCEPTED

Date: 2026-12-23

Context:
The owner reported that after a system breaks up, new bodies fly along with the old ones and nothing seems to attract anything. The force was right: every body feels every other one. The start was not. A new body took an orbit around whatever pulled hardest at its place, and with it the speed of a planet that was only flying past. Once the star is gone, planets are too light to move each other visibly.

Decision:

* A light body placed with a tap, or a planet dragged to a new place, circles the body that really holds the place: against everything of similar weight or heavier, and not on its way out of the system, unless the orbit would be fast. Far from a close pair it circles both stars.
* A planet holds a place within 0.35 of its Hill radius. In our runs Jupiter keeps all 8 of 8 moons up to 0.37, 4 at 0.4 and none from 0.45 on; Shen and Tremaine (2008) find about 0.5 for the best orbits in the same direction. The pair rule, 2.5 times the distance of the two stars, fits circular pairs (Holman and Wiegert 1999: up to about 2.4); long ellipses need more.
* If nothing holds the place, it moves with the center of mass, so it rests on the map.
* The page says so when there is no star to hold a new body, and warns when a third heavy body joins.

Boundaries:

* Force, integrator, time step and tolerances are unchanged. Orbits after a heavy newcomer stay as in D-v3-058, with its limit of 0.7.
* Systems with three or more heavy bodies still lose some, as in nature. A thrown body keeps the speed of the throw.
* Galaxies and clusters keep their own rule.

---

D-v3-074 - Every claim has a source, and nothing is used without a license

Status: ACCEPTED

Date: 2026-12-23

Context:
The owner set a rule for all projects: scientific links with current data everywhere, and no legal trouble. Three rows of the source list had no link, licenses had not been reviewed, and links could die unnoticed.

Decision:

* Every number, relation and claim gets a link to a scientific source. What is old, unproven or our own choice says so.
* Pictures, data and code of others come in only after their license is checked. docs/SOURCES.md has a section on licenses.
* The three rows now have sources. Where a published number differs from ours, the row states the difference.
* tools/check-links.js opens every link and names the dead ones.

Boundaries:

* No number in the sandbox changes here. Taking the published values is a separate decision, because it changes how stars look and how long they live.
* The link script is not part of the automatic checks: other sites may be down or refuse scripts.

---

D-v3-075 - Published numbers for stars, and our own color of glowing bodies

Status: ACCEPTED

Date: 2026-12-23

Context:
D-v3-074 named the differences between the star model and published numbers: lives up to 1.5 times too long, heavy stars too small and faint, light ones too large and bright, a red giant too small and hot. The color formula came from a page with an unclear license. The owner asked to take the published numbers and to compute the color ourselves.

Decision:

* Light, size and heat of stars in their prime follow Eker et al. 2018, lives follow Ekstrom et al. 2012, the Sun as a red giant follows Schroder and Smith 2008. TRAPPIST-1 (Agol et al. 2021) guides stars lighter than the published range.
* Our own steps are named in the code and in docs/SOURCES.md: the published pieces are joined smoothly, the Sun is kept exact, and beyond the published ranges the lines go on.
* Published values are averages over stars we see. They hold at the Sun's part of life, or at the Sun's age for stars that live longer.
* The color of a glowing body is a table of 17 colors computed from Planck's law and the standard eye. object-check computes it again.

Boundaries:

* Physics, scenes and tolerances of the checks do not change.
* The inner heat of Jupiter stays as it is until the paper of Li et al. 2018 itself has been read.
* Supergiants, remnants and young planets stay as they are. This is still not a stellar evolution code.

---

D-v3-076 - The page itself is checked in a browser

Status: ACCEPTED

Date: 2026-12-23

Context:
The first code revision found that the 20 checks run almost all lines of the simulation and the physics, but few of the drawing and the panels and none of src/main.js. A dead button could reach the site unnoticed. The owner asked for an automatic check of the page.

Decision:

* tools/check-page.js opens the page in a real browser on every pull request and every push to main. It opens every scene and uses every control, on a computer and on a phone screen.
* A press counts only if the picture or the words change while time stands still. A covered control, an error in the browser or a word such as NaN fails the check.
* A control that the check does not know fails it, so a new button cannot be forgotten.
* No package is added. The check talks to the Chrome that GitHub already has.

Boundaries:

* It does not judge beauty, speed, sound or real phones. Safari and Firefox are not checked.
* The page, the physics and the tolerances of the other checks do not change.

---

D-v3-077 - Beauty: a glowing disc, tried on one black hole

Status:
Accepted

Date:
2026-12-23

Context:
The owner finds the graphics plain and asks for a disc of many small glowing grains, drawn by the graphics card, first in one scene.

Decision:

* The scene Torn apart gets a switch, Beauty. It is on at first. With it off, the scene looks exactly as before.
* src/render/beauty.js draws the disc and the torn-off gas with WebGL 2, without any library, and the result goes into the same canvas. The saved picture has it too.
* The place of a grain on the screen follows the approximation of Beloborodov (2002) for bent light. The black shadow has the radius of capture of a black hole without spin, 2.6 horizon radii.
* The page says that the disc is drawn and not computed: the grains, colors, tilt and size are chosen for the eye.
* Without WebGL 2, or when most frames take longer than 45 ms, the page goes back to the plain drawing and says so.

Boundaries:

* This is a trial. Other scenes get it only if the owner likes it; until then rules.js names the reason.
* The motion of bodies and gas, the physics and the tolerances do not change.
* It is not a computed image of a black hole: no spin, no second image of the disc, and the thin ring is a plain circle.

---

D-v3-078 - Smooth motion, traces that stay, and slower time

Status: accepted by the owner as a task; the look on a phone is still to be judged
Date: 2026-12-23

Context:
On a phone the disc of the trial (D-v3-077) moved in jerks, the glow of an earlier throw vanished with the next one, and everything, moons above all, was too fast.
Measured before the change, without a phone: at speed 10 gas turned 18 degrees around the hole in one frame (median), at speed 30 47 degrees, and at speed 1 nothing moved in 228 of 240 frames. Grains were dealt anew whenever a piece of gas left the list.

Decision:
* Between two steps everything is drawn a little further along its velocity (src/simulation/ahead.js). The camera follows the same way.
* A piece of gas keeps one number for life, so its grains stay with it. Where gas in a round orbit would jump too far in one frame, its grains keep their computed distance and circle at the pace of the drawn disc. This is a drawing.
* Adding, moving, deleting or changing a body keeps torn-off gas, heat, gravitational waves on their way, stars of galaxies, moons and trails, in every scene where bodies move (rule "staying" in src/simulation/rules.js, with reasons for the others). Restart, a new scene and a link still begin with an empty map. Gas whose holder is gone, stars of a deleted galaxy, gas far away and the oldest gas go out slowly; how slowly is our choice.
* The page opens at speed 1. The slider goes on below 1 in halves, down to 1/32.
* Drawn moons have their own clock: at most half a day per second at speed 10, changing with the root of the speed. It is chosen for the eye.
* On a phone the speed slider stands right after Play and Restart.

Boundaries:
* Time step, forces, solvers and tolerances are unchanged. The speed test stays at speed 10.
* At speed 1 events take 200 times longer than at 10: the first star of "Torn apart" is torn after about 6 minutes, black holes merge after about 2 hours.
* The load of the drawing on a real phone was not measured.

---

D-v3-079 - Events open faster

Status: accepted by the owner
Date: 2026-12-23

Context:
Since D-v3-078 the page opens at speed 1. Two black holes then need about two hours to merge.

Decision:
* Scenes of the group Events open at speed 10, all others at 1. The rule is speedOf in src/simulation/rules.js.
* The speed is set each time a scene or a link is opened, also after the slider was moved. A link does so by the scene whose rules it carries. Restart keeps the speed.

Boundaries:
* Time step, forces and the speed test are unchanged. Nebulae open at 1 too and need about two hours for their whole story there; their timeline can be moved by hand.

---

D-v3-080 - Tidying up after the second revision

Status: accepted by the owner
Date: 2026-12-23

Context:
The revision of the code at commit 13771c1 found an unused import, one limit written in several files, small repeats, and two behaviors without a check.

Decision:
* The heaviest neutron star, 2.2 Suns, stands only in src/objects/stellar.js. The mass slider, tearing and mergers read it there. The number itself has no source in docs/SOURCES.md yet.
* The two panels with a chart share src/ui/chart.js. Points between two steps share pointAhead in src/simulation/ahead.js.
* Trails moved from the renderer to src/render/trails.js, so that they can be checked without a browser.
* New checks: trails go out after an edit in every scene where bodies move, and after the speed test a shared start and the chosen speed come back.
* The inner loop of Einstein's correction stays written twice. One shared function gave the same bits, but a step of Rosette took almost half as long again.

Boundaries:
* Nothing on the page is meant to change. Forces, solvers, time step and tolerances are the same.

---

D-v3-081 - An interrupted speed test leaves nothing behind

Status: accepted by the owner
Date: 2026-12-23

Context:
On the owner's phone the series of speed tests (D-v3-069) was interrupted. The way to compute gravity then stayed the one of the test, "Newton, precise", though nobody had chosen it.

Decision:
* When someone takes over during the series, the page puts back what only the test has set: the way to compute gravity, the number of asteroids and, if the scene is still the one of the test, the speed.
* What the person has just chosen stays: another scene with its own speed and its own way to compute gravity, or a control moved by hand.
* The limit of 2.2 Suns for a neutron star (D-v3-080) now has three sources in docs/SOURCES.md. The number is unchanged.

Boundaries:
* The scene of the test stays on the map. Only Close during a test, or the end of all tests, brings the earlier scene back.
* Forces, solvers, time step and tolerances are the same.

---

D-v3-082 - Stars, planets and comets drawn by the graphics card

Status: accepted by the owner, who has seen the look on 2026-12-24
Date: 2026-12-24

Context:
The owner liked the glowing black hole of Torn apart (D-v3-077) and asked for comets, stars and planets in the same style, in every scene.

Decision:
* With Beauty on, the graphics card draws stars, planets and comets. Each kind of object is drawn by one piece of code for the whole lab, src/render/bodies-glow.js, never per scene.
* All drawing by the graphics card shares one surface, src/render/surface.js, because browsers allow only a few.
* Taken from the simulation: the color of a body, the side it is lit from, how active a comet is, and the directions of its two tails. Everything else is drawn: surfaces, clouds, flames, rays, the grains of the tails and their length. Colors of stars are deeper than real ones; the Sun is nearly white. The page says so in the hint of the button and among the facts about comets.
* A slow device first gets the same picture with half as many pixels each way, fewer grains and no patterns, and the plain drawing only if that is not enough. The speed test is not watched, because it loads the device on purpose.
* The rule "beauty" now covers all scenes with stars, planets or comets, with a written reason for each exception. The disc of grains around black holes has a rule of its own, "grains", and stays in one scene.

Boundaries:
* Physics, numbers, sizes and places are the same. With Beauty off the picture is the one from before.
* Black holes in other scenes, neutron stars, gas, asteroids, moons drawn on known orbits, nebulae, galaxies and the Objects tab keep their drawing.
* Nothing is copied from other projects.

---

D-v3-083 - The glowing disc for all black holes

Status: accepted by the owner as a task; the look is judged with the pull request
Date: 2026-12-24

Context:
The glowing disc was a trial in Torn apart (D-v3-077). Beside the new stars (D-v3-082) the black holes of other scenes looked out of place.

Decision:
* With Beauty on, black holes and torn-off gas are drawn by the graphics card in every scene where stars and planets are. One rule, "beauty", covers all of it; the separate rule "grains" is gone.
* How bright a disc is follows from its age, as in the plain drawing, but it fades further. A quiet hole keeps a faint disc only so that it can be found; the page says so.
* Gaia BH1 is quiet now, also in the plain drawing: neither X-rays nor radio waves were found from it (Rodriguez et al., 2024). Its age is set to about 5 billion years.
* A quasar gets a brighter disc and jets, in the size of its plain drawing. Gas around a neutron star glows too, flat on the map as it is computed.
* With Sizes on, a hole keeps its proportion to the other bodies and is not enlarged.

Boundaries:
* Torn apart looks as before. Forces and orbits are the same; with Beauty off only Gaia BH1 looks different.
* Scenes of merging holes keep their waves and the plain holes. Holes in front of a far picture and the Objects tab keep their drawing.

---

D-v3-084 - Stones instead of dots in the asteroid belt

Status: accepted by the owner as a task; the look is judged with the pull request
Date: 2026-12-24

Context:
Beside the new stars and planets the asteroids were still square dots.

Decision:
* With Beauty on, asteroids are uneven stones of different sizes that turn slowly and are lit from the side of the Sun. Grains of a meteor stream are too small for that and only shine.
* No stone is drawn as wide as Ceres, the largest body of the belt, at any zoom and with Sizes on.
* Shapes, sizes, turning and haze are made up, and the page says so.

Boundaries:
* Orbits, gaps, groups and the number of asteroids are the same. With Beauty off nothing changes.

---

D-v3-085 - Gas around young and dead stars

Status: accepted by the owner as a task; the look is judged with the pull request
Date: 2026-12-24

Context:
The cloud before a star, the protostar, the shell of a dying star and the explosion kept their simple drawing. The shell vanished at once when the star became a white dwarf, a pulsar or a black hole.

Decision:
* With Beauty on, these four are drawn by the graphics card, as large as the plain drawing.
* Gas that was thrown off goes on glowing around what is left, also with Beauty off and in the Objects tab. How much light is left follows from the years since the death of the star, so it fits the age slider in both directions.
* It is gone after 21,000 years. Published for stars like the Sun (Jacob et al., 2013); for supernovae the same time is our choice.
* Threads, knots and swirls are made up, and the page says so.

Boundaries:
* The gas is a drawing: it has no mass and pulls nothing. Forces, orbits and ages are the same.
* The Objects tab keeps its plain drawings; Beauty there is a separate task.

---

D-v3-086 - Objects that move and glow

Status: accepted by the owner as a task; the look is judged with the pull request
Date: 2026-12-24

Context:
In the Objects tab only the pulsar moved, and Beauty was left out there. Asteroids, brown dwarfs, white dwarfs, neutron stars, pulsars and magnetars kept their simple drawing in every tab.

Decision:
* Beauty works in the Objects tab. All objects are drawn by the graphics card, with the same drawings as on the maps, each fitted into its cell. The exception in the rule book is gone.
* The six kinds that were missing are drawn by the graphics card, in every tab.
* Bodies turn. Known bodies of the Solar System use their published time for one turn, the others that of one measured body of their kind. The time stands in the panel, and for an example it says so.
* The pace on the screen is compressed: ten times longer looks 1.6 times slower. The order from fast to slow and the direction are kept. A body whose size or age changes turns on from where it is. Bodies of invented scenes turn like the object the panel names for them.
* Cool and hot giants swell and shrink by 3.5%. That Betelgeuse does so is published, the amount is our choice.
* A drawing program is put together when it is first needed, so a map opens as fast as before although there are more of them.
* Surfaces, craters, spots, beams and field lines are made up, and the page says so. A pulsar never flashes more than twice a second.

Boundaries:
* Nothing in the Objects tab pulls on anything, and physics is unchanged. The turning is drawn and changes no number on a map.
* With Beauty off the picture is the same as before.
* The Known tab of the galaxies keeps its plain drawing: no single stars or planets there.

---

D-v3-087 - Nebulae that glow

Status: accepted by the owner after trial pictures
Date: 2026-12-24

Context:
Beauty was left out in the five nebulae. They were flat paintings that never moved, and the star in the middle covered their brightest part.

Decision:
* Beauty works in Crab, Ring, Orion, Pillars and Tarantula. The exception in the rule book is gone.
* Size, brightness, age and the shrinking of the pillars come from the same formulas as before. The drawing changes none of them.
* The Crab is three shells of threads, seen through from front to back. The Ring has knots and faint arcs. Orion, the pillars and the Tarantula are lit from the side of their star.
* With Beauty on the star in the middle is drawn half as large, so that it does not hide the cloud.
* The sky behind the pillars is drawn with half as many pixels each way: it is soft, and the whole map is covered by it.

Boundaries:
* Threads, swirls, knots, small stars and the slow shimmer are invented, and the page says so. Colors roughly follow the known pictures, which are themselves made of chosen filters.
* The rings that leave the Crab pulsar are real in kind, but here far too fast and too many. The field guide says so.
* With Beauty off the picture is the same as before.

---

D-v3-088 - Repairs after a check of scientific claims

Status: accepted by the owner as a task
Date: 2026-12-24

Context:
Four claims were compared with their papers. The year of Kepler-16 b was 220 days here, and the page explained the difference from the published 228.776 days by the pull of two suns. That was wrong: the published number holds for one moment and belongs to certain places of the stars and the planet, and the scene began at others.

Decision:
* Kepler-16 starts where Table 1 of Doyle et al. (2011) puts its bodies. Its average year is then 225.7 days. Three things agree: a separate program with another integrator, the theory of Leung and Lee (2012), and the average gap between the first transits.
* The check of the planet's temperature now averages over three turns, as the paper does (170 to 200 K). Before it looked at one moment. Its tolerance is the same.
* From 15 Suns the panel says what a star will "probably" leave, and the field guide says why. The simple border at 20 Suns stays.
* The description of the quasar says that 100 million years of light are our choice.
* The description of the black hole no longer says that this page has no bent light.

Boundaries:
* The physics core, the time step and all tolerances are unchanged. The expected year in the check changed with its reason written beside it.
* Links shared before keep the places and speeds they were saved with.
* The inner heat of Jupiter stays at 99 K until Li et al. (2018) has been read.

---

D-v3-089 - Sliders for fingers and an honest hint about the green zone

Status: accepted by the owner as a task
Date: 2026-12-24

Context:
The square knobs of the sliders looked heavy on a phone. On a phone held sideways and on a tablet the sliders were four pixels high, hard to hit with a finger. The button of the habitable zone promised green where the belt was smaller than the drawn star or outside the picture.

Decision:
* Knobs are round everywhere. On touch screens a circle of 16 pixels sits in a clear box of 32, which is wider than the old knob of 22.
* Touch screens of every size get a tall area for the finger: 44 pixels on a phone held upright, 32 elsewhere. The rows keep their places.
* The button of the zone looks at the picture first. It says that green is there, that it is too small to see, or that it lies outside and how many AU from the brightest star.

Boundaries:
* The zone itself, its limits and its drawing are unchanged. The hint is written when the button is pressed and does not follow later zooming.

---

D-v3-090 - An instruction to try to break a change

Status: accepted by the owner as a task
Date: 2026-12-24

Context:
The automatic checks look only for what they were written for. On the first trial, for D-v3-089, turning the phone on its side showed sliders four pixels high, which they had missed.

Decision:
* .claude/skills/verify/SKILL.md tells an agent to run all checks, then to try to break the change on four screen sizes, and to report what was not checked.
* The five pull requests after this one are the trial. If the part by hand finds nothing in them that the automatic checks missed, it is shortened or removed.

Boundaries:
* A report is evidence, not a permission to merge. The owner merges.
* The page itself is unchanged.

---

D-v3-091 - Repairs after the fifth revision

Status: accepted by the owner as a task
Date: 2026-12-24

Context:
A review of the five pull requests before this one found no serious error, but four small things. The surface of the graphics card changed its size twice in every frame of the Pillars of Creation. Three real pulsars showed the turn of a typical one. No check noticed if the word "probably" vanished from the panel of a heavy star. The sources of Jupiter's heat had been read only as an extract.

Decision:
* A soft drawing uses a corner of the surface, with one pixel to spare, and the surface keeps its size.
* The Crab pulsar, PSR B1913+16 and PSR B1257+12 show their measured turn, called "One turn today", because pulsars slow down.
* On the screen nothing turns faster than once in 1.1 seconds, so that the beams of a pulsar flash less than twice a second. All three real pulsars are at this limit and look equally fast.
* Two new checks: the turns of these pulsars, and what the panel says a star of 1, 10, 15 and 30 Suns will leave.
* Jupiter keeps its numbers. It reflects half of the sunlight and is warmed from inside to 107 K (Li et al. 2018); here it is 0.3 and 99 K. The two differences cancel: 124 K in total here, 125.6 K measured. Changing only the inner heat would give 130 K.

Boundaries:
* The turn of a real pulsar does not follow its age slider.
* A share of reflected light for each planet is left for later.
* The physics core and its tolerances are unchanged.

---

D-v3-092 - Repairs after the audit before release 1

Status: accepted by the owner as a task
Date: 2026-12-24

Context:
Independent audits of commit 64e2746 found three statements that disagreed with the paper linked beside them, and documents that described an older project.

Decision:
* Crab Nebula: the threads meet in about 1105 (Martin et al. 2025), not 1140, which is the older value. The growth of the drawn cloud follows.
* 3I/ATLAS: the size from its push agrees with the size from pictures in the linked paper. The page said it was half.
* Habitable zone: the numbers were right, but they come from Kopparapu et al. 2014 for a planet of one Earth mass, not from the paper of 2013. This corrects the reference in D-v3-048.
* Smaller wording: Zwicky used measured speeds, tails can seem to point at the Sun, and the lifetimes of the Pillars are our own division.
* docs/PHYSICS_CONTRACT.md starts with a list of what was added to the Newtonian core and by which decision. The README says who writes the code and who decides.
* A line of the baseline that could not fail is gone; layers-check.js tests the same thing for real. A shared link is compared in mass, place, speed and kind, not only in place. check-links.js no longer calls links dead when the network is closed.
* The hint over the map and the line with year and size stay readable on a bright nebula.

Boundaries:
* The remaining sources that were read only as extracts are compared in a separate change.
* The physics core, its tolerances and the baseline numbers are unchanged.

D-v3-093 - Every sentence compared with its source

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
The audit had checked a sample of claims. The rest of the page had never been compared, sentence by sentence, with the pages and papers linked beside it. Many links were right about the topic but silent about the sentence, and two rows of the list of sources were from memory.

Decision:
* Texts corrected where the source says otherwise. The tone of the first signal was loudest at 150 hertz and then went on to 250. Earth without air is at 254 K. At least 19 moons are round. The next star is 27 million Sun widths away. NASA gives the ring of the Cartwheel 440 million years. A planetary nebula glows for some twenty thousand years, as the field guide already said.
* Texts made more careful where the source is: oceans on planets of TRAPPIST-1 need air like that of Earth, the companion may have crossed the disc of the Whirlpool.
* A text may now name several sources. Each kind of object has at least one.
* Links to pages that do not contain the sentence were replaced, for the clearest signal and the hole with the neutron star by the papers.
* docs/SOURCES.md has a row for each added source, and says where a paper or a page was read. scene-check now fails if the page links to something that is not in this list.
* Not opened, so not compared: Toomre and Toomre 1972, Park et al. 2017, the paper on 67P in Nature of 2016, and the page of ESA/Hubble on nine heavy stars. Their rows still say so.

Not changed: physics, start positions, tolerances. The calculation of growing quasars keeps 45 million years; the linked paper gives 42.

D-v3-094 - Repairs after the second look of the auditors

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
Independent auditors compared the changes of D-v3-092 and D-v3-093 with the sources. They found nothing serious, but a few sentences that are not exact, two of them written in D-v3-093.

Decision:
* The first correction of general relativity: published by Einstein, Infeld and Hoffmann in 1938, derived by Lorentz and Droste in 1917.
* 18 round moons belong to the eight planets, the 19th is Charon. The next star is almost 29 million Sun widths away, from 4.24 light-years; 27 came from a rounded distance. This corrects D-v3-093.
* The rings of Saturn are mostly about 10 meters thick. Jupiter has 317.83 Earth masses, not 317.88.
* Pillars of Creation: 10 million years is our division, not a result of the paper. Orion Nebula: the authors get 200,000 years for the bubble, which stands now beside our 90,000.
* docs/SOURCES.md has rows for the law of the bubble and for the years 1610 and 1844, and one title for each address.
* scene-check also looks at the links in index.html, at the titles, and that no entry is without a source. It compares addresses only and does not show that a source supports a sentence. The title of D-v3-093 promises more than was done: its own list of exceptions holds, and many rows still say "Search extract".

Not changed: physics core, start positions, tolerances. Our model of the bubble keeps its 90,000 years.

---

D-v3-095 - Checks that miss less, and the list of sources with its script

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
In the sixth code revision 14 errors were made on purpose in copies of the project. Five were not noticed: a wrong mass of Jupiter, a wrong radius of Saturn, a scene without its source, a text that showed only the first of its sources, and a drawing in the wrong corner. The script behind docs/SOURCES.md was not in the repository.

Decision:
* object-check compares masses, radii and years of 14 bodies with the fact sheets of NASA, typed in once more in other units and read on 25 December 2026.
* scene-check asks every scene for a text and a source, except the empty map and our own line-up of all objects.
* check-page counts the links: every scene and every entry of the field guide has to show all of its sources.
* The list of sources is edited in tools/sources.json, and tools/build-sources.js writes docs/SOURCES.md from it. scene-check fails if the two differ.
* How a picture looks stays a matter for the eye.

Found on the way:
The newer sheets give Saturn 10,755.70 days instead of our 10,759.22, and other eccentricities for Jupiter, Saturn, Uranus, Neptune and Pluto: 0.0487, 0.0520, 0.0469, 0.0097 and 0.2444. Ours come from other tables. The difference is noted in the list of sources; the orbits are not changed here.

Not changed: the page, physics core, start positions, tolerances.

---

Active decision summary

Accepted:

* D-v3-001 - Clean-room rebuild
* D-v3-002 - One active source set
* D-v3-003 - No legacy implementation carryover
* D-v3-004 - Physics is independent from presentation
* D-v3-005 - Headless invariant-based baseline
* D-v3-006 - Minimal Newtonian physics model
* D-v3-007 - No collision behavior without a future decision
* D-v3-008 - No black-hole, relativistic, or ephemeris claims by default
* D-v3-009 - Plain JavaScript first
* D-v3-010 - Codex is executor only
* D-v3-011 - Review uses observed evidence
* D-v3-012 - Manifest is permanent source control, not a progress tracker
* D-v3-013 - Runtime and tool metadata are sanctioned
* D-v3-014 - Stable repository root
* D-v3-015 - Publication boundary
* D-v3-016 - Browser sandbox milestone accepted
* D-v3-017 - Educational inspector refinement accepted
* D-v3-018 - Local launch path accepted
* D-v3-019 - Recovery capsule accepted
* D-v3-020 - Public recovery wording clarified
* D-v3-021 - Public review positioning accepted
* D-v3-022 - Public display labels clarified
* D-v3-023 - v3 scientific observability scope boundary accepted
* D-v3-024 - Live invariant telemetry accepted
* D-v3-025 - Barycenter marker accepted
* D-v3-026 - GitHub Pages public preview accepted
* D-v3-027 - Observable-layer verification harness accepted
* D-v3-028 - Professional cockpit presentation scope accepted
* D-v3-029 - Single hierarchical Star–Planet–Moon demonstrator scope accepted
* D-v3-030 - Bounded mobile polish and public preview packaging scope accepted
* D-v3-031 - Baseline physical-law checks scope accepted
* D-v3-032 - Refresh-rate-independent simulation rate accepted
* D-v3-033 - Fault-injection check of the physics verifiers accepted
* D-v3-034 - Agent attribution disabled in commits and pull requests
* D-v3-035 - Experimental sandbox page kept outside the accepted cockpit
* D-v3-036 - Checks run automatically on GitHub
* D-v3-037 - One page with scene tabs and draggable bodies (supersedes D-v3-035)
* D-v3-038 - Space objects, star lives and map navigation
* D-v3-039 - Documents reconciled with the repository
* D-v3-040 - Phone layout puts sliders next to the map
* D-v3-041 - Real systems and scene groups
* D-v3-042 - Age for everything that ages
* D-v3-043 - Black hole merger with gravitational waves
* D-v3-044 - Objects side by side, pictures and self-repair
* D-v3-045 - Events: torn bodies, discs, neutron star mergers, sound; center of the Galaxy
* D-v3-046 - Real masses for giants, a slower clock around them, age for every object
* D-v3-047 - Nebulae that grow with the years
* D-v3-048 - Starlight warms planets; the habitable zone
* D-v3-049 - The same rules in every scene; tabs ordered by scale
* D-v3-050 - Comets with tails that follow starlight
* D-v3-051 - The Solar System and its bodies as objects
* D-v3-052 - Galaxies as a world of their own
* D-v3-053 - Clusters of galaxies and invisible mass
* D-v3-054 - A crowd of stars around the giant black hole
* D-v3-055 - Light bent by a black hole
* D-v3-056 - Slow speeds and separate sliders
* D-v3-057 - Three nebulae where stars are born
* D-v3-058 - Orbits after a heavy newcomer
* D-v3-059 - Every scene has its own reason
* D-v3-060 - Asteroids and meteors
* D-v3-061 - Switches for moons, asteroids and sizes
* D-v3-062 - Ways to compute gravity, first stage: precise Newton
* D-v3-063 - Tidying up: main.js, the renderer and the architecture document
* D-v3-064 - Boundaries checked by a program, versions compared, shorter acceptance criteria
* D-v3-065 - Einstein's correction as a third way to compute gravity
* D-v3-066 - The first correction compared with print
* D-v3-067 - Measuring by hand, and a menu for rarer buttons
* D-v3-068 - Speed test on the map
* D-v3-069 - All speed tests in one go
* D-v3-070 - The swarm of faint stars by Einstein
* D-v3-071 - The date of the page under the speed test
* D-v3-072 - A ring galaxy, hit from above
* D-v3-073 - What a new body circles
* D-v3-074 - Every claim has a source, and nothing is used without a license
* D-v3-075 - Published numbers for stars, and our own color of glowing bodies
* D-v3-076 - The page itself is checked in a browser
* D-v3-077 - Beauty: a glowing disc, tried on one black hole
* D-v3-078 - Smooth motion, traces that stay, and slower time
* D-v3-079 - Events open faster
* D-v3-080 - Tidying up after the second revision
* D-v3-081 - An interrupted speed test leaves nothing behind
* D-v3-082 - Stars, planets and comets drawn by the graphics card
* D-v3-083 - The glowing disc for all black holes
* D-v3-084 - Stones instead of dots in the asteroid belt
* D-v3-085 - Gas around young and dead stars
* D-v3-086 - Objects that move and glow
* D-v3-087 - Nebulae that glow
* D-v3-088 - Repairs after a check of scientific claims
* D-v3-089 - Sliders for fingers and an honest hint about the green zone
* D-v3-090 - An instruction to try to break a change
* D-v3-091 - Repairs after the fifth revision
* D-v3-092 - Repairs after the audit before release 1
* D-v3-093 - Every sentence compared with its source
* D-v3-094 - Repairs after the second look of the auditors
* D-v3-095 - Checks that miss less, and the list of sources with its script
* D-v3-096 - Orbits of the planets from the present fact sheets
* D-v3-097 - Bodies that touch become one, and a menu next to a body
* D-v3-098 - Sizes are compared with a fixed measure
* D-v3-099 - Discs of black holes can be seen on wide maps
* D-v3-100 - A new body changes nobody's speed, and round orbits are a button
* D-v3-101 - Checks for faults that stay quiet
* D-v3-102 - Repairs after the third look of the audit
* D-v3-103 - A short guide, How to play
* D-v3-104 - The first release and its files
* D-v3-105 - Repairs after the last look before the release

D-v3-096 - Orbits of the planets from the present fact sheets

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
The fact sheets of NASA now give other numbers for some orbits than this project, which had taken a part of them from older tables.

Decision:
* Years and eccentricities of the planets and Pluto follow the sheet of each planet, read on 25 December 2026. Saturn 10,755.70 days and 0.0520; eccentricities of Mars 0.0935, Jupiter 0.0487, Uranus 0.0469, Neptune 0.0097, Pluto 0.2444.
* object-check compares the eccentricities too.
* The older tables leave the list of sources.

Boundaries:
Eccentricities change slowly with time and depend on how they are averaged, so tables differ. The planets still start at places that match no date. Shared links made before keep their old orbits.

Not changed: physics core, tolerances.

---

D-v3-097 - Bodies that touch become one, and a menu next to a body

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
Until now planets and stars never collided. In a very close encounter the fixed step could not follow the pull: a planet thrown at the Sun got a false kick, the energy grew hundreds of times and it flew away. The owner saw it as gravity that breaks. The owner also asked for a way to delete or copy any body with the right mouse button.

Decision:
* Two ordinary bodies that touch become one (contact.js). Mass and momentum stay; the heavier one keeps its name. Two bodies touch at the largest of three distances: 0.02 units of the map, for planets and stars only; the sum of their true radii, on maps with a true scale; and 2 times the cube root of mass times step squared, below which the step gives false kicks.
* What becomes too heavy changes its kind: planets up to brown dwarfs and stars, two white dwarfs above 1.38 Suns into a neutron star, stars above 60 Suns into a black hole.
* Black holes and neutron stars keep their rule (D-v3-045, D-v3-049). The twin, galaxies, nebulae, still scenes and the maps with gravitational waves stay without collisions of this kind.
* The right button of the mouse, or a finger resting for half a second, opens a menu next to a body with Duplicate and Delete. Duplicate stands in the toolbar too.
* A copy of a body that circles something much heavier gets the same orbit, a part of a turn away. Any other copy is put next to the first one.
* contact-check.js tries every pair of kinds, near misses, all scenes and copies.

Boundaries:
Invented: the distance of 0.02, the collapse of a star above 60 Suns at once, and that a merger loses nothing. In nature fast or grazing bodies may part again or break up, and a part of the gas is thrown out. On maps with a true scale a star that swells takes in its near planets. Late in two scenes bodies now join: two stars in Chaos after 73,000 steps, Mars and Jupiter in the opening scene after 89,000. Before, the step was no longer reliable there.

Not changed: physics core, tolerances, the two accepted presets, the baseline.

---

D-v3-098 - Sizes are compared with a fixed measure

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
With Sizes on, every body was drawn relative to the largest one at that moment. When one star grew, all others shrank on the map, although nothing had happened to them.

Decision:
* All sizes are compared with the largest body the scene opens with, or with the Sun on an empty map. This measure stays while bodies are changed, added or removed.
* Up to it a body a thousand times wider is drawn ten times wider, as before (D-v3-061). Wider bodies grow more slowly, with the logarithm, so that a giant does not cover the map.

Boundaries:
Among bodies wider than the measure the proportion is squeezed: this is our own choice for the eye. Scenes look as before when they open.

Not changed: physics core, tolerances, the masses and radii of all bodies.

---

D-v3-099 - Discs of black holes can be seen on wide maps

Status: accepted by the owner as a task; the look is judged with the pull request
Date: 2026-12-25

Context:
On the maps of planets a black hole tore bodies apart as in Torn apart, but nothing could be seen of it. With Sizes on the hole was a dot, and the gas stayed hidden behind it.

Decision:
* With Sizes on, black holes and neutron stars are never drawn smaller than with Sizes off. This replaces the line about holes and Sizes in D-v3-083. A giant hole that is wide enough by itself stays as it was.
* Where a hole or a neutron star is drawn wider than the place where gas disappears, distances of gas close to it are stretched in the drawing until the gas reaches the drawn disc. Far away it stays where it was computed. Such gas is drawn darker, or it would burn out to white.
* The page says so when such a body is thrown in with Sizes on, in the hint of the switch, and in the field guide.

Boundaries:
How much is stretched and how bright it is are our own choice. The stretching needs Beauty; the plain drawing keeps computed places. With Sizes off the gas looks different too, wherever a hole is drawn wider than that place.

Not changed: physics core, tolerances, where bodies are torn apart, how the gas moves.

---

D-v3-100 - A new body changes nobody's speed, and round orbits are a button

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
Since D-v3-058 a heavy body placed with a tap gave everything else new circular orbits. The owner wants it as in nature: whoever is added pulls the others from then on, and whoever is removed stops pulling at once, while all keep their inertia.

Decision:
* A tap changes no speed of the bodies already there, nor of asteroids and faint stars. This replaces the first two points of D-v3-058. Deleting already worked this way.
* A light body still starts in a circular orbit around what holds its place. A body with at least a tenth of the mass of its host starts at rest, seen from the center of mass of the others. So the center of mass keeps its motion, and the system falls toward the newcomer.
* A button, Round orbits, gives every body and every asteroid a circular orbit in the place where it is (src/simulation/round.js). It works from inside out: a planet with its moons counts as one body, and each next one circles the center of mass of all that is closer to the middle. All turn the way most of the system turned before.
* A copy of a body that circles nothing heavier circles the original. Only the original changes its speed for that, or the two would fall together at once.

Boundaries:
* Nothing in nature appears out of nowhere: a start at rest, circular starts and the way Round orbits decides who holds whom are our choice.
* With a heavy newcomer most bodies are now lost, torn apart or thrown out, unless Round orbits is pressed. With several heavy bodies some orbits break even then.
* Galaxies and clusters have no Round orbits: they keep the motion they have.
* Four checks that placed a heavy body with a tap and needed calm orbits now press Round orbits first. Their tolerances are the same.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-101 - Checks for faults that stay quiet

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
The seventh code revision put sixteen errors into copies of the lab. Six went through all checks. The page works right today, but nobody would notice if one of these parts broke.

Decision:
* object-check: the limit from which a new body counts as heavy, and the orbits of dust outside a planet after Round orbits.
* check-page: a finger that rests on a body brings the menu; Round orbits reaches the asteroids, seen in the chart of their orbits; the largest body of a scene is not drawn small with Sizes on; gas near a hole on a wide map is drawn as far out as the disc, read from what goes to the graphics card.

Boundaries:
* The limits of the page checks lie between the values of the working page and of the broken copies. They are chosen, not derived from physics.
* How gas and discs look stays with the eye.

Not changed: the page, the physics core, tolerances.

---

D-v3-102 - Repairs after the third look of the audit

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
Three auditors looked at everything changed since their second look. They found no error in the mechanics of adding, removing and merging, but several texts that said something else than the lab does or than nature does.

Decision:
* README no longer says that ordinary bodies pass through each other. They join since D-v3-097.
* The page now calls three choices of our own by their name: the distance at which bodies are torn apart, the distance at which they join, and the black hole that two stars above 60 Suns together turn into.
* Texts on V1309 Scorpii, white dwarfs, moons, exact solutions and stars in galaxies follow their sources more closely. A neutron star has one width in all texts.
* Hints say how a new body starts, that Round orbits can be disturbed, and that very wide bodies grow more slowly with Sizes on. The hint on a hole drawn too large no longer hides behind another one.
* Whether a new body is heavy is judged by the same host that its orbit goes around. Far from two stars that is both of them.
* New checks: center of mass in a merger, reach of small bodies, white dwarfs just above the limit, exactly a tenth of the mass of the host, and who fell into whom.

Boundaries:
No check reads what a sentence means. Texts and numbers are compared with their sources by a reader.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-103 - A short guide, How to play

Status: accepted by the owner as a task
Date: 2026-12-25

Context:
The page had hints for single moments, but nothing that tells a new visitor where to begin.

Decision:
* A button in the header, How to play, opens six short steps, a first experiment and a word on what is computed and what is drawn.
* The address with ?how opens it at once, so README and other pages can link to it. The text lives in one place, on the page.

Boundaries:
On a phone held sideways the header is hidden to leave room for the map, and the button with it. The link works there too.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-104 - The first release and its files

Status: accepted by the owner as a task; the number 3.0.0 is a proposal until the owner publishes the release
Date: 2026-12-25

Context:
The project had no version, no list of changes and no way to be cited. The audit asked for them. The owner wants a first release now and the zoom on planets in the second.

Decision:
* The first release is 3.0.0, so that number and name agree. Something new for visitors raises the second part, a repair the third. The zoom on planets would be 3.1.0.
* package.json names version and license. CHANGELOG.md says what a release brings and where its limits are. CITATION.cff says how to cite the project.
* src/dev/release-check.js fails if version or license differ between these files.
* The date of a release is written only on GitHub, so no file has to change on that day.

Boundaries:
These files publish nothing. The mark v3.0.0 and the release are made on the owner's word, on a commit whose changes since the last audit have been looked at.

Not changed: the page, physics core, integrator, time step, tolerances.

---

D-v3-105 - Repairs after the last look before the release

Status: proposed, accepted with the merge
Date: 2026-12-25

Context:
Two auditors from different companies looked at the changes since the audited commit f2b5363. Both wrote: ready after repairs.

Decision:
* Choosing an object in the list switches adding on, and pressing Add body afterwards switched it off, so whoever followed the guide added nothing. The first press after a choice now leaves adding on. The page check follows the guide in this order.
* The list of changes no longer says that gas and light are only drawn: the path of torn-off gas and the bending of light are computed in a simple way. Two limits are added: orbits that turn by themselves with the simple Newton, and bodies that join before they touch.
* Sentences that went further than their sources are more careful: a very heavy star after a merger, solutions of the full theory, the counts of moons.
* The release check also compares the addresses in the citation file.
* After one more look, two of the new sentences were corrected: real orbits turn a little too, and only ordinary bodies keep all their mass when they join.

Boundaries:
A quick visitor can still lose Earth in the first experiment. The guide says what to do then.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-106 - The Moon turns again, and gas falls the right way

Status: proposed, accepted with the merge
Date: 2026-12-26

Context:
The owner saw that the Moon had stopped, and that matter falling to a black hole came in the wrong order.
* All drawn moons shared one clock, set for Io (D-v3-078). The Moon needed 55 seconds for a turn at speed 10, where the Earth goes around the Sun once a second, and 13 minutes at speed 1. The Moon added anywhere on the map also took away the drawn one.
* A body vanished in one frame, and all its gas appeared as a wide column. Near a hole the picture moved gas outward, but not the body, so gas showed up behind the star it came from. A second enlargement of 1.7 in the shader did the same.

Decision:
* Every planet has its own clock for its moons. Its fastest large moon needs 3.5 seconds for a turn at speed 10 and 50 at speed 1, and never runs faster than the map. The rhythm of moons of one planet stays real; moons of two planets can no longer be compared.
* A real body replaces a drawn moon only within a third of the Hill radius of the planet.
* A body whose orbit leads close enough to be torn apart begins to lose gas on the near side, from 3.2 times that distance on. The gas falls ahead of it and gets narrower. The body gets smaller in the picture. Then the rest is torn: the near half is slowed, the far half gets away.
* Outside 1.5 times the edge of the drawn disc, gas is drawn where it is computed. Gas is tilted into the disc only once it circles.

Boundaries:
* How early the flow begins, how much of the gas it takes (70 of 160 pieces), its width and its speed are chosen for the eye. The order follows the usual picture of such events: stretched toward the hole, part caught, part thrown out.
* Masses change at the same moment and by the same amounts as before. Gas has no weight.
* Bodies that pass by at a safe distance lose nothing here; in nature they may lose their outer layers.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-107 - Where the mass goes, with sources, and release 3.0.1

Status: proposed, accepted with the merge
Date: 2026-12-26

Context:
The owner asked what happens to mass and gravity when bodies merge. Gravity, card and slider always used the same new mass, but four things were missing or wrong.
* The rule that half of a torn body feeds the eater had no source, and the page did not say the number.
* After two neutron stars merged on an ordinary map, the message said that the rest left as waves, although 0.04 Suns are counted as thrown-out gas.
* A giant hole that swallowed a pulsar whole gained only half of its mass.
* Nothing said that beams and magnetic fields do nothing to neighbours here.

Decision:
* Half stays, now with a source: in computed encounters about half of the star is caught. The page also says that a giant hole may in the end swallow far less of it.
* A compact body that falls into a giant hole adds its whole mass, except for the waves by the formula already used for two holes: 5.7% of the small body.
* The message names the thrown-out gas, calls both bodies by the names they had, and says when they became a black hole. The cards of pulsars and magnetars and two new entries of the field guide say what is only drawn.
* The version is 3.0.1. It also covers D-v3-106.

Boundaries:
* The eater gains its half at once. In nature the gas falls back bit by bit. For planets, dwarfs and neutron stars as eaters half is our choice, the papers are about stars and holes.
* The formula for the waves is for holes without spin and round orbits.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-108 - Copied links keep the whole start

Status: ACCEPTED
Date: 2026-12-26

Context

A copied link lost part of the start. Einstein's correction became plain Newton, the number of asteroids went back to the usual one, a map with the twin lost the scale and the rules of its scene, and an emptied Solar System opened as the first scene of the page. The bodies lost their identity: the scene of Mercury no longer knew whose orbit to watch.

Decision

* A link now names the scene the bodies came from, the way of computing, the twin, the number of asteroids, Sizes, Habitable zone, the bodies and who they are. It starts with a version of its own, v1, which has nothing to do with the version of the lab.
* Who a body is comes from the scene or the catalogue. A link that names an unknown or a doubled body is refused.
* Links made up to version 3.0.1 still open, and the page says that they do not tell how gravity was computed.
* A link that cannot be opened says so. A start that would not open again gives no link.
* A way of computing that came with a link holds for that map only. The next scene opens with the visitor's own choice.
* The rule for the twin has one home, in rules.js. links-check.js is the twenty-third check. It tries every scene with every way of computing and every switch.
* This replaces two boundaries: that a link does not carry the switches (D-v3-061) and the way of computing (D-v3-062).

Boundaries:
* A link opens the start, not the present moment.
* Not kept: speed, the part of the map on view, how moons are drawn, and Beauty. Asteroids, gas and small galaxies start anew.
* The number of asteroids stays as the link set it when another scene is opened. The list on the page shows it.
* A page still open in an older version cannot read the new links.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-109 - A visit to Jupiter

Status: ACCEPTED
Date: 2026-12-26

Context

The Solar System and the moons of Jupiter were two scenes with no way from one to the other. Real orbits of moons need far smaller steps than the large map, so both cannot run on one clock.

Decision

* Close to Jupiter, or with Jupiter selected, a button leads into its own world. It does not open by itself: whoever only wants to zoom keeps control.
* The world is the scene Moons of Jupiter. It opens from its own start and at speed 10, because at 1 the moons seem to stand still.
* Meanwhile the large map is put aside whole. Only one map is computed. Nothing done inside acts on the large map, and the page says so.
* The way back brings bodies, time, view, trails, selection, speed, way of computing, text and address as they were. worlds-check.js, the twenty-fourth check, compares a visited map with one nobody left, to the last digit, at once and later.
* It is a module of its own, planet-worlds.js. Another planet needs one line there and a scene.

Boundaries:
* The way in is offered on maps of true scale with Jupiter on them: Solar System, Asteroids, Comets and Passing star.
* The real Jupiter waits inside, also if its mass was changed on the large map.
* Opening another scene from inside ends the visit, and the large map is gone, as with any change of scene. The back button of the browser does not lead back to it.
* The flattening of Jupiter, tides that tear a moon apart, and a closer look at the planet are later steps.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-110 - Jupiter is flattened, and its moons start where they were

Status: ACCEPTED
Date: 2026-12-26

Context

In the scene Moons of Jupiter the planet pulled as a ball, and the moons started at invented places on circles. The rhythm of Io, Europa and Ganymede, an angle that stays near 180 degrees, wandered up to 197 within two years. Lari (2018) calls the flattening the strongest disturbance of these moons.

Decision

* The term J2 of Jupiter's gravity is added on this map to any of the three ways to compute gravity: half a push before each step, half after it. The bodies pull back, and the energy on the page counts it. It lives in flattening.js, beside the other forces of single maps.
* The moons start at their places and speeds of 1 January 2000, noon, from NASA JPL Horizons. Mean orbits, as planned at first, are not meant for positions; the page that lists them says so.
* Their orbits are tilted by up to half a degree. They are laid flat with distance and speed kept. Leaving out the height instead made Europa run 3.6 degrees ahead within two years.
* On this map Jupiter has the mass that follows from the same source. The usual one is 0.016 percent lighter, because the mass of the Earth is rounded in the catalogue, and Io would fall about 47 degrees behind within two years.
* jupiter-check.js is the twenty-fifth check. After two years, 412 turns of Io, all moons are within a third of a degree of the positions from NASA, in all three ways, and the rhythm keeps the same limits, 176 to 184 degrees. Without the flattening Io is off by half a turn.

Boundaries:
* Drawn flat. Left out: the pull of the Sun, the small moons, the term J4, tides.
* Only Jupiter on this map. On maps of whole planetary systems the effect is far below what can be seen.
* If its mass is changed, the shape stays as a share of it.
* Round orbits and new bodies get the speed for a round planet, so their orbits are very slightly oval.
* A link copied earlier keeps its places and speeds, and now feels the flattening too.

Not changed: physics core, integrator, time step, tolerances.

---

D-v3-111 - A moon too close to its planet is torn apart

Status: ACCEPTED
Date: 2026-12-26

Context

A moon could be put right above the clouds of Jupiter and went on circling. In nature the near side is pulled more than the far side, and closer than the Roche limit a body held together by its own gravity breaks up. The distances of tides.js are chosen for the picture and do not fit planets.

Decision

* The limit is that of a drop of fluid: 2.46 times the radius of the planet times the cube root of the ratio of densities (Leinhardt et al. 2012). For Io 124,000 km from the center of Jupiter.
* Bodies wider than about 100 km count as drops, because their firmness is negligible against their gravity (Madeira et al. 2023). Smaller ones are left out.
* No scene is named in the rule. It follows from mass and size, and works wherever the limit lies outside the place where two bodies touch on the map: now around Jupiter and around TRAPPIST-1.
* The pieces are 300 weightless points. They fill a body stretched to 2:1:1 that turns once per orbit, and gravity alone spreads them into a ring. Their mass counts at the planet; mass, momentum and center of mass stay. Pieces that reach the planet are gone.
* While a moon in reach of the rule is selected or held, a dashed circle shows the limit, over the planet, whose picture is wider than the planet. From very close no planet or moon is drawn narrower than it is.
* breakup-check.js is the twenty-sixth check.

Boundaries:
* Io is mostly solid (Park et al. 2025). For heaps of rubble the estimates differ: a factor of 2.2 in the computed runs of Leinhardt et al., about 1.5 in Agrusa and Michel (2025), for Io 111,000 and 76,000 km. So the true limit is uncertain by up to 40 percent. The page says so.
* The limit is meant for circular orbits. A body that only dips below it for a short time may survive in nature; here it does not.
* A body with a dense core may lose only its mantle; here it breaks up whole.
* The pieces feel only their planet, as a ball, and do not collide.
* Comets and asteroids less than 100 km wide stay whole, although Jupiter tore comet Shoemaker-Levy 9 apart in 1992.

Not changed: physics core, integrator, time step, tolerances, the rules of black holes and neutron stars.

---

D-v3-112 - Jupiter has its own face, and turns by the clock of its map

Status: ACCEPTED
Date: 2026-12-26

Context

Jupiter was drawn as any gas giant: round, with invented bands and an invented storm. In its own world it is the largest thing on the screen, and its real shape and turn are part of what the map explains.

Decision

* jupiter-look.js holds what is measured, once for the drawing with Beauty and for the plain one: 71,492 km to the equator and 66,854 to the poles, a lean of 3.13 degrees, the edges of the Equatorial Zone, of the North and South Equatorial Belts and of the tropical zones (Fletcher et al. 2021), and place and size of the Great Red Spot (Harkett et al. 2024).
* The two papers count latitude in different ways, from the center of the planet and by the tilt of the ground. The Red Spot at 22.5 degrees by the second is at 19.9 by the first. All numbers are converted to the first.
* It is one more look of a known body, like the rings of Saturn, so Jupiter has it on every map, in the Objects tab and in the panel.
* On the map Moons of Jupiter bodies turn by the clock of the map: Jupiter once in 9.925 hours, a large moon once per orbit. They stand still while the map is paused, and never turn more often than once in 2 seconds. Other maps keep the compressed turns of D-v3-086.
* look-check.js is the twenty-seventh check. It computes the places on the planet back from the drawing.

Boundaries:
* The weather is drawn, not computed, and the page says so: colors, swirls, the bright ring around the spot and all fainter stripes. Edges of belts are winds; real colors do not follow them exactly.
* The size of the spot is that of 2018. It has been shrinking for a long time.
* The map looks down on the pole, Jupiter is shown from the side.
* The spot does not drift, and the light comes from the upper left, as for every planet on a map without a star.
* On the plain map Jupiter does not turn.

Not changed: physics core, integrator, time step, tolerances. Beauty changes no number.

---

## D-v3-113: Repairs after the eighth revision of the code

Status: accepted by the owner
Date: 2026-12-26

Context: The code merged from PR #66 to #77 was read again, and 27 errors were put into copies of it on purpose. The page itself was right; 17 errors were caught and 10 were not. One step of the Solar System took about half as long again as at the last revision.

Decision:
* breakup.js works out once per body and step how close it may come, instead of once for every pair, and tides.js skips its search where there is no black hole or neutron star. Solar System, measured side by side: 28.6 millionths of a second at the last revision, about 41 before this repair, 33.9 now; the crowd of stars 56.6, 67 and 51.7.
* draw-check.js is the twenty-eighth check: a planet seen from close by is as wide as it is, the circle of tearing lies where the rule works, a body that loses gas shrinks, the line to a name does not cross the body. New lines in worlds-check.js, breakup-check.js and tides-check.js close the other gaps. Eight of the ten errors are caught now. The other two change nothing a visitor could see: a shower of meteors that is remembered after a visit, since no map has both, and a clock that is not set back, since it runs on during a visit.
* The line from a body to its name starts at the edge of the body. Before, it crossed Jupiter seen from close by.
* The Earth weighs 1/332,946 of the Sun, in one place for objects and moons (NASA JPL). Before, the catalogue had it rounded, 0.016% too light.
* The kilometers of an astronomical unit stand once, in config.js, instead of in five files.
* How to play and README tell of the visit to Jupiter and of moons that are torn apart.
* check-page.js waits up to 60 seconds for one answer of the browser, before 20. The check on main was red after PR #77 for this reason only: the same files had passed in the pull request, and one answer took longer than 20 seconds on a slow machine of GitHub. What the page has to do is judged as before.

Boundaries:
* Added and drawn planets given in Earths are heavier by 0.016%. Links copied before keep the mass written in them.
* The numbers of time are from one machine.

Not changed: physics core, integrator, time step, tolerances, and the distances at which bodies are torn apart.

---

## D-v3-114: The world of the Earth and the Moon, with the Sun outside it

Status: accepted by the owner
Date: 2026-12-26

Context: Second step of the zoom. A trial showed that Earth and Moon alone are not enough: without the pull of the Sun the Moon is 57 degrees ahead of its real place after one year and 116 after two.

Decision:
* The map Earth and Moon starts from the real places of 1 January 2000 at noon (NASA JPL Horizons, DE441), laid flat as for Jupiter. The way in and back is that of D-v3-109, now for two planets. If both can be entered, the selected one counts, then the one nearer to the middle of the view.
* far-sun.js adds the pull of the Sun on top of the chosen way to compute gravity: half a push before each step and half after it. The middle of the map falls around the Sun, so only the difference to the pull on the middle counts. The Sun itself runs on its Kepler orbit.
* An edit sets the clock of the map to zero, but the Sun goes on from where it was. Restart brings it back to where it was at that start, and a copied link says it in days. Links from before stay valid.
* The energy the Sun brings in or takes away is counted push by push, so the drift shown on the page stays that of the computation alone.
* measure-check.js tries the smallest orbit with a light planet. Before, it took one as heavy as the Earth, which next to the Earth is put down at rest, as the rules for heavy newcomers say. The tolerance is the same.
* A yellow arrow points to the Sun. Seen from far enough away it is a dot at its true place.
* earth-check.js is the twenty-ninth check. For two years, with all three ways to compute gravity, the Moon stays within 0.2 degrees and 0.1% of the distance of NASA's places.

Boundaries:
* Left out: the tilt of the orbit by 5 degrees, so no eclipses; the other planets, the flattening of the Earth, and the slow effect of the tides, 3.8 cm a year.
* The angular momentum on the page swings by about half a percent. That is real: the Sun turns the pair.
* The Moon is torn apart at 18,500 km by the rule of D-v3-111. Drawn too big, the Earth covers that circle on the usual view; a later step takes care of it.
* Nothing on the map acts back on the Sun. Whoever puts a second Sun there has two.
* Tides of the ocean and the look of the Earth are later steps. A turn is never drawn faster than once in 2 seconds, so at high speed the Earth turns too slowly.

Not changed: physics core, integrator, time step, tolerances.

---

## D-v3-115: Tides of the sea on the Earth

Status: accepted by the owner
Date: 2026-12-26

Context: Third step of the zoom, on top of D-v3-114. A visitor should see what the Moon and the Sun do to the sea, and by how much.

Decision:
* ocean-tides.js computes how high the sea would stand on a calm Earth covered by water: tidal potential divided by gravity (Balbus 2014). The potential is taken whole (Furno and Kuehn 2007), because the usual first term is too rough once the Moon is brought close. All bodies on the map count, and the Sun outside it.
* The page tells the height from low to high water in meters, the share of each body, and at new, full and half Moon the name of the tide. Within 22.5 degrees of a line or a right angle counts as spring or neap tide; that limit is chosen.
* The numbers follow a body while it is held, before it is let go.
* The sea is drawn far too high, and strong tides flatter than weak ones: a quarter of the drawn radius at 1 meter, never more than half. The page says so.
* An Earth colder than 273 K or hotter than 373 K has no sea. If the sea would rise by more than 1% of the radius of the Earth, the page says that the rule ends.
* tide-check.js is the thirtieth check: heights by hand from NASA's fact sheets, water neither made nor lost, and spring and neap tides within an hour (17 minutes at most today) of the days computed from NASA's positions, over two years.

Boundaries:
* Real tides differ from coast to coast. Shores, depth, friction, the yielding ground and the turning of the Earth are left out, and high water stands right under the Moon, which it does not in nature.
* The tide does nothing to the motion: the Moon does not move away by 3.8 cm a year here.
* The map is flat: the tilts of the axis of the Earth and of the orbit of the Moon are left out.
* On other maps the Earth has no tide: the Moon there is only drawn and has no mass of its own.

Not changed: physics core, integrator, time step, tolerances.

---

## D-v3-116: The Moon too close, and its past in words

Status: accepted by the owner
Date: 2026-12-26

Context: The rule of D-v3-111 already tears the Moon apart at 18,500 km. But on the usual view that circle is a few pixels wide and lies under the Earth, which is drawn too big. The same holds for Io at Jupiter.

Decision:
* A button on the maps Earth and Moon and Moons of Jupiter brings the Moon, or Io, to 1.35 times that distance on a round orbit, selects it, so that the dashed circle shows, and comes so close that planet and circle have true proportions. The center of mass of the pair keeps its place and motion.
* It chooses the speed so that one turn takes 8 to 16 seconds on the screen: a moon that fast can still be taken hold of.
* The same button puts the moon back, also after it was torn apart: the map opens anew, with the speed chosen before.
* The dashed circle tells its distance in kilometers.
* With the Moon so close that the Sun makes less than a tenth of its tide, the page no longer names spring or neap tide.
* The past of the Moon is told in words, in the field guide: it moves away by 3.83 cm a year, and this rate cannot be counted back (Farhat et al. 2022). There is no slider into the past.

Boundaries:
* The button moves the Moon by hand. No force of nature would bring it there.
* All boundaries of D-v3-111 hold: the limit is that of a drop of fluid, and a loose heap or a firm body would hold out closer.
* With a second map beside it the button is not offered, because nothing is torn apart there.

Not changed: physics core, integrator, time step, tolerances, the rule of tearing.

---

## D-v3-117: The Earth has its own face, day and night, and the Moon its phases

Status: accepted by the owner
Date: 2026-12-26

Context: The Earth was drawn as any rocky planet, with invented land. Both it and the Moon were lit from the upper left, although an arrow on their own map points to the Sun.

Decision:
* earth-look.js holds what is measured, once for the drawing with Beauty and for the plain one: the coasts of Natural Earth (public domain), the tilt of the axis of 23.44 degrees, and the angle by which the Earth has turned (Kaplan 2005, equation 2.10).
* On the map Earth and Moon we look along the axis of the orbit, as the map does. Its y axis runs down, so we look from the south: everything circles clockwise and Antarctica faces us. Every place stands where it really was, counted from 1 January 2000 at noon.
* There the Sun lights exactly the half of the Earth, of the Moon and of any added planet that faces it.
* On all other maps, in the Objects tab and in the panel the Earth is seen from the side with north up, as Jupiter is, and light falls as before.
* The Earth turns at most once in 0.75 seconds on its map, so that it keeps up at the usual speed. On a faster clock it lags behind and comes back to the right place when the clock slows down. Other bodies keep the limit of 2 seconds.
* The Moon as seen from the northern half of the Earth is drawn in the Inspector with its name and lit share, and small beside the line about the tide.
* That line now says medium tide instead of between spring and neap tide, because it has to fit on a phone beside the picture.
* earth-look-check.js is the thirty-first check. It compares the place where the Sun stands overhead with NASA on five days of two years.

Boundaries:
* Colors, deserts and clouds are drawn, not computed. Greenland and Antarctica are all white, and sea ice is left out. Lights of cities are left out.
* It is the Earth of today. Where its water would freeze or boil away it looks like any rocky planet.
* The map is flat: the Moon would pass the shadow of the Earth every month. The page says that it shows no eclipses.
* The surface of the Moon is still invented.

Not changed: physics core, integrator, time step, tolerances. Neither the turn nor the light acts on any motion.

---

## D-v3-118: All maps are seen from the north

Status: accepted by the owner
Date: 2026-12-26

Context: The y axis of every map ran down on the screen. So the Solar System was seen from the south and everything circled clockwise. Textbooks and NASA describe it from the north: counterclockwise.

Decision:
* camera.js draws a larger y higher. Bodies, speeds and copied links keep their numbers, so an old link opens the same start, drawn the other way up.
* What is drawn by a direction and not by places follows: light and night, tails of comets, the sea, small moons, waves, streaks of meteors, torn-off gas, glowing discs, the sky behind a lens, the arms of galaxies. onScreen in camera.js is the one place that says how a direction is turned.
* The disc of a black hole turns the same way as the map, so now its left side comes toward us and is the brighter one.
* The Earth on the map Earth and Moon shows its northern half. The check against NASA is the same as before, with the same differences.
* Objects side by side and pictures of nebulae stay as they were. The star of the Eagle Nebula keeps its place above the pillars, where the light in the picture comes from.
* In the scene Asteroids Jupiter starts elsewhere, or the chart would cover it. That angle was invented before, too.
* The words about the danger stand on the side of the planet away from the moon, which covered them otherwise.
* north-check.js is the thirty-second check: orbits, fingers, light, sea, waves, streaks, arms, order of exhibits.

Boundaries:
* This is the north of the Solar System. Real galaxies are drawn alike and not as we see them on the sky.
* The preview picture of the page and older pictures and videos show the maps the other way up.

Supersedes the view from the south in D-v3-117.
Not changed: physics core, integrator, time step, tolerances, format of links.

---

## D-v3-119: The world of Saturn and six of its moons

Status: accepted by the owner
Date: 2026-12-27

Context: Third step of the zoom. A trial showed that the way of Jupiter is not enough here. Saturn is the flattest planet and Mimas is close to it: with the first term of the flattening alone Mimas is 11 degrees off after two years.

Decision:
* The map Moons of Saturn starts Mimas, Enceladus, Tethys, Dione, Rhea and Titan from their real places of 1 January 2000 at noon (NASA JPL Horizons, SAT441), laid flat as for Jupiter. The way in and back is that of D-v3-109, now for three planets.
* flattening.js counts a second term, J4, where a planet has one. Only Saturn does. J2 and J4 were measured by Cassini and belong to a radius of 60,330 km, not to the 60,268 km of the fact sheet.
* The six moons are known bodies now, with cards of their own, and can be added on any map where planets can.
* Mimas and Enceladus are lighter and smaller than the sliders of a rocky planet go. lightest and smallest in catalog.js let known bodies keep their published values. The sliders stay as they were.
* The button that brings a moon close takes Titan here. Mimas is so near to its limit already that the button would only offer to put it back.
* scene-check.js times a turn around a planet with the step of the page. With its old step, 96 times shorter, Titan alone took three minutes.
* saturn-check.js is the thirty-third check. For two years, with all three ways to compute gravity, five moons stay within half a degree of NASA's places and Mimas within 1.75.

Boundaries:
* The last 1.6 degrees of Mimas are the price of a flat map. In a separate calculation in three dimensions, with the tilt of its orbit, it ends up within half a degree. On the page with the simple way it is 0.5, because the error of the step happens to go the other way.
* Left out: Iapetus, whose orbit is tilted by 15 degrees, Hyperion and all small moons, the pull of the rings and of the Sun.
* Any rocky body may now be as light as a millionth of the Earth. Before, a lighter one was raised to a ten-thousandth.
* The rings are still the old drawing, tilted and without true width. Rings and the look of Saturn are steps of their own.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of Jupiter.

---

## D-v3-120: The rings of Saturn at their true width

Status: accepted by the owner
Date: 2026-12-27

Context: Fourth step of the zoom. The rings were an old drawing, tilted and too narrow in places, also on the map of the moons, which looks straight down on the equator of Saturn.

Decision:
* rings.js holds the edges of the C, B and A rings from the fact sheet of NASA NSSDCA. On the map Moons of Saturn the planet and its rings have their true size and are seen from above. Everywhere else Saturn stays a sign, now with the same edges seen from the side.
* The place where a piece of ice goes around about twice while Mimas does it once is computed at every moment from the pull and the flattening of Saturn and from the present orbit of Mimas. Because of the flattening it is not a plain 2:1: what must fit is the swing of the ice in and out, so that Mimas pulls at the same point of the swing again. The result, 117,550 km, is 0.04 % from the outer edge of the B ring in the table. A plain 2:1 would give 117,036.
* The button Rhythm of the rings marks this place and brings the view close. Without Mimas on an orbit there is no mark.
* Moons are torn apart in the rings by the rule of D-v3-111, unchanged: Titan at 102,000 km, inside the B ring, Mimas at 121,000.
* The age of the rings is told as an open question with both views: at most a few hundred million years, or several billion.
* rings-check.js is the thirty-fourth check. It compares the edges with its own copy of the table and lets a stone run at the computed place, to count its turns and swings.

Boundaries:
* The rings pull nothing and nothing disturbs them. That Mimas clears the edge is told, not simulated.
* Bringing Titan close moves the mark by about 300 km. The common center of both keeps its place, so Saturn moves by some 260 km at once, and the orbit of Mimas changes.
* Colors, grooves, shadows and the direction of the light are drawn. The D, F, G and E rings are left out. Moons are still drawn too big.
* The width of the Encke gap is given as 325 km by one page of NASA and as about 270 by another. The first is used.
* The full look of Saturn, its bands and the hexagon at the pole, is a step of its own.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of the moons.

---

## D-v3-121: The look of Saturn and its hexagon

Status: accepted by the owner
Date: 2026-12-27

Context: Fifth step of the zoom. Saturn was drawn as a ball, though it is the flattest planet, and its bands were a random pattern.

Decision:
* saturn-look.js holds the measured shape. Seen from the side Saturn is pressed flat now. We look down on it a little, as the open rings demand, so it looks less flat (0.91) than it is (0.90). Its bands and the shadow of the rings follow the same view.
* From above, on the map Moons of Saturn, the hexagon runs around the north pole: corners at 74.7 degrees, a band 2.8 degrees wide, with the eye of the storm 2,000 km across. The length of the sides follows from the place of the corners and the shape of the planet: 14,440 km. Measured were 14,500, so the two numbers support each other.
* The hexagon and Saturn turn once in 10.656 hours by the clock of the map. The time in turning.js was the rounded 10.7 before. For the hexagon 10 h 39 min 23.01 s was measured, half a second away.
* Why the wind has six sides is told as uncertain.

Boundaries:
* On 1 January 2000, when the map starts, the Sun stood 25 degrees south of Saturn's equator, and the north pole was in its long night. The hexagon is shown as if in sunlight. The page says so.
* Colors, all bands and the angle of the hexagon at the start are drawn by hand.
* Without Beauty the hexagon stands still, like the Red Spot of Jupiter.

Not changed: physics core, integrator, time step, tolerances, every number of the simulation.

---

## D-v3-122: The world of Mars with Phobos and Deimos

Status: accepted by the owner
Date: 2026-12-27

Context: Sixth step of the zoom. Mars had a picture and no world of its own.

Decision:
* The map Moons of Mars starts from the places and speeds of 1 January 2000 of NASA JPL Horizons, laid flat like the others. Both moons are known objects now, with sizes and masses of NASA JPL.
* The flattening alone was not enough: Phobos ended 23 degrees off after two years and Deimos 11. Mars is also longer one way along its equator than the other, and that lump turns with it. flattening.js counts it now, with the published terms C22 and S22. With exact solvers Phobos stays within 1.1 degrees and Deimos within 0.4.
* The lump needs the time, like the Sun of the Earth. So the clock that goes on after an edit (sunLate) now counts for it too, and a copied link of any map around a single planet says how far the planet has turned.
* The lump turns, so it gives the moons energy and takes it back. This work is counted as for the Sun outside the map, and the drift on the page stays a measure of the error alone.
* That Phobos sinks by 1.8 meters in a hundred years and will crash or become a ring within about 50 million years is told with its source. It is not shown as a computed film: nothing in this lab computes the lag of the bulge in the ground.
* Phobos is inside the limit for a drop of fluid, about 10,700 km for its density. The rule of D-v3-111 holds for bodies wider than 100 km only, so it stays whole, as in nature. The button that brings a moon close is therefore not offered here.
* mars-check.js is the thirty-fifth check. With it the run on GitHub reached its limit of ten minutes on a slow machine. The page check in a browser is a job of its own now, beside the others; nothing was left out and the limit stays.

Boundaries:
* Left out are the finer terms of the gravity of Mars and the pull of the Sun. In a separate trial each moved the moons by one to two degrees in two years, partly against each other, so the agreement is a little better than the model deserves.
* The simple way to compute gravity ends even closer to NASA, 0.2 degrees for Phobos. That is chance: its step adds an error of about one degree in the other direction.
* The mass of Deimos is 1.44e15 kg in the tables of NASA JPL and 2.4e15 in the fact sheet of NSSDCA. The first is used; it changes nothing one could see.
* The ground of Mars and the shape of the moons are invented, and the moons are drawn far too big.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of the other maps.

---

## D-v3-123: Repairs after the ninth revision of the code

Status: accepted by the owner
Date: 2026-12-27

Context: The code merged from PR #79 to #87 was read again, and 32 errors were put into copies of it on purpose. The physics was right. 22 errors were caught by the checks, 10 were not. The revision first counted 11: the jump of the view by the button for the rings was caught already, only the wrong check had been asked.

Decision:
* PHYSICS_CONTRACT.md says what the code does since the visits to planets: moons of four planets start from the places of NASA for 1 January 2000, a Sun outside the map, planets that are not round, moons torn apart, the height of the tide. Before, it still said that there are no real positions for a date. ACCEPTANCE_CRITERIA.md and PROJECT_SOURCE.md agree with it.
* The button that puts a moon back brings back the speed only on the map where it was changed, and only as long as the moon has stayed close. Before, a speed from the map of Jupiter could come up on the map of the Earth.
* The same button stays when a second map is switched on beside the first. No moon can be brought close there, as before, because nothing is torn apart there.
* The hint of the Solar System and How to play name all four planets that can be visited.
* New lines in tide-, rings-, object-, earth-look-, north- and worlds-check.js close eight of the ten gaps. The other two change nothing a visitor could see: a press on a button that is hidden, and a mark that every way into the map of Saturn clears anyway.
* Tidying: nine functions and numbers are no longer offered to other files, since none uses them. Whether the Earth has liquid water is decided in one place, for its face and for the tide. sunLate and sunWork are called clockBefore and outsideWork, because they serve turning planets too.

Boundaries:
* One step of the Solar System takes about 17.6 millionths of a second, 16.1 at the last revision, means of five runs on one machine. Nothing was done about it.
* Links copied before open as they did.

Not changed: physics core, integrator, time step, tolerances, every number of the simulation.

---

## D-v3-124: The world of Uranus, where everything goes clockwise

Status: accepted by the owner
Date: 2026-12-27

Context: First step of the zoom to the last planets. Uranus had a picture and no world of its own. Its axis is tilted by 97.8 degrees, so from the north side of the Solar System, from where all maps here are seen, it turns the other way.

Decision:
* All maps stay seen from the north. So Uranus and its large moons go clockwise, on their own map and as small signs on the large ones. The hint on the map says first that this is real. Other maps drew these small moons the wrong way before.
* The map Moons of Uranus starts Miranda, Ariel, Umbriel, Titania and Oberon from their places and speeds of 1 January 2000 of NASA JPL Horizons, laid flat like the others. Laying flat keeps the direction of flight now; until now it made every moon go counterclockwise.
* The two published terms of the gravity of Uranus are counted. With exact solvers Miranda stays within 0.8 degrees for two years and the others within 0.3. Without them Miranda would be about 75 degrees off. The second term alone hardly matters.
* A moon dragged or added near a planet that turns backwards starts its orbit along with the planet. This holds for Uranus, Venus and Pluto. Everywhere else new orbits run as before.
* Twelve of the 13 known rings are at their measured places. Narrow ones are never thinner than a line and all are far brighter than in nature; the page says so. The innermost, zeta, is left out. The two wide outer ones are hardly visible, as in nature.
* The planet is seen on its north pole, with the bright cap that forms around the pole in summer. In 2000 that pole lay in the dark; this is told.
* The button that brings a moon close works with Miranda. It is torn apart at about 64,000 km, outside of the main rings.
* uranus-check.js is the thirty-sixth check.

Boundaries:
* Left out are the 24 smaller known moons, the pull of the rings and that of the Sun. The orbit of Miranda is really tilted by 4.3 degrees.
* The simple way to compute gravity ends closer to NASA than the exact ones, 0.3 degrees for Miranda. That is chance.
* Colors, haze and the size of the cap are drawn. On other maps Uranus keeps its plain face, without rings.
* Charon, the moon of Pluto, still runs the wrong way as a small sign; that comes with the world of Pluto.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of the other maps.

---

## D-v3-125: The world of Neptune, with a moon that goes backwards

Status: accepted by the owner
Date: 2026-12-27

Context: Second step of the zoom to the last planets. Triton is the only large moon that circles against the turning of its planet, on an orbit tilted by 157 degrees. The map is flat. The owner chose to show Proteus as well, so that both directions can be seen.

Decision:
* The map Moons of Neptune starts Proteus and Triton from their places and speeds of 1 January 2000 of NASA JPL Horizons. Proteus goes counterclockwise like Neptune, Triton clockwise.
* The orbit of Triton is tipped into the map around the line where it crosses the equator. Only laid flat like the others, Triton would be up to 2.4 degrees off along its orbit.
* The bulge of Neptune pulls less on such a tilted orbit. The average over one turn is counted, 77 percent for Triton. After two years Triton is within 0.2 degrees of NASA; without this it would be 0.7 off. Proteus stays within 0.9, and would be about 110 degrees off around a round Neptune.
* A body that is dragged and goes on circling the same body keeps its direction. Round orbits lets a moon held by its planet keep its direction too. Before, both turned Triton around. The same now holds for any other body that goes backwards, such as Halley's comet.
* Five rings are at their measured places. The arcs in the ring Adams are not drawn: they change, and two of the four were gone by 2009. The page says so.
* The planet is pale here, because NASA says that the famous deep blue was made for the pictures. On other maps it keeps the stronger blue, so that it can be told from Uranus.
* The button that brings a moon close works with Triton. It is torn apart at about 56,000 km, inside of the outermost ring.
* The drawing of thin rings is one file for Uranus and Neptune now. neptune-check.js is the thirty-seventh check.

Boundaries:
* The distance between Triton and Proteus on the map is not real, since their orbits lie in quite different planes. The page says so, and nothing is built on it.
* Left out are the 14 other moons, the pull of the rings and that of the Sun. The mass of Proteus is hardly known: its error is almost as large as the number.
* That Triton comes closer by tides is told and not played. The 28 billion years come from the abstract of one study.
* The north pole has its winter night from about 1964 to 2046. Its look and the light on it are drawn.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of the other maps.

---

## D-v3-126: The world of Pluto, a pair around a point between them

Status: accepted by the owner
Date: 2026-12-27

Context: Last step of the zoom to the planets. Charon has an eighth of the mass of Pluto, so both circle a point outside of Pluto. Four small moons circle both. The owner chose to mark that point and to show all four.

Decision:
* The map Pluto and Charon starts all five moons from their places and speeds of 1 January 2000 of NASA JPL Horizons. After two years all are within 0.3 degrees of NASA, the small ones measured from the common center of mass.
* NASA counts the pole of a dwarf planet by its turning, so for Pluto its north points to the south side of the Solar System. The places are turned over once. Like all maps this one is seen from the north side: everything goes clockwise. The small sign of Charon on the large map goes clockwise now too.
* The common center of mass is the middle of the map. The cross that marks it everywhere gets a name here when one comes close. Its place, about 2,130 km from the center of Pluto, is computed from the masses.
* Pluto and Charon are drawn in their true size as soon as that can be seen, or Pluto would cover the point. The four small moons are dots, far larger than they are. The page says so.
* A moon that is dragged or added around a pair circles both in the direction in which the heavier one turns. Before, it always went counterclockwise.
* No dashed circle and no button that brings Charon close: the rule for tearing holds for a light body beside a heavy one.
* On maps of the Solar System the way into a world shows up only while the view is nearer to that planet than to the Sun. Pluto is so far out that its button would otherwise stand there from the start.
* The origin of Charon is told as open: a collision, or caught, as a study of 2025 finds more likely.
* pluto-check.js is the thirty-eighth check.

Boundaries:
* The masses of Styx and Kerberos are hardly known. They are so light that nothing here depends on them.
* The small moons turn fast, with axes that lie on their sides. A flat map shows only whether they turn more with or against the others.
* The pole seen here lies in its winter night from about 1988 to 2108. Ground and light are drawn.
* The pull of the Sun is left out.

Not changed: physics core, integrator, time step, tolerances of earlier checks, numbers of the other maps.

---

## D-v3-127: Repairs after the joint review of the seven worlds

Status: accepted by the owner
Date: 2026-12-27

Context: With the worlds of seven planets finished, all of them were looked at together. Six things were found and the owner asked to repair them.

Decision:
* Measure no longer offers an orbit inside a planet. The smallest one is 1.05 times farther than the place where the new body would touch the planet or be torn apart by it. This holds on all maps and depends on what is added.
* The worlds of planets open at speed 10 from everywhere: from the large map, from their buttons and from a link. Before, only the visit from the large map did.
* The button of the scene just opened is brought into view, sideways in its row. The page itself does not move.
* Near a planet the Measure panel counts in kilometers and starts with a distance that fits there. Around stars it stays with AU.
* All seven worlds say how much faster their clock runs than on the large maps. Uranus and Neptune now promise a degree, not 1.5: the checks find 0.8 at worst.
* What the seven checks have in common is in src/dev/shared/moons.js. Their output before and after is the same, letter by letter.

Boundaries:
* An object about as heavy as the planet itself does not circle it. It starts at rest, and the page says so.
* A star that feeds a black hole close beside it has no room for a planet near it. An orbit offered there does not last.

Not changed: physics core, integrator, time step, tolerances of earlier checks, starts of all maps.

---

## D-v3-128: Compare, one start by two laws of gravity

Status: accepted by the owner
Date: 2026-12-27

Context: Visitors read that orbits turn by Einstein's correction and not by Newton, but could see only one of the two at a time. Two whole maps side by side were considered and found too much for what they teach.

Decision:
* On four maps a button Compare runs the same start twice on one map: in color by the law of the toolbar, as a pale copy by another one. The maps are Mercury, the two neutron stars, the center of the Galaxy and Rosette, where the turn of an orbit is known.
* Einstein's correction stands beside Newton, precise. The simple way of computing has an error of its own that would hide the effect, so Einstein takes its place while the comparison runs, and it comes back afterwards. Who chooses the simple way by hand is told that the difference is an error of computing.
* The line at the bottom of the map gives both turns in the same unit, measured from the computed paths.
* Both copies begin at the same place and share clock and steps. Each moves exactly as it does alone; this is checked to the last digit.
* Compare and Twin use the same second map, so only one of them runs at a time. As with Twin, nothing is torn apart or merged meanwhile. Restart and copied links keep the comparison.

Boundaries:
* Where the two part, it is not only the turn: one turn takes slightly different times by the two laws, so one copy runs ahead. The page says so.
* At Mercury and the neutron stars the copies cannot be told apart by eye. The page says so and points to the numbers.
* Einstein's correction is the first correction, not the whole theory (D-v3-065 and the panel How gravity is computed).
* No graph, no second screen, no notebook.

Not changed: physics core, integrator, time step, solvers, tolerances of earlier checks, all maps while Compare is off.

---

## D-v3-129: Weigh, the mass of what a body circles

Status: accepted by the owner
Date: 2026-12-27

Context: Students can already find the mass of Jupiter from its moons by hand, with the stopwatch and the average distance of the Measure panel. The page itself never said what such an orbit tells.

Decision:
* The Measure panel has a button Weigh, named after what the chosen body circles. It works on every map where Measure works, not only at Jupiter.
* It wakes up after one full turn, and the answer comes only when it is pressed, so that students can work it out first.
* The mass follows from the time of that turn and the size of the orbit by Newton's version of Kepler's third law. The mass the map really uses stands beside it.
* An orbit weighs both bodies. From a thousandth of the mass of the center on, what circles is named and counted too.
* Where the two differ by more than one percent, the page names the reason if it can tell: another body inside the orbit, the Sun outside the map, or gravity so strong that Kepler's law no longer holds. Otherwise it says that it cannot tell.
* Near planets the Measure panel gives distances in kilometers and in AU. Since D-v3-127 it gave kilometers only, and exercises that use AU could not be done there. Days have two decimals below 100 days, years five below a tenth.

Boundaries:
* The maps were built from known masses. This is an exercise in the method, not a measurement of real bodies.
* Only the first full turn after choosing a body counts. An edit starts the measurement anew.
* The limits of one percent and of a thousandth are our own choice.

Not changed: physics core, integrator, time step, tolerances of earlier checks, all maps.

---

## D-v3-130: The page check in four parts

Status: accepted by the owner with the pull request that brings it
Date: 2026-12-27

Context: The page check ran as one job. On a slow machine of GitHub it reached the limit of ten minutes and was cancelled, though nothing had failed. The check of D-v3-128 was also missing in the list of GitHub and never ran there.

Decision:
* On GitHub the page check runs as four jobs at once, scenes, computer, phone and rest, each on a machine of its own. At home one command still runs everything.
* release-check.js fails when a file of src/dev or a part of the page check is missing in checks.yml.

Not changed: what is checked, the limit of ten minutes, the patience for one answer of the browser.

---

## D-v3-131: Real maps open with the precise way

Status: accepted by the owner
Date: 2026-12-27

Context: The simple way keeps the energy well, but bodies slowly arrive at a wrong place. Measured on the 25 maps with real distances: in the Solar System Mercury was 16 degrees off after 10.7 years, while energy had changed by one part in a million. The step in time and the softening of the force cause about half of it each, so a shorter step alone would not help. The precise way of D-v3-062 removes both.

Decision:
* A map with real distances opens with "Newton, precise", unless the scene names Einstein's correction. Invented maps, the two accepted presets, mergers and lenses open as before.
* A choice made in the list goes with the visitor from map to map, as before. A link that names a way opens with it; an old link that names none opens like the map.
* Compare still shows Einstein in color and precise Newton pale, unless the visitor has chosen the law by hand.
* The line about the turning of an orbit appears where it did before, not for every selected body.
* Two black holes or neutron stars that come close within one step now become one. Before, two giants could fall through each other between two looks and fly apart with a false speed. Ordinary bodies had this rule since D-v3-097.

Boundaries:
* Precise computing is not a forecast. The maps are flat, some start values are rounded and small bodies are missing. The page only solves its own equations well.
* Bodies cost one to three times the work of the simple way. With the processor held back six times, the Solar System at speed 30 ran at two thirds of its former pace; it was already too slow for that speed before. That pace is enough for speed 9.
* Swarms and other weightless points are still computed the simple way.

Not changed: physics core, integrator, the precise way itself, the step, tolerances.

---

## D-v3-132: Is energy enough?

Status: accepted by the owner
Date: 2026-12-27

Context: Second part of the work on numerical accuracy. Energy is the usual test of a computed orbit, and the page shows it. D-v3-131 measured that the simple way keeps the energy to one part in a million while Mercury is far from its place. Published work says the same: Rein, Brown and Tamayo 2019 (energy alone is not a sufficient measure), Chin 2007 (the energy error stays periodic, the error of the place grows).

Decision:
* Whoever chooses the simple Newton can press Compare on every map with real distances. The map goes on the simple way in color, the pale copy runs the precise way from the same start.
* One line at the bottom names a body, how many degrees it is behind or ahead of its pale copy, and the largest error of the energy since the start. It tells of the chosen body, or else of the one that is farthest from its place.
* The angle is seen from what the body circles and counts on past a full turn.
* Compare no longer puts Einstein in the place of a simple way chosen by hand. Where nobody has chosen, the four maps of D-v3-128 show Einstein beside Newton as before.
* The field guide has an entry with both papers.

Boundaries:
* The precise copy stands for the right place. Its own error is below a millionth of a degree after 3,000 steps on these maps, except after very close encounters (D-v3-131). It is right for our equations, not a forecast.
* The energy is measured once per picture, so a short peak between two pictures can be missed.
* The number holds for the step and the softening of this page, not for simple methods in general.

Not changed: physics core, integrator, both ways of computing, the way a map opens.

---

## D-v3-133: Repairs after the tenth revision

Status: accepted by the owner
Date: 2026-12-27

Context: The tenth revision of the code found one real error and five small things. The list of drawing sizes for the graphics card had 13 rows, and Neptune was number 14. The card read past the end of the list, where WebGL allows any value. With a zero Neptune and its rings vanished from their own world while Beauty was on.

Decision:
* The sizes are listed by name, and the page refuses to start when a kind of body has none. Every headless check that loads the drawing sees it.
* Compare tells no angle for a body whose orbit has another energy than that of its copy, by more than a tenth of the pull there. It says that the two go different ways. The tenth is chosen. Past a full turn the line counts turns instead of degrees.
* Checks were added for three things they had missed: the mass of the Moon is told when the Earth is weighed, the heaviest inner body is named as the reason for a gap, and the hint about Compare appears when the simple way is chosen.
* On GitHub the comparisons of six planets with NASA run as a job of their own, moons.

Not changed: physics core, ways of computing, tolerances, what is checked.

---

## D-v3-134: True sizes around planets

Status: accepted by the owner
Date: 2026-12-28

Context: The Moon looked too close to the Earth. Its distance is right, 60 radii of the Earth, but at the usual view the Earth is drawn about 11 times and the Moon about 25 times too big. The page said so only in the long text about the map.

Decision:
* All seven worlds of planets have a button, True sizes. It draws sizes and distances in one scale. A body too small to see is a dot of 1.2 pixels in radius.
* One line on the map always says how many times too big bodies are drawn, as they are drawn at that moment.
* A new start of the same map keeps the choice. Another map ends it, and so does the switch Sizes. A copied link does not carry it.
* The mark of the center of mass is left out where it would cover a planet of true size.

Boundaries: black holes and neutron stars keep the size they are drawn with and are not counted in the line. Large maps have no such button: there almost everything would be a dot.

Not changed: physics core, places and motion of bodies, the usual way of drawing.

---

## D-v3-135: Invisible mass goes where the tap is

Status: accepted by the owner
Date: 2026-12-29

Context: Two small faults came up while a film about the Coma cluster was prepared. The map without dark matter says "tap the middle" to put the mass back, but a galaxy lies there: the tap chose the galaxy and added nothing. And after Delete the pink gas stays on the map without any pull, which the page did not say.

Decision:
* While invisible mass is being added, galaxies do not catch the tap: the mass goes where the finger is. A tap on another invisible mass still chooses it.
* Delete of an invisible mass tells that the pull of its hot gas is gone too, and that the pink cloud stays only as a picture. The text of the Coma cluster says the same.

Boundaries: with any other object chosen, a tap on a body still chooses that body. The gas is still not computed as a mass of its own.

Not changed: physics core, forces and motion in clusters, all other maps.

---

## D-v3-136: Nebulae that visibly change

Status: accepted by the owner
Date: 2026-12-30

Context: All five nebulae change with the years: four grow, the Pillars shrink. But they opened at speed 1, where a whole story takes about two hours, and each map opened at 1 again. To a visitor the clouds stood still unless the timeline was moved by hand.

Decision:
* Nebulae open at speed 8. A whole story then takes one and a half to two minutes and stops at its end. At 9 it would take about a minute, but the lines of the story near today would pass in a second or two.
* The button Today shows the cloud as it is today and pauses. The next map, or a new start, runs again. A pause made by the visitor stays, as before.

Boundaries: sizes, ages and speeds of the gas follow the same published values; only the clock of the page runs faster. The slider of the speed works in both directions as before. On a very slow device the story takes longer.

Not changed: physics core, drawing, all other maps. This replaces the boundary in D-v3-079 that nebulae open at 1.

---

## D-v3-137: One row above the map

Status: accepted by the owner
Date: 2026-12-30

Context: Header, kinds of scenes, scenes and tools stood in three or four rows above the map. On a phone of 440 by 760 pixels they left 352 pixels of height for the map, on a laptop of 1366 by 650 they left 420. On a phone many scenes also lay beyond the edge of their row.

Decision:
* One row remains. Its first button names the open scene and opens the list of all scenes under the names of their kinds. Pause, Restart and speed are always in the row, Tools opens the rest.
* What fits stays in the row: zoom from 760 pixels of width, How to play from 900, adding a body from 1120, the buttons for a chosen body from 1560. Below that they are the first things under Tools.
* A choice closes the menu, except zooming, which is pressed several times in a row.
* The name of the project stands in the line at the bottom. On a phone on its side that line is hidden, as before.
* The map is now 478 pixels high on that phone and 549 on that laptop.

Boundaries: another scene takes one press more than before. A browser without popovers shows everything in the row, which then wraps.

Not changed: physics core, scenes, their order and their links. The kinds of scenes are headings now and no longer buttons.

---

## D-v3-138: Ten famous black holes

Status: accepted by the owner
Date: 2026-12-30

Context: The sandbox had black holes of any mass, but almost none with a name. The owner asked for the best known ones, with where they are, what is known about them and which class they belong to.

Decision:
* Ten holes can be added to any map outside the galaxies: Gaia BH1, Cygnus X-1, Gaia BH3, the candidate in Omega Centauri, Sagittarius A*, the hole of Andromeda, 3C 273, M87*, Holm 15A and TON 618. Each has its published mass, its place, how it was weighed, how sure that is, and links to the papers.
* Where papers disagree, the card gives both numbers: Omega Centauri, Andromeda, M87* and TON 618. The hole in Omega Centauri is called a candidate.
* Every black hole now tells its class by mass: stellar up to about 100 Suns, intermediate to 100,000, supermassive above, ultramassive over 10 billion. The borders are a convention, and the field guide says so.
* The card of every known body now shows its sources, not only the field guide.
* The guide no longer rests on Wikipedia for the heaviest hole, and says that the mass often given for Phoenix A was never measured.
* The holes in the scenes of the Galaxy center, Cygnus X-1 and Gaia BH1 carry the same cards.

Boundaries: the ages are invented and only set how bright the disc is drawn. Holes do not spin and are drawn much too large. A giant pulls everything on a small map to itself; the page says so when it is added. The jet of M87 is not drawn yet. No picture of a telescope is copied.

Not changed: physics core, orbits, scenes and their links.

---

## D-v3-139: Black holes in one scale, and where Einstein's formula ends

Status: accepted by the owner
Date: 2026-12-30

Context: On ordinary maps the famous holes look almost alike, although the widest is four billion times wider than the narrowest. The owner asked for a map that shows it, and for a repair of a line that told a turn of billions of degrees after a second giant was added in the center of the Galaxy.

Decision:
* A new scene in Objects, Black holes by size. The ten holes stand in one row and one scale, with the Moon, the Earth, the Sun and the orbits of the Earth and Neptune between them as a measure. Every width is true.
* A button leads to the next larger one, a slider to any. A line tells how wide it is and how many times wider than its smaller neighbor. The panel shows its card with the sources.
* A hole is drawn as wide as the horizon of one that does not spin. The text says that spinning ones are narrower, at most by half, and that the shadow a telescope sees is wider.
* Widths of holes are told in two digits, because their masses are not known better.
* The row is a part of its own and takes any list of objects with a known width. Known stars can use it later.
* The formula of 1915 for the turn of an orbit is told only where it is right to 5%, below G M / (c2 p) = 0.01. Beyond, the line says that gravity is too strong for it.

Boundaries: holes do not spin here and have no discs in this scene. The two orbits are drawn as circles. Nothing can be added, and the scene has no link of its own, like the other scenes in Objects.

Not changed: physics core, orbits, all other scenes. Mercury, S2 and the other orbits the formula was told for keep their numbers.

---

## D-v3-140: Repairs after the eleventh review of the code

Status: accepted by the owner
Date: 2026-12-30

Context: The review of PR #97 to #103 found no serious error, but three small ones on the page, wrong labels in the list of sources, a check that had grown too long, and eight planted errors that no check noticed.

Decision:
* A start opened from a link runs again after Today, like a scene from the list. A pause the visitor made stays.
* In Black holes by size the button goes on from the thing the panel tells about, also when the slider stands between two. A quick second press on the way to the last one arrives there. Restart ends a ride that has just begun.
* In tools/sources.json pages of Wikipedia are called Encyclopedia and pages of OpenStax Textbook, no longer Official page. Two single labels are gone, and one page of NASA has one address instead of two.
* docs/SOURCES.md says how many sources there are, counted from the list each time it is made.
* release-check guards the labels, the addresses, and that docs/SOURCES.md was made from the list.
* tools/check-page.js is divided: the browser and the controls have files of their own.
* All eight planted errors are now noticed: the reach of the drawing of Uranus, the limit at which Compare tells no angle, a pause before Today, the rim of a hole, the names in the row, the saved picture of the row, the words where gravity is too strong for the formula of 1915, and the zoom value the row must not show.

Boundaries: the labels say what kind of page a source is, not how good it is. The pages of Wikipedia and OpenStax are still in the list.

Not changed: physics core, orbits, scenes, links and all drawings.

---

## D-v3-141: The jet of M87, drawn as a drawing

Status: accepted by the owner
Date: 2026-12-30

Context: The card of M87* said that its jet is not drawn. The owner asked for it, as a drawing that says what it is.

Decision:
* On maps where galaxies move the jet of M87 is drawn as long as it is seen, 5,000 light-years, in the scale of the map. Zooming in shows it. Its direction on the sky, its width and the places of its bright knots are measured.
* Beside the hole M87* it is a drawing: the real jet is more than a million times longer than the hole is wide. The name on the map says "not to scale".
* One jet, not two: the other one is dark, because its light goes away from us.
* The field guide tells how long it is in truth, why a knot seems faster than light, and that taking energy from a spinning hole is what models say, not a measurement.

Boundaries: colors, brightness and the soft end are invented. The knots stand still. In Black holes by size and on maps of clusters there is no jet: every width is true in the one, and it would be far too small on the other.

Not changed: physics core, orbits, scenes and links. The jet has no mass and pushes nothing.

---

## D-v3-142: Restart, the width of the jet and its name, repaired after an outside review

Status: accepted by the owner
Date: 2026-12-31

Context: An independent review of the changes from PR #100 to #105 found three faults, and a second look the words about holes that spin. All were repeated or calculated here before the repair.

Decision:
* In Black holes by size, Restart ends the ride to the next one and goes back to the first place, at once, on the way or after it. Before, the slider went on. D-v3-140 called this repaired, and it was not: the check had set the slider to zero by itself, which the page never did. Now the page check presses the real buttons.
* The jet of M87 is 6.5 degrees wide where it is half as bright as in its middle. That is what the paper measured, in radio waves. Before, its outer edge was that wide and the half brightness only about 3.7 degrees. This changes the drawing of D-v3-141.
* The name of the jet stands only beside a part that is on the map, and the edge of the map does not cut it.
* At the end of the row the hint of the button says that it goes back to the smallest one.
* The text of Black holes by size no longer says that a spinning hole is at most half as wide. That holds for a coordinate only. The area of its horizon is at most halved, and it is not a sphere, so one width cannot describe it. This corrects D-v3-139.

Boundaries: how softly the jet fades to its sides is invented. The bright knots are drawn over it and make the middle brighter where they are.

Not changed: physics core, orbits, scenes and links.

---

## D-v3-143: Fourteen famous stars

Status: accepted by the owner
Date: 2026-12-31

Context: The sandbox could make a star of any mass and age, but none with a name except the Sun. The owner asked for the well-known ones, with their true size and color. Our model of a star comes near measured stars, but does not meet them: it made Sirius A 2.14 times as wide as the Sun, and 1.71 is measured.

Decision:
* Fourteen stars can be added to any map outside the galaxies: Proxima Centauri, Alpha Centauri B and A, Sirius A, Vega, Arcturus, Aldebaran, Polaris, Rigel, Deneb, Antares, Betelgeuse, VY Canis Majoris and UY Scuti. Each has its published mass, size and temperature, its distance, how sure all that is, and links to the papers.
* The card tells three things apart: what is published, the brightness that we calculate from it, and what comes from our model.
* The published values hold for the star of today. When its age or mass is moved, or it swallows something that counts, it becomes a star of our model, and the card says so and shows no papers. The button As published brings all of it back.
* UY Scuti is not called the largest star. Its size hangs on a distance that is poorly known, and its mass was never measured: here it is what our model leaves of a star born with 25 Suns, and the card calls it our estimate.
* Where papers give a range, the middle is used and the card says so: the masses of Antares and Betelgeuse.
* Sirius A in its own scene is the published star. Its mass and the orbit are as before.
* The size slider of stars now ends at 2,000 Suns instead of 1,500, or UY Scuti would not fit. Small numbers on the card keep three digits: 0.00152 Suns, not 0.002.

Boundaries: many published values are themselves results of models; the stories say which. Stars are drawn as balls, though Vega is flattened. Colors follow temperature, so red giants look orange. The place on the age slider is chosen, not measured. When a slider is moved, the size can jump from the published value to that of the model.

Not changed: physics core, orbits and links.

---

## D-v3-144: How big are stars

Status: accepted by the owner
Date: 2026-12-31

Context: The famous stars can be added to any map, but there they stand among orbits and their sizes are compressed. The owner asked for the well-known comparison in which the Sun is huge beside planets and tiny beside giants, with true size and color.

Decision:
* A new scene in Objects, How big are stars? The fourteen famous stars and the Sun stand in one row and one scale, from the Earth and Jupiter to UY Scuti, with the orbits of the Earth and Jupiter as a measure. It uses the row of D-v3-139.
* Sizes known only to a twentieth or worse are told in two digits and with "about": Rigel, Deneb, Antares, Betelgeuse, VY Canis Majoris, UY Scuti. UY Scuti is always told with "if its distance is right" and never called the largest star.
* When the age or mass of a star is moved, the line calls it our model, and the row makes room. As published brings it back.
* With Beauty on, stars in a row have their painted surface, but no glow and no swelling, because both would change the width. This holds for the Sun in the row of black holes too.
* The field guide has a new part, How big stars are: from an angle to a size, with a small task; why records keep falling; why Stephenson 2-18 is not in the row; why red giants look orange.

Boundaries: stars are balls with a sharp edge here; real giants have soft ones, and Vega is flattened. Neighbors among the largest may really stand in another order. The patterns on the surfaces are invented, and with Beauty on the colors are deeper than real ones. The orbits are drawn as circles.

Not changed: physics core, orbits, links, and all other scenes.

---

## D-v3-145: Whose size it is

Status: accepted by the owner
Date: 2026-12-31

Context: Two reviews of the last five changes found the same kind of fault in several places: something is no longer the measured thing, but the page still speaks as if it were. Betelgeuse at the end of its life was told as "about 52 km wide" without a word about our model, its neighbor was compared with "Betelgeuse", and Gaia BH1 with 548 Suns kept the story that its mass is well known, 9.3 Suns, and the papers. The reviews also found six places where a fault would have passed all checks.

Decision:
* A famous black hole is as published while its mass is, to half a percent; a quasar must still shine too. After that the card says our model, shows no story and no papers of the real one, and As published brings it back. Until now this rule held for stars only.
* In a row of one scale everything with another size than the real one is told as our model: a star at another age, as a cloud and after its death, a hole, a planet, the Sun. Its neighbor is then compared with "our model of" it.
* The short note on the cards of Antares and Betelgeuse gives the published range of their mass and says that we use the middle.
* Moons that are on the map as real bodies are found by an id, not by their English name. Physics, objects and simulation decide nothing by a name or label that is shown; layers-check.js looks for it.
* The papers on the cards of all famous stars and black holes are compared with a list written by hand. Before, a wrong paper agreed with itself.
* New checks: the glow of stars on ordinary maps, no glow and no swelling where widths are compared, everything drawn that is partly on the map, names clear of the jet, As published right after the sliders were separated, the tooltips of Next larger and Start again.
* Numbers on the cards are written with one shared formatter, which is faster. The words are the same.

Boundaries: outside the rows a planet or the Sun with changed sliders still keeps its story, as before. A hole that swallows enough also counts as changed. The check for names looks for the usual ways to compare words, not for every possible one.

Not changed: physics core, orbits, scenes and links.

---

---

## D-v3-146: A merger tells its energy

Status: accepted by the owner
Date: 2026-12-31

Context: On 32 maps black holes and neutron stars can become one. The missing mass was right, and the page said that it left as gravitational waves, but nothing was seen and no energy was told. A trial showed a second gap: the map of the Solar System joins two holes of 10 Suns when they are 0.3 AU apart, where waves alone would need more than a trillion years. A ripple without a word about that would teach something false.

Decision:
* After every merger of compact bodies the page tells the mass that left as waves, its energy by E = mc², and how many Suns would give as much light in 10 billion years, each as bright as the Sun today. Gas thrown out is told apart. This holds for a small body swallowed whole by a giant and for the three merger scenes too.
* Three rings run over the map from the place where the bodies met. They are a drawing with a clock of its own, about four seconds long, as large on every map and at every speed. They move nothing. For visitors who asked their device for less motion there are no rings, only the words.
* If waves alone would have needed 100 years or more from the distance at which the map joins the two, the page says so with the number, by the formula of Peters for a round orbit. In the Playground one unit counts as 1 AU, as it already does for starlight.
* The field guide gains three entries: the energy, mergers on ordinary maps, and collapsing stars, from which no waves have been found in the searches published so far.
* The formulas are in src/simulation/wave-energy.js: numbers in, numbers out.

Boundaries: orbits on ordinary maps still do not shrink by waves; that would be far too slow to see. The time left holds for a round orbit; bodies thrown at each other can meet sooner in nature. Mass and distance read from a signal are the next step.

Not changed: physics core, orbits, when bodies join, masses after mergers, links.

---

---

## D-v3-147: What LIGO reads

Status: accepted by the owner
Date: 2026-12-31

Context: The three merger scenes already lose energy by the formula of Peters and show the tone in hertz. Nobody could see what a detector learns from that: the mass from the tone, and then the distance from the strength.

Decision:
* A button What LIGO reads in the strip of the merger scenes opens a section in the panel beside the map, on a phone right under it. A first version lay over the map and covered the bodies.
* Mass: only the recorded tone is used. While a round orbit shrinks, pitch^(-8/3) falls along a straight line, and its slope gives the chirp mass. The page shows the value put in beside it.
* No mass is told before two waves have passed, nor when the tone falls in between or the line is not straight: such orbits are not round, and the simple formula would give a wrong number. The page says why.
* Distance: a slider from 10 to 1,000 megaparsecs sets how far we are. The page tells the strength on arrival, what it does to the arms of LIGO, and the distance that follows from mass and strength.
* Task: the page hides a distance. The visitor moves the slider until both strengths are the same, and presses Show.
* The values measured for the real event stand below, and why ours is too strong at the end: we look from straight above and use the simple formula up to the last orbit. The number is not adjusted.
* The field guide gains two entries, the stretching of waves by expanding space among them. The page leaves that out and says so.
* The formulas are in src/simulation/wave-reading.js: numbers in, numbers out. Very large and very small numbers are written in src/ui/numbers.js.
* At the bottom of the page one body is now called a body.

Boundaries: seen from straight above only; no spin, no noise, no tilt slider. The chosen distance is not part of a copied link.

Not changed: physics core, orbits, mergers, sound, drawing of the waves, links.

---

## D-v3-148: UY Scuti is closer and smaller

Status: accepted by the owner
Date: 2026-12-31

Context: Since D-v3-143 UY Scuti stood last in the row of stars, 1,708 Suns wide, from a distance of 9,500 light-years taken in a paper of 2013. No newer distance had been looked for. Gaia Data Release 4, published on 3 December 2026, lists a parallax of 0.572 +/- 0.023 thousandths of an arcsecond. That is about 5,300 to 5,700 light-years, ten errors away from the old value.

Decision:
* UY Scuti is shown 1,000 Suns wide: the angle measured in 2013 times the new distance, 950 to 1,030 with and without the bias that Gaia lists. The card says that this is our calculation, and tells the old value too.
* In the row it stands before the orbit of Jupiter. The row ends with VY Canis Majoris. Nobody is called the largest star.
* The line in the row says "by its newest distance" in place of "if its distance is right".
* Its mass was never measured. Our estimate starts from 20 Suns at birth in place of 25, as for KW Sagittarii in the same paper, which has the same width.
* The task in the field guide now uses the measured distance.
* The line about published values in its card says that the size is our calculation and the mass our estimate. This was missed at first and came with D-v3-149.

Boundaries: the parallax of a boiling giant is less sure than its error says. A link copied earlier shows the star with the new values.

Not changed: physics core, other stars, scenes and links.

---

## D-v3-149: One ray of light, by the exact law

Status: accepted by the owner
Date: 2026-12-31

Context: First step toward an exact picture of a black hole. Until now light on this page was bent by the simple formula for light that passes far away, and the drawing of a disc uses an approximation.

Decision:
* New scene One ray of light in Objects. A hole from the side, light from the left. A slider sets the aim, from 0 to 10 radii of the horizon.
* The path follows Einstein's exact law for a hole that does not spin, computed in light-path.js. Beside the turn stands what the simple formula says.
* The task is to find the edge of the dark spot by hand: 2.598 radii of the horizon, where light is just caught.
* The button Many rays shows which rays end in the hole and which pass.

Checked: the turn agrees with the exact integral to a millionth down to a closest point of 1.51; the edge is right to six digits; at the edge of the Sun light turns by 1.75 arcseconds.

Boundaries: no spin, no gas, no change of color by gravity. Distances are drawn in the usual coordinates, in which the horizon is a circle of radius 1. The mass of the hole changes nothing in the picture, because all lengths are counted in its horizon.

Not changed: physics core, lens scenes, discs, other scenes and links.

---

## D-v3-150: Repairs after the thirteenth revision

Status: accepted by the owner
Date: 2027-01-02

Context: Five changes, from gravitational waves to the ray of light, were read again by four reviewers. Every finding was repeated before this repair.

Decision:
* A merger on an ordinary map names the distance within which the map joins two bodies, and says that the time in nature is for a round orbit that wide. Before, it read as if the two had been exactly that far apart.
* The measured chirp masses say whether they hold for the tone on Earth or at the pair itself. The scene of 2017 now links the paper that has its number.
* A scene that is chosen again starts What LIGO reads from the beginning, as How to play promises. Restart still keeps the slider.
* A pair that waits after Restart is told by its distance, not as missing.
* One ray of light: no Beauty button, the right name of the law at the bottom of the page, the colors of the many rays in words, and the hole stays chosen after a tap beside it.
* Speed cannot be moved where nothing moves, as Run already could not.
* UY Scuti: the card names its number in the Gaia Archive, and the field guide gives the span with the errors of distance and angle, about 920 to 1,080 Suns. The row of stars says that this size is our calculation.
* The physics contract and the manifest name the exact path of light and its limits.
* New checks look at how the rays are drawn, at the saved picture, at the finger on the hole, at the words of the LIGO panel and at the measured values.

Checked: the thirteen faults that no check had caught in the revision were put into copies again, and each is caught now.

Not changed: physics core, how anything moves, scenes and links.

---

## D-v3-151: How a black hole looks, computed

Status: accepted by the owner
Date: 2027-01-02

Context: Second step toward an exact picture of a black hole. The discs on other maps are a drawing with an approximation. Here is one scene in which every point is computed.

Decision:
* New scene How a black hole looks in Objects. A hole that does not spin, with a thin flat disc of gas, seen from far away. A slider tilts the view, from straight above to 5 degrees above the disc.
* The paths of light follow the exact law of D-v3-149. The gas is seen directly, once more around the hole, and a third time as a thin ring. Further rings are too thin to see and are left out.
* How bright the gas is at each distance follows Page and Thorne, 1974. Motion and gravity change it as in Luminet, 1979.
* Straight light shows the same disc without bending. Names says what is what and marks the horizon and the edge of the shadow with dashes.
* The picture is computed by the processor, not by the graphics card, so it is the same on every device, and there is no second drawing to keep alike. It is computed when something changes, and then only shown. While the slider moves, a coarse picture is shown, with fewer points on a slow device.
* The printed closed formula of Luminet has one third where one half belongs. The formula used here was derived from the integral of Page and Thorne. Only that agrees with the numbers and figures of the same paper.

Checked: 280 places of the disc agree with an integral of the path to 0.01 percent; the brightest gas is at 9.55 M; curves of equal light cross where two figures of 1979 have them, within the accuracy of reading them by eye.

Boundaries: chosen for the eye are the outer end of the disc, the colors and the temperature of 4,500 K. No spin, no stars behind, no thickness, no light that shines through the disc. The gas is equally bright all around, so nothing moves.

Not changed: physics core, discs and lenses on other maps, other scenes and links.

---
