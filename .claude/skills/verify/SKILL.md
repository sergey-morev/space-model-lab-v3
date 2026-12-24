---
name: verify
description: Check a change to Space Model Lab before the merge. Run the automatic checks, then open the page and try to break what was changed. Use after any change in src/, index.html, styles.css or tools/, and when asked "does it work?".
---

# Verify a change

Goal: find what is wrong with this change before the owner does. A green run is evidence, not a decision.
Only look and report. Repairs come after the report. Never loosen a tolerance or skip a check to get a pass.

## 1. Know what changed

Run `git diff --stat origin/main`. Write one sentence: what should a visitor or the physics do differently now?
If you cannot write it, stop and ask.

## 2. Automatic checks

All checks in src/dev/, several at a time. Prints the failures, how many ran, and where the logs are:

    logs=$(mktemp -d); ls src/dev/*.js | xargs -P 4 -I{} sh -c 'node {} > '$logs'/$(basename {}).log 2>&1 || echo "FAIL {}"'; ls $logs | wc -l; echo "logs: $logs"

Then, not at the same time, the page in a browser. It takes one to two minutes and is slowed down by other work:

    node tools/check-page.js

It needs Chrome or Chromium, or its place in CHROME_PATH. Without a browser write "page check not run here" and give the result from GitHub for this commit. Never write that it passed.

If the change should only tidy up, also run `node tools/compare-versions.cjs origin/main` (needs Playwright). No view may differ.

## 3. Try to break it

The automatic page check uses a clock of its own, repeatable chance and one browser. It cannot judge real speed, beauty or sound.
So open the page with `npm run serve` (http://127.0.0.1:4173/) and use the change like a visitor, by hand or with a browser script and pictures that you look at.
Sizes: computer 1100x700, phone 390x800, phone on its side 800x390, tablet 834x1194; the last three with touch.

Always do the first line, then choose what fits the change, at least three:

- The changed thing itself, in the scene it was made for, and in two scenes it was not made for.
- The same button twice, fast. Another scene in the middle of the action. Pause, then the action.
- Speed at 1/32 and at the maximum. Zoom fully in and fully out. Then Restart.
- Extreme values: smallest and largest mass, a black hole next to a star, many added bodies, everything deleted.
- Beauty off and on: the numbers on the page must stay the same.
- Copy the link of a changed start and open it in a new tab.
- Leave the tab in the background for a minute, come back.
- For anything a finger touches: every size above. Can it be hit, does anything cover it?
- For a drawing change: watch it for a minute at real time. Look for jerks, trails that vanish, labels outside the map.

Watch the browser console all the time. One error there is a finding.

## 4. Numbers

For each new or changed number: is it in docs/SOURCES.md, or does the page say that it is invented?
If the core was not meant to change, `node src/dev/baseline.js` gives exactly the observed values in docs/ACCEPTANCE_CRITERIA.md.

## 5. Report

First line, the receipt:

    PR and commit | checks: N of N, page check: passed / failed / not run | not checked: ...

Then, short:

- What was tried in step 3, one line each: what was done, what happened.
- What broke, with the steps to see it again. If nothing broke, say so without praise.
- Which finding the automatic checks had missed, if any. This count decides whether step 3 stays (D-v3-090).
- Not checked: always name a real phone and Safari, unless someone really opened the page there.

Words that need proof next to them: done, works, fixed. The proof is a commit or the output.
