#!/usr/bin/env node
'use strict';

/**
 * sync-metrics.mjs — every public benchmark number reads from one file (H1).
 *
 * `benchmarks/latest.json` is the single source of truth (generated from the
 * benchmark reports by scripts/gen-benchmark-latest.mjs). This script pushes it
 * into the human-facing surfaces so a hand-typed metric can never drift:
 *   - version.json   : benchmark_id, benchmark_date, metrics
 *   - README.md      : numbers inside <!--SM:KEY-->…<!--/SM:KEY--> markers
 *
 *   node scripts/sync-metrics.mjs          # write version.json + README.md
 *   node scripts/sync-metrics.mjs --check   # exit 1 if either is stale
 *
 * Zero dependencies. Wired into prepublishOnly so a stale value blocks publish.
 */

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { computeLatest } from './gen-benchmark-latest.mjs';
import { deriveLanguages } from './lib/source-meta.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pct = (n, d = 1) => `${Number(n).toFixed(d)}%`;

// ── version.json ──────────────────────────────────────────────────────────────
/** Expected version.json text with benchmark fields synced from latest.json. */
export function expectedVersionJson(root = ROOT) {
  const latest = computeLatest(root);
  const vj = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'));
  vj.benchmark_date = latest.benchmark_date;
  vj.benchmark_id = latest.benchmark_id;
  vj.metrics = latest.metrics;
  return JSON.stringify(vj, null, 2) + '\n';
}

// ── README.md ─────────────────────────────────────────────────────────────────
/** Map of marker KEY → rendered replacement text. */
export function renderTokens(root = ROOT) {
  const latest = computeLatest(root);
  const m = latest.metrics;
  const languages = deriveLanguages(root).length;

  // Honest baseline (v8.19): quote the measured grep-agent comparison, never
  // the random baseline. Falls back to no baseline clause if the honest
  // report has not been generated yet.
  // The lift divides the HONEST corpus's own two numbers, so it must never be
  // rendered beside `hit_at_5`, which comes from the RETRIEVAL corpus — that
  // pairing is what made every public page fail its own arithmetic (#707):
  // 78.6/40.8 reads 1.93, not the published 2.12 (= 86.4/40.8). The honest
  // pair is quoted as a separate, labelled clause.
  const honest = latest.honest;
  const honestClause = honest
    ? `- **${pct(honest.sigmap_hit_at_5 * 100)} vs ${pct(honest.grep_baseline_hit_at_5 * 100)} single-shot grep baseline** — ${Number(honest.lift).toFixed(2)}× measured lift on the honest corpus (${honest.tasks} tasks / ${honest.repos} repos)${honest.rarity_baseline_hit_at_5 != null ? `; ${Number(honest.lift_over_rarity).toFixed(2)}× over a stronger grep that weights rare terms and file paths (${pct(honest.rarity_baseline_hit_at_5 * 100)})` : ''}`
    : null;

  // The third-party corpus sits beside the honest corpus because the two answer
  // different questions: the honest corpus includes this repository's own files,
  // the third-party one is repositories nobody here controls, and it reads lower
  // (#973). A reader should see both numbers before deciding which to trust.
  const tp = latest.third_party;
  const thirdPartyClause = tp
    ? `- **${pct(tp.hit_at_5_pct)} hit@5 on repositories we do not control** — the third-party corpus: ${tp.hits} of ${tp.tasks} questions over ${tp.repos} repos, 95% interval ${tp.interval_low_pct.toFixed(1)}–${tp.interval_high_pct.toFixed(1)}%, labelled by two language-model annotators before SigMap ran on them. The stricter number to read beside the honest corpus above, which includes this repository`
    : null;

  const bullets = [
    `- **${pct(m.hit_at_5 * 100)} hit@5** — right file in top 5 results (retrieval corpus, ${latest.repos_retrieval} repos)`,
    ...(honestClause ? [honestClause] : []),
    ...(thirdPartyClause ? [thirdPartyClause] : []),
    `- **${pct(m.overall_token_reduction_pct)} smaller than the full repository** — the generated map vs every source file, averaged across ${latest.repos_token} real repos. A map-size measurement, not a per-call cost saving: an agent's context footprint is not the whole repo`,
    `- **${pct(m.task_success_proxy_pct)} task-success proxy** — modeled from retrieval tiers, not measured LLM sessions`,
    `- **${m.prompts_per_task} prompts per task** — down from ${m.baseline_prompts_per_task} (${pct(m.prompt_reduction_pct)} fewer retries, modeled)`,
  ].join('\n');

  // The fenced code block, rendered whole (markers sit *outside* the fence so
  // they stay invisible in rendered markdown).
  const block = [
    '```',
    `Benchmark : ${latest.benchmark_id} (${latest.repos_token} repositories, including R language)`,
    `Date      : ${latest.benchmark_date}`,
    '',
    `Hit@5          : ${pct(m.hit_at_5 * 100)}   (retrieval corpus, ${latest.repos_retrieval} repos)`,
    ...(honest
      ? [`Honest vs grep : ${pct(honest.sigmap_hit_at_5 * 100)} vs ${pct(honest.grep_baseline_hit_at_5 * 100)} grep baseline — ${Number(honest.lift).toFixed(2)}× lift (${honest.tasks} tasks / ${honest.repos} repos)${honest.rarity_baseline_hit_at_5 != null ? `; ${Number(honest.lift_over_rarity).toFixed(2)}× over a rarity-weighted grep (${pct(honest.rarity_baseline_hit_at_5 * 100)})` : ''}`]
      : []),
    ...(tp
      ? [`Third-party    : ${pct(tp.hit_at_5_pct)} hit@5 (${tp.hits} of ${tp.tasks} questions / ${tp.repos} repos, 95% interval ${tp.interval_low_pct.toFixed(1)}–${tp.interval_high_pct.toFixed(1)}%)`]
      : []),
    `Map vs repo    : ${pct(m.overall_token_reduction_pct)} smaller   (generated map vs all source files, ${latest.repos_token} repos — not a per-call cost saving)`,
    `Prompt reduction : ${pct(m.prompt_reduction_pct)} (${m.baseline_prompts_per_task} → ${m.prompts_per_task} prompts per task, modeled)`,
    `Task success   : ${pct(m.task_success_proxy_pct)}   (proxy — modeled from retrieval tiers)`,
    `Repos tested   : ${latest.repos_token} (JavaScript, Python, Go, Rust, Java, R, C++, C#, Dart, Swift, Ruby, PHP, Scala, Kotlin, and more)`,
    '```',
  ].join('\n');

  return {
    whyMetrics: `\n${bullets}\n`,
    benchmarkBlock: `\n${block}\n`,
    hitWhole: `${Math.round(m.hit_at_5 * 100)}%`,
    languages: String(languages),
  };
}

/** Apply marker tokens to README text. Returns the updated text. */
export function applyTokens(text, tokens) {
  let out = text;
  for (const [key, value] of Object.entries(tokens)) {
    const re = new RegExp(`(<!--SM:${key}-->)[\\s\\S]*?(<!--/SM:${key}-->)`, 'g');
    if (!re.test(out)) throw new Error(`README marker missing: <!--SM:${key}-->`);
    out = out.replace(re, `$1${value}$2`);
  }
  return out;
}

export function expectedReadme(root = ROOT) {
  const text = readFileSync(join(root, 'README.md'), 'utf8');
  return applyTokens(text, renderTokens(root));
}

// ── drift ─────────────────────────────────────────────────────────────────────
/** @returns {string[]} list of out-of-sync surface names ([] = clean) */
export function findDrift(root = ROOT) {
  const out = [];
  if (readFileSync(join(root, 'version.json'), 'utf8') !== expectedVersionJson(root)) out.push('version.json');
  if (readFileSync(join(root, 'README.md'), 'utf8') !== expectedReadme(root)) out.push('README.md');
  return out;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
function main() {
  const check = process.argv.includes('--check');
  if (check) {
    const drift = findDrift();
    if (drift.length === 0) {
      console.log('✓ version.json + README.md metrics in sync with benchmarks/latest.json');
      return 0;
    }
    console.error(`ERROR: stale metrics in: ${drift.join(', ')}`);
    console.error('Run `node scripts/sync-metrics.mjs` to sync them from benchmarks/latest.json, then commit.');
    return 1;
  }
  writeFileSync(join(ROOT, 'version.json'), expectedVersionJson());
  writeFileSync(join(ROOT, 'README.md'), expectedReadme());
  console.log('✓ synced version.json + README.md from benchmarks/latest.json');
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main());
}
