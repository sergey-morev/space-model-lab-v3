# Sandbox

An experimental playground next to the cockpit, for trying ideas. It is not part of the
accepted cockpit (D-v3-035). It imports the accepted physics, clock and diagnostics from
`src/` and changes none of them.

Run `node tools/serve-local.js` and open http://127.0.0.1:4173/sandbox/index.html.
Check the scenes with `node sandbox/check.js`.

- **Tap** empty space: a body in a circular orbit around whatever pulls hardest there.
- **Drag** empty space: throw a body. The thin line forecasts its path.
- **Tap a body**: select it, then delete it.
- **Twin**: the same start with one body moved by 0.001, drawn as rings.
- **Copy link**: the start of the current experiment, packed into the address.

There are no collisions: bodies pass through each other. After a very close encounter
the fixed time step loses accuracy, and the energy drift readout turns orange.

## Moving an idea into the cockpit

1. Try it here first. Changes inside `sandbox/` need no decision record.
2. When something belongs in the cockpit, bring only that piece over in its own branch
   from `main`, with one decision record and one check that fails when the idea is broken.
