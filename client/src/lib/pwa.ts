type ServiceWorkerRegistrar = Pick<ServiceWorkerContainer, "register">;

type PwaLocation = Pick<Location, "hostname" | "protocol">;

type WindowLike = {
  document: Pick<Document, "readyState">;
  location: PwaLocation;
  isSecureContext?: boolean;
  addEventListener: Window["addEventListener"];
  removeEventListener: Window["removeEventListener"];
};

type NavigatorLike = {
  serviceWorker?: ServiceWorkerRegistrar;
};

type PwaLogger = Pick<Console, "info" | "warn">;

export type YurriTimeServiceWorkerStatus =
  | "ready"
  | "scheduled"
  | "disabled"
  | "unsupported"
  | "insecure-context";

const LOCAL_SERVICE_WORKER_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
]);

function isLocalServiceWorkerHost(hostname: string) {
  return LOCAL_SERVICE_WORKER_HOSTS.has(hostname);
}

export function getYurriTimeServiceWorkerStatus(input: {
  enabled: boolean;
  serviceWorker?: ServiceWorkerRegistrar | null;
  location?: PwaLocation | null;
  secureContext?: boolean;
}): YurriTimeServiceWorkerStatus {
  if (!input.enabled) return "disabled";
  if (!input.serviceWorker || !input.location) return "unsupported";

  const isSecure =
    input.secureContext === true ||
    input.location.protocol === "https:" ||
    isLocalServiceWorkerHost(input.location.hostname);

  return isSecure ? "ready" : "insecure-context";
}

export function registerYurriTimeServiceWorker(input: {
  enabled?: boolean;
  swUrl?: string;
  windowRef?: WindowLike;
  navigatorRef?: NavigatorLike;
  logger?: PwaLogger;
} = {}) {
  const windowRef =
    input.windowRef ??
    (typeof window === "undefined" ? undefined : (window as WindowLike));
  const navigatorRef =
    input.navigatorRef ??
    (typeof navigator === "undefined" ? undefined : (navigator as NavigatorLike));
  const logger = input.logger ?? console;
  const serviceWorker = navigatorRef?.serviceWorker ?? null;
  const status = getYurriTimeServiceWorkerStatus({
    enabled: input.enabled ?? import.meta.env.PROD,
    serviceWorker,
    location: windowRef?.location ?? null,
    secureContext: windowRef?.isSecureContext,
  });

  if (status !== "ready" || !windowRef || !serviceWorker) {
    return {
      status,
      dispose: () => {},
    };
  }

  const swUrl = input.swUrl ?? "/sw.js";
  const register = () => {
    void serviceWorker
      .register(swUrl)
      .then(registration => {
        logger.info("[PWA] YurriTime service worker registered", {
          scope: registration.scope,
        });
      })
      .catch(error => {
        logger.warn("[PWA] YurriTime service worker registration failed", error);
      });
  };

  if (windowRef.document.readyState === "complete") {
    register();
    return {
      status: "ready" as const,
      dispose: () => {},
    };
  }

  windowRef.addEventListener("load", register, { once: true });

  return {
    status: "scheduled" as const,
    dispose: () => {
      windowRef.removeEventListener("load", register);
    },
  };
}
