import { describe, expect, it } from 'vitest';
import { summarizeByCategory } from '../src/diff.js';

describe('evaldiff v0.4.0 category breakdown', () => {
  it('computes per-category pass-rate deltas', () => {
    const baseline = [
      { id: '1', passed: true, score: 1, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'sql' },
      { id: '2', passed: true, score: 1, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'sql' },
      { id: '3', passed: false, score: 0, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'json' },
    ];
    const candidate = [
      { id: '1', passed: true, score: 1, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'sql' },
      { id: '2', passed: false, score: 0, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'sql' },
      { id: '3', passed: true, score: 1, latencyMs: 100, tokens: 100, costUsd: 0.001, category: 'json' },
    ];
    const rows = summarizeByCategory(baseline, candidate);
    expect(rows.find((r) => r.category === 'sql')?.passRateDeltaPct).toBe(-50);
    expect(rows.find((r) => r.category === 'json')?.passRateDeltaPct).toBe(100);
  });
});
