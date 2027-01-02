ARCHITECTURE.md - Space Model Lab v3

Status: ACTIVE CANONICAL ARCHITECTURE
Project line: Space Model Lab v3
Source marker: SML-V3-CANONICAL
Date: 2026-06-23
Revision: 2026-12-23, rewritten to match the code (D-v3-063). The earlier text, with its milestone records, is in the git history.

This document says how the code is divided and what each part may do. It is binding for implementation and review. MANIFEST.md, section 7, lists every file; docs/DECISION_LOG.md says why each one exists.

---

1. The main rule

Physics is world-state logic. Render is presentation. Camera is projection. UI is user intent. Checks run without a browser.

Physics never knows that a screen exists. Nothing on the screen changes how gravity is computed, except a choice the user makes on purpose.

---

2. Layers

| Folder | What it does | May import |
| --- | --- | --- |
| src/config.js | Constants of the accepted physics | nothing |
| src/state.js | The shape of the application state | config |
| src/physics | Force law and integrator, the accepted core | config |
| src/physics/solvers | Ways to compute gravity to choose from, the core among them | physics, config |
| src/objects | What a body is: mass, size, age, color, facts and sources | nothing outside its folder |
| src/simulation | Scenes, rules, steps, and everything that happens on the map | physics, solvers, objects, config, state |
| src/render | Drawing on the canvas | simulation, objects |
| src/ui | Panels, buttons, pointer, sound, saved pictures | simulation, objects, solvers, render, config |
| src/app | Parts of the running application that need several layers | all of the above |
| src/main.js | Puts the parts together and runs the frame loop | all of the above |
| src/dev | Headless checks | anything that runs without a browser |

Forbidden:

* physics, objects or simulation importing render, ui, app or main
* physics, objects or simulation using the DOM, the canvas, the window or the clock of the browser
* render or ui importing app or main
* formulas of gravity in render, ui, app or main
* circular imports

---

3. Physics

gravity.js and integrator.js are the accepted core: softened Newtonian gravity, one fixed step, kick-drift-kick. They change only by a decision that says so, together with baseline.js.

Every way to compute gravity is one file in src/physics/solvers with the same fields: id, name, what, why, limits, price, softeningLength and step(bodies, dt, map), where map.lightSpeed is the speed of light in units of the map. Optional fields: notice, trouble, needsLight, and invariants for a law that keeps another energy than Newton's. Taking its line out of index.js takes it out of the sandbox; the scenes that ask for it fall back to the core. The core stays the default (D-v3-062).

src/physics/collisions.js must not be created without an accepted decision.

---

4. Simulation

* step.js advances the state by one fixed step. The frame time of a browser never becomes a physics step; clock.js turns it into a whole number of steps, and a slow device runs slower instead.
* ahead.js moves the picture, and only the picture, along between two steps, so that slow speeds glide. No step, force or measurement reads it.
* rules.js says which features work in which scene. A scene is left out only with a written reason (D-v3-049).
* scenes.js holds the scenes; the files next to it hold those of one topic. Presets and scenes are never changed while running.
* edit.js returns new lists of bodies and never changes its input.
* round.js gives everything a circular orbit when the visitor asks for it (D-v3-100).
* contact.js makes one body of two ordinary ones that touch (D-v3-097); tides.js tears bodies apart near black holes and neutron stars; breakup.js does it near planets and ordinary stars, by published numbers (D-v3-111).
* mover.js picks the force that moves the bodies of a map: clusters.js for clusters, through.js for galaxies that pass through each other from above, a solver everywhere else. Around Mars, Jupiter, Saturn, Uranus and Neptune flattening.js adds the pull of their bulge to any solver, and for Mars that of the lump that turns with it (D-v3-110, D-v3-119, D-v3-122, D-v3-124, D-v3-125). Only through.js knows a height over the map; bodies carry it as height and climb.
* rings.js holds the measured edges of the rings of Saturn and computes the place in them that keeps time with Mimas (D-v3-120). The rings are a drawing: they pull nothing and nothing moves them.
* Bodies pull and are pulled. Weightless points (asteroids, stars of galaxies, faint stars, gas) are only pulled. Moons run along known orbits and are only drawn.
* diagnostics.js computes energy, momentum, angular momentum and center of mass for the page and for the checks.

---

5. Render

* renderer.js draws one frame in order and draws the bodies. trails.js keeps the lines behind bodies, which are never part of the simulation.
* backdrop.js: the sky behind the map. effects.js: waves, gas, stars and asteroids. labels.js: names, arrows at the edge, center of mass.
* lineup.js in simulation, render and app, with lineup-panel.js: any list of things with a known width in one row and one scale. The scene gives the order; widths come from the same place as on the maps (radiusOnMap); only the camera moves.
* light-path.js: the exact path of light past a hole that does not spin, numbers in and out, in radii of the horizon. rays.js draws it, ray-panel.js holds its slider. Nothing on a map moves by it.
* hole-look.js: what a black hole looks like with a thin disc, point by point, from one table of all paths of light. Numbers in and out. hole-view.js turns it into a picture with the processor, coarse at once and fine over the next frames, and then only shows it. hole-panel.js holds the slider and the buttons. The discs on other maps do not use it.
* surface.js: the one drawing surface of the graphics card. beauty.js draws black holes with it, bodies-glow.js stars, planets, asteroids, brown dwarfs and comets, compact-glow.js white dwarfs and neutron stars, clouds-glow.js the gas around young and dead stars, nebula-glow.js the five nebulae, rocks-glow.js asteroids and meteor streams, each kind of object once for the whole lab. spin.js knows how far each body has turned: compressed on most maps, by the clock of the map around a planet. jupiter-look.js holds the measured face of Jupiter for the plain drawing and for Beauty (D-v3-112). rings-look.js does it for the rings of Saturn (D-v3-120), saturn-look.js for the planet and its hexagon (D-v3-121), uranus-look.js for Uranus from above (D-v3-124), neptune-look.js for Neptune (D-v3-125). thin-rings.js draws the narrow rings of both. earth-look.js does the same for the Earth, with its coasts in land.js, and knows where every place on it is at a given time (D-v3-117). showcase.js fits the same drawings into the cells of the Objects tab. Without WebGL, or with Beauty off, the plain drawing is used.
* The other files draw one thing each: glyphs, nebulae, gas, sky behind a lens, zone, moons, belt chart. proportions.js decides how large bodies look.
* camera.js projects between world and screen. A larger y is higher on the screen: maps are seen from the north. Directions are turned by its onScreen.

Rendering reads the state and never changes it. The drawn size of a body has no effect on gravity.

---

6. User interface and application

* Files in src/ui bind elements of the page and report what the user wants through callbacks. They do not decide what happens.
* src/ui/body-menu.js: the menu next to a body, for the right mouse button or a resting finger. Its buttons press those of the toolbar.
* src/app/world.js: the current experiment: its bodies, the start it goes back to, every change of it, and the numbers measured against the start.
* src/app/opening.js: opening a scene or a shared link, copying a link, the years of a nebula.
* src/app/shared-start.js: what a copied link says, and reading new and older links.
* src/app/planet-worlds.js: visits to a planet. The large map is put aside whole and comes back as it was. The files it asks to do so offer leave and comeBack.
* src/app/passing.js: turns the time of the browser into steps, and moves the camera along.
* src/app/view.js: size of the canvas, zoom, center, following.
* src/app/gestures.js: moving, adding and throwing bodies, with a forecast by the chosen solver. The simulation waits while a body is held.
* src/app/lives.js: playing the life of an object.
* src/app/ligo.js: distance and task of What LIGO reads.
* src/app/news.js: the line that says what has just happened.
* src/app/switches.js: switches of the toolbar for zone, sizes, moons, asteroids and gravity.
* src/app/smoothness.js: watches the frames while Beauty is on. On a slow device it asks for less detail first, and turns Beauty off if that is not enough.
* src/app/measuring.js: the Measure panel: stopwatch, a body at a chosen distance, an exact mass.
* src/app/speedometer.js: how many frames the device manages, and how much work each one is.
* src/app/speed-series.js: the speed test of six cases in a row.
* src/app/page-version.js: the date of the running copy of the page, shown under the results.
* main.js connects everything and runs the frame loop. When a topic there grows beyond a few functions, it moves to src/app.

---

7. State

| Part | Owner |
| --- | --- |
| state.simulation | bodies, time, steps, what the scene allows, everything that moves with the bodies |
| state.diagnostics | reference and current values, never used by physics |
| state.camera | center and zoom |
| state.ui | selection, pause, speed, switches of the view, the hint line |

Every edit starts a new experiment: time, twin and drift reference restart together, while torn-off gas, waves, stars of galaxies, moons and trails stay on the map. Changing an object by its sliders keeps time going and restarts only the drift reference.

---

8. Checks

Each file in src/dev runs with Node alone and ends with an error if something fails. .github/workflows/checks.yml runs all of them. baseline.js guards the accepted core; its tolerances are not changed to make something pass. A new feature that applies to scenes adds its line to parity-check.js. layers-check.js reads the table of section 2 and compares every import with it, so the table has to stay true.

tools/check-page.js opens the page in a real browser, without any package, and uses it like a visitor. Every scene has to open, move and show no error. Every button, list and slider has to change something, on a computer and on a phone screen. A new control has to be added in tools/page-check/controls.js, or the check fails. A control that something covers counts as broken. It says nothing about how the page looks.

tools/compare-versions.cjs replays the page of two versions with an artificial clock and compares pictures and texts. It needs Playwright on the machine and is not part of the automatic run. Use it when tidying up, where nothing may change, and to see what a new feature has touched.

---

9. Tools and publication

* Plain JavaScript modules, no dependencies, no build step, no framework. A change of this needs a decision.
* package.json holds only metadata for Node.
* Sources: edit tools/sources.json, then node tools/build-sources.js writes docs/SOURCES.md. scene-check fails if they differ.
* Dead links: node tools/check-links.js. It needs the internet; behind a proxy set NODE_USE_ENV_PROXY=1. Sites that refuse scripts are listed for opening by hand.
* Local preview: node tools/serve-local.js, http://127.0.0.1:4173/. Opening index.html as a file is not supported.
* GitHub Pages serves branch main as it is: https://sergey-morev.github.io/space-model-lab-v3/
* The page is made for computers and phones.
