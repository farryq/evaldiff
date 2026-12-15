export {
  buildDemoRuns,
  computeCostEfficiencyDelta,
  diffEvalRuns,
  evaluateReleaseGate,
  findLatencyOutliers,
  loadEvalFile,
  parseEvalContent,
  summarizeByCategory,
  type CaseDelta,
  type CategorySummary,
  type CostEfficiencySummary,
  type EvalCase,
  type EvalDiffReport,
  type ReleaseGateResult,
  type ReleaseGateThresholds,
} from './diff.js';
export { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';
export {
  percentile,
  mcnemarExactPValue,
  computeEvalStats,
  renderJunitReport,
  renderSarifReport,
  type EvalStatsSummary,
} from './stats_formats.js';
