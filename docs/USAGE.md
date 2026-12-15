# `responsive-ui` End-User Usage Manual

Complete reference for configuring, running, stress-testing, and applying responsive fixes with **`responsive-ui`**.

- Looking for installation or local maintainer symlinking? See [README.md](../README.md) and [docs/SETUP.md](./SETUP.md).
- Looking for the underlying agent runbook? See [skills/responsive-ui/SKILL.md](../skills/responsive-ui/SKILL.md).

---

## 1. First-Run Walkthrough (`DEFAULT` State -> Timestamp)

When `responsive-ui` runs for the first time in a project (where `last_updated` resolves to `"DEFAULT"` in [skills/responsive-ui/config.json](../skills/responsive-ui/config.json)), it **pauses before touching any UI files** and asks you to confirm two preferences:

1. **Target Stack Scope** *(with an auto-detected hint from your project's manifests)*:
   - `[1]` `web-tailwind-react` — React / Next.js + Tailwind CSS
   - `[2]` `web-vue-svelte` — Vue / Nuxt / Svelte / SvelteKit (+ Tailwind or scoped CSS)
   - `[3]` `web-vanilla-css` — HTML / CSS Modules / Sass / Modern CSS
   - `[4]` `web-all` — General Web UI *(shipped default)*
   - `[5]` `flutter` — Flutter (`LayoutBuilder`, `MediaQuery`, adaptive widgets)
   - `[6]` `react-native` — React Native / Expo (`useWindowDimensions`, Flexbox, SafeArea)
   - `[7]` `auto-detect` — Automatically match workspace manifests on every run
2. **Layouting Suggestions (`ON` / `OFF`)**:
   - **`ON` *(default)*** — Appends architectural layout improvement proposals (`L1..LN`) in **Part B** after tactical bug findings (`#1..#N`).
   - **`OFF`** — Reports only concrete container, spacing, viewport, and modality bugs (**Part A**).

### Example Onboarding Interaction

- **You:** *"Run responsive-ui on `src/app/billing/page.tsx`"*
- **Agent:** Displays the Phase 0 First-Run Configuration picker showing detected stack `web-tailwind-react` and `Layouting Suggestions: ON`.
- **You:** *"1, ON"* (or *"keep defaults"*, or *"5, OFF"*)
- **Agent:** Saves `<project-root>/.agents/responsive-ui.config.json` with `"last_updated": "2026-12-15 16:30:12 +08:00"` and immediately executes the responsive audit.

---

## 2. Two-Tier Config Resolution & Ongoing Preference Commands

### How Preferences Stay Isolated Per Project

`responsive-ui` resolves configuration in priority order:
1. **Workspace Override (Highest Priority):** `<project-root>/.agents/responsive-ui.config.json`
2. **Installed Skill Fallback:** `<skill-dir>/config.json`

On subsequent runs in a configured project, the skill skips the blocking prompt and prints a compact status header:

> `responsive-ui active | Stack: web-tailwind-react | Layout Suggestions: ON | Last updated: 2026-12-15 16:30:12 +08:00`

If you open a project whose manifests clearly conflict with a saved stack scope (for example, `pubspec.yaml` in a Flutter repo while config is set to `web-tailwind-react`), the agent offers a 1-step stack switch prompt and refreshes `last_updated`.

### Reconfiguration Prompts

| What You Say | What `responsive-ui` Updates |
| :--- | :--- |
| *"responsive-ui config"* | Opens the full Phase 0 picker to edit Stack Scope and Layouting Suggestions. |
| *"Turn off layout suggestions in responsive-ui"* | Sets `"layout_suggestions": false`, updates `"last_updated"`, and hides Part B (`L1..LN`). |
| *"Enable layout suggestions in responsive-ui"* | Sets `"layout_suggestions": true`, updates `"last_updated"`, and restores Part B (`L1..LN`). |
| *"Switch responsive-ui stack scope to flutter"* | Sets `"target_stack_scope.selected": "flutter"` and refreshes `"last_updated"`. |
| *"Reset responsive-ui config to DEFAULT"* | Resets `target_stack_scope.selected` to `"web-all"`, `layout_suggestions` to `true`, and `last_updated` to `"DEFAULT"`. |

---

## 3. What the 3-Pillar Audit Inspects

1. **Pillar A — Container Resilience:**
   - Rigid pixel widths (`w-[480px]`, `width: 500px`), missing Flex/Grid shrink guards (`min-w-0`, `shrink-0`), `@media` components failing inside narrow `280px–420px` sidebars/drawers/split-panes where `@container` is needed, and unbounded `2560px+` ultra-wide stretch.
2. **Pillar B — 3-Axis Unmatched Spacing Engine:**
   - **Axis 1 (Sibling Gutter Alignment):** Stacked sections with mismatched horizontal padding (`px-6` header above `px-3 md:px-6` content grid) or unintended card/modal padding asymmetry.
   - **Axis 2 (Breakpoint Transitions):** Non-monotonic spacing jumps (`p-6 sm:p-3 lg:p-8`), missing base mobile gutters (`md:px-8` with `0` base), and `space-x-*` / `ml-*` utilities breaking on `flex-col` mobile stacks instead of `gap-*`.
   - **Axis 3 (Scale & Hierarchy):** Off-grid magic values (`13px`, `19px`, `22px`) and inner-gap > outer-padding inversions (`p-3 gap-8`).
3. **Pillar C — Adversarial Viewport & Modality Stress Matrix:**
   - `320×568` micro mobile (WCAG Reflow), `375×667` compact mobile, `bp - 1px` & `bp + 1px` cliff edges (`639/640`, `767/768`, `1023/1024`, `1279/1280`), `280px`/`360px` container squeezes inside `1440px` desktop, `667×375` short landscape (`100vh` vs `100dvh`), `2560×1440` ultra-wide, coarse touch / `hover: none` (`>= 44×44px` targets, `env(safe-area-inset-*)`), and `200%` (`32px`) root `rem` zoom.

---

## 4. Hybrid Stress-Testing Modes (Interactive & Automated)

### Mode 1: In-App Dev Responsive Stress Toolbar (`ResponsiveStressHarness`)

Ask *"Mount the responsive-ui stress toolbar on `<route/component>`"* to wrap the target view in a zero-dependency, dev-only (`NODE_ENV === 'development'` / `import.meta.env.DEV` / `kDebugMode`) harness featuring:

- **One-Click Preset Pills:**
  `Natural` | `320 Micro` | `639 Cliff` | `767 Cliff` | `1023 Cliff` | `300px Container` | `667×375 Landscape` | `200% Rem`
- **Live Drag-Resize Handle + Readout:** Scrub smoothly across `1px` transitions with live `width × height` and active breakpoint indicators.
- **Overflow X-Ray (`OFF` / `ON`):** Outlines any element where `scrollWidth > clientWidth` or a child box protrudes beyond its parent in red (`2px solid #ef4444`) with a `+<delta>px` badge.
- **Gutter & Spacing X-Ray (`OFF` / `ON`):** Projects translucent vertical alignment rails so `px-*` edge steps between headers, toolbars, and grids are immediately visible.

### Mode 2: Automated Browser Viewport Sweep

When a dev server is running and browser automation is available, `responsive-ui` sweeps `[320, 375, 639, 640, 767, 768, 1023, 1024, 1279, 1440, 2560]` plus `667×375` landscape—programmatically measuring horizontal document overflow, stacked container left-edge alignment (`getBoundingClientRect().left`), and sub-`44×44px` mobile tap targets.

---

## 5. Reading the Two-Part Report & Applying Opt-In Fixes

`responsive-ui` follows a strict **Report First, Fix on Command** rule (never rewriting layouts unprompted unless you explicitly ask to *"audit and fix all"* upfront):

- **Part A — Responsive Findings (`#1..#N`):** Concrete container, spacing (Axis 1/2/3), cliff-edge, and touch/modality bugs with severity (`Critical`, `Major`, `Minor`) and minimal intrinsic fixes. *Always displayed.*
- **Part B — Layouting Suggestions (`L1..LN`):** Composable structural upgrades (such as intrinsic `RAM` auto-fit grids, `@container` wrappers, shared `<PageContainer>` gutter primitives, or responsive table-to-card splits). *Displayed only when `layout_suggestions == true`.*

### Phase 5 Command Reference

| Command | Effect |
| :--- | :--- |
| `"fix 1, 3"` | Applies only tactical fixes `#1` and `#3` from Part A. |
| `"fix containers"` | Applies all Part A fixes in the `Container` category. |
| `"fix spacing"` | Applies all Part A fixes across `Spacing (Axis 1/2/3)`. |
| `"fix critical"` | Applies all `Critical` severity findings from Part A. |
| `"fix all"` | Applies **all Part A tactical fixes (`#1..#N`) only** — never performs structural `L1..LN` re-layouts uninvited. |
| `"apply L1"` / `"apply L1, L2"` | Implements the selected architectural Layouting Suggestion(s) from Part B. |
| `"fix all + layout suggestions"` | Applies both Part A (`#1..#N`) and Part B (`L1..LN`). |
| `"cleanup"` / `"remove harness"` | Removes the temporary `ResponsiveStressHarness`, restores clean imports, and verifies zero leftover debug code. |

---

## 6. Power Workflow: Combining `responsive-ui` + `break-ui`

Because `responsive-ui` hardens **spatial geometry** and [`break-ui`](https://github.com/emilkowalski/skills) stress-tests **data extremes**, running them back-to-back catches compound UI failures:

1. **Run `responsive-ui` first:** Harden container bounds (`min-w-0`, fluid `max-w-*`), align 3-axis gutters/gaps across breakpoints, and optionally apply `L#` `@container` or intrinsic grid architectures.
2. **Run `break-ui` second:** Inject worst-case strings, unbreakable emails, `99,999+` badges, and empty/null states into those hardened containers while scrubbing the `ResponsiveStressHarness` down to `320px` and `300px Container`.
3. **Run `"cleanup"`:** Strip both dev-only harnesses cleanly before committing your production UI.
