---
title: Benchmark methodology
description: How SigMap benchmarks are designed, what we measure, and why. 105 real-world tasks, 18 repos, reproducible results.
head:
  - - meta
    - property: og:title
      content: "SigMap Benchmark Methodology"
  - - meta
    - property: og:description
      content: "Design and methodology behind SigMap's retrieval, quality, and task benchmarks."
  - - meta
    - property: og:url
      content: "https://sigmap.io/guide/methodology"
---

# Benchmark methodology

This page explains what we measure, how we measure it, and why we chose these metrics.

## Overview

SigMap is evaluated on **105 real-world coding tasks** across **18 open-source repositories** in a dozen or so programming languages (table below). The benchmark answers: "Does SigMap help developers finish coding tasks with fewer retries?"

## Test set: 105 tasks across 18 repos

The benchmark includes 5 or 8 tasks per repository, distributed across multiple languages and project types:

| Language | Repos | Example projects | Tasks |
|----------|-------|------------------|-------|
| Python | 2 | Flask, FastAPI | 13 |
| JavaScript | 4 | Express, Axios, Fastify, Vue | 29 |
| Java | 3 | Spring, OkHttp, Akka | 15 |
| Go | 1 | Gin | 8 |
| Ruby | 1 | Rails | 5 |
| Rust | 1 | rust-analyzer | 5 |
| C++ | 1 | abseil-cpp | 5 |
| PHP | 1 | Laravel | 5 |
| Other | 4 | Serilog (C#), Riverpod (Dart), Vapor (Swift), Svelte (TS/JS) | 20 |
| **Total** | **18** | — | **105** |

### Task selection criteria

Each task was designed to be:
- **Representative** — common developer questions in real projects
- **Challenging** — requires understanding module architecture, not just keyword search
- **Answerable** — solution files exist in the repository
- **Language-diverse** — covers different syntax, structure, and naming patterns

Example tasks:
- "Where is the auth middleware implemented?" (locate)
- "How do I configure rate limiting?" (explain)
- "Fix the memory leak in connection pooling" (debug)
- "Refactor the request handler to support streaming" (modify)

## What we measure

### 1. Retrieval accuracy (Hit@5)

**Question:** Does SigMap find the right file in the top 5 results?

**Why:** Retrieval is a prerequisite. If the right file isn't in context, the AI can't answer correctly.

**Metric:** Hit@5 — the right file appears in the top 5 ranked results

**Baseline:** Single-shot grep agent = 45.6% hit@5 — whole-repo term scan ranked by coverage then occurrences, leaving out the files SigMap itself writes (`.context/`, the instruction files), which a person grepping their code never sees (`npm run benchmark:honest`; [#1103](https://github.com/manojmallick/sigmap/issues/1103)). A stronger one-shot baseline from the same scan weights each matched term by its rarity across the repository and counts terms in the file path: 72.8% hit@5. It ties SigMap on small repositories and finds less everywhere else. The old random-selection figure (~13.6%) remains in the reports as data but is no longer the quoted comparison.

**SigMap score:** 92.8% on the same 125-task honest corpus — a measured **2.04× lift** over the grep baseline (92.8 ÷ 45.6), and **1.27×** over the stronger rarity-weighted grep (92.8 ÷ 72.8). The retrieval corpus (105 tasks / 18 repos) is scored separately at 80.4% hit@5; the two corpora differ, so the lift is only ever quoted against the honest pair it is computed from.

### 2. Task success proxy (correct rank)

**Question:** Was the right file ranked first?

**Why:** Rank 1 usually means one prompt. Rank 2-5 means follow-up. No hit = multiple retries.

**Metric:** Files ranked in positions:
- **Correct** (rank 1) — likely single prompt
- **Partial** (ranks 2-5) — likely follow-up
- **Wrong** (not in top 5) — likely multiple retries

**SigMap breakdown:**
- Correct: 61.9% of tasks
- Partial: 18.1% of tasks
- Wrong: 20.0% of tasks

### 3. Prompt reduction

**Question:** Do developers need fewer prompts with SigMap context?

**Why:** Real measure of usability. Fewer retries = faster answers.

**Metric:** Average prompts per task
- **Without SigMap:** 2.84 prompts/task (cold start, no context)
- **With SigMap:** 1.58 prompts/task
- **Reduction:** 44.4%

### 4. Token reduction

**Question:** How much context do we actually need?

**Why:** Token limits constrain what we can include. SigMap keeps answers grounded by sending less.

**Metric:** Token count of final context
- **Full repo signatures:** 13.7M tokens (before SigMap)
- **SigMap output:** 278,479 tokens (after ranking/filtering; latest saved run)
- **Reduction:** 95.3% average, 89–99% per repo

**Impact:** Without SigMap, 14 of 21 repos overflow GPT-4o's 128K context window. With SigMap, all 21 fit.

### 5. Answer usefulness (v6.9+)

**Question:** Do answers retrieved with SigMap actually help developers?

**Why:** Correct retrieval doesn't guarantee helpful answers. We measure whether context + retrieval enables correct problem-solving.

**Metric:** Usefulness tier
- **Fully useful** — context enabled correct answer
- **Partially useful** — context partially helped but needed clarification
- **Not useful** — context didn't help or was misleading

## Reproducibility

All benchmarks are reproducible:

- **Task set:** 105 tasks committed in `benchmarks/tasks/`
- **Repositories:** 18 open-source projects cloned from GitHub
- **Scripts:** Benchmark runners in `scripts/run-*.mjs`
- **Raw data:** [Zenodo archive](https://zenodo.org/records/19898842), a 2026-04-29 snapshot with a **known defect:** the `final_tokens` column of its results file is 0 in all 405 rows (and `reduction_percent` is 100 in 395), so do not reload results from it — `benchmarks/reports/` in this repository is the current record
- **Dashboard:** Self-contained HTML report in `benchmarks/reports/benchmark-report.html`

Run the benchmarks yourself:

```bash
node scripts/run-retrieval-benchmark.mjs
node scripts/run-quality-benchmark.mjs
node scripts/run-task-benchmark.mjs
node scripts/run-benchmark-matrix.mjs --save
```

## Per-repo variation

Metrics vary significantly by repository type:

| Dimension | Range | Meaning |
|-----------|-------|---------|
| Hit@5 per repository | 20–100% | 13 of 18 repositories read 80% or more; the weakest read 20% (serilog, vapor) |
| Prompt reduction per repository | 4.7–61.8% | Lowest on serilog, highest on gin |
| Token reduction per repository | 89.4–99.4% | Lowest on fastapi, highest on rust-analyzer (21 repositories) |

See [per-repo breakdown](retrieval-benchmark.md#per-repo-results) for details.

## Confidence and limitations

**What this benchmark covers:**
- File retrieval in well-structured open-source projects
- Common developer tasks across 8 languages
- Context quality under token constraints

**What this benchmark does NOT cover:**
- Enterprise proprietary codebases (different structure, naming)
- Real-time user study of answer quality
- Performance (latency, memory usage)
- Specialized languages (Lisp, Haskell, Niche domains)

Treat these metrics as a guide, not a guarantee. Your results may vary based on:
- Codebase size and complexity
- Project naming consistency
- Language-specific patterns
- Domain-specific terminology

---

**Questions about methodology?** Open an issue on [GitHub](https://github.com/manojmallick/sigmap/issues).

**Want to contribute tasks?** See [benchmark suite repository](https://github.com/manojmallick/sigmap-benchmark-suite).
