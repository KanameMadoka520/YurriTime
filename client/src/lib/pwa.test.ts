// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  getYurriTimeServiceWorkerStatus,
  registerYurriTimeServiceWorker,
} from "./pwa";

function createServiceWorker() {
  return {
    register: vi.fn(async () => ({ scope: "https://example.test/" })),
  };
}

describe("pwa", () => {
  it("keeps service worker registration disabled outside production", () => {
    expect(
      getYurriTimeServiceWorkerStatus({
        enabled: false,
        serviceWorker: createServiceWorker(),
        location: {
          protocol: "https:",
          hostname: "example.test",
        },
        secureContext: true,
      })
    ).toBe("disabled");
  });

  it("allows secure origins and local development hosts", () => {
    const serviceWorker = createServiceWorker();

    expect(
      getYurriTimeServiceWorkerStatus({
        enabled: true,
        serviceWorker,
        location: {
          protocol: "https:",
          hostname: "yurritime.example",
        },
        secureContext: true,
      })
    ).toBe("ready");

    expect(
      getYurriTimeServiceWorkerStatus({
        enabled: true,
        serviceWorker,
        location: {
          protocol: "http:",
          hostname: "localhost",
        },
        secureContext: false,
      })
    ).toBe("ready");
  });

  it("blocks insecure non-local hosts because browsers reject service workers there", () => {
    expect(
      getYurriTimeServiceWorkerStatus({
        enabled: true,
        serviceWorker: createServiceWorker(),
        location: {
          protocol: "http:",
          hostname: "192.168.1.42",
        },
        secureContext: false,
      })
    ).toBe("insecure-context");
  });

  it("registers after the page load event when the document is still loading", async () => {
    const serviceWorker = createServiceWorker();
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
    };
    const windowRef = {
      document: {
        readyState: "loading",
      },
      location: {
        protocol: "https:",
        hostname: "example.test",
      },
      isSecureContext: true,
      addEventListener,
      removeEventListener,
    };

    const registration = registerYurriTimeServiceWorker({
      enabled: true,
      windowRef,
      navigatorRef: {
        serviceWorker,
      },
      logger,
    });

    expect(registration.status).toBe("scheduled");
    expect(serviceWorker.register).not.toHaveBeenCalled();

    const loadHandler = addEventListener.mock.calls[0]?.[1] as
      | (() => void)
      | undefined;
    expect(addEventListener.mock.calls[0]?.[0]).toBe("load");
    expect(addEventListener.mock.calls[0]?.[2]).toEqual({ once: true });
    expect(loadHandler).toBeTypeOf("function");

    loadHandler?.();
    await Promise.resolve();

    expect(serviceWorker.register).toHaveBeenCalledWith("/sw.js");
    expect(logger.info).toHaveBeenCalledWith(
      "[PWA] YurriTime service worker registered",
      {
        scope: "https://example.test/",
      }
    );

    registration.dispose();
    expect(removeEventListener).toHaveBeenCalledWith("load", loadHandler);
  });

  it("ships install metadata and keeps sensitive server paths out of the shell cache", () => {
    const publicDir = path.resolve(process.cwd(), "client", "public");
    const manifest = JSON.parse(
      readFileSync(path.join(publicDir, "manifest.webmanifest"), "utf-8")
    ) as {
      display?: string;
      start_url?: string;
      icons?: Array<{ src?: string; sizes?: string; type?: string }>;
      shortcuts?: Array<{ url?: string }>;
    };
    const serviceWorker = readFileSync(
      path.join(publicDir, "sw.js"),
      "utf-8"
    );

    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/icons/yurritime-192.png",
          sizes: "192x192",
          type: "image/png",
        }),
        expect.objectContaining({
          src: "/icons/yurritime-512.png",
          sizes: "512x512",
          type: "image/png",
        }),
      ])
    );
    expect(manifest.shortcuts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: "/ai" }),
        expect.objectContaining({ url: "/notifications" }),
      ])
    );
    expect(serviceWorker).toContain('"/api/"');
    expect(serviceWorker).toContain('"/uploads/"');
    expect(serviceWorker).toContain('"/backups/"');
  });
});
