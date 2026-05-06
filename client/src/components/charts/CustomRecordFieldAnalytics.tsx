import { useEffect, useMemo, useState } from "react";
import type { CustomRecordTemplate } from "@/lib/customRecordTemplates";
import {
  buildTemplateFieldAnalytics,
  countStructuredTemplateRecords,
  type CustomRecordFieldAnalyticsRecord,
} from "@/lib/customRecordFieldAnalytics";
import { buildCustomRecordsHref } from "@/lib/recordsRoute";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LineChart as LineChartIcon, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";

type CustomRecordFieldAnalyticsProps = {
  templates: CustomRecordTemplate[];
  records: CustomRecordFieldAnalyticsRecord[];
  onEditTemplateField?: (templateId: string, fieldKey: string) => void;
};

function formatNumber(value: number) {
  return value.toFixed(value >= 10 ? 0 : 1);
}

export default function CustomRecordFieldAnalytics({
  templates,
  records,
  onEditTemplateField,
}: CustomRecordFieldAnalyticsProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [selectedFieldKey, setSelectedFieldKey] = useState<string>("");

  const templateRecordCounts = useMemo(
    () => countStructuredTemplateRecords(records),
    [records]
  );
  const availableTemplates = useMemo(
    () =>
      templates.filter(
        template =>
          template.fields.length > 0 &&
          (templateRecordCounts.get(template.id) ?? 0) > 0
      ),
    [templateRecordCounts, templates]
  );
  const selectedTemplate = useMemo(
    () =>
      availableTemplates.find(template => template.id === selectedTemplateId) ??
      availableTemplates[0] ??
      null,
    [availableTemplates, selectedTemplateId]
  );
  const availableFields = selectedTemplate?.fields ?? [];

  useEffect(() => {
    if (!selectedTemplate) {
      if (selectedTemplateId) setSelectedTemplateId("");
      return;
    }

    if (selectedTemplate.id !== selectedTemplateId) {
      setSelectedTemplateId(selectedTemplate.id);
    }
  }, [selectedTemplate, selectedTemplateId]);

  useEffect(() => {
    const firstFieldKey = availableFields[0]?.key ?? "";
    if (!firstFieldKey) {
      if (selectedFieldKey) setSelectedFieldKey("");
      return;
    }

    const fieldExists = availableFields.some(
      field => field.key === selectedFieldKey
    );
    if (!fieldExists) {
      setSelectedFieldKey(firstFieldKey);
    }
  }, [availableFields, selectedFieldKey]);

  const analytics = useMemo(() => {
    if (!selectedTemplate || !selectedFieldKey) return null;
    return buildTemplateFieldAnalytics(
      records,
      selectedTemplate,
      selectedFieldKey
    );
  }, [records, selectedFieldKey, selectedTemplate]);

  if (availableTemplates.length === 0) {
    return (
      <Card className="glass-card border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <LineChartIcon size={18} className="text-cyan-500" />
            模板字段分析
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-5 text-sm text-muted-foreground">
          当前还没有带结构化字段的模板记录。先用模板录入几条数据，这里就会出现字段级趋势和分布分析。
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <LineChartIcon size={18} className="text-cyan-500" />
            模板字段分析
          </CardTitle>
          <div className="grid gap-2 lg:grid-cols-2">
            <Select
              value={selectedTemplateId}
              onValueChange={setSelectedTemplateId}
            >
              <SelectTrigger className="w-full lg:w-[220px]">
                <SelectValue placeholder="选择模板" />
              </SelectTrigger>
              <SelectContent>
                {availableTemplates.map(template => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedFieldKey}
              onValueChange={setSelectedFieldKey}
            >
              <SelectTrigger className="w-full lg:w-[220px]">
                <SelectValue placeholder="选择字段" />
              </SelectTrigger>
              <SelectContent>
                {availableFields.map(field => (
                  <SelectItem key={field.key} value={field.key}>
                    {field.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pb-5">
        {selectedTemplate ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{selectedTemplate.recordType}</Badge>
            <Badge variant="outline">
              {templateRecordCounts.get(selectedTemplate.id) ?? 0} 条模板记录
            </Badge>
            {analytics ? (
              <Badge variant="outline">
                字段覆盖率 {analytics.coverageRate.toFixed(0)}%
              </Badge>
            ) : null}
          </div>
        ) : null}

        {analytics ? (
          <>
            <div className="rounded-xl border border-border/60 bg-background/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  字段质量：{analytics.quality.label}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      analytics.quality.status === "ok"
                        ? "outline"
                        : "secondary"
                    }
                  >
                    {analytics.quality.status === "ok"
                      ? "可复盘"
                      : analytics.quality.status === "warning"
                        ? "谨慎使用"
                        : "先补数据"}
                  </Badge>
                  {selectedTemplate && onEditTemplateField ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onEditTemplateField(
                          selectedTemplate.id,
                          analytics.field.key
                        )
                      }
                    >
                      调整字段定义
                    </Button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {analytics.quality.summary}
                {analytics.quality.trendLabel
                  ? ` · ${analytics.quality.trendLabel}`
                  : ""}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {analytics.quality.suggestedAction}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  匹配记录
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {analytics.totalRecords}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  已填写
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {analytics.filledCount}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  最新值
                </p>
                <p className="mt-2 text-lg font-semibold">
                  {analytics.latestValueText ?? "暂无"}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  最新日期
                </p>
                <p className="mt-2 text-lg font-semibold">
                  {analytics.latestDate ?? "暂无"}
                </p>
              </div>
            </div>

            {analytics.numericSummary ? (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm text-muted-foreground">平均值</p>
                    <p className="mt-2 text-xl font-semibold">
                      {formatNumber(analytics.numericSummary.average)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm text-muted-foreground">最小值</p>
                    <p className="mt-2 text-xl font-semibold">
                      {formatNumber(analytics.numericSummary.min)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-background/30 p-4">
                    <p className="text-sm text-muted-foreground">最大值</p>
                    <p className="mt-2 text-xl font-semibold">
                      {formatNumber(analytics.numericSummary.max)}
                    </p>
                  </div>
                </div>

                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.numericSummary.points}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11 }}
                        stroke="var(--muted-foreground)"
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        stroke="var(--muted-foreground)"
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={analytics.field.label}
                        stroke="#06b6d4"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : analytics.distribution.length > 0 ? (
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.distribution}
                    layout="vertical"
                    margin={{ left: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                      axisLine={false}
                      tickLine={false}
                      width={96}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="出现次数"
                      fill="#06b6d4"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
                当前字段还没有可分析的已填写数据。
              </div>
            )}

            {analytics.recentEntries.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Rows3 size={16} className="text-muted-foreground" />
                  <p className="text-sm font-medium">最近记录</p>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>标题</TableHead>
                      <TableHead className="text-right">字段值</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.recentEntries.map(entry => (
                      <TableRow key={entry.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {entry.date}
                        </TableCell>
                        <TableCell>{entry.title}</TableCell>
                        <TableCell className="text-right font-medium">
                          {entry.valueText}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : null}

            {analytics.missingEntries.length > 0 ? (
              <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-100">
                <div className="flex items-center gap-2">
                  <Rows3 size={16} />
                  <p className="text-sm font-medium">建议补录字段的记录</p>
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  {analytics.missingEntries.map(entry => (
                    <div
                      key={`missing-${entry.id}`}
                      className="rounded-lg border border-amber-200/70 bg-background/60 p-2 dark:border-amber-900/50"
                    >
                      <a
                        className="font-medium underline-offset-4 hover:underline"
                        href={buildCustomRecordsHref({
                          recordId: entry.id,
                          highlightField: analytics.field.key,
                        })}
                      >
                        {entry.title}
                      </a>
                      <p className="mt-1 text-amber-900/80 dark:text-amber-100/80">
                        {entry.date} · 缺少 {analytics.field.label}
                      </p>
                      <p className="mt-1 text-[11px] text-amber-900/70 dark:text-amber-100/70">
                        点击可打开记录并定位到待补字段。
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-border/60 bg-background/30 px-4 py-8 text-sm text-muted-foreground">
            请选择一个模板字段开始分析。
          </div>
        )}
      </CardContent>
    </Card>
  );
}
