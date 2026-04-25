import os from "node:os";
import { systemLocalAccessInfoSchema, type SystemLocalAccessInfo } from "../shared/system";

type NetworkInterfaceInfoLike = {
  address: string;
  family: string | number;
  internal: boolean;
};

export type LocalAccessRequestInfo = {
  protocol?: string | null;
  host?: string | null;
  forwardedProto?: string | string[] | null;
  forwardedHost?: string | string[] | null;
};

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function firstHeaderValue(value: string | string[] | null | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.split(",")[0]?.trim() || null;
}

function normalizeProtocol(value: string | null | undefined) {
  const normalized = value?.replace(":", "").toLowerCase();
  return normalized === "https" ? "https" : "http";
}

function splitHostAndPort(hostHeader: string | null | undefined) {
  const host = hostHeader?.trim() || "localhost";
  if (host.startsWith("[")) {
    const closingIndex = host.indexOf("]");
    const hostname = closingIndex >= 0 ? host.slice(1, closingIndex) : host;
    const portMatch = host.slice(closingIndex + 1).match(/^:(\d+)$/);
    return {
      hostname,
      port: portMatch ? Number(portMatch[1]) : null,
    };
  }

  const [hostname, rawPort] = host.split(":");
  return {
    hostname: hostname || "localhost",
    port: rawPort && /^\d+$/.test(rawPort) ? Number(rawPort) : null,
  };
}

function formatHostForUrl(host: string) {
  return host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
}

function formatOrigin(input: {
  protocol: "http" | "https";
  host: string;
  port: number | null;
}) {
  const standardPort =
    (input.protocol === "http" && input.port === 80) ||
    (input.protocol === "https" && input.port === 443);
  const portSuffix = input.port && !standardPort ? `:${input.port}` : "";
  return `${input.protocol}://${formatHostForUrl(input.host)}${portSuffix}`;
}

function isLoopbackHost(host: string) {
  return LOOPBACK_HOSTS.has(host.toLowerCase());
}

function isIPv4Family(family: string | number) {
  return family === "IPv4" || family === 4;
}

export function buildSystemLocalAccessInfo(input: {
  request: LocalAccessRequestInfo;
  networkInterfaces?: NodeJS.Dict<NetworkInterfaceInfoLike[]>;
}): SystemLocalAccessInfo {
  const forwardedProto = firstHeaderValue(input.request.forwardedProto);
  const forwardedHost = firstHeaderValue(input.request.forwardedHost);
  const protocol = normalizeProtocol(forwardedProto ?? input.request.protocol);
  const currentHostHeader = forwardedHost ?? input.request.host ?? "localhost";
  const current = splitHostAndPort(currentHostHeader);
  const port =
    current.port ??
    (process.env.PORT && /^\d+$/.test(process.env.PORT)
      ? Number(process.env.PORT)
      : 18899);
  const currentOrigin = formatOrigin({
    protocol,
    host: current.hostname,
    port,
  });
  const loopbackUrl = formatOrigin({
    protocol: "http",
    host: "localhost",
    port,
  });
  const secureContext =
    protocol === "https" || isLoopbackHost(current.hostname);
  const networkInterfaces =
    input.networkInterfaces ?? os.networkInterfaces();
  const seenLanHosts = new Set<string>();
  const lanUrls = Object.entries(networkInterfaces)
    .flatMap(([name, entries]) =>
      (entries ?? [])
        .filter(entry => isIPv4Family(entry.family) && !entry.internal)
        .map(entry => ({
          label: name,
          url: formatOrigin({
            protocol,
            host: entry.address,
            port,
          }),
          host: entry.address,
          port,
          family: "IPv4" as const,
          scope: "lan" as const,
          secureContext: protocol === "https",
        }))
    )
    .filter(entry => {
      if (seenLanHosts.has(entry.host)) return false;
      seenLanHosts.add(entry.host);
      return true;
    });
  const warnings = [
    secureContext
      ? null
      : "当前访问地址不是 HTTPS 或 localhost，浏览器通常不会启用 PWA 安装与 Service Worker。",
    lanUrls.length === 0
      ? "服务端没有检测到可用的 IPv4 局域网地址；如果运行在 Docker 容器中，请以宿主机 IP 和映射端口为准。"
      : "如果 YurriTime 运行在 Docker 容器中，局域网候选地址可能是容器网络地址；手机访问通常应使用宿主机 IP 和映射端口。",
  ].filter((item): item is string => Boolean(item));

  return systemLocalAccessInfoSchema.parse({
    currentOrigin,
    currentHost: current.hostname,
    protocol,
    port,
    secureContext,
    serviceWorkerLikelyAvailable: secureContext,
    loopbackUrl,
    lanUrls,
    warnings,
  });
}
