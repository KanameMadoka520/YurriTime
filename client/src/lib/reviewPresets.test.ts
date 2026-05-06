import { describe, expect, it } from "vitest";
import {
  buildReviewPresetLabel,
  createReviewPreset,
  isReviewPresetActive,
  parseReviewPresets,
  serializeReviewPresets,
  upsertReviewPreset,
} from "./reviewPresets";

describe("reviewPresets", () => {
  it("builds compact labels for overview and focused presets", () => {
    expect(
      buildReviewPresetLabel({
        period: "week",
        recordType: "all",
      })
    ).toBe("周复盘 · 全部记录");
    expect(
      buildReviewPresetLabel({
        period: "month",
        recordType: "mood",
        fieldTrendLabel: "心情签到 / 心情",
      })
    ).toBe("月复盘 · mood · 心情签到 / 心情");
  });

  it("serializes and parses persisted presets safely", () => {
    const preset = createReviewPreset({
      label: "周复盘 · 全部记录",
      period: "week",
      recordType: "all",
      fieldTrend: "",
      now: "2026-05-06T12:00:00.000Z",
    });

    expect(parseReviewPresets(serializeReviewPresets([preset]))).toEqual([
      preset,
    ]);
    expect(parseReviewPresets("not-json")).toEqual([]);
  });

  it("drops malformed preset labels and trims persisted labels", () => {
    expect(
      parseReviewPresets(
        JSON.stringify([
          {
            id: "preset_valid",
            label: "  每周复盘  ",
            period: "week",
            recordType: "all",
            fieldTrend: "",
            createdAt: "2026-05-06T12:00:00.000Z",
            updatedAt: "2026-05-06T12:00:00.000Z",
          },
          {
            id: "preset_invalid",
            label: "   ",
            period: "week",
            recordType: "all",
            fieldTrend: "",
            createdAt: "2026-05-06T12:00:00.000Z",
            updatedAt: "2026-05-06T12:00:00.000Z",
          },
        ])
      )
    ).toEqual([
      {
        id: "preset_valid",
        label: "每周复盘",
        period: "week",
        recordType: "all",
        fieldTrend: "",
        createdAt: "2026-05-06T12:00:00.000Z",
        updatedAt: "2026-05-06T12:00:00.000Z",
      },
    ]);
  });

  it("upserts newer presets first and matches active state", () => {
    const older = createReviewPreset({
      label: "旧预设",
      period: "week",
      recordType: "all",
      fieldTrend: "",
      now: "2026-05-06T10:00:00.000Z",
    });
    const newer = {
      ...older,
      label: "新预设",
      updatedAt: "2026-05-06T12:00:00.000Z",
    };

    expect(upsertReviewPreset([older], newer)).toEqual([newer]);
    expect(
      isReviewPresetActive(newer, {
        period: "week",
        recordType: "all",
        fieldTrend: "",
      })
    ).toBe(true);
    expect(
      isReviewPresetActive(newer, {
        period: "month",
        recordType: "all",
        fieldTrend: "",
      })
    ).toBe(false);
  });
});
