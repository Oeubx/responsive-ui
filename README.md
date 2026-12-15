# responsive-ui

An adversarial AI agent skill for stress-testing **responsive layouts, container resilience, and 3-axis spacing consistency** across breakpoints and device modalities—inspired by [Emil Kowalski's `break-ui`](https://github.com/emilkowalski/skills).

While `break-ui` throws worst-case *data shapes* at your UI, **`responsive-ui`** throws worst-case *geometry, parent container squeezes, spacing transitions, and modality constraints* at your layout without mutating your mock data schemas.

---

## Why `responsive-ui`? (`break-ui` Orthogonal Axis)

| Dimension | `break-ui` (Inspiration) | `responsive-ui` (This Skill) |
| :--- | :--- | :--- |
| **Stress Vector** | Adversarial **data shapes** (ultra-long strings, unbreakable emails, `0` / `99,999+` counts, CJK/RTL/emojis). | Adversarial **viewports, parent container constraints, spacing transitions & input modalities**. |
| **Non-Goal Boundary** | Does not redesign layout architecture or audit breakpoint spacing scales. | **Does not mutate mock data schemas**; focuses 100% on responsive resilience, containers, spacing, and layout composition. |
| **Pre-Flight State** | Stateless immediate execution. | **2-tier stateful permission gate** (`"DEFAULT"` -> `YYYY-MM-DD HH:mm:ss ±HH:mm`) for **Target Stack Scope** and **Layouting Suggestions (`ON`/`OFF`)**, plus stack-conflict detection. |
| **Interactive Toggle** | Dev-only `"Demo data / Worst case"` UI toggle. | Hybrid **Dev Responsive Stress Toolbar** (resizable cliff-edge frame + Overflow & Gutter X-Ray outlines) + optional automated browser viewport sweep. |
| **Findings (`#1..#N`)** | Text overflow, squished badges, pluralization bugs, unhandled `null` states. | **Broken/rigid containers**, **3-axis unmatched spacing**, **`bp - 1px` cliff overflows**, **`100vh` vs `100dvh` clipping**, **hover/touch traps**, **`200%` root font scaling**. |
| **Layout Advice (`L1..LN`)** | Inline tactical CSS fixes only. | Toggleable **Layouting Suggestions (`ON`/`OFF`)** numbered separately (`L1..LN`) so `"fix all"` repairs bugs safely without unapproved structural re-layouts. |

Run `responsive-ui` standalone or chain `responsive-ui` -> `break-ui` to verify extreme geometry and extreme content together.

---

## What It Catches

- **Pillar A — Fragile Containers:**
  - Hardcoded pixel widths (`w-[480px]`, `width: 500px`, `min-w-[380px]`) without fluid `w-full max-w-[...]` bounds.
  - Flex/Grid track blowouts caused by missing `min-w-0` on text/scroll children or missing `shrink-0` on icons/avatars.
  - `@media` viewport-query traps inside narrow parent regions (`280px–420px` sidebars, drawers, split panes) where `@container` queries or intrinsic tracks are required.
  - Unbounded `2560px+` ultra-wide stretch causing unreadable prose (`> 75ch`) or detached far-right action bars.
- **Pillar B — 3-Axis Unmatched Spacing Engine:**
  - *Axis 1 (Gutter Alignment):* Misaligned left/right edges between stacked sibling containers (`px-6` header above a `px-3 md:px-6` grid) and unintended padding asymmetry.
  - *Axis 2 (Breakpoint Transitions):* Non-monotonic spacing jumps (`p-6 sm:p-3 lg:p-8`), forgotten base mobile padding (`md:px-8` with `0px` base), and axis-locked `space-x-*` / `ml-*` utilities failing when rows stack vertically (`flex-col sm:flex-row`).
  - *Axis 3 (Scale & Hierarchy):* Off-scale magic pixel values (`13px`, `19px`, `22px`) and hierarchy inversions where inner element `gap` exceeds parent card `padding`.
- **Pillar C — Breakpoint Cliffs & Device Modality Traps:**
  - `320px × 568px` (WCAG 1.4.10 Reflow), `375px × 667px` compact mobile, and `bp ± 1px` cliff edges (`639/640`, `767/768`, `1023/1024`, `1279/1280`).
  - `667px × 375px` short landscape (`100vh` vs `100dvh` browser chrome clipping and sticky bars consuming `> 35%` height).
  - Touch/coarse-pointer traps (`hover: none` unreachable actions, `< 44×44px` tap targets, missing `env(safe-area-inset-*)`) and `200%` (`32px`) root `rem` scaling.
- **Toggleable Layouting Suggestions (`ON` / `OFF`):**
  - Optional architectural proposals (`L1..LN`) separated from tactical bug fixes (`#1..#N`) so `"fix all"` stays safe and non-destructive.

---

## Installation

### Via `skills` CLI

```bash
npx skills add Oeubx/responsive-ui --skill responsive-ui
```

### Antigravity (Workspace or Global)

- **Workspace-specific:** Copy `skills/responsive-ui` into `<your-project>/.agents/skills/responsive-ui/`
- **Machine-global:** Copy `skills/responsive-ui` into `~/.gemini/config/skills/responsive-ui/`

### Claude Code / Cursor / Codex / Gemini CLI

Copy `skills/responsive-ui` into your agent's active `skills/` directory (or install directly with `npx skills add Oeubx/responsive-ui --skill responsive-ui`).

---

## First-Run Permission & Configuration (`DEFAULT` -> Timestamp)

On initial use (`last_updated: "DEFAULT"`), `responsive-ui` pauses **before** modifying files or mounting a dev harness and asks you to confirm:

1. **Target Stack Scope:** `web-tailwind-react`, `web-vue-svelte`, `web-vanilla-css`, `web-all` *(default)*, `flutter`, `react-native`, or `auto-detect`
2. **Layouting Suggestions:** `ON` *(default)* or `OFF`

Once confirmed, your selections and current local review timestamp (`YYYY-MM-DD HH:mm:ss ±HH:mm`) are saved to `<project-root>/.agents/responsive-ui.config.json`—keeping each project's stack preferences isolated while subsequent audits run immediately without re-prompting.

---

## Quick Usage

- *"Run responsive-ui on `src/components/DashboardShell.tsx`"*
- *"Audit containers and unmatched spacing on the billing page with responsive-ui"*
- *"Mount the responsive-ui stress toolbar on the pricing route"*
- *"fix 1, 3"* / *"fix containers"* / *"fix spacing"* / *"fix critical"* / *"fix all"*
- *"apply L1"* / *"fix all + layout suggestions"* / *"cleanup"*
- *"responsive-ui config"* (switch stack scope, toggle layout suggestions `ON`/`OFF`, or reset back to `DEFAULT`)

---

## Repository Layout

```text
responsive-ui/
├── README.md                                   # Overview, installation & quick usage
├── CONTRIBUTING.md                             # Branching model & progressive-disclosure authoring rules
├── LICENSE                                     # MIT License
├── docs/
│   ├── SETUP.md                                # Maintainer setup, local symlinking, CI & QA test matrix
│   └── USAGE.md                                # Complete end-user manual, Phase 0 lifecycle & recipes
├── scripts/
│   └── validate-repo.mjs                       # Zero-dependency schema, link & snippet compiler check
└── skills/
    └── responsive-ui/
        ├── SKILL.md                            # Main skill runbook (< 220 lines, Phases 0–5)
        ├── config.json                         # Shipped defaults (layout_suggestions: true, last_updated: "DEFAULT")
        └── references/
            ├── stress-matrix.md                # Viewport cliffs, container squeeze, dvh, touch & 200% zoom rules
            ├── containers-and-spacing.md       # Container resilience & 3-axis unmatched spacing rules
            ├── layout-suggestions-catalog.md   # Architectural patterns (loaded ONLY when layout_suggestions == true)
            ├── dev-stress-harness.md           # Drop-in zero-dependency dev toolbar & X-Ray overlays
            └── stack-adapters.md               # Idioms for Tailwind/React, Vue/Svelte, CSS, Flutter & React Native
```

---

## Documentation & License

- **End-User Manual:** [docs/USAGE.md](./docs/USAGE.md)
- **Maintainer Setup & QA Guide:** [docs/SETUP.md](./docs/SETUP.md)
- **Skill Runbook:** [skills/responsive-ui/SKILL.md](./skills/responsive-ui/SKILL.md)
- **Contributing Guidelines:** [CONTRIBUTING.md](./CONTRIBUTING.md)
- **License:** [MIT License](./LICENSE)
