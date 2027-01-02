MANIFEST.md - Space Model Lab v3

Status: ACTIVE CANONICAL MANIFEST
Project line: Space Model Lab v3
Mode: clean-room rebuild with visual inheritance
Source marker: SML-V3-CANONICAL
Date: 2026-06-23
Revision: 2027-01-02 (D-v3-151)

---

1. Purpose

This manifest defines the active source set for Space Model Lab v3.

It is a permanent project-control document.

It is not a temporary migration checklist.

It does not define a passing implementation phase.

It defines which documents, prompts, and future implementation files belong to the active v3 source tree.

If a file is not listed here, it is not active source.

---

2. Canonical rule

This repository is the only active source set. Each document has one version, at the path given here.

The line "Source marker: SML-V3-CANONICAL" in document headers is a leftover label from the original import. It carries no extra meaning.

---

3. Active root documents

The following root documents are active source.

PROJECT_SOURCE.md

Canonical repository path:

PROJECT_SOURCE.md

Purpose:

Defines the project direction, source authority, rebuild rationale, scope boundaries, and Codex operating rule.

Status:

ACTIVE

---

MANIFEST.md

Canonical repository path:

MANIFEST.md

Purpose:

Defines the active source set and prevents source drift.

Status:

ACTIVE

---

4. Active documentation files

The following documentation files are active source.

DECISION_LOG.md

Canonical repository path:

docs/DECISION_LOG.md

Purpose:

Records accepted v3 project decisions.

Status:

ACTIVE

---

LESSONS_INHERITED.md

Canonical repository path:

docs/LESSONS_INHERITED.md

Purpose:

Records operational lessons that constrain v3 implementation.

Status:

ACTIVE

---

PHYSICS_CONTRACT.md

Canonical repository path:

docs/PHYSICS_CONTRACT.md

Purpose:

Defines the physics model, non-goals, baseline contract, and invariant checks.

Status:

ACTIVE

---

ARCHITECTURE.md

Canonical repository path:

docs/ARCHITECTURE.md

Purpose:

Defines module boundaries, dependency rules, state ownership, and architectural constraints.

Status:

ACTIVE

---

ACCEPTANCE_CRITERIA.md

Canonical repository path:

docs/ACCEPTANCE_CRITERIA.md

Purpose:

Defines acceptance gates for source, architecture, physics, baseline, UI, render, and Codex output.

Status:

ACTIVE

---

5. Prompt files

prompts/codex_scaffold.md is the completed first task, kept for history. Do not run it again.

---

6. Repository structure

Section 7 is the full list of files. Other documents point here instead of repeating it.

No additional files should be created unless an accepted decision or prompt authorizes them.

Tool metadata directories such as .git/ and .agents/ are not source files.

---

7. Files

Runtime metadata

* package.json - minimal Node runtime metadata for ES module execution. It must not introduce dependencies, devDependencies, build tooling, framework tooling, or test tooling.

Documents

* README.md
* PROJECT_SOURCE.md
* MANIFEST.md
* LICENSE
* CHANGELOG.md - what each release brings, authorized by D-v3-104.
* CITATION.cff - how to cite the project, authorized by D-v3-104.
* docs/DECISION_LOG.md
* docs/LESSONS_INHERITED.md
* docs/PHYSICS_CONTRACT.md
* docs/ARCHITECTURE.md
* docs/ACCEPTANCE_CRITERIA.md
* docs/SOURCES.md - where numbers and claims come from, authorized by D-v3-051.
* prompts/codex_scaffold.md - completed, history only.

Repository settings

* .gitignore
* .claude/settings.json - agent attribution policy authorized by D-v3-034.
* .claude/skills/verify/SKILL.md - how an agent checks a change and tries to break it before the merge, authorized by D-v3-090.
* .github/workflows/checks.yml - automatic check run authorized by D-v3-036.

Recovery capsule

* 00_READ_FIRST.md - repo-local recovery checkpoint and read-first milestone summary. It points to canonical docs and does not replace them.

Local launch helpers

* tools/serve-local.js - no-dependency Node built-in local HTTP server for canonical browser preview at http://127.0.0.1:4173/.
* tools/check-page.js - opens the page in a real browser and uses every scene and every control, on a computer and on a phone screen, authorized by D-v3-076. Needs Chrome or Chromium; runs on GitHub.
* tools/page-check/browser.js - starts the browser and speaks to it for tools/check-page.js, authorized by D-v3-140.
* tools/page-check/controls.js - presses every control on one screen for tools/check-page.js, authorized by D-v3-140.
* tools/build-sources.js - writes docs/SOURCES.md from tools/sources.json, authorized by D-v3-095. Run by hand after a change of the list.
* tools/build-land.js - writes src/render/land.js from the coastlines of Natural Earth, authorized by D-v3-117. Run by hand.
* tools/sources.json - the list of sources, one row in one line, authorized by D-v3-095.
* tools/check-links.js - opens every link of the source list and names the dead ones, authorized by D-v3-074. Run by hand; needs the internet.
* tools/compare-versions.cjs - optional comparison of two versions of the page, picture by picture, authorized by D-v3-064. Not needed to run or check the project.
* start-space-model-lab.bat - Windows launcher that starts the Node local server and opens the canonical browser URL.

Browser entry

* index.html
* styles.css
* src/main.js
* sandbox/index.html - redirect for old links, authorized by D-v3-037.

Public presentation asset (owner-authorized screenshot/OG packaging):

* assets/cockpit-preview.png - real 1200×630 browser screenshot shared by the README and social preview metadata; presentation evidence only.

Configuration and state

* src/config.js
* src/state.js

Physics

* src/physics/gravity.js
* src/physics/integrator.js

Simulation

* src/simulation/presets.js
* src/simulation/reset.js
* src/simulation/step.js
* src/simulation/clock.js - fixed 60 Hz tick clock authorized by D-v3-032.
* src/simulation/diagnostics.js
* src/simulation/scenes.js - scene tabs authorized by D-v3-037.
* src/simulation/real-systems.js - published systems authorized by D-v3-041.
* src/simulation/waves.js - gravitational waves and mergers of black holes and neutron stars authorized by D-v3-043 and D-v3-045.
* src/simulation/wave-reading.js - mass and distance from the waves of a pair, authorized by D-v3-147.
* src/simulation/wave-energy.js - energy of the waves and time left before a merger, authorized by D-v3-146.
* src/simulation/pace.js - slower clock around giants authorized by D-v3-046.
* src/simulation/tides.js - bodies torn apart and drawn gas discs authorized by D-v3-045.
* src/simulation/events.js - scenes where something ends authorized by D-v3-045.
* src/simulation/rules.js - one rule book for all scenes, with reasons for exceptions, authorized by D-v3-049.
* src/simulation/starlight.js - planet temperatures and the habitable zone authorized by D-v3-048.
* src/render/zone.js - drawing of the habitable zone authorized by D-v3-048.
* src/simulation/nebulae.js - growing nebulae and their stories authorized by D-v3-047.
* src/render/nebula-glow.js - the five nebulae drawn by the graphics card, authorized by D-v3-087.
* src/render/nebula.js - drawings of the nebulae authorized by D-v3-047.
* src/simulation/rocks.js - asteroids and meteor streams as weightless points authorized by D-v3-060.
* src/render/belt-chart.js - chart of asteroid orbits authorized by D-v3-060.
* src/dev/links-check.js - copied links, new, older and broken ones, authorized by D-v3-108.
* src/dev/breakup-check.js - moons and planets torn apart by a planet or a star, authorized by D-v3-111.
* src/dev/look-check.js - the drawn Jupiter against published numbers, and turns by the clock of the map, authorized by D-v3-112.
* src/dev/earth-look-check.js - the drawn Earth and the phases of the Moon against NASA, authorized by D-v3-117.
* src/dev/north-check.js - every map is seen from the north, authorized by D-v3-118.
* src/dev/draw-check.js - width of planets, circle of tearing, shrinking bodies and lines to names as the map draws them, authorized by D-v3-113.
* src/dev/tide-check.js - height of the tide, two bulges, spring and neap tides on the days NASA gives, authorized by D-v3-115.
* src/dev/earth-check.js - the Moon under the pull of the Sun against positions from NASA, authorized by D-v3-114.
* src/dev/jupiter-check.js - the moons of Jupiter against positions from NASA, authorized by D-v3-110.
* src/dev/mars-check.js - the moons of Mars against positions from NASA, and the pull of its turning lump, authorized by D-v3-122.
* src/dev/saturn-check.js - the moons of Saturn against positions from NASA, authorized by D-v3-119.
* src/dev/rings-check.js - edges of the rings of Saturn, the place that keeps time with Mimas, moons torn apart in them, authorized by D-v3-120.
* src/dev/size-check.js - sizes and distances around planets in one scale, authorized by D-v3-134.
* src/dev/worlds-check.js - a visit to a planet leaves the large map as it was, authorized by D-v3-109.
* src/dev/release-check.js - one version and one license in all files of a release authorized by D-v3-104.
* src/dev/rocks-check.js - headless check of asteroids, meteors, the passing star and the moons of Jupiter authorized by D-v3-060.
* src/physics/solvers/index.js - list of the ways to compute gravity authorized by D-v3-062.
* src/physics/solvers/newton.js - the accepted core as one of them authorized by D-v3-062.
* src/physics/solvers/precise.js - precise Newtonian solver authorized by D-v3-062.
* src/physics/solvers/einstein.js - first correction of general relativity for any number of bodies authorized by D-v3-065.
* src/simulation/turning.js - measuring how far an orbit turns authorized by D-v3-065.
* src/ui/turn-panel.js - the line that shows it authorized by D-v3-065.
* src/dev/einstein-check.js - headless check of the correction and of the measuring authorized by D-v3-065.
* src/simulation/measure.js - distance of a body and a stopwatch authorized by D-v3-067.
* src/ui/measure-panel.js - the panel for them authorized by D-v3-067.
* src/dev/measure-check.js - headless check of the panel against Kepler's law authorized by D-v3-067.
* src/ui/body-menu.js - menu next to a body, with Duplicate and Delete, authorized by D-v3-097.
* src/ui/how-to-play.js - short guide for visitors authorized by D-v3-103.
* src/ui/menus.js - list of scenes and menu of tools above the map, authorized by D-v3-067 and D-v3-137.
* src/ui/speed-panel.js - speed test on the map authorized by D-v3-068.
* src/dev/speed-check.js - headless check of the speed test authorized by D-v3-068.
* src/ui/speed-table.js - results of all speed tests authorized by D-v3-069.
* src/ui/solver-guide.js - explanation of the ways on the page authorized by D-v3-062.
* src/dev/layers-check.js - headless check of the boundaries between layers authorized by D-v3-064; no logic by displayed names, D-v3-145.
* src/dev/solvers-check.js - headless check of the ways to compute gravity authorized by D-v3-062.
* src/simulation/moons.js - drawn moons of the planets authorized by D-v3-061.
* src/render/moons-view.js - where moons are drawn authorized by D-v3-061.
* src/render/proportions.js - sizes in proportion authorized by D-v3-061.
* src/dev/moons-check.js - headless check of moons, sizes and the asteroid switch authorized by D-v3-061.
* src/render/gas.js - drawings of clouds where stars are born authorized by D-v3-057.
* src/ui/nebula-panel.js - timeline of a nebula authorized by D-v3-047.
* src/simulation/through.js - galaxies that pass through each other from above authorized by D-v3-072.
* src/simulation/breakup.js - moons and planets torn apart by a planet or a star, authorized by D-v3-111.
* src/simulation/flattening.js - the extra pull of a planet wider at its middle, authorized by D-v3-110.
* src/simulation/ocean-tides.js - height of the tide on a calm Earth covered by water, authorized by D-v3-115.
* src/simulation/moon-phase.js - the phase of the Moon and its name, authorized by D-v3-117.
* src/simulation/far-sun.js - the pull of a Sun outside the map on the Earth and the Moon, authorized by D-v3-114.
* src/simulation/earth-start.js - places and speeds of the Moon and the Sun on 1 January 2000, authorized by D-v3-114.
* src/simulation/lay-flat.js - real places and speeds laid into the flat map, authorized by D-v3-114.
* src/simulation/jupiter-start.js - places and speeds of the four moons on 1 January 2000, authorized by D-v3-110.
* src/simulation/mover.js - choice of the force that moves the bodies of a map authorized by D-v3-072.
* src/simulation/discs.js - stars, slowing and merging of galaxies authorized by D-v3-052.
* src/simulation/lens.js - light bent by masses authorized by D-v3-055.
* src/simulation/lens-scenes.js - scenes with bent light authorized by D-v3-055.
* src/render/sky.js - the far sky seen through a lens authorized by D-v3-055.
* src/ui/chart.js - one line on a small canvas, shared by the panels of waves and light, authorized by D-v3-080.
* src/ui/lens-panel.js - size of the ring and brightness of the star authorized by D-v3-055.
* src/simulation/crowd.js - faint stars around the giant black hole authorized by D-v3-054.
* src/simulation/round.js - round orbits at the press of a button, authorized by D-v3-100.
* src/simulation/contact.js - ordinary bodies that touch become one, authorized by D-v3-097.
* src/simulation/clusters.js - invisible mass, hot gas and small galaxies of clusters authorized by D-v3-053.
* src/simulation/cluster-scenes.js - scenes with clusters authorized by D-v3-053.
* src/simulation/galaxies.js - scenes with galaxies authorized by D-v3-052.
* src/simulation/exhibits.js - objects side by side authorized by D-v3-044.
* src/simulation/encounter.js - how close two bodies came within one step, authorized by D-v3-131.
* src/dev/accuracy-check.js - real maps put bodies where they belong, and compact bodies never fall through each other, authorized by D-v3-131.
* src/simulation/apart.js - how far bodies computed the simple way are from their places, authorized by D-v3-132.
* src/simulation/weigh.js - the mass of what a body circles, from one turn, authorized by D-v3-129.
* src/simulation/compare.js - the same start by a second law of gravity, authorized by D-v3-128.
* src/simulation/ahead.js - the picture between two steps authorized by D-v3-078.
* src/simulation/still.js - grid for scenes without motion authorized by D-v3-044.
* src/simulation/edit.js - pure body edits authorized by D-v3-037.
* src/simulation/mars-start.js - places and speeds of Phobos and Deimos on 1 January 2000, authorized by D-v3-122.
* src/simulation/saturn-start.js - places and speeds of six moons on 1 January 2000, authorized by D-v3-119.
* src/simulation/rings.js - measured edges of the rings of Saturn and the place that keeps time with Mimas, authorized by D-v3-120.
* src/simulation/uranus-start.js - places and speeds of five moons of Uranus on 1 January 2000, authorized by D-v3-124.
* src/simulation/neptune-start.js - places and speeds of Proteus and Triton on 1 January 2000, authorized by D-v3-125.
* src/simulation/pluto-start.js - places and speeds of Charon and four small moons on 1 January 2000, authorized by D-v3-126.

Render

* src/render/camera.js
* src/render/renderer.js
* src/render/backdrop.js - sky behind the map, taken out of the renderer by D-v3-063.
* src/render/effects.js - waves, gas, stars and asteroids, taken out of the renderer by D-v3-063.
* src/render/trails.js - lines behind bodies, taken out of the renderer by D-v3-080.
* src/render/labels.js - names and marks, taken out of the renderer by D-v3-063.

Application, taken out of main.js by D-v3-063

* src/render/beauty.js - glowing disc and gas drawn by the graphics card, authorized by D-v3-077 and D-v3-083.
* src/render/bodies-glow.js - stars, planets, asteroids, brown dwarfs and comets drawn by the graphics card, authorized by D-v3-082 and D-v3-086.
* src/render/clouds-glow.js - gas around stars that are being born or have died, drawn by the graphics card, authorized by D-v3-085.
* src/render/compact-glow.js - white dwarfs, neutron stars, pulsars and magnetars drawn by the graphics card, authorized by D-v3-086.
* src/render/showcase.js - the drawings of the graphics card in the cells of the Objects tab, authorized by D-v3-086.
* src/render/rocks-glow.js - asteroids and meteor streams drawn by the graphics card, authorized by D-v3-084.
* src/render/jupiter-look.js - shape, bands and Red Spot of Jupiter for both ways of drawing, authorized by D-v3-112.
* src/render/rings-look.js - the rings of Saturn for both ways of drawing, authorized by D-v3-120.
* src/render/saturn-look.js - shape, bands and hexagon of Saturn for both ways of drawing, authorized by D-v3-121.
* src/render/earth-look.js - coasts, tilt and turn of the Earth for both ways of drawing, authorized by D-v3-117.
* src/render/land.js - coastlines, made by tools/build-land.js, authorized by D-v3-117.
* src/render/phase.js - the Moon as seen from the Earth, authorized by D-v3-117.
* src/render/spin.js - how far each body has turned on the screen, authorized by D-v3-086.
* src/render/sea.js - the sea around the Earth, drawn far too high, authorized by D-v3-115.
* src/render/surface.js - the one drawing surface of the graphics card, authorized by D-v3-082.
* src/app/smoothness.js - draws simpler, then plainly, on a slow device, authorized by D-v3-077 and D-v3-082.
* src/app/world.js - the current experiment and its start.
* src/app/opening.js - scenes and shared links.
* src/app/shared-start.js - what a copied link says, and reading it, authorized by D-v3-108.
* src/app/planet-worlds.js - the way into the world of a planet and back, authorized by D-v3-109.
* src/app/come-close.js - the button that brings a moon next to the place where it is torn apart, and back, authorized by D-v3-116.
* src/app/true-sizes.js - the button that draws everything around a planet in one scale, and the line that says how much too big it is drawn, authorized by D-v3-134.
* src/app/ring-rhythm.js - the button that marks the place in the rings that keeps time with Mimas, authorized by D-v3-120.
* src/app/passing.js - time, steps and the camera.
* src/app/view.js
* src/app/gestures.js
* src/app/lives.js
* src/app/ligo.js - distance and task of What LIGO reads.
* src/app/news.js
* src/app/switches.js
* src/app/page-version.js - date of the running copy of the page, authorized by D-v3-071.
* src/app/speed-series.js - speed tests one after another, authorized by D-v3-069.
* src/app/speedometer.js - frames and work per frame, authorized by D-v3-068.
* src/app/measuring.js - what the Measure panel does, authorized by D-v3-067.
* src/render/glyphs.js - object drawings authorized by D-v3-038.
* src/render/uranus-look.js - Uranus from above with its thin rings, authorized by D-v3-124.
* src/render/thin-rings.js - narrow rings seen from above, for Uranus and Neptune, authorized by D-v3-125.
* src/render/neptune-look.js - Neptune from above with its rings, authorized by D-v3-125.

Space objects, authorized by D-v3-038

* src/objects/catalog.js
* src/objects/aging.js - cooling and shrinking with age, authorized by D-v3-042.
* src/objects/turning.js - how long one turn of a body takes, authorized by D-v3-086.
* src/objects/stellar.js
* src/objects/color.js
* src/objects/facts.js
* src/objects/solar-system.js - bodies of the Solar System authorized by D-v3-051.
* src/objects/galaxies.js - known galaxies authorized by D-v3-052.
* src/objects/black-holes.js - famous black holes authorized by D-v3-138.
* src/objects/stars.js - famous stars authorized by D-v3-143.
* src/simulation/lineup.js - things of very different size in one row and one scale, authorized by D-v3-139.
* src/render/lineup.js - draws that row, authorized by D-v3-139.
* src/objects/jets.js - what is measured about the jet of M87, authorized by D-v3-141.
* src/render/jet.js - draws it, authorized by D-v3-141.
* src/app/lineup-ride.js - moves the view along it, authorized by D-v3-139.
* src/ui/lineup-panel.js - its slider and words, authorized by D-v3-139.
* src/dev/lineup-check.js - checks the row and where Einstein's formula of 1915 ends, authorized by D-v3-139.
* src/simulation/light-path.js - the exact path of light past a hole that does not spin, authorized by D-v3-149.
* src/render/rays.js - draws it, authorized by D-v3-149.
* src/ui/ray-panel.js - its slider, words and button, authorized by D-v3-149.
* src/dev/rays-check.js - checks it against the exact integral, authorized by D-v3-149.
* src/simulation/hole-look.js - what a hole that does not spin looks like with a thin disc, authorized by D-v3-151.
* src/render/hole-view.js - draws it, authorized by D-v3-151.
* src/ui/hole-panel.js - its slider, words and buttons, authorized by D-v3-151.
* src/dev/hole-look-check.js - checks it against integrals of its own and published curves, authorized by D-v3-151.
* src/objects/known.js - look-up of known objects by name.
* src/objects/science.js - field guide entries on waves and telescopes, with sources.

UI

* src/ui/controls.js
* src/ui/pointer.js - canvas gestures authorized by D-v3-037.
* src/ui/ligo-panel.js - words of What LIGO reads.
* src/ui/numbers.js - very large and very small numbers.
* src/ui/wave-panel.js - wave record at the bottom of the map.
* src/ui/world-bar.js - buttons and days of a visit to a planet, authorized by D-v3-109.
* src/ui/tide-panel.js - the tide in meters on the map and in the Inspector, authorized by D-v3-115.
* src/ui/sound.js - merger tone authorized by D-v3-045.
* src/ui/picture.js - tall picture for phone stories authorized by D-v3-044.
* src/ui/object-panel.js - object sliders and facts authorized by D-v3-038.
* src/ui/source-links.js - links to one or several sources under a text authorized by D-v3-093.

Development verification

* src/dev/baseline.js
* src/dev/observable-check.js
* src/dev/hierarchy-check.js - dependency-free frozen Star–Planet–Moon finite-horizon verifier authorized by D-v3-029.
* src/dev/mutation-check.js - dependency-free fault-injection check of the physics verifiers authorized by D-v3-033.
* src/dev/scene-check.js - dependency-free check of scenes, body edits and shared links authorized by D-v3-037.
* src/dev/object-check.js - dependency-free check of objects and star lives authorized by D-v3-038.
* src/dev/waves-check.js - dependency-free check of the mergers authorized by D-v3-043 and D-v3-045.
* src/dev/lens-check.js - dependency-free check of bent light authorized by D-v3-055.
* src/dev/contact-check.js - dependency-free check of collisions and copies authorized by D-v3-097.
* src/dev/crowd-check.js - dependency-free check of the crowd of stars authorized by D-v3-054.
* src/dev/clusters-check.js - dependency-free check of clusters authorized by D-v3-053.
* src/dev/galaxies-check.js - dependency-free check of galaxies authorized by D-v3-052.
* src/dev/parity-check.js - dependency-free check that every scene follows the same rules authorized by D-v3-049.
* src/dev/tides-check.js - dependency-free check of torn bodies and discs authorized by D-v3-045.
* src/dev/uranus-check.js - the world of Uranus: moons against positions from NASA, clockwise, its pull and its rings, authorized by D-v3-124.
* src/dev/neptune-check.js - the world of Neptune: Triton backwards and Proteus forwards against positions from NASA, its pull and its rings, authorized by D-v3-125.
* src/dev/pluto-check.js - the world of Pluto: a pair around a point between them and four small moons against positions from NASA, all clockwise, authorized by D-v3-126.
* src/dev/compare-check.js - the comparison of two laws: both numbers, both paths as each alone, links and switches, authorized by D-v3-128.
* src/dev/shared/moons.js - what the seven checks of the worlds of planets have in common, not a check by itself, authorized by D-v3-127.

---

8. Forbidden implementation files without future decision

The following files or modules must not be created unless a future accepted decision explicitly authorizes them.

* src/physics/collisions.js
* black-hole physics modules beyond the mergers and torn bodies of D-v3-043, D-v3-045 and D-v3-049 and the path of light and the picture of a disc of D-v3-149 and D-v3-151
* event-horizon modules beyond that path, which ends at the horizon
* wormhole modules
* real-ephemeris modules
* eclipse-prediction modules
* mission-planning modules
* 3D renderer modules
* Web Worker modules
* framework bootstrap files
* TypeScript configuration
* build-system configuration
* screenshot-baseline modules
* browser-automation baseline modules

Reason:

These imply future behavior, tooling, or scope that is not part of the active v3 foundation.

---

9. Active source constraints

All active v3 work must obey these constraints.

Source authority

Implementation follows active v3 source files only.

No inactive notes, old drafts, or abandoned prompts may define implementation behavior.

Clean implementation

Code must be implemented cleanly from the v3 source documents.

No legacy implementation carryover.

Physics boundary

Physics must not depend on:

* canvas
* viewport
* browser window
* devicePixelRatio
* camera zoom
* render scale
* CSS
* UI controls
* DOM

Baseline boundary

The baseline must run headlessly through Node.

Expected command:

node src/dev/baseline.js

The baseline must not import:

* renderer
* UI
* main browser loop
* DOM-only modules

Scope boundary

Do not add behavior because it seems obvious.

Do not add modules for undecided future behavior.

Do not create placeholder modules that invite premature implementation.

---

10. One version rule

There must never be two active versions of the same document. Edit files in place; git keeps the history.

---

11. Outside copies

Copies of these documents in chats, uploads or shared drives are not active source.

---

12. Prompt rule

Codex prompts must be narrow.

Every Codex prompt must include:

* exact intended working directory
* root confirmation requirement
* stop-if-wrong-root instruction
* allowed files
* forbidden files
* explicit scope
* acceptance checks
* report requirements
* stop condition

Codex must not receive broad autonomous instructions.

Codex must not decide architecture.

Codex must not expand scope.

---

13. Review rule

Review must rely on observed facts.

Accepted evidence:

* file tree
* file content
* import boundaries
* baseline output
* explicit PASS/FAIL report
* visible browser behavior after source and baseline checks

Weak evidence:

* "looks good"
* "should work"
* "probably fine"
* "implemented"
* "tested" without showing what was tested

Use precise status labels:

* ACCEPTED
* ACCEPTED WITH LIMITATIONS
* REJECTED
* DEFERRED
* NOT CHECKED

---

14. Manifest maintenance

This manifest should change only when:

* a new canonical document is added
* a canonical document is removed
* a new prompt type is approved
* the target source tree changes
* a forbidden file becomes approved by explicit decision
* project source authority changes

Do not update this manifest for routine implementation details.

Do not turn this manifest into a progress log.

---

15. Current state

The newest entries in docs/DECISION_LOG.md describe what the page does now. Standing constraints:

* plain JavaScript modules; no framework, dependencies, build system or TypeScript
* Newtonian gravity is the default core; what is added to it is listed in docs/PHYSICS_CONTRACT.md, "What the code does now"
* the two accepted presets carry the baseline and hierarchy checks; the other checks cover the scenes of the page
* local preview: tools/serve-local.js, or start-space-model-lab.bat on Windows, at http://127.0.0.1:4173/
* public preview: https://sergey-morev.github.io/space-model-lab-v3/, served from the root of main

---

16. Manifest decision

The active v3 source set is the list in section 7. A file that is not listed there is not active source.
