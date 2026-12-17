# Automated playtest

Drives a fresh career at phone size (390 × 844, touch) and logs every decision card, outcome,
timing, result and console error to `log.jsonl`, with screenshots. Analytics are blocked.

```sh
cd docs/research/playtest
ln -sfn ../../../node_modules node_modules   # resolve @playwright/test
OUT=/tmp/pt-st POS=ST ARCH=Finisher MATCHES=3 npx playwright test -c playwright.config.mjs playtest.spec.mjs
OUT=/tmp/pt-cb POS=CB ARCH=Stopper MATCHES=2 npx playwright test -c playwright.config.mjs playtest.spec.mjs
```

`playwright.config.mjs` points at the live site; change `baseURL` to a local preview
(`npm run preview -- --port 4180`) to test unreleased work. The first match plays in real time,
later ones skip with Space. Choices rotate 1 → 2 → 3. Selectors match 0.11.0's wizard and match
screen; update them if those change. Results of the 17 December 2026 run are in
[DESIGN-PRINCIPLES.md](../../DESIGN-PRINCIPLES.md) §1.
