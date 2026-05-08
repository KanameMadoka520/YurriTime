import { describe, expect, it } from "vitest";
import {
  AI_PROVIDER_ROUTING_PRESETS,
  buildSuggestedRoutingPreferences,
} from "./aiProviderRouting";

const profiles = [
  { id: "local", baseUrl: "http://127.0.0.1:11434/v1" },
  { id: "cloud", baseUrl: "https://api.openai.com/v1" },
];

describe("aiProviderRouting", () => {
  it("suggests local-first and hosted-first splits", () => {
    const localPreset = AI_PROVIDER_ROUTING_PRESETS[0]!.resolve(profiles);
    const qualityPreset = AI_PROVIDER_ROUTING_PRESETS[1]!.resolve(profiles);
    const suggested = buildSuggestedRoutingPreferences(profiles);

    expect(localPreset.preview).toBe("local");
    expect(localPreset.records).toBe("local");
    expect(localPreset.analysis).toBe("local");
    expect(localPreset.memory).toBe("local");
    expect(localPreset.alerts).toBe("local");

    expect(qualityPreset.review).toBe("cloud");
    expect(qualityPreset.planning).toBe("cloud");
    expect(qualityPreset.workflow).toBe("cloud");

    expect(suggested.preview).toBe("local");
    expect(suggested.records).toBe("local");
    expect(suggested.analysis).toBe("local");
    expect(suggested.memory).toBe("local");
    expect(suggested.alerts).toBe("local");
    expect(suggested.review).toBe("cloud");
    expect(suggested.planning).toBe("cloud");
    expect(suggested.workflow).toBe("cloud");
    expect(suggested.configTest).toBe("cloud");
  });
});
