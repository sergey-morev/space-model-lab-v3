ACCEPTANCE_CRITERIA.md - Space Model Lab v3

Status: ACTIVE CANONICAL ACCEPTANCE CRITERIA
Project line: Space Model Lab v3
Source marker: SML-V3-CANONICAL
Date: 2026-06-23
Revision: 2026-12-23, rewritten to match the project (D-v3-064). The earlier text, with the records of finished milestones, is in the git history.

This document says when a change is accepted. It is binding for implementation and review. The owner decides; a check that passes is evidence, not a decision.

---

1. Every change

* It does what was asked. Other findings are reported, not built.
* All checks of section 2 pass, and the output or a commit hash shows it. "Done" without either is not accepted.
* The accepted core, the two accepted presets, the constants in config.js, baseline.js and every tolerance stay as they are, unless an accepted decision says otherwise.
* A scene is fitted to a tolerance, never a tolerance to a scene. No test is skipped or loosened to get a pass.
* A new file has a line in MANIFEST.md. A change of scope or of rules has an entry in docs/DECISION_LOG.md.
* What can apply to every tab applies to every tab, or the scene has a written reason in src/simulation/rules.js (D-v3-049).
* A number taken from the literature has a source in docs/SOURCES.md. A number that is invented says so on the page.

Status words: ACCEPTED, ACCEPTED WITH LIMITATIONS, REJECTED, DEFERRED, NOT CHECKED. Say what was checked and what was not.

---

2. Checks

Every file src/dev/*.js runs with Node alone and ends with an error if something fails. GitHub runs all of them for each pull request. They use no browser, canvas or screenshot. tools/check-page.js uses the page itself in a browser, also for each pull request (D-v3-076); a new control has to be added there.

The physics is judged by invariants. Hashes of positions are a secondary diagnostic; pictures are never evidence about physics.

| Quantity, accepted baseline of 10000 steps | Limit | Observed |
| --- | --- | --- |
| NaN, infinity, change of the number of bodies or steps | none | none |
| Relative energy drift | 1e-3 | 4.290851857533e-11 |
| Momentum drift | 1e-9 | 7.808913380318e-20 |
| Relative angular momentum drift | 1e-6 | 3.213114654476e-15 |

A change that is not meant to touch the core must reproduce the observed values exactly.

---

3. The frozen star, planet and moon (D-v3-029)

hierarchy-check.js runs 50000 steps twice. Limits:

* initial momentum and distance of the barycenter from the origin: 1e-12 each
* peak relative energy drift 1e-3, momentum drift 1e-9, relative angular momentum drift 1e-6
* error of the barycenter's straight path: 1e-9
* distance of planet and moon within 0.03 and 0.12; of star and inner pair within 0.8 and 1.2
* at least 50 forward turns of the moon and 6 of the inner pair
* both runs end in exactly the same state
* position error of an isolated pair against the analytic answer after about one inner period: 1e-3
* recoil, shift and constant motion of the whole system change nothing beyond rounding

These checks cover a finite time. They do not show permanent stability. Both accepted presets are run by the checks only and have no tab on the page (D-v3-059).

---

4. Physics

* Gravity follows from mass, position and, where a solver says so, velocity. Nothing drawn on the screen has an effect on it.
* The step is fixed. The time between frames never becomes a physics step.
* A solver says on the page what it does, what it is for, what it cannot do and what it costs, and is checked against something known: an exact answer, a conserved quantity or a published number.
* The page makes no claim to show positions for a date.

---

5. Page

* It opens without errors at desktop size and at the size of a phone, with nothing cut off sideways.
* Bodies are visible at the start of every scene, and names stay inside the map.
* Play, restart, speed, zoom, selecting, dragging, adding, deleting and shared links work in every scene where bodies move.
* What is drawn, invented, enlarged or left out is said on the page.
* When a device cannot keep up, time runs slower and the page says so.
* A change that is only meant to tidy up is compared with the version before by tools/compare-versions.cjs: no view may differ.

---

6. Out of scope without a new accepted decision

Bouncing or breaking bodies outside the rules for tides and mergers, wormholes, positions for a date the visitor chooses (the worlds of six planets and of Pluto start from places of NASA for 1 January 2000), eclipse or mission planning, a 3D view, accounts or a server, a framework, a build step, dependencies of the project.
