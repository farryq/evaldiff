#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { buildDemoRuns, diffEvalRuns, loadEvalFile } from './diff.js';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';
import { computeEvalStats, renderJunitReport, renderSarifReport } from './stats_formats.js';
import { renderPrCommentMarkdown } from './pr_comment.js';

const program = new Command();

program
  .name('evaldiff')
  .description(
    '1-second local LLM eval & benchmark diff CLI — catch accuracy regressions, P95 latency/token spikes, and McNemar significance.'
  )
  .version('0.3.0')
  .argument('[baseline]', 'Baseline eval JSON/JSONL file')
  .argument('[candidate]', 'Candidate eval JSON/JSONL file')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html | junit | sarif', 'table')
  .option('--comment', 'Emit collapsible GitHub PR comment Markdown summary', false)
  .option('-o, --out <path>', 'Write report to file')
  .option('--fail-on-regression', 'Exit with code 1 if any previously passing case regressed', false)
  .option('--min-pass-rate <pct>', 'Exit with code 1 if candidate pass rate is below N%')
  .option('--max-latency-regression-pct <n>', 'Exit with code 1 if P95 latency regresses by more than N%')
  .option('--demo', 'Run with built-in demo baseline vs candidate eval runs', false)
  .action((baselinePath: string | undefined, candidatePath: string | undefined, opts) => {
    try {
      const { baseline, candidate } = opts.demo
        ? buildDemoRuns()
        : (() => {
            if (!baselinePath || !candidatePath) {
              throw new Error('Provide <baseline> and <candidate> JSON/JSONL paths, or pass --demo.');
            }
            return {
              baseline: loadEvalFile(path.resolve(baselinePath)),
              candidate: loadEvalFile(path.resolve(candidatePath)),
            };
          })();

      const report = diffEvalRuns(baseline, candidate);
      const stats = computeEvalStats(baseline, candidate, report);
      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (opts.comment) output = renderPrCommentMarkdown(report, stats);
      else if (fmt === 'json') output = JSON.stringify({ ...report, stats }, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(report);
      else if (fmt === 'html') output = renderHtmlReport(report);
      else if (fmt === 'junit') output = renderJunitReport(report);
      else if (fmt === 'sarif') output = renderSarifReport(report);
      else {
        output =
          renderTerminalReport(report) +
          `\n  P95 Latency: ${stats.baselineP95LatencyMs}ms → ${stats.candidateP95LatencyMs}ms (${stats.p95LatencyDeltaPct >= 0 ? '+' : ''}${stats.p95LatencyDeltaPct}%) · McNemar p=${stats.mcnemarPValue}${stats.statisticallySignificant ? ' (significant)' : ''}\n`;
      }

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (!opts.demo) {
        if (opts.failOnRegression && report.regressedCount > 0) {
          process.exitCode = 1;
        }
        if (opts.minPassRate !== undefined) {
          const minP = Number(opts.minPassRate);
          if (!Number.isNaN(minP) && report.candidatePassRatePct < minP) {
            process.exitCode = 1;
          }
        }
        if (opts.maxLatencyRegressionPct !== undefined) {
          const cap = Number(opts.maxLatencyRegressionPct);
          if (!Number.isNaN(cap) && stats.p95LatencyDeltaPct > cap) {
            process.exitCode = 1;
          }
        }
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
