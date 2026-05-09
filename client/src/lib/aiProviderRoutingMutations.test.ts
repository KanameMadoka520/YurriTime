import { describe, expect, it } from "vitest";
import {
  applyRoutingPreset,
  assignRoutingScope,
  clearProfileRouting,
  fillUnassignedRouting,
} from "./aiProviderRoutingMutations";

const basePreferences = {
  configTest: null,
  preview: null,
  records: "local",
  analysis: null,
  review: "cloud",
  planning: null,
  memory: null,
  alerts: null,
  workflow: null,
} as const;

describe("aiProviderRoutingMutations", () => {
  it("assigns and clears routing scopes", () => {
    const assigned = assignRoutingScope(
      basePreferences,
      "preview",
      "local"
    );
    expect(assigned.preview).toBe("local");

    const cleared = clearProfileRouting(assigned, "local");
    expect(cleared.preview).toBeNull();
    expect(cleared.records).toBeNull();
    expect(cleared.review).toBe("cloud");
  });

  it("fills only unassigned scopes", () => {
    const filled = fillUnassignedRouting(basePreferences, "local");
    expect(filled.preview).toBe("local");
    expect(filled.records).toBe("local");
    expect(filled.review).toBe("cloud");
    expect(filled.workflow).toBe("local");
  });

  it("applies preset patches over existing preferences", () => {
    const result = applyRoutingPreset(
      basePreferences,
      [{ id: "local", baseUrl: "http://127.0.0.1:11434/v1" }],
      () => ({
        preview: "local",
        analysis: "local",
      })
    );

    expect(result.preview).toBe("local");
    expect(result.analysis).toBe("local");
    expect(result.records).toBe("local");
    expect(result.review).toBe("cloud");
  });
});
