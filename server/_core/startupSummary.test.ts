import { describe, expect, it } from "vitest";
import { buildStartupSummary } from "./startupSummary";

describe("buildStartupSummary", () => {
  it("surfaces first-use local server guidance and resolved local paths", () => {
    const summary = buildStartupSummary({
      mode: "local-server",
      nodeEnv: "development",
      preferredPort: 18899,
      actualPort: 18900,
      url: "http://localhost:18900/",
      storageDriver: "local",
      localServerDataFile: "/app/YurriTime/data/local-server-data.json",
      localUploadDir: "/app/YurriTime/data/uploads",
      schedulerStarted: true,
      hasJwtSecret: false,
    });

    expect(summary).toContain("Mode:      Local Server");
    expect(summary).toContain("URL:       http://localhost:18900/");
    expect(summary).toContain(
      "Data File: /app/YurriTime/data/local-server-data.json"
    );
    expect(summary).toContain("Uploads:   /app/YurriTime/data/uploads");
    expect(summary).toContain(
      "Requested port 18899 was busy; using 18900 instead."
    );
    expect(summary).toContain(
      "First use: open /login and create the first local account."
    );
    expect(summary).not.toContain("JWT_SECRET is missing");
  });

  it("warns when mysql mode starts without JWT secret", () => {
    const summary = buildStartupSummary({
      mode: "mysql",
      nodeEnv: "production",
      preferredPort: 18899,
      actualPort: 18899,
      url: "http://localhost:18899/",
      storageDriver: "s3",
      schedulerStarted: false,
      hasJwtSecret: false,
    });

    expect(summary).toContain("Mode:      MySQL");
    expect(summary).toContain("Storage:   s3");
    expect(summary).toContain(
      "Scheduler: disabled (start automation worker separately if needed)"
    );
    expect(summary).toContain(
      "Warning: JWT_SECRET is missing; session auth and OAuth flows may not work correctly."
    );
    expect(summary).not.toContain("Data File:");
    expect(summary).not.toContain("First use: open /login");
  });
});
