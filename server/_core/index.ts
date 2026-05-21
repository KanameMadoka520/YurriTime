import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerAiStreamRoutes } from "./aiStream";
import { registerDevAuthRoutes } from "./devAuth";
import { ENV } from "./env";
import { registerOAuthRoutes } from "./oauth";
import { buildStartupSummary } from "./startupSummary";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { startAutomationScheduler } from "../automation";
import { getLocalServerDataFilePath } from "../localDb";
import { getUploadsPublicRoot } from "../storage";
import { registerUploadRoutes } from "./uploads";
import { serveStatic, setupVite } from "./vite";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 18899): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const schedulerStarted = startAutomationScheduler();
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Local storage (optional): serve uploaded files directly.
  const uploads = getUploadsPublicRoot();
  registerUploadRoutes(app, uploads.localDir);

  // Local dev login helper (optional)
  registerDevAuthRoutes(app);
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  registerAiStreamRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "18899");
  const port = await findAvailablePort(preferredPort);
  const url = `http://localhost:${port}/`;

  server.listen(port, () => {
    const startupSummary = buildStartupSummary({
      mode: ENV.useLocalServerData ? "local-server" : "mysql",
      nodeEnv: process.env.NODE_ENV || "development",
      preferredPort,
      actualPort: port,
      url,
      storageDriver: uploads.driver,
      localServerDataFile: ENV.useLocalServerData
        ? getLocalServerDataFilePath()
        : null,
      localUploadDir: uploads.localDir ?? null,
      schedulerStarted,
      hasJwtSecret: Boolean(ENV.cookieSecret),
    });

    console.log(startupSummary);
  });
}

startServer().catch(console.error);
