# Contributing to `responsive-ui`

Thank you for helping improve **`responsive-ui`**. Please follow the repository branching workflow, progressive-disclosure constraints, and validation steps below when preparing contributions.

---

## 1. Branching Model & Rules

All work flows through the `development` integration branch before promotion to `main`:

| Branch Prefix | Branched From | Merged Into | Purpose |
| :--- | :--- | :--- | :--- |
| `feature/<slug>` | `development` | `development` | Skill capabilities, reference modules, dev stress harness templates, CI/validation scripts |
| `docs/<slug>` | `development` | `development` | `README.md`, `docs/SETUP.md`, `docs/USAGE.md`, and contributor documentation |
| `fix/<slug>` | `development` | `development` | Bug fixes, broken link repairs, false-positive heuristic refinements, CI fixes |
| `development` | `main` | `main` | Integration and QA branch verified before cutting releases to `main` |
| `main` | — | — | Production branch consumed by `npx skills add Oeubx/responsive-ui --skill responsive-ui` |

Always branch off an up-to-date `development` branch:

```bash
git checkout development
git pull origin development
git checkout -b feature/your-change-name development
```

---

## 2. Skill Authoring & Progressive-Disclosure Rules

1. **Keep `skills/responsive-ui/SKILL.md` under `220` lines:**
   - Agents load `SKILL.md` into active context whenever the skill activates. Put deep heuristics, code diffs, and framework harness templates inside `skills/responsive-ui/references/*.md` and link to them on demand.
2. **Preserve the Shipped `config.json` Invariant:**
   - Never commit a personal timestamp or project-specific stack override to `skills/responsive-ui/config.json`.
   - Shipped `skills/responsive-ui/config.json` **must** always retain `"last_updated": "DEFAULT"`, `"layout_suggestions": true`, and `"selected": "web-all"`.
3. **Honor Core Skill Boundaries:**
   - **Zero mock-data mutation:** Leave worst-case string/number data injection to `break-ui`; keep `responsive-ui` focused on containers, 3-axis spacing, breakpoints, and input/viewport modalities.
   - **Intrinsic-first fixes:** Prefer fluid bounds (`min-w-0`, `shrink-0`, `gap-*`, `clamp()`, `minmax(min(100%, X), 1fr)`, `@container`, `100dvh`) matching the target repo's existing styling system.
   - **Safe `"fix all"` boundary:** `"fix all"` must only apply Part A tactical bug fixes (`#1..#N`), never unapproved Part B architectural re-layouts (`L1..LN`).
4. **Zero-Dependency Dev Stress Harness Snippets:**
   - Templates in `skills/responsive-ui/references/dev-stress-harness.md` must be gated strictly to development mode and require zero external `npm` or `pub` packages.

---

## 3. Required Pre-PR Verification

Before opening a Pull Request (see [.github/PULL_REQUEST_TEMPLATE.md](./.github/PULL_REQUEST_TEMPLATE.md)):

1. Run the zero-dependency validation and snippet compiler suite:
   ```bash
   node scripts/validate-repo.mjs --stage=all
   ```
   *(See [docs/SETUP.md](./docs/SETUP.md) for stage-specific flags and the `T1`–`T8` QA Validation Test Matrix.)*
2. Verify end-user instructions in [docs/USAGE.md](./docs/USAGE.md) remain accurate if any Phase 0–5 prompt or command behavior changed.
