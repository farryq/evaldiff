#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { buildDemoRuns, diffEvalRuns, loadEvalFile } from './diff.js';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';

const program = new Command();

program
  .name('evaldiff')
  .description(
    '1-second local LLM eval & benchmark diff CLI — catch accuracy regressions, latency/token spikes, and broken cases.'
  )
  .version('0.1.0')
  .argument('[baseline]', 'Baseline eval JSON/JSONL file')
  .argument('[candidate]', 'Candidate eval JSON/JSONL file')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html', 'table')
  .option('-o, --out <path>', 'Write report to file')
  .option('--fail-on-regression', 'Exit with code 1 if any previously passing case regressed', false)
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
      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (fmt === 'json') output = JSON.stringify(report, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(report);
      else if (fmt === 'html') output = renderHtmlReport(report);
      else output = renderTerminalReport(report);

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (opts.failOnRegression && report.regressedCount > 0) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
