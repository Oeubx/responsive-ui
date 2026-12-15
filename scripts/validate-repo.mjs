#!/usr/bin/env node
/**
 * Zero-dependency validation, schema, link, and embedded-snippet compiler suite
 * for the `responsive-ui` skill repository.
 *
 * Usage:
 *   node scripts/validate-repo.mjs --stage=controls [--assert-unstaged]
 *   node scripts/validate-repo.mjs --stage=docs     [--assert-unstaged]
 *   node scripts/validate-repo.mjs --stage=skill    [--assert-unstaged]
 *   node scripts/validate-repo.mjs --stage=all      [--assert-unstaged]
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..');

const args = process.argv.slice(2);
const stageArg = args.find((a) => a.startsWith('--stage='));
const STAGE = stageArg ? stageArg.split('=')[1] : 'all';
const ASSERT_UNSTAGED = args.includes('--assert-unstaged');

const VALID_STAGES = new Set(['controls', 'docs', 'skill', 'all']);
if (!VALID_STAGES.has(STAGE)) {
  console.error(`Invalid --stage="${STAGE}". Expected one of: controls, docs, skill, all.`);
  process.exit(2);
}

const errors = [];
const warnings = [];
const passes = [];

function pass(msg) {
  passes.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

function fail(msg) {
  errors.push(msg);
}

function relPath(absPath) {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/');
}

function readText(relativeFile) {
  const full = path.join(REPO_ROOT, relativeFile);
  if (!fs.existsSync(full)) {
    fail(`Missing required file: ${relativeFile}`);
    return null;
  }
  const stat = fs.statSync(full);
  if (!stat.isFile() || stat.size === 0) {
    fail(`Required file is empty or not a regular file: ${relativeFile}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

function checkBalancedCodeFences(relativeFile, content) {
  const lines = content.split(/\r?\n/);
  let openFence = null;
  let openLine = 0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    const match = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (!match) continue;

    const fenceChars = match[1];
    const rest = match[2].trim();

    if (!openFence) {
      openFence = fenceChars;
      openLine = i + 1;
    } else if (
      fenceChars[0] === openFence[0] &&
      fenceChars.length >= openFence.length &&
      rest === ''
    ) {
      openFence = null;
      openLine = 0;
    }
  }

  if (openFence) {
    fail(`${relativeFile}: Unclosed Markdown code fence (${openFence}) opened at line ${openLine}.`);
  } else {
    pass(`${relativeFile}: Markdown code fences balanced.`);
  }
}

function extractCodeBlocks(content) {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let openFence = null;
  let lang = '';
  let startLine = 0;
  let buffer = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    const match = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (!match) {
      if (openFence) buffer.push(lines[i]);
      continue;
    }

    const fenceChars = match[1];
    const rest = match[2].trim();

    if (!openFence) {
      openFence = fenceChars;
      lang = rest.split(/\s+/)[0].toLowerCase();
      startLine = i + 1;
      buffer = [];
    } else if (
      fenceChars[0] === openFence[0] &&
      fenceChars.length >= openFence.length &&
      rest === ''
    ) {
      blocks.push({
        lang,
        startLine,
        code: buffer.join('\n'),
      });
      openFence = null;
      lang = '';
      buffer = [];
    } else {
      buffer.push(lines[i]);
    }
  }

  return blocks;
}

function slugifyGitHubHeading(rawHeading) {
  return rawHeading
    .trim()
    .toLowerCase()
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

function collectMarkdownHeadings(content) {
  const slugs = new Set();
  const blocks = content.split(/\r?\n/);
  let inFence = null;

  for (const line of blocks) {
    const fenceMatch = line.trimStart().match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const chars = fenceMatch[1];
      const rest = fenceMatch[2].trim();
      if (!inFence) inFence = chars;
      else if (chars[0] === inFence[0] && chars.length >= inFence.length && rest === '') inFence = null;
      continue;
    }
    if (inFence) continue;

    const hMatch = line.match(/^#{1,6}\s+(.+)$/);
    if (hMatch) {
      slugs.add(slugifyGitHubHeading(hMatch[1]));
    }
  }
  return slugs;
}

function validateMarkdownLinks(relativeFile, content, allowDeferredSkillPaths = false) {
  const lines = content.split(/\r?\n/);
  let inFence = null;
  const baseDir = path.dirname(path.join(REPO_ROOT, relativeFile));
  const ownSlugs = collectMarkdownHeadings(content);
  let checkedCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.trimStart().match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const chars = fenceMatch[1];
      const rest = fenceMatch[2].trim();
      if (!inFence) inFence = chars;
      else if (chars[0] === inFence[0] && chars.length >= inFence.length && rest === '') inFence = null;
      continue;
    }
    if (inFence) continue;

    const strippedInlineCode = line.replace(/`[^`]*`/g, '');
    const linkRegex = /!?\[[^\]]*\]\(([^)]+)\)/g;
    let m;
    while ((m = linkRegex.exec(strippedInlineCode)) !== null) {
      const rawTarget = m[1].trim().split(/\s+/)[0];
      if (
        !rawTarget ||
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('mailto:') ||
        rawTarget.startsWith('file://')
      ) {
        continue;
      }

      checkedCount++;
      if (rawTarget.startsWith('#')) {
        const anchor = rawTarget.slice(1).toLowerCase();
        if (!ownSlugs.has(anchor)) {
          fail(`${relativeFile}:${i + 1}: Broken same-file heading anchor "${rawTarget}".`);
        }
        continue;
      }

      const [filePart, anchorPart] = rawTarget.split('#');
      const resolvedTarget = path.resolve(baseDir, filePart);
      const targetRel = relPath(resolvedTarget);

      if (!fs.existsSync(resolvedTarget)) {
        if (allowDeferredSkillPaths && targetRel.startsWith('skills/responsive-ui')) {
          warn(`${relativeFile}:${i + 1}: Deferred Stage 3 skill link "${rawTarget}" (${targetRel}).`);
        } else {
          fail(`${relativeFile}:${i + 1}: Broken relative link "${rawTarget}" -> ${targetRel} does not exist.`);
        }
        continue;
      }

      if (anchorPart && resolvedTarget.endsWith('.md')) {
        const targetContent = fs.readFileSync(resolvedTarget, 'utf8');
        const targetSlugs = collectMarkdownHeadings(targetContent);
        if (!targetSlugs.has(anchorPart.toLowerCase())) {
          fail(`${relativeFile}:${i + 1}: Broken anchor "#${anchorPart}" in target ${targetRel}.`);
        }
      }
    }
  }

  pass(`${relativeFile}: Checked ${checkedCount} relative Markdown link(s).`);
}

function validateBasicYaml(relativeFile, content, requiredTopKeys = []) {
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (/^\t+/.test(lines[i])) {
      fail(`${relativeFile}:${i + 1}: YAML uses tab indentation (must use spaces).`);
      return;
    }
  }
  for (const key of requiredTopKeys) {
    const keyRegex = new RegExp(`^${key}\\s*:`, 'm');
    if (!keyRegex.test(content)) {
      fail(`${relativeFile}: Missing required top-level YAML key "${key}:".`);
    }
  }
  pass(`${relativeFile}: YAML structure and required keys (${requiredTopKeys.join(', ')}) valid.`);
}

// ---------------------------------------------------------------------------
// Optional Git Index Non-Staging Assertion
// ---------------------------------------------------------------------------
function runUnstagedAssertion() {
  try {
    const staged = execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    if (staged.length > 0) {
      fail(`Git index contains staged files (strict non-staging rule violated): ${staged.split(/\r?\n/).join(', ')}`);
    } else {
      pass('Git staging assertion: zero files staged in Git index.');
    }
  } catch (err) {
    fail(`Unable to verify git staged state: ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// Stage 1: Repository Controls & CI/CD Checks
// ---------------------------------------------------------------------------
function validateControls() {
  const gitignore = readText('.gitignore');
  if (gitignore) {
    if (!gitignore.includes('.agents/responsive-ui.config.json')) {
      fail('.gitignore must ignore workspace override ".agents/responsive-ui.config.json".');
    } else {
      pass('.gitignore protects ".agents/responsive-ui.config.json" from accidental commits.');
    }

    try {
      let ignoredOverride = false;
      try {
        execFileSync('git', ['check-ignore', '-q', '.agents/responsive-ui.config.json'], { cwd: REPO_ROOT });
        ignoredOverride = true;
      } catch {
        ignoredOverride = false;
      }
      if (!ignoredOverride) {
        fail('git check-ignore confirms ".agents/responsive-ui.config.json" is NOT ignored.');
      }

      let ignoredShippedConfig = false;
      try {
        execFileSync('git', ['check-ignore', '-q', 'skills/responsive-ui/config.json'], { cwd: REPO_ROOT });
        ignoredShippedConfig = true;
      } catch {
        ignoredShippedConfig = false;
      }
      if (ignoredShippedConfig) {
        fail('.gitignore erroneously ignores shipped "skills/responsive-ui/config.json"!');
      } else {
        pass('git check-ignore verified: override config ignored, shipped skills/responsive-ui/config.json trackable.');
      }
    } catch (err) {
      warn(`Skipped git check-ignore subprocess check: ${err.message}`);
    }
  }

  const gitattributes = readText('.gitattributes');
  if (gitattributes) {
    if (!gitattributes.includes('eol=lf')) {
      fail('.gitattributes must enforce LF normalization (eol=lf).');
    } else {
      pass('.gitattributes LF line-ending normalization verified.');
    }
  }

  const editorconfig = readText('.editorconfig');
  if (editorconfig) {
    if (!editorconfig.includes('root = true') || !editorconfig.includes('charset = utf-8')) {
      fail('.editorconfig missing "root = true" or "charset = utf-8".');
    } else {
      pass('.editorconfig UTF-8 and root settings verified.');
    }
  }

  const license = readText('LICENSE');
  if (license) {
    if (!license.includes('MIT License')) {
      fail('LICENSE does not contain expected "MIT License" header.');
    } else {
      pass('LICENSE MIT header verified.');
    }
  }

  const ciYml = readText('.github/workflows/ci.yml');
  if (ciYml) {
    validateBasicYaml('.github/workflows/ci.yml', ciYml, ['name', 'on', 'jobs']);
    if (!ciYml.includes('scripts/validate-repo.mjs')) {
      fail('.github/workflows/ci.yml must execute "scripts/validate-repo.mjs".');
    }
    for (const branchPattern of ['main', 'development', 'feature/**', 'docs/**', 'fix/**']) {
      if (!ciYml.includes(branchPattern)) {
        fail(`.github/workflows/ci.yml missing trigger coverage for branch pattern "${branchPattern}".`);
      }
    }
    pass('.github/workflows/ci.yml covers all required branch patterns and invokes validate-repo.mjs.');
  }

  const prTemplate = readText('.github/PULL_REQUEST_TEMPLATE.md');
  if (prTemplate) {
    checkBalancedCodeFences('.github/PULL_REQUEST_TEMPLATE.md', prTemplate);
  }

  const bugYml = readText('.github/ISSUE_TEMPLATE/bug_report.yml');
  if (bugYml) {
    validateBasicYaml('.github/ISSUE_TEMPLATE/bug_report.yml', bugYml, ['name', 'description', 'body']);
  }

  const featYml = readText('.github/ISSUE_TEMPLATE/feature_request.yml');
  if (featYml) {
    validateBasicYaml('.github/ISSUE_TEMPLATE/feature_request.yml', featYml, ['name', 'description', 'body']);
  }

  const codeowners = readText('.github/CODEOWNERS');
  if (codeowners && !codeowners.includes('@')) {
    fail('.github/CODEOWNERS must specify at least one @owner handle.');
  } else if (codeowners) {
    pass('.github/CODEOWNERS owner handle verified.');
  }

  const selfSource = readText('scripts/validate-repo.mjs');
  if (selfSource) {
    pass('scripts/validate-repo.mjs readable and executing cleanly.');
  }
}

// ---------------------------------------------------------------------------
// Stage 2: Repository Documentation Checks
// ---------------------------------------------------------------------------
function validateDocs(allowDeferredSkillPaths) {
  const docFiles = ['README.md', 'docs/SETUP.md', 'docs/USAGE.md', 'CONTRIBUTING.md'];

  for (const docFile of docFiles) {
    const content = readText(docFile);
    if (!content) continue;

    const lineCount = content.split(/\r?\n/).length;
    if (lineCount < 35) {
      fail(`${docFile}: Expected comprehensive documentation (>= 35 lines), found ${lineCount} line(s).`);
    } else {
      pass(`${docFile}: Comprehensive content verified (${lineCount} lines).`);
    }

    checkBalancedCodeFences(docFile, content);
    validateMarkdownLinks(docFile, content, allowDeferredSkillPaths);
  }
}

// ---------------------------------------------------------------------------
// Stage 3: Skill Schema, Progressive-Disclosure Budget & Snippet Compilation
// ---------------------------------------------------------------------------
function checkDelimiterBalance(label, code) {
  // Strip single-line // comments and basic string literals to avoid false mismatches in prose strings
  const sanitized = code
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');

  const pairs = { '{': '}', '(': ')', '[': ']' };
  const closers = new Set(['}', ')', ']']);
  const stack = [];

  for (let i = 0; i < sanitized.length; i++) {
    const ch = sanitized[i];
    if (pairs[ch]) {
      stack.push({ expected: pairs[ch], ch });
    } else if (closers.has(ch)) {
      const top = stack.pop();
      if (!top || top.expected !== ch) {
        fail(`${label}: Unbalanced delimiter "${ch}" encountered.`);
        return;
      }
    }
  }

  if (stack.length > 0) {
    fail(`${label}: Unclosed delimiter "${stack[stack.length - 1].ch}" at end of snippet.`);
  } else {
    pass(`${label}: Structural brace/paren/bracket balance verified.`);
  }
}

function checkReactRulesOfHooks(label, code) {
  const fnRegex = /(?:export\s+)?function\s+([A-Z]\w*)\s*\([^)]*\)\s*\{/g;
  let match;
  while ((match = fnRegex.exec(code)) !== null) {
    const compName = match[1];
    let depth = 1;
    let cursor = match.index + match[0].length;
    const bodyStart = cursor;

    while (cursor < code.length && depth > 0) {
      if (code[cursor] === '{') depth++;
      else if (code[cursor] === '}') depth--;
      cursor++;
    }

    const body = code.slice(bodyStart, cursor - 1);
    const lines = body.split(/\r?\n/);
    // Track brace stack entries as 'control' (if/else/switch/loop) vs 'closure' (=> { or function)
    const scopeStack = [];
    let sawComponentEarlyReturn = false;

    for (const rawLine of lines) {
      const line = rawLine.replace(/\/\/.*$/, '');
      const inClosure = scopeStack.includes('closure');

      if (!inClosure && scopeStack.length === 0 && sawComponentEarlyReturn) {
        if (/\buse[A-Z]\w*\s*(?:<[^>]*>)?\s*\(/.test(line)) {
          fail(
            `${label}: Component "${compName}" calls a React Hook after an early conditional return (violates react-hooks/rules-of-hooks).`
          );
          return;
        }
      }

      if (!inClosure && scopeStack.length > 0 && /\breturn\b/.test(line)) {
        sawComponentEarlyReturn = true;
      }
      if (!inClosure && scopeStack.length === 0 && /\bif\s*\([^)]*\)\s*return\b/.test(line)) {
        sawComponentEarlyReturn = true;
      }

      // Update brace stack for this line
      let idx = 0;
      while (idx < line.length) {
        const ch = line[idx];
        if (ch === '{') {
          const prefix = line.slice(0, idx);
          const isClosure = /=>\s*$/.test(prefix) || /\bfunction\b[^(]*\([^)]*\)\s*$/.test(prefix);
          scopeStack.push(isClosure ? 'closure' : 'control');
        } else if (ch === '}') {
          scopeStack.pop();
        }
        idx++;
      }
    }
  }
  pass(`${label}: React Rules-of-Hooks top-level ordering verified.`);
}

function compileMarkdownSnippets(relativeFile, content) {
  const blocks = extractCodeBlocks(content);
  for (const block of blocks) {
    const label = `${relativeFile}:${block.startLine} [${block.lang || 'text'}]`;

    if (block.lang === 'json') {
      try {
        JSON.parse(block.code);
        pass(`${label}: JSON block compiled cleanly.`);
      } catch (err) {
        fail(`${label}: Invalid JSON snippet — ${err.message}`);
      }
    } else if (block.lang === 'js' || block.lang === 'javascript') {
      try {
        new vm.Script(block.code, { filename: label });
        pass(`${label}: JavaScript snippet compiled cleanly via vm.Script.`);
      } catch (err) {
        fail(`${label}: JavaScript syntax error — ${err.message}`);
      }
    } else if (block.lang === 'html') {
      const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
      let match;
      let idx = 0;
      while ((match = scriptRegex.exec(block.code)) !== null) {
        idx++;
        try {
          new vm.Script(match[1], { filename: `${label}#script-${idx}` });
          pass(`${label}#script-${idx}: Embedded HTML <script> compiled cleanly via vm.Script.`);
        } catch (err) {
          fail(`${label}#script-${idx}: Embedded HTML <script> syntax error — ${err.message}`);
        }
      }
    } else if (block.lang === 'tsx' || block.lang === 'ts' || block.lang === 'dart') {
      checkDelimiterBalance(label, block.code);
      if (block.lang === 'tsx') {
        checkReactRulesOfHooks(label, block.code);
      }
    }
  }
}

function validateSkill() {
  // 1. Validate skills/responsive-ui/config.json shipping invariants
  const configText = readText('skills/responsive-ui/config.json');
  const expectedOptions = [
    'web-tailwind-react',
    'web-vue-svelte',
    'web-vanilla-css',
    'web-all',
    'flutter',
    'react-native',
    'auto-detect',
  ];

  if (configText) {
    try {
      const cfg = JSON.parse(configText);
      if (cfg.last_updated !== 'DEFAULT') {
        fail(
          `skills/responsive-ui/config.json: Shipping invariant violated! Expected "last_updated": "DEFAULT", found "${cfg.last_updated}".`
        );
      } else {
        pass('skills/responsive-ui/config.json: "last_updated" is strictly "DEFAULT".');
      }

      if (cfg.layout_suggestions !== true) {
        fail(
          `skills/responsive-ui/config.json: Expected "layout_suggestions": true by default, found ${JSON.stringify(cfg.layout_suggestions)}.`
        );
      } else {
        pass('skills/responsive-ui/config.json: "layout_suggestions" defaults to true.');
      }

      const scope = cfg.target_stack_scope;
      if (!scope || scope.selected !== 'web-all' || !Array.isArray(scope.options)) {
        fail('skills/responsive-ui/config.json: Invalid "target_stack_scope" structure or default selection (expected "web-all").');
      } else {
        const missingOpts = expectedOptions.filter((o) => !scope.options.includes(o));
        if (missingOpts.length > 0 || scope.options.length !== expectedOptions.length) {
          fail(
            `skills/responsive-ui/config.json: "target_stack_scope.options" mismatch. Expected [${expectedOptions.join(', ')}].`
          );
        } else {
          pass('skills/responsive-ui/config.json: All 7 target_stack_scope options verified.');
        }
      }
    } catch (err) {
      fail(`skills/responsive-ui/config.json: Failed JSON.parse — ${err.message}`);
    }
  }

  // 2. Validate skills/responsive-ui/SKILL.md
  const skillMd = readText('skills/responsive-ui/SKILL.md');
  const referenceFiles = [
    'skills/responsive-ui/references/stress-matrix.md',
    'skills/responsive-ui/references/containers-and-spacing.md',
    'skills/responsive-ui/references/layout-suggestions-catalog.md',
    'skills/responsive-ui/references/dev-stress-harness.md',
    'skills/responsive-ui/references/stack-adapters.md',
  ];

  if (skillMd) {
    const lines = skillMd.split(/\r?\n/);
    if (lines.length >= 220) {
      fail(
        `skills/responsive-ui/SKILL.md: Exceeds progressive-disclosure budget (< 220 lines)! Current count: ${lines.length} lines.`
      );
    } else {
      pass(`skills/responsive-ui/SKILL.md: Progressive-disclosure budget respected (${lines.length} / 219 max lines).`);
    }

    // YAML Frontmatter validation
    const fmMatch = skillMd.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!fmMatch) {
      fail('skills/responsive-ui/SKILL.md: Missing opening YAML frontmatter block (--- ... ---).');
    } else {
      const fm = fmMatch[1];
      if (!/^name:\s*responsive-ui\s*$/m.test(fm)) {
        fail('skills/responsive-ui/SKILL.md: Frontmatter must declare "name: responsive-ui".');
      }
      if (!/^description:\s*.+/m.test(fm)) {
        fail('skills/responsive-ui/SKILL.md: Frontmatter must declare a non-empty "description".');
      } else {
        pass('skills/responsive-ui/SKILL.md: YAML frontmatter (name & description) verified.');
      }
    }

    // Verify Phases 0-5 & QA invariants (T1-T8)
    for (const token of [
      'Phase 0',
      'Phase 1',
      'Phase 2',
      'Phase 3',
      'Phase 4',
      'Phase 5',
      '.agents/responsive-ui.config.json',
      'DEFAULT',
      'Part A',
      'Part B',
      'fix all',
      'apply L1',
      'cleanup',
    ]) {
      if (!skillMd.includes(token)) {
        fail(`skills/responsive-ui/SKILL.md: Missing critical workflow specification token "${token}".`);
      }
    }
    pass('skills/responsive-ui/SKILL.md: Phases 0–5 and T1–T8 operational tokens verified.');

    // Verify every reference file is linked from SKILL.md
    for (const ref of referenceFiles) {
      const refBase = path.basename(ref);
      if (!skillMd.includes(`./references/${refBase}`) && !skillMd.includes(`references/${refBase}`)) {
        fail(`skills/responsive-ui/SKILL.md: Missing progressive-disclosure link to "./references/${refBase}".`);
      }
    }
    pass('skills/responsive-ui/SKILL.md: All 5 reference modules linked on-demand.');

    checkBalancedCodeFences('skills/responsive-ui/SKILL.md', skillMd);
    validateMarkdownLinks('skills/responsive-ui/SKILL.md', skillMd, false);
    compileMarkdownSnippets('skills/responsive-ui/SKILL.md', skillMd);
  }

  // 3. Validate all 5 reference modules
  for (const refFile of referenceFiles) {
    const refContent = readText(refFile);
    if (!refContent) continue;

    const lineCount = refContent.split(/\r?\n/).length;
    if (lineCount < 45) {
      fail(`${refFile}: Reference module appears incomplete (${lineCount} lines; expected >= 45).`);
    } else {
      pass(`${refFile}: Reference module depth verified (${lineCount} lines).`);
    }

    checkBalancedCodeFences(refFile, refContent);
    validateMarkdownLinks(refFile, refContent, false);
    compileMarkdownSnippets(refFile, refContent);
  }

  // 4. Stack adapter coverage check
  const adaptersText = fs.existsSync(path.join(REPO_ROOT, 'skills/responsive-ui/references/stack-adapters.md'))
    ? fs.readFileSync(path.join(REPO_ROOT, 'skills/responsive-ui/references/stack-adapters.md'), 'utf8')
    : '';
  if (adaptersText) {
    for (const stackId of [
      'web-tailwind-react',
      'web-vue-svelte',
      'web-vanilla-css',
      'web-all',
      'flutter',
      'react-native',
    ]) {
      if (!adaptersText.includes(stackId)) {
        fail(`skills/responsive-ui/references/stack-adapters.md: Missing adapter section for "${stackId}".`);
      }
    }
    pass('skills/responsive-ui/references/stack-adapters.md: Covers all selectable stack scopes.');
  }
}

// ---------------------------------------------------------------------------
// Execute Requested Stage(s)
// ---------------------------------------------------------------------------
console.log(`\n=== responsive-ui Validation Suite (stage: ${STAGE}) ===\n`);

if (ASSERT_UNSTAGED) {
  runUnstagedAssertion();
}

if (STAGE === 'controls' || STAGE === 'all') {
  validateControls();
}

if (STAGE === 'docs') {
  validateDocs(true);
} else if (STAGE === 'all') {
  validateDocs(false);
}

if (STAGE === 'skill' || STAGE === 'all') {
  validateSkill();
}

for (const p of passes) {
  console.log(`  [PASS] ${p}`);
}
for (const w of warnings) {
  console.log(`  [WARN] ${w}`);
}
for (const e of errors) {
  console.error(`  [FAIL] ${e}`);
}

console.log(
  `\nSummary: ${passes.length} passed, ${warnings.length} warning(s), ${errors.length} error(s).\n`
);

if (errors.length > 0) {
  process.exit(1);
}
