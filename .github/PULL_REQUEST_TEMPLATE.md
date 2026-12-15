## Summary

<!-- Describe what changed and why. -->

## Branching & Target Checklist

- [ ] Source branch follows prefix rules (`feature/*`, `docs/*`, or `fix/*` branched off `development`, or `development` -> `main` release PR)
- [ ] Target base branch is `development` (or `main` for release merges from `development`)

## Skill Integrity & Shipping Invariants

- [ ] `skills/responsive-ui/config.json` keeps `"last_updated": "DEFAULT"` and `"layout_suggestions": true`
- [ ] `skills/responsive-ui/SKILL.md` remains under the `< 220` line progressive-disclosure budget
- [ ] Relative links across `README.md`, `docs/*.md`, and `skills/responsive-ui/**/*.md` resolve cleanly
- [ ] `node scripts/validate-repo.mjs --stage=all` passes with zero errors

## QA Validation Scenarios Verified (When Touching `skills/responsive-ui/`)

- [ ] **T1:** First run (`last_updated == "DEFAULT"`) pauses and shows Phase 0 permission picker
- [ ] **T2:** User confirmation writes `.agents/responsive-ui.config.json` with local timestamp (`YYYY-MM-DD HH:mm:ss ±HH:mm`)
- [ ] **T3:** Subsequent runs skip Phase 0 prompt and print 1-line active config summary
- [ ] **T4:** Stack conflict detection prompts 1-step switch when repo manifest mismatches config
- [ ] **T5:** Part A catches Container overflow, Axis 1 gutter mismatch, and Axis 2/3 spacing bugs
- [ ] **T6:** `layout_suggestions: true` vs `false` toggles Part B (`L1..LN`) and conditional catalog loading
- [ ] **T7:** `"fix all"` applies Part A (`#1..#N`) only without applying structural `L1..LN` re-layouts
- [ ] **T8:** `"cleanup"` removes `ResponsiveStressHarness` with zero leftover debug imports/styles
