import type { EvalCase, EvalDiffReport } from './diff.js';

export interface EvalStatsSummary {
  baselineP95LatencyMs: number;
  candidateP95LatencyMs: number;
  p95LatencyDeltaPct: number;
  mcnemarDiscordant: { regressed: number; improved: number };
  mcnemarPValue: number;
  statisticallySignificant: boolean;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

function binomialCdf(k: number, n: number): number {
  let sum = 0;
  let coeff = 1;
  for (let i = 0; i <= k; i++) {
    if (i > 0) coeff = (coeff * (n - i + 1)) / i;
    sum += coeff;
  }
  return sum / Math.pow(2, n);
}

/** Exact two-sided McNemar test on discordant pairs (b = regressed, c = improved). */
export function mcnemarExactPValue(regressed: number, improved: number): number {
  const n = regressed + improved;
  if (n === 0) return 1;
  const k = Math.min(regressed, improved);
  const p = Math.min(1, 2 * binomialCdf(k, n));
  return Math.round(p * 10000) / 10000;
}

export function computeEvalStats(
  baseline: EvalCase[],
  candidate: EvalCase[],
  report: EvalDiffReport
): EvalStatsSummary {
  const bP95 = percentile(
    baseline.map((c) => c.latencyMs),
    95
  );
  const cP95 = percentile(
    candidate.map((c) => c.latencyMs),
    95
  );
  const p95DeltaPct = bP95 > 0 ? Math.round(((cP95 - bP95) / bP95) * 10000) / 100 : 0;
  const pValue = mcnemarExactPValue(report.regressedCount, report.improvedCount);

  return {
    baselineP95LatencyMs: bP95,
    candidateP95LatencyMs: cP95,
    p95LatencyDeltaPct: p95DeltaPct,
    mcnemarDiscordant: { regressed: report.regressedCount, improved: report.improvedCount },
    mcnemarPValue: pValue,
    statisticallySignificant: pValue < 0.05,
  };
}

function xmlEsc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderJunitReport(report: EvalDiffReport): string {
  const casesXml = report.cases
    .map((c) => {
      const attrs = `classname="evaldiff" name="${xmlEsc(c.id)}"`;
      if (c.status === 'regressed') {
        return `    <testcase ${attrs}><failure message="Case regressed (score delta: ${c.scoreDelta})">Baseline=${c.baseScore ?? 'n/a'} Candidate=${c.candScore ?? 'n/a'}</failure></testcase>`;
      }
      return `    <testcase ${attrs} />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="evaldiff" tests="${report.cases.length}" failures="${report.regressedCount}">
${casesXml}
  </testsuite>
</testsuites>
`;
}

export function renderSarifReport(report: EvalDiffReport): string {
  const regressions = report.cases.filter((c) => c.status === 'regressed');
  return JSON.stringify(
    {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'evaldiff',
              version: '0.2.0',
              informationUri: 'https://github.com/farryq/evaldiff',
            },
          },
          results: regressions.map((c) => ({
            ruleId: 'EVAL001-CASE-REGRESSION',
            level: 'error',
            message: {
              text: `Eval case "${c.id}" regressed (score ${c.baseScore ?? 0} -> ${c.candScore ?? 0}, latency delta ${c.latencyDeltaMs}ms).`,
            },
            locations: [{ physicalLocation: { artifactLocation: { uri: 'eval-results.jsonl' }, region: { startLine: 1 } } }],
          })),
        },
      ],
    },
    null,
    2
  );
}
