import { useEffect } from "react";

const ANALYTICS_SCRIPT_SELECTOR = 'script[data-yurri-analytics="true"]';

function trimTrailingSlash(value: string) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

export default function AnalyticsScript() {
  const endpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT as string | undefined;
  const websiteId = import.meta.env.VITE_ANALYTICS_WEBSITE_ID as
    | string
    | undefined;

  useEffect(() => {
    if (!endpoint || !websiteId) return;

    const normalizedEndpoint = trimTrailingSlash(endpoint);
    const src = `${normalizedEndpoint}/umami`;
    const existing = document.querySelector<HTMLScriptElement>(
      ANALYTICS_SCRIPT_SELECTOR
    );

    if (existing) {
      existing.src = src;
      existing.setAttribute("data-website-id", websiteId);
      return;
    }

    const script = document.createElement("script");
    script.defer = true;
    script.src = src;
    script.setAttribute("data-website-id", websiteId);
    script.setAttribute("data-yurri-analytics", "true");
    document.body.appendChild(script);
  }, [endpoint, websiteId]);

  return null;
}
