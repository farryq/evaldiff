import { describe, expect, it } from 'vitest';
import { buildDemoRuns, diffEvalRuns } from '../src/diff.js';
import { computeEvalStats } from '../src/stats_formats.js';
import { renderPrCommentMarkdown } from '../src/pr_comment.js';

describe('evaldiff v0.3.0 PR comment', () => {
  it('renders collapsible GitHub PR eval summary with P95 & McNemar p-value', () => {
    const { baseline, candidate } = buildDemoRuns();
    const rep = diffEvalRuns(baseline, candidate);
    const stats = computeEvalStats(baseline, candidate, rep);
    const md = renderPrCommentMarkdown(rep, stats);
    expect(md).toContain('<!-- evaldiff-pr-summary -->');
    expect(md).toContain('McNemar p=');
  });
});
