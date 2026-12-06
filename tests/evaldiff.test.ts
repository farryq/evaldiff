import { describe, expect, it } from 'vitest';
import { buildDemoRuns, diffEvalRuns, parseEvalContent } from '../src/diff.js';
import { renderHtmlReport, renderMarkdownReport } from '../src/reporter.js';

describe('evaldiff', () => {
  it('parses JSONL eval files and detects regressions & improvements accurately', () => {
    const base = parseEvalContent(
      '{"id":"c1","passed":true,"score":1.0,"latency_ms":500,"tokens":800}\n' +
      '{"id":"c2","passed":false,"score":0.1,"latency_ms":900,"tokens":1200}\n'
    );
    const cand = parseEvalContent(
      '{"id":"c1","passed":false,"score":0.2,"latency_ms":700,"tokens":1000}\n' +
      '{"id":"c2","passed":true,"score":0.95,"latency_ms":600,"tokens":900}\n'
    );
    const rep = diffEvalRuns(base, cand);
    expect(rep.regressedCount).toBe(1);
    expect(rep.improvedCount).toBe(1);
    expect(rep.cases.find((c) => c.id === 'c1')?.status).toBe('regressed');
    expect(rep.cases.find((c) => c.id === 'c2')?.status).toBe('improved');
    expect(renderMarkdownReport(rep)).toContain('evaldiff LLM Benchmark Diff');
    expect(renderHtmlReport(rep)).toContain('<!doctype html>');
  });

  it('builds demo diff cleanly', () => {
    const { baseline, candidate } = buildDemoRuns();
    const rep = diffEvalRuns(baseline, candidate);
    expect(rep.regressedCount).toBe(1);
    expect(rep.improvedCount).toBe(1);
  });
});
