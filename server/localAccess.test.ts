import { describe, expect, it } from "vitest";
import { buildSystemLocalAccessInfo } from "./localAccess";

describe("buildSystemLocalAccessInfo", () => {
  it("reports localhost HTTP as a service-worker-capable local origin", () => {
    const info = buildSystemLocalAccessInfo({
      request: {
        protocol: "http",
        host: "localhost:18899",
      },
      networkInterfaces: {},
    });

    expect(info).toMatchObject({
      currentOrigin: "http://localhost:18899",
      loopbackUrl: "http://localhost:18899",
      currentHost: "localhost",
      protocol: "http",
      port: 18899,
      secureContext: true,
      serviceWorkerLikelyAvailable: true,
    });
  });

  it("warns when current access is plain HTTP on a LAN host", () => {
    const info = buildSystemLocalAccessInfo({
      request: {
        protocol: "http",
        host: "192.168.1.42:18899",
      },
      networkInterfaces: {
        eth0: [
          {
            address: "192.168.1.42",
            family: "IPv4",
            internal: false,
          },
        ],
      },
    });

    expect(info.currentOrigin).toBe("http://192.168.1.42:18899");
    expect(info.secureContext).toBe(false);
    expect(info.serviceWorkerLikelyAvailable).toBe(false);
    expect(info.lanUrls).toEqual([
      expect.objectContaining({
        label: "eth0",
        url: "http://192.168.1.42:18899",
        secureContext: false,
      }),
    ]);
    expect(info.warnings.join("\n")).toContain("不是 HTTPS 或 localhost");
  });

  it("uses forwarded HTTPS headers when behind a tunnel or reverse proxy", () => {
    const info = buildSystemLocalAccessInfo({
      request: {
        protocol: "http",
        host: "127.0.0.1:18899",
        forwardedProto: "https",
        forwardedHost: "yurri.example.test",
      },
      networkInterfaces: {
        eth0: [
          {
            address: "10.0.0.7",
            family: "IPv4",
            internal: false,
          },
        ],
      },
    });

    expect(info.currentOrigin).toBe("https://yurri.example.test:18899");
    expect(info.protocol).toBe("https");
    expect(info.secureContext).toBe(true);
    expect(info.serviceWorkerLikelyAvailable).toBe(true);
    expect(info.lanUrls[0]).toMatchObject({
      url: "https://10.0.0.7:18899",
      secureContext: true,
    });
  });

  it("filters internal, IPv6, and duplicate interface entries", () => {
    const info = buildSystemLocalAccessInfo({
      request: {
        protocol: "http",
        host: "localhost:18899",
      },
      networkInterfaces: {
        lo: [
          {
            address: "127.0.0.1",
            family: "IPv4",
            internal: true,
          },
        ],
        eth0: [
          {
            address: "172.18.0.3",
            family: "IPv4",
            internal: false,
          },
          {
            address: "172.18.0.3",
            family: "IPv4",
            internal: false,
          },
          {
            address: "fe80::1",
            family: "IPv6",
            internal: false,
          },
        ],
      },
    });

    expect(info.lanUrls).toHaveLength(1);
    expect(info.lanUrls[0]).toMatchObject({
      host: "172.18.0.3",
      family: "IPv4",
      scope: "lan",
    });
  });
});
