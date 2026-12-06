import { describe, expect, it } from 'vitest';
import {
  buildDemoRuns,
  computeEvalStats,
  diffEvalRuns,
  mcnemarExactPValue,
  percentile,
  renderJunitReport,
  renderSarifReport,
} from '../src/index.js';

describe('evaldiff v0.2.0 stats, JUnit & SARIF', () => {
  it('computes P95 latency and exact McNemar p-values', () => {
    expect(percentile([100, 200, 300, 400, 500], 95)).toBe(500);
    expect(mcnemarExactPValue(0, 0)).toBe(1);
    expect(mcnemarExactPValue(0, 10)).toBeLessThan(0.01);

    const { baseline, candidate } = buildDemoRuns();
    const rep = diffEvalRuns(baseline, candidate);
    const stats = computeEvalStats(baseline, candidate, rep);
    expect(stats.baselineP95LatencyMs).toBeGreaterThan(0);
    expect(stats.candidateP95LatencyMs).toBeGreaterThan(0);
  });

  it('emits valid JUnit XML and SARIF 2.1.0', () => {
    const { baseline, candidate } = buildDemoRuns();
    const rep = diffEvalRuns(baseline, candidate);

    const junit = renderJunitReport(rep);
    expect(junit).toContain('<testsuite name="evaldiff"');
    expect(junit).toContain('<failure');

    const sarif = JSON.parse(renderSarifReport(rep));
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].tool.driver.name).toBe('evaldiff');
    expect(sarif.runs[0].results.length).toBe(rep.regressedCount);
  });
});
