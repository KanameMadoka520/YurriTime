import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  buildStructuredCustomRecordNotes,
  type CustomRecordTemplate,
} from "@/lib/customRecordTemplates";
import CustomRecordFieldAnalytics from "./CustomRecordFieldAnalytics";

vi.mock("recharts", async () => {
  const ReactModule = await import("react");
  const Passthrough = ({ children }: { children?: React.ReactNode }) =>
    ReactModule.createElement("div", null, children);
  const Empty = () => null;
  const createChart =
    () =>
    ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement("div", null, children);

  return {
    Bar: Empty,
    BarChart: createChart(),
    CartesianGrid: Empty,
    Line: Empty,
    LineChart: createChart(),
    ResponsiveContainer: Passthrough,
    Tooltip: Empty,
    XAxis: Empty,
    YAxis: Empty,
  };
});

const moodTemplate: CustomRecordTemplate = {
  id: "template_mood",
  name: "心情签到",
  description: "",
  recordType: "mood",
  defaultTitle: "",
  defaultUnit: "",
  defaultTags: ["mood"],
  fields: [
    {
      id: "field_mood",
      key: "mood",
      label: "心情",
      type: "select",
      slot: "meta",
      required: false,
      placeholder: "",
      defaultValue: "",
      options: ["good", "normal", "bad"],
    },
  ],
};

describe("CustomRecordFieldAnalytics", () => {
  it("emits the selected template field when editing field definition", () => {
    const onEditTemplateField = vi.fn();

    render(
      <CustomRecordFieldAnalytics
        templates={[moodTemplate]}
        records={[
          {
            id: 1,
            date: "2026-04-20",
            title: "心情记录",
            notes: buildStructuredCustomRecordNotes(
              moodTemplate,
              { mood: "good" },
              ""
            ),
          },
        ]}
        onEditTemplateField={onEditTemplateField}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "调整字段定义" }));

    expect(onEditTemplateField).toHaveBeenCalledWith("template_mood", "mood");
  });
});
