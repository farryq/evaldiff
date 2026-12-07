export {
  buildDemoRuns,
  diffEvalRuns,
  loadEvalFile,
  parseEvalContent,
  summarizeByCategory,
  type CaseDelta,
  type CategorySummary,
  type EvalCase,
  type EvalDiffReport,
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
