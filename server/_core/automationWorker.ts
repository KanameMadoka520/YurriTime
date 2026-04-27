import "dotenv/config";
import { startAutomationWorker, stopAutomationScheduler } from "../automation";

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Automation Worker] Received ${signal}, draining scheduler...`);

  try {
    await stopAutomationScheduler();
    console.log("[Automation Worker] Scheduler stopped cleanly.");
    process.exit(0);
  } catch (error) {
    console.error("[Automation Worker] Failed to stop scheduler cleanly:", error);
    process.exit(1);
  }
}

const started = startAutomationWorker();

if (!started) {
  console.log("[Automation Worker] Scheduler was already started.");
} else {
  console.log("[Automation Worker] Running background automation scheduler.");
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
