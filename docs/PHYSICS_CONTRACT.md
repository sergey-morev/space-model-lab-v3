PHYSICS_CONTRACT.md - Space Model Lab v3

Status: ACTIVE CANONICAL PHYSICS CONTRACT
Project line: Space Model Lab v3
Mode: clean-room rebuild with visual inheritance
Source marker: SML-V3-CANONICAL
Date: 2026-06-23
Revision: 2027-01-02 what the code does now (D-v3-151)

---

What the code does now

Sections 1 to 26 describe the accepted core: softened Newtonian gravity between points, in two dimensions. The core is unchanged and is the default of invented maps. Where those sections forbid something "without a future decision", the decisions below were made later and allow it, within the limits they state.

| Addition | Decision | Main files |
| --- | --- | --- |
| Named real systems from published masses and periods. Where the bodies stand on their orbits is chosen, except on the maps of the next line | D-v3-041 | src/simulation/real-systems.js |
| Worlds of the Earth, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto: the moons start from the places and speeds computed by NASA for 1 January 2000 at noon, laid flat. From there the lab computes on its own; how far it drifts from NASA in two years is checked and told on the page | D-v3-110, D-v3-114, D-v3-119, D-v3-122, D-v3-124, D-v3-125, D-v3-126 | src/simulation/lay-flat.js, src/simulation/earth-start.js, mars-start.js, jupiter-start.js, saturn-start.js, uranus-start.js, neptune-start.js, pluto-start.js |
| The pull of the Sun from outside the map of the Earth and the Moon, on a fixed orbit | D-v3-114 | src/simulation/far-sun.js |
| Planets that are not round: flattening of Mars, Jupiter, Saturn, Uranus and Neptune, weaker for the tilted orbit of Triton, and the turning lump of Mars | D-v3-110, D-v3-119, D-v3-122, D-v3-124, D-v3-125 | src/simulation/flattening.js |
| Moons and planets torn apart near planets and ordinary stars, their pieces as weightless points | D-v3-111 | src/simulation/breakup.js |
| Height of the tide on a calm Earth covered by water; it acts back on nothing | D-v3-115 | src/simulation/ocean-tides.js |
| Orbits of black holes and neutron stars that shrink by gravitational waves, and mergers | D-v3-043, D-v3-045, D-v3-049 | src/simulation/waves.js, src/simulation/rules.js |
| Energy of the waves by E = mc², and the time nature would need before a merger, in words only | D-v3-146 | src/simulation/wave-energy.js |
| Mass from the tone and distance from the strength of the waves, for reading only | D-v3-147 | src/simulation/wave-reading.js |
| Bodies torn apart near compact bodies, streams and discs of gas | D-v3-045, D-v3-049 | src/simulation/tides.js, src/simulation/discs.js |
| Ordinary bodies that touch become one, with all mass and momentum | D-v3-097 | src/simulation/contact.js |
| Slower playback around giants; this is not the slowing of clocks in relativity | D-v3-046 | src/simulation/pace.js |
| Starlight, temperatures and the habitable zone | D-v3-048 | src/simulation/starlight.js |
| Galaxies that slow down and merge, with stars as weightless points | D-v3-052 | src/simulation/galaxies.js |
| Height over the map, a third dimension, in the scene of the ring galaxy only | D-v3-072 | src/simulation/through.js |
| Clusters of galaxies held by invisible mass | D-v3-053 | src/simulation/clusters.js |
| Light bent by a mass, by the simple formula for light that passes far away | D-v3-055 | src/simulation/lens.js |
| The exact path of single rays past a hole that does not spin, for the eye only: no body on any map moves by it | D-v3-149 | src/simulation/light-path.js |
| What a hole that does not spin looks like with a thin disc around it: paths of light, brightness of the gas, its change by motion and gravity. For the eye only, and only in its own scene | D-v3-151 | src/simulation/hole-look.js |
| Other ways to compute gravity: precise Newton and Einstein's first correction | D-v3-062, D-v3-065 | src/physics/solvers |

Still outside: event horizons and singularities as physics, fragments of colliding bodies and grazing collisions, positions for a date the visitor chooses, predictions of eclipses or missions.

---

1. Purpose

This document defines the physics contract for Space Model Lab v3.

It specifies:

* what the simulation is allowed to claim
* what the simulation must verify
* what the simulation must not depend on
* what behavior is explicitly forbidden without future decision

This file is binding for implementation, baseline checks, architecture, and Codex prompts.

---

2. Physics identity

Space Model Lab v3 is a simple educational 2D Newtonian N-body gravity sandbox.

It is not:

* a real astronomical prediction tool
* a NASA ephemeris simulator
* a full relativistic physics simulator
* a full black-hole simulator
* an eclipse predictor
* a mission-planning tool
* a collision physics engine

v3 prioritizes:

* honest limited claims
* clean state boundaries
* inspectable physics
* stable verification
* educational visual behavior

---

3. Coordinate model

The simulation uses world-space coordinates.

Required distinction:

* world position: physical simulation coordinate
* screen position: rendered canvas coordinate
* camera transform: projection from world to screen
* UI state: user interaction state

Physics modules must not read screen coordinates.

Render modules may project world coordinates into screen coordinates.

UI modules may request simulation or camera changes through explicit application callbacks.

Physics must not know that a screen exists.

---

4. Units

The initial implementation may use normalized educational units.

The simulation does not need real SI units unless a future accepted decision requires them.

However, all internal physics quantities must be consistent.

Required quantity categories:

* position
* velocity
* acceleration
* mass
* timestep
* gravitational constant
* softening length

The code must not mix world units with pixels.

Softening must be defined in world units.

Visual radius must not become physical radius unless a future accepted decision explicitly defines that behavior.

---

5. Body model

A body has at minimum:

* id
* name
* mass
* position
* velocity
* visual radius
* visual color or visual class

A body may later have additional metadata.

Visual radius is presentation metadata only.

Visual radius must not imply collision behavior.

Visual radius must not affect gravity unless explicitly documented as part of a future physical model.

---

6. Gravity model

v3 uses pairwise Newtonian gravity in 2D.

For each body, acceleration is computed from other bodies using their masses and relative positions.

Required:

* world coordinates only
* mass-based acceleration
* explicit softening in world units
* no self-force
* no render dependency
* no camera dependency
* no UI dependency

Gravity calculation must not read:

* canvas size
* viewport size
* browser window size
* devicePixelRatio
* camera zoom
* render scale
* CSS layout
* UI panel state
* mouse state
* keyboard state

Gravity must be deterministic for the same body list, same order, same numeric implementation, same timestep, and same runtime path.

---

7. Softening

The simulation must use gravitational softening to avoid singular acceleration during very close approaches.

Softening must be:

* explicit
* documented
* in world units
* independent from pixels
* independent from body visual radius
* independent from camera zoom
* independent from render scale

Softening is a numerical stabilizer.

Softening is not a collision model.

Softening does not mean bodies collide, merge, bounce, absorb, fragment, or disappear.

---

8. Timestep

The simulation uses a fixed physics timestep.

The physics step must not depend directly on browser frame duration.

Browser animation timing may determine how many fixed steps to run, but the physics step itself must use fixed dt.

Required distinction:

* render frame delta: browser timing
* physics dt: fixed simulation timestep
* speed multiplier: user-controlled simulation rate
* step count: number of discrete physics steps executed

Speed controls may change the simulation rate by changing accumulated simulation time or step count.

Speed controls must not create frame-rate-dependent physics.

---

9. Integrator

The simulation uses Velocity Verlet / Kick-Drift-Kick style integration.

The integrator must be implemented in physics or simulation code, not render code and not UI code.

Integrator responsibilities:

* update velocities and positions from acceleration
* recompute acceleration consistently
* preserve reasonable orbital behavior for educational presets
* expose enough state for baseline diagnostics

The integrator is not expected to produce perfect astronomical accuracy.

Energy should remain bounded within documented tolerance for the baseline scenario.

---

10. No collision behavior without future decision

Collision behavior is not part of the default physics contract.

Forbidden without future accepted decision:

* collision detection as physical behavior
* merge
* bounce
* absorption
* deletion on contact
* fragmentation
* event horizon capture
* radius-based physical contact
* src/physics/collisions.js

Bodies may visually overlap in extreme or invalid scenarios.

That is acceptable unless a future decision defines collision behavior.

Collision behavior requires its own decision record before implementation.

---

11. No black-hole-specific physics by default

The simulation must not implement black-hole-specific physics unless a future accepted decision changes the physics scope.

Forbidden by default:

* event horizons
* relativistic capture
* singularity behavior
* gravitational lensing
* accretion disks as physics
* radius-based black-hole absorption
* wormholes
* relativistic time effects

A future "massive attractor" preset may reuse the same Newtonian engine, but it must not claim real black-hole behavior unless the physics model is explicitly changed and documented.

---

12. No real ephemerides by default

The simulation does not claim real planetary ephemerides.

Since D-v3-110 the moons of six planets and of Pluto start from real places of one fixed day, see "What the code does now". What is forbidden below stays forbidden.

A solar-system-like preset may be educational and approximate.

Forbidden claims:

* real current planetary positions
* date-accurate orbital prediction
* eclipse prediction
* mission planning
* long-term astronomical validity
* NASA-grade data fidelity

Allowed claim:

* approximate educational Newtonian sandbox with generic educational body names.

---

13. Baseline runner

The physics baseline must run headlessly through Node.

Expected command:

node src/dev/baseline.js

The baseline must not require:

* browser
* canvas
* DOM
* CSS
* CDP
* remote debugging
* screenshots
* manual visual inspection

The baseline must import only modules needed to run and evaluate the simulation.

The baseline must not import:

* renderer
* UI
* browser main loop
* DOM-only modules

---

14. Baseline output

The baseline must print a simple report to stdout.

Required output categories:

* PASS or FAIL
* number of bodies
* number of steps
* timestep
* initial total energy
* final total energy
* relative energy drift
* initial total momentum
* final total momentum
* momentum drift
* initial angular momentum
* final angular momentum
* angular momentum drift
* NaN/Infinity status
* viewport-independence status or boundary explanation

Optional diagnostics:

* position summary
* velocity summary
* secondary diagnostic hash

The output must be readable by a human.

No complex test framework is required unless a future decision adds one.

---

15. Baseline primary oracle

The primary baseline oracle is invariant-based.

Primary checks:

* finite numeric state
* stable body count
* stable timestep count
* bounded relative energy drift
* bounded momentum drift
* bounded angular momentum drift
* repeatable report for same initial state and same engine path
* no render/camera/viewport dependency

Physical-law checks (D-v3-031):

* pairwise softened accelerations match hand-derived G=1 fixtures: maximum absolute error less than or equal to 1e-12
* each baseline orbiter sweeps the prograde Kepler angle t / r^1.5 around the Sun: relative error less than or equal to 1e-3

Invariants show self-consistency only. The physical-law checks are required because a frozen, force-free or repulsive world can also conserve every invariant. Fixture values must not be regenerated from engine output.

Position hashes are secondary diagnostics only.

Pixel hashes are not part of the physics baseline.

Visual screenshots are not part of the physics baseline.

---

16. Tolerance policy

Tolerance values must be explicit and documented.

Initial suggested tolerances:

* no NaN: zero tolerance
* no Infinity: zero tolerance
* body count drift: zero tolerance
* timestep count drift: zero tolerance
* relative total energy drift: less than or equal to 1e-3 for the baseline scenario
* total momentum drift: less than or equal to 1e-9 in normalized units, or documented equivalent
* angular momentum drift: less than or equal to 1e-6 relative drift, or documented equivalent

These tolerances may be refined after implementation evidence exists.

Do not silently loosen tolerances to make a failing baseline pass.

Any tolerance change must explain:

* previous value
* new value
* reason for change
* observed baseline behavior
* risk of masking regression

---

17. Viewport independence

Physics must be independent from viewport and render state.

The same physical initial state must produce the same physical report regardless of:

* canvas width
* canvas height
* devicePixelRatio
* camera zoom
* render scale
* CSS layout

The preferred design is to make viewport dependency impossible:

physics modules should not accept viewport, canvas, camera, CSS, or render-scale values.

If physics functions cannot receive presentation values, that boundary itself is evidence.

---

18. Determinism definition

v3 uses practical engineering determinism.

Required determinism:

* same initial state
* same body order
* same timestep
* same runtime path
* same implementation
* same environment

should produce the same baseline report.

Not required:

* identical coordinates after arbitrary internal refactor
* identical coordinates across every JavaScript engine
* identical pixel output across devices
* identical long-term chaotic trajectory under changed operation order

The goal is stable engineering verification, not pretending floating-point N-body dynamics are immune to chaos.

---

19. State mutation rule

Physics state updates must be explicit.

A simulation step should either:

* return a new simulation state, or
* mutate a clearly owned simulation state object

It must not mutate:

* UI state
* camera state
* render state
* DOM
* canvas
* global browser objects

Hidden global state is forbidden in physics.

---

20. Simulation preset rule

The initial educational preset includes:

* Sun
* Inner A
* Inner B
* Middle
* Outer A
* Outer B

The preset should be stable enough for a short baseline run and visually plausible in the browser.

The preset is not real ephemeris data, not date-accurate astronomy, not NASA data, and not real solar-system scale.

Preset values must be centralized.

Codex must not scatter initial values across UI, renderer, main loop, and physics modules.

UI inspector diagnostics may derive display-only values from body position and velocity.

Those derived values are not physics state and must not be stored into bodies or simulation state.

---

21. Energy calculation

The baseline should compute total mechanical energy:

* kinetic energy
* gravitational potential energy

The exact normalized formula must match the normalized unit system used in implementation.

Energy diagnostics are for regression detection.

They are not a claim of real astronomical precision.

---

22. Momentum calculation

The baseline should compute total linear momentum.

Total momentum should remain bounded in a closed N-body system.

Momentum diagnostics help detect:

* force asymmetry
* integration errors
* accidental external forces
* hidden state mutation
* incorrect mass handling

---

23. Angular momentum calculation

The baseline should compute total angular momentum in 2D.

Angular momentum should remain bounded for the closed educational baseline scenario.

Angular momentum diagnostics help detect:

* asymmetry
* state corruption
* incorrect integration
* unintended external torque

---

24. Failure conditions

The baseline must fail if:

* any position is NaN
* any velocity is NaN
* any acceleration is NaN
* any position is Infinity
* any velocity is Infinity
* any acceleration is Infinity
* body count changes unexpectedly
* timestep count differs from expected
* energy drift exceeds tolerance
* momentum drift exceeds tolerance
* angular momentum drift exceeds tolerance
* physics result depends on render/camera/viewport state
* baseline imports browser-only modules
* collision behavior appears without future decision

Failure output should explain which check failed.

---

25. Non-goals

The physics contract does not require solving:

* close-encounter accuracy
* collision modeling
* long-term Solar System stability
* real planetary ephemerides
* relativistic effects
* tidal physics
* spin
* non-spherical mass distributions
* atmospheric drag
* spacecraft trajectories
* high-performance large-N simulation
* 3D physics

These are out of scope unless future accepted decisions change the contract.

---

26. Acceptance statement

A physics implementation is acceptable only if:

* physics is independent from render/UI/camera/browser state
* fixed timestep exists
* pairwise Newtonian gravity exists
* softening exists in world units
* Velocity Verlet / Kick-Drift-Kick style integration exists
* educational preset exists
* headless Node baseline runs
* invariant checks pass under documented tolerances
* no collision behavior is implemented without an accepted decision
* no black-hole-specific behavior is implemented without an accepted decision
* no real-ephemeris claims are made

If any of these are false, the physics contract is not satisfied.


---

D-v3-029 fixed hierarchical demonstrator contract

The six-body normalized-educational-nbody preset remains the default and unchanged baseline fixture. The only additional runtime scenario is normalized-star-planet-moon, with masses 1, 0.02 and 0.00002. Its literal seed in src/simulation/presets.js is frozen from the untuned feasibility PASS; executable initialization must not recalculate or tune it. Outer monopole circular motion was used for seed construction only; every subsequent step integrates all three real bodies with recoil and pairwise softened gravity.

The force law, integrator, G=1, dt=0.001, softening=0.001 and baseline tolerances are unchanged. referenceBodyId is an observation frame only. computeRelativeMotion subtracts body/reference world position and velocity and returns their vector magnitudes without mutating bodies. Missing/invalid/self references are explicitly invalid; absent references are valid with unavailable relative fields. Global invariant snapshot semantics are unchanged.

node src/dev/hierarchy-check.js verifies 50000 steps (50 normalized time), twice, including every step. Initial |P| and barycenter distance must each be <=1e-12. Peak relative energy drift <=1e-3, momentum drift <=1e-9, relative angular momentum drift <=1e-6 and barycenter propagation error from R(0)+P(0)*(n*dt)/M <=1e-9. Planet–Moon separation stays in [0.03,0.12]; Star–inner COM separation stays in [0.8,1.2]. Moon prograde windings >=50 and inner COM prograde windings >=6. The same-engine canonical final states must match exactly.

The isolated softened Planet–Moon analytic relative-position error, normalized by initial separation, must be <=1e-3 at the actual integer-step time near one inner period. Recoil, translation and uniform-velocity boost covariance are directly asserted. These checks establish finite-horizon feasibility, not permanent stability, real astronomy or universal trajectory accuracy. The feature remains subject to independent exact-SHA audit and merge acceptance.

---

D-v3-059 change

The two accepted presets are run by the headless checks only and have no tab on the page any more. Their data, checks and tolerances are unchanged.

---

D-v3-062 and D-v3-065 change: ways to compute gravity

The contract above describes the accepted core, which is unchanged and stays the default of invented maps. src/physics/solvers holds other ways that the user or a scene can choose. Each is one file, says on the page what it cannot do, and is checked against known answers.

* precise.js: the same law of Newton without softening, integrated to eighth order. Maps with real distances open with it since D-v3-131, unless they name Einstein's correction.
* einstein.js: the same, with the first correction of general relativity between all bodies (Einstein, Infeld and Hoffmann 1938). It needs the scale of the map, from which the speed of light follows. Where gravity or speed is too strong for a first correction it steps back to precise.js and the page says so.

Not covered: the motion of bodies in the strong field near a horizon (only the path of light and the look of a disc there are computed, D-v3-149 and D-v3-151), loss of energy to gravitational waves outside the merger scenes, the slowing of clocks, the effect of rotating bodies on space around them, positions for a chosen date.
