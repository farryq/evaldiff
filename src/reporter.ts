import chalk from 'chalk';
import Table from 'cli-table3';
import type { EvalDiffReport } from './diff.js';

function fmtSign(n: number, suffix = ''): string {
  return `${n > 0 ? '+' : ''}${n}${suffix}`;
}

export function renderTerminalReport(rep: EvalDiffReport): string {
  const lines: string[] = [];
  lines.push(chalk.bold.cyan('\n  evaldiff — LLM Eval & Benchmark Regression Diff\n'));
  lines.push(
    `  Pass Rate : ${rep.baselinePassRatePct}% → ${chalk.bold(`${rep.candidatePassRatePct}%`)} (${rep.passRateDeltaPct >= 0 ? chalk.green(fmtSign(rep.passRateDeltaPct, '%')) : chalk.red(fmtSign(rep.passRateDeltaPct, '%'))})`
  );
  lines.push(
    `  Avg Score : ${rep.baselineAvgScore} → ${chalk.bold(String(rep.candidateAvgScore))} (${fmtSign(rep.scoreDelta)})`
  );
  lines.push(
    `  Latency   : ${rep.baselineAvgLatencyMs}ms → ${rep.candidateAvgLatencyMs}ms (${fmtSign(rep.latencyDeltaPct, '%')}) · Tokens: ${rep.baselineTotalTokens.toLocaleString()} → ${rep.candidateTotalTokens.toLocaleString()} (${fmtSign(rep.tokenDeltaPct, '%')})`
  );
  lines.push(
    `  Changes   : ${chalk.red(`${rep.regressedCount} regressed`)} · ${chalk.green(`${rep.improvedCount} improved`)}\n`
  );

  const table = new Table({
    head: ['Case ID', 'Status', 'Score (Base → Cand)', 'Latency Δ', 'Token Δ'],
    style: { head: ['cyan'] },
  });
  for (const c of rep.cases) {
    const badge =
      c.status === 'regressed'
        ? chalk.red.bold('REGRESSED')
        : c.status === 'improved'
          ? chalk.green.bold('IMPROVED')
          : chalk.gray(c.status);
    table.push([
      c.id,
      badge,
      `${c.baseScore ?? '-'} → ${c.candScore ?? '-'}`,
      fmtSign(c.latencyDeltaMs, 'ms'),
      fmtSign(c.tokenDelta),
    ]);
  }
  lines.push(table.toString());
  return `${lines.join('\n')}\n`;
}

export function renderMarkdownReport(rep: EvalDiffReport): string {
  const rows = rep.cases.map(
    (c) => `| \`${c.id}\` | **${c.status}** | ${c.baseScore ?? '-'} → ${c.candScore ?? '-'} | ${fmtSign(c.latencyDeltaMs, 'ms')} | ${fmtSign(c.tokenDelta)} |`
  );
  return [
    '## evaldiff LLM Benchmark Diff',
    '',
    `- **Pass Rate**: ${rep.baselinePassRatePct}% → **${rep.candidatePassRatePct}%** (${fmtSign(rep.passRateDeltaPct, '%')})`,
    `- **Regressions / Improvements**: **${rep.regressedCount} regressed** · **${rep.improvedCount} improved**`,
    `- **Tokens / Latency**: ${rep.baselineTotalTokens.toLocaleString()} → ${rep.candidateTotalTokens.toLocaleString()} (${fmtSign(rep.tokenDeltaPct, '%')}) · ${rep.baselineAvgLatencyMs}ms → ${rep.candidateAvgLatencyMs}ms`,
    '',
    '| Case ID | Status | Score | Latency Δ | Token Δ |',
    '| :--- | :---: | :---: | ---: | ---: |',
    ...rows,
    '',
  ].join('\n');
}

export function renderHtmlReport(rep: EvalDiffReport): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = rep.cases
    .map(
      (c) =>
        `<tr><td><code>${esc(c.id)}</code></td><td class="${esc(c.status)}">${esc(c.status.toUpperCase())}</td><td>${c.baseScore ?? '-'} &rarr; ${c.candScore ?? '-'}</td><td>${fmtSign(c.latencyDeltaMs, 'ms')}</td><td>${fmtSign(c.tokenDelta)}</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>evaldiff Report</title><style>body{background:#0b1020;color:#e5e7eb;font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #1f2937;padding:.6rem;text-align:left}th{color:#38bdf8}.regressed{color:#f87171;font-weight:700}.improved{color:#34d399;font-weight:700}</style></head><body><h1>evaldiff Benchmark Regression Diff</h1><p>Pass Rate: ${rep.baselinePassRatePct}% &rarr; <strong>${rep.candidatePassRatePct}%</strong> &middot; Regressed: <strong class="regressed">${rep.regressedCount}</strong> &middot; Improved: <strong class="improved">${rep.improvedCount}</strong></p><table><thead><tr><th>Case ID</th><th>Status</th><th>Score</th><th>Latency &Delta;</th><th>Token &Delta;</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}
