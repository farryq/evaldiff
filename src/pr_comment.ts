import type { EvalDiffReport } from './diff.js';
import type { EvalStatsSummary } from './stats_formats.js';

export function renderPrCommentMarkdown(report: EvalDiffReport, stats: EvalStatsSummary): string {
  const status =
    report.regressedCount > 0
      ? `❌ **${report.regressedCount} Regression(s)**`
      : '✅ **0 Regressions**';
  const rows = report.cases
    .filter((c) => c.status === 'regressed' || c.status === 'improved')
    .map(
      (c) =>
        `| \`${c.id}\` | ${c.status.toUpperCase()} | ${c.baseScore ?? '-'} → ${c.candScore ?? '-'} | ${c.latencyDeltaMs >= 0 ? '+' : ''}${c.latencyDeltaMs}ms |`
    )
    .join('\n');

  return `<!-- evaldiff-pr-summary -->
### 📊 evaldiff — LLM Eval Regression Summary

${status} · **Pass Rate**: ${report.baselinePassRatePct}% → ${report.candidatePassRatePct}% (${report.passRateDeltaPct >= 0 ? '+' : ''}${report.passRateDeltaPct}%) · **P95 Latency**: ${stats.baselineP95LatencyMs}ms → ${stats.candidateP95LatencyMs}ms · **McNemar p=${stats.mcnemarPValue}**

<details>
<summary>View ${report.regressedCount + report.improvedCount} changed case(s)</summary>

| Case | Status | Score | Latency Δ |
| :--- | :--- | :--- | ---: |
${rows || '| - | - | - | - |'}

</details>
`;
}
