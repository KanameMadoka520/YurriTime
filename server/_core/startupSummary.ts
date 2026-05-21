type StartupMode = "local-server" | "mysql";
type StorageDriver = "forge" | "local" | "s3";

export type StartupSummaryInput = {
  actualPort: number;
  hasJwtSecret: boolean;
  localServerDataFile?: string | null;
  localUploadDir?: string | null;
  mode: StartupMode;
  nodeEnv: string;
  preferredPort: number;
  schedulerStarted: boolean;
  storageDriver: StorageDriver;
  url: string;
};

export function buildStartupSummary(input: StartupSummaryInput): string {
  const lines = [
    "",
    "============================================================",
    "  YurriTime - Startup Summary",
    "============================================================",
    `Mode:      ${input.mode === "local-server" ? "Local Server" : "MySQL"}`,
    `Env:       ${input.nodeEnv}`,
    `URL:       ${input.url}`,
    `Port:      ${input.actualPort}`,
    `Storage:   ${input.storageDriver}`,
    `Scheduler: ${
      input.schedulerStarted
        ? "embedded"
        : "disabled (start automation worker separately if needed)"
    }`,
  ];

  if (input.mode === "local-server" && input.localServerDataFile) {
    lines.push(`Data File: ${input.localServerDataFile}`);
  }

  if (input.storageDriver === "local" && input.localUploadDir) {
    lines.push(`Uploads:   ${input.localUploadDir}`);
  }

  const notes: string[] = [];

  if (input.actualPort !== input.preferredPort) {
    notes.push(
      `Requested port ${input.preferredPort} was busy; using ${input.actualPort} instead.`
    );
  }

  if (input.mode === "local-server") {
    notes.push("First use: open /login and create the first local account.");
  }

  if (input.mode === "mysql" && !input.hasJwtSecret) {
    notes.push(
      "Warning: JWT_SECRET is missing; session auth and OAuth flows may not work correctly."
    );
  }

  if (notes.length > 0) {
    lines.push("Notes:");
    for (const note of notes) {
      lines.push(`- ${note}`);
    }
  }

  lines.push("============================================================");
  return lines.join("\n");
}
