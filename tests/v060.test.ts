import { describe, expect, it } from "vitest";
import { buildDemoRuns, diffEvalRuns, evaluateReleaseGate } from "../src/index.js";

describe("evaldiff v0.6.0 evaluateReleaseGate", () => {
  it("blocks releases when regressions exceed threshold and approves clean runs", () => {
    const { baseline, candidate } = buildDemoRuns();
    const report = diffEvalRuns(baseline, candidate);
    const strictGate = evaluateReleaseGate(report, { maxRegressions: 0 });
    expect(strictGate.approved).toBe(false);
    expect(strictGate.summary).toContain("BLOCKED");

    const cleanReport = diffEvalRuns(baseline, baseline);
    const cleanGate = evaluateReleaseGate(cleanReport, { maxRegressions: 0 });
    expect(cleanGate.approved).toBe(true);
    expect(cleanGate.summary).toContain("APPROVED");
  });
});
