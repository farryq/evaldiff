import { describe, expect, it } from 'vitest';
import { buildDemoRuns, computeCostEfficiencyDelta, diffEvalRuns, findLatencyOutliers } from '../src/diff.js';

describe('evaldiff v0.5.0 cost efficiency & latency outliers', () => {
  it('computes cost-per-passing-case delta and detects latency outliers', () => {
    const { baseline, candidate } = buildDemoRuns();
    const rep = diffEvalRuns(baseline, candidate);
    const eff = computeCostEfficiencyDelta(rep);
    expect(eff.baselineCostPerPassUsd).toBeGreaterThan(0);
    expect(eff.candidateCostPerPassUsd).toBeGreaterThan(0);

    const outliers = findLatencyOutliers(baseline, 1000);
    expect(outliers.length).toBe(1);
    expect(outliers[0].id).toBe('auth-edge-03');
  });
});
