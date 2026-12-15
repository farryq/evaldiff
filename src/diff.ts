import fs from 'node:fs';

export interface EvalCase {
  id: string;
  passed: boolean;
  score: number;
  latencyMs: number;
  tokens: number;
  costUsd: number;
  category?: string;
}

export interface CaseDelta {
  id: string;
  status: 'regressed' | 'improved' | 'unchanged-pass' | 'unchanged-fail' | 'added' | 'removed';
  baseScore?: number;
  candScore?: number;
  scoreDelta: number;
  latencyDeltaMs: number;
  tokenDelta: number;
}

export interface EvalDiffReport {
  baselineCount: number;
  candidateCount: number;
  baselinePassRatePct: number;
  candidatePassRatePct: number;
  passRateDeltaPct: number;
  baselineAvgScore: number;
  candidateAvgScore: number;
  scoreDelta: number;
  baselineAvgLatencyMs: number;
  candidateAvgLatencyMs: number;
  latencyDeltaPct: number;
  baselineTotalTokens: number;
  candidateTotalTokens: number;
  tokenDeltaPct: number;
  baselineTotalCostUsd: number;
  candidateTotalCostUsd: number;
  regressedCount: number;
  improvedCount: number;
  cases: CaseDelta[];
}

function asNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function parseEvalContent(raw: string): EvalCase[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  let records: unknown[];
  if (trimmed.startsWith('[')) {
    records = JSON.parse(trimmed) as unknown[];
  } else if (trimmed.startsWith('{') && !trimmed.includes('\n{')) {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    records = Array.isArray(obj.results)
      ? obj.results
      : Array.isArray(obj.cases)
        ? obj.cases
        : [obj];
  } else {
    records = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as unknown);
  }

  return records
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, idx) => {
      const id = String(r.id ?? r.case_id ?? r.name ?? `case-${idx + 1}`);
      const score = asNum(r.score, r.passed === true ? 1 : 0);
      const passed = typeof r.passed === 'boolean' ? r.passed : score >= 0.5;
      return {
        id,
        passed,
        score,
        latencyMs: asNum(r.latency_ms ?? r.latencyMs),
        tokens: asNum(r.tokens ?? r.total_tokens),
        costUsd: asNum(r.cost_usd ?? r.costUsd),
        category: typeof r.category === 'string' ? r.category : undefined,
      };
    });
}

export function loadEvalFile(filePath: string): EvalCase[] {
  return parseEvalContent(fs.readFileSync(filePath, 'utf8'));
}

function pctChange(oldVal: number, newVal: number): number {
  if (oldVal === 0) return newVal === 0 ? 0 : 100;
  return Number((((newVal - oldVal) / oldVal) * 100).toFixed(1));
}

export function diffEvalRuns(baseline: EvalCase[], candidate: EvalCase[]): EvalDiffReport {
  const baseMap = new Map(baseline.map((c) => [c.id, c]));
  const candMap = new Map(candidate.map((c) => [c.id, c]));
  const allIds = [...new Set([...baseMap.keys(), ...candMap.keys()])];

  const cases: CaseDelta[] = [];
  let regressedCount = 0;
  let improvedCount = 0;

  for (const id of allIds) {
    const b = baseMap.get(id);
    const c = candMap.get(id);
    if (b && c) {
      let status: CaseDelta['status'];
      if (b.passed && !c.passed) {
        status = 'regressed';
        regressedCount += 1;
      } else if (!b.passed && c.passed) {
        status = 'improved';
        improvedCount += 1;
      } else {
        status = c.passed ? 'unchanged-pass' : 'unchanged-fail';
      }
      cases.push({
        id,
        status,
        baseScore: b.score,
        candScore: c.score,
        scoreDelta: Number((c.score - b.score).toFixed(3)),
        latencyDeltaMs: Math.round(c.latencyMs - b.latencyMs),
        tokenDelta: c.tokens - b.tokens,
      });
    } else if (c) {
      cases.push({
        id,
        status: 'added',
        candScore: c.score,
        scoreDelta: c.score,
        latencyDeltaMs: c.latencyMs,
        tokenDelta: c.tokens,
      });
    } else if (b) {
      cases.push({
        id,
        status: 'removed',
        baseScore: b.score,
        scoreDelta: -b.score,
        latencyDeltaMs: -b.latencyMs,
        tokenDelta: -b.tokens,
      });
    }
  }

  const passRate = (arr: EvalCase[]) =>
    arr.length ? Number(((arr.filter((x) => x.passed).length / arr.length) * 100).toFixed(1)) : 0;
  const avg = (arr: EvalCase[], fn: (x: EvalCase) => number) =>
    arr.length ? arr.reduce((s, x) => s + fn(x), 0) / arr.length : 0;

  const basePR = passRate(baseline);
  const candPR = passRate(candidate);
  const baseAvgScore = Number(avg(baseline, (x) => x.score).toFixed(3));
  const candAvgScore = Number(avg(candidate, (x) => x.score).toFixed(3));
  const baseAvgLat = Math.round(avg(baseline, (x) => x.latencyMs));
  const candAvgLat = Math.round(avg(candidate, (x) => x.latencyMs));
  const baseTok = baseline.reduce((s, x) => s + x.tokens, 0);
  const candTok = candidate.reduce((s, x) => s + x.tokens, 0);
  const baseCost = Number(baseline.reduce((s, x) => s + x.costUsd, 0).toFixed(4));
  const candCost = Number(candidate.reduce((s, x) => s + x.costUsd, 0).toFixed(4));

  return {
    baselineCount: baseline.length,
    candidateCount: candidate.length,
    baselinePassRatePct: basePR,
    candidatePassRatePct: candPR,
    passRateDeltaPct: Number((candPR - basePR).toFixed(1)),
    baselineAvgScore: baseAvgScore,
    candidateAvgScore: candAvgScore,
    scoreDelta: Number((candAvgScore - baseAvgScore).toFixed(3)),
    baselineAvgLatencyMs: baseAvgLat,
    candidateAvgLatencyMs: candAvgLat,
    latencyDeltaPct: pctChange(baseAvgLat, candAvgLat),
    baselineTotalTokens: baseTok,
    candidateTotalTokens: candTok,
    tokenDeltaPct: pctChange(baseTok, candTok),
    baselineTotalCostUsd: baseCost,
    candidateTotalCostUsd: candCost,
    regressedCount,
    improvedCount,
    cases,
  };
}

export interface CategorySummary {
  category: string;
  count: number;
  baselinePassRatePct: number;
  candidatePassRatePct: number;
  passRateDeltaPct: number;
}

export function summarizeByCategory(baseline: EvalCase[], candidate: EvalCase[]): CategorySummary[] {
  const categories = new Set<string>();
  for (const c of baseline) categories.add(c.category ?? 'uncategorized');
  for (const c of candidate) categories.add(c.category ?? 'uncategorized');

  const rate = (arr: EvalCase[]) =>
    arr.length ? Number(((arr.filter((x) => x.passed).length / arr.length) * 100).toFixed(1)) : 0;

  return [...categories]
    .sort()
    .map((category) => {
      const b = baseline.filter((c) => (c.category ?? 'uncategorized') === category);
      const c = candidate.filter((x) => (x.category ?? 'uncategorized') === category);
      const bRate = rate(b);
      const cRate = rate(c);
      return {
        category,
        count: Math.max(b.length, c.length),
        baselinePassRatePct: bRate,
        candidatePassRatePct: cRate,
        passRateDeltaPct: Number((cRate - bRate).toFixed(1)),
      };
    });
}

export interface CostEfficiencySummary {
  baselineCostPerPassUsd: number;
  candidateCostPerPassUsd: number;
  costPerPassDeltaPct: number;
}

export function computeCostEfficiencyDelta(report: EvalDiffReport): CostEfficiencySummary {
  const basePassCount = Math.round((report.baselinePassRatePct / 100) * report.baselineCount);
  const candPassCount = Math.round((report.candidatePassRatePct / 100) * report.candidateCount);
  const baseCpp = basePassCount > 0 ? Number((report.baselineTotalCostUsd / basePassCount).toFixed(6)) : 0;
  const candCpp = candPassCount > 0 ? Number((report.candidateTotalCostUsd / candPassCount).toFixed(6)) : 0;
  return {
    baselineCostPerPassUsd: baseCpp,
    candidateCostPerPassUsd: candCpp,
    costPerPassDeltaPct: pctChange(baseCpp, candCpp),
  };
}

export function findLatencyOutliers(cases: EvalCase[], thresholdMs = 2000): EvalCase[] {
  return cases.filter((c) => c.latencyMs >= thresholdMs).sort((a, b) => b.latencyMs - a.latencyMs);
}

export interface ReleaseGateThresholds {
  maxRegressions?: number;
  minPassRateDelta?: number;
  maxCostIncreasePct?: number;
}

export interface ReleaseGateResult {
  approved: boolean;
  failures: string[];
  summary: string;
}

export function evaluateReleaseGate(
  report: EvalDiffReport,
  thresholds: ReleaseGateThresholds = {}
): ReleaseGateResult {
  const maxReg = thresholds.maxRegressions ?? 0;
  const minDeltaPct = thresholds.minPassRateDelta ?? 0;
  const maxCostPct = thresholds.maxCostIncreasePct ?? 25;
  const failures: string[] = [];

  if (report.regressedCount > maxReg) {
    failures.push(`Regressions (${report.regressedCount}) exceed max allowed (${maxReg}).`);
  }
  if (report.passRateDeltaPct < minDeltaPct) {
    failures.push(`Pass-rate delta (${report.passRateDeltaPct.toFixed(1)}%) is below minimum (${minDeltaPct.toFixed(1)}%).`);
  }
  if (report.baselineTotalCostUsd > 0) {
    const costPct = ((report.candidateTotalCostUsd - report.baselineTotalCostUsd) / report.baselineTotalCostUsd) * 100;
    if (costPct > maxCostPct) {
      failures.push(`Cost increased by ${costPct.toFixed(1)}% (limit: +${maxCostPct}%).`);
    }
  }

  const approved = failures.length === 0;
  return {
    approved,
    failures,
    summary: approved
      ? `APPROVED: ${report.improvedCount} improvement(s), ${report.regressedCount} regression(s).`
      : `BLOCKED: ${failures.join(' ')}`,
  };
}

export function buildDemoRuns(): { baseline: EvalCase[]; candidate: EvalCase[] } {
  const baseline: EvalCase[] = [
    { id: 'sql-join-01', passed: true, score: 1.0, latencyMs: 820, tokens: 1200, costUsd: 0.0042 },
    { id: 'json-extract-02', passed: true, score: 0.95, latencyMs: 640, tokens: 950, costUsd: 0.0031 },
    { id: 'auth-edge-03', passed: false, score: 0.2, latencyMs: 1100, tokens: 1850, costUsd: 0.0065 },
    { id: 'regex-parse-04', passed: true, score: 1.0, latencyMs: 510, tokens: 780, costUsd: 0.0024 },
  ];
  const candidate: EvalCase[] = [
    { id: 'sql-join-01', passed: true, score: 1.0, latencyMs: 690, tokens: 980, costUsd: 0.0034 },
    { id: 'json-extract-02', passed: false, score: 0.35, latencyMs: 910, tokens: 1420, costUsd: 0.0048 },
    { id: 'auth-edge-03', passed: true, score: 0.92, latencyMs: 740, tokens: 1250, costUsd: 0.0044 },
    { id: 'regex-parse-04', passed: true, score: 1.0, latencyMs: 490, tokens: 760, costUsd: 0.0023 },
  ];
  return { baseline, candidate };
}
