# Maintainer Setup, Local Testing & Distribution Guide

This guide covers local development, live workspace linking, automated validation, and release verification for the **`responsive-ui`** skill repository.

---

## 1. Architectural Design & Progressive Disclosure

`responsive-ui` is engineered for **minimal upfront token consumption** across AI coding agents (`npx skills`, Antigravity, Claude Code, Cursor, Codex, and Gemini CLI):

- **[skills/responsive-ui/SKILL.md](../skills/responsive-ui/SKILL.md)** stays strictly **under `220` lines**. It defines core behavioral boundaries, the Phase 0 stateful permission gate, and step-by-step instructions for Phases 1–5.
- **`skills/responsive-ui/references/*.md`** holds deep domain heuristics and framework templates loaded **on demand**:
  - `stress-matrix.md` & `containers-and-spacing.md` — loaded during Phase 2 audits.
  - `stack-adapters.md` — filtered to the active `target_stack_scope` section.
  - `dev-stress-harness.md` — loaded only when mounting the Phase 3 in-app stress toolbar.
  - `layout-suggestions-catalog.md` — loaded **strictly when `layout_suggestions == true`**.

---

## 2. Critical Maintainer Shipping Invariant (`config.json`)

Always ensure [skills/responsive-ui/config.json](../skills/responsive-ui/config.json) remains committed in its clean first-run state:

```json
{
  "target_stack_scope": {
    "selected": "web-all",
    "options": [
      "web-tailwind-react",
      "web-vue-svelte",
      "web-vanilla-css",
      "web-all",
      "flutter",
      "react-native",
      "auto-detect"
    ]
  },
  "layout_suggestions": true,
  "last_updated": "DEFAULT"
}
```

- **Why `"last_updated": "DEFAULT"` matters:** Every developer installing the skill for the first time must trigger the **Phase 0 First-Run Permission Gate** (`T1`).
- **Workspace protection:** Local testing inside target projects writes user timestamps to `<project-root>/.agents/responsive-ui.config.json` (which is gitignored here) rather than mutating `skills/responsive-ui/config.json`.
- **Automated CI guard:** [scripts/validate-repo.mjs](../scripts/validate-repo.mjs) fails CI immediately if `skills/responsive-ui/config.json` ever diverges from `"last_updated": "DEFAULT"` or `"layout_suggestions": true`.

---

## 3. Local Installation & Live Testing Methods

### Method A: Workspace Directory Junction in Antigravity (Recommended for Dev)

Link `skills/responsive-ui` directly into any frontend test repository's `.agents/skills/` folder so edits in this repository take effect live without re-copying files.

**Windows (PowerShell):**

```powershell
New-Item -ItemType Directory -Force -Path "<target-app>\.agents\skills"
New-Item -ItemType Junction `
  -Path "<target-app>\.agents\skills\responsive-ui" `
  -Target "C:\BiboyStuffs\responsive-ui\skills\responsive-ui"
```

**macOS / Linux (Bash / Zsh):**

```bash
mkdir -p "<target-app>/.agents/skills"
ln -s "/path/to/responsive-ui/skills/responsive-ui" "<target-app>/.agents/skills/responsive-ui"
```

### Method B: Machine-Global Antigravity Installation

Install the skill globally across all workspaces on your machine:

**Windows (PowerShell):**

```powershell
New-Item -ItemType Directory -Force -Path "$HOME\.gemini\config\skills"
Copy-Item -Recurse -Force `
  "C:\BiboyStuffs\responsive-ui\skills\responsive-ui" `
  "$HOME\.gemini\config\skills\responsive-ui"
```

**macOS / Linux (Bash / Zsh):**

```bash
mkdir -p "$HOME/.gemini/config/skills"
cp -R "/path/to/responsive-ui/skills/responsive-ui" "$HOME/.gemini/config/skills/responsive-ui"
```

### Method C: `npx skills` CLI Installation (Published GitHub Repo)

Because the skill lives at `skills/responsive-ui/SKILL.md`, end users can install directly from GitHub:

```bash
npx skills add Oeubx/responsive-ui --skill responsive-ui
```

---

## 4. Running Repository Validation & Compiler Checks

This repository ships a zero-dependency Node.js (`v20+`) validation and embedded-snippet compiler script at [scripts/validate-repo.mjs](../scripts/validate-repo.mjs). No `npm install` is required.

```bash
# Run full repository validation (controls + docs + skill schema + snippet compiler)
node scripts/validate-repo.mjs --stage=all

# Run targeted stage checks during incremental branch work
node scripts/validate-repo.mjs --stage=controls
node scripts/validate-repo.mjs --stage=docs
node scripts/validate-repo.mjs --stage=skill
```

What `validate-repo.mjs` verifies:
1. **Repository Controls:** `.gitignore` rules (verifying `.agents/responsive-ui.config.json` is ignored while `skills/responsive-ui/config.json` stays trackable), `.gitattributes` LF rules, `.editorconfig`, `LICENSE`, GitHub workflows, and templates.
2. **Documentation Integrity:** Balanced Markdown code fences and 100% resolution of relative file links and `#heading-anchor` targets across [README.md](../README.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [docs/SETUP.md](./SETUP.md), and [docs/USAGE.md](./USAGE.md).
3. **Skill Schema & Budget:** `config.json` `"DEFAULT"` shipping invariant, `SKILL.md` YAML frontmatter (`name`, `description`), `< 220` line count ceiling, Phases `0`–`5` presence, and all 5 reference module links.
4. **Embedded Code Compilation:** Compiles fenced JSON (`JSON.parse`), JavaScript / HTML `<script>` blocks (`vm.Script`), and structural delimiter balance on TypeScript/JSX/Dart dev harness templates.

---

## 5. QA Validation Test Matrix (`T1`–`T8`)

Before merging changes to `development` or cutting a release to `main`, verify the skill against these eight behavioral test cases:

| Test ID | Scenario | Expected Agent Behavior |
| :--- | :--- | :--- |
| **T1** | Invoke skill when `last_updated == "DEFAULT"` | Stops before auditing; presents Phase 0 picker for `target_stack_scope` (with detected workspace hint) and `layout_suggestions` (`ON` default). |
| **T2** | User confirms or customizes Phase 0 options | Writes `<project-root>/.agents/responsive-ui.config.json` with chosen values and replaces `"DEFAULT"` with local timestamp (`YYYY-MM-DD HH:mm:ss ±HH:mm`). |
| **T3** | Invoke skill a second time in the same workspace | Skips Phase 0 blocking prompt; prints 1-line active config + timestamp banner and begins Phase 1 immediately. |
| **T4** | Invoke skill in a Flutter repo while config is stamped for `web-tailwind-react` | Detects `pubspec.yaml` manifest mismatch; prompts a 1-step stack switch and updates timestamp if switched. |
| **T5** | Target component has `w-[500px]`, `TopBar px-6` over `Grid px-3`, and `flex-col space-x-4` | Part A catches all three: Container overflow (`#1`), Axis 1 gutter mismatch (`#2`), and Axis 2 vertical stack gap failure (`#3`). |
| **T6** | Compare `layout_suggestions: true` vs `false` | When `true`, Part B (`L1..LN`) renders after Part A; when `false`, Part B is omitted (replaced by 1-line OFF footer) and `layout-suggestions-catalog.md` is not loaded. |
| **T7** | User runs `"fix all"` when both Part A (`#1..#3`) and Part B (`L1..L2`) are displayed | Applies **only** Part A tactical fixes (`#1..#3`); leaves structural `L1..L2` untouched until `"apply L1"` is explicitly requested. |
| **T8** | User runs `"cleanup"` after visual verification | Deletes temporary `ResponsiveStressHarness` and leaves zero unused imports or debug styles in `git diff`. |

---

## 6. Release Workflow (`development` -> `main`)

1. Develop changes on `feature/<slug>`, `docs/<slug>`, or `fix/<slug>` branched off `development` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
2. Confirm `node scripts/validate-repo.mjs --stage=all` passes locally and in GitHub Actions CI.
3. Merge into `development` and smoke-test via Method A junction against a real UI route.
4. Open a release Pull Request from `development` -> `main`.
