import { useCallback, useEffect, useMemo, useState } from "react";

type PwaInstallOutcome = "accepted" | "dismissed";

type PwaBeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: PwaInstallOutcome;
    platform: string;
  }>;
};

type PwaInstallState = "unavailable" | "available" | "installed";

function getStandaloneDisplayMode() {
  if (typeof window === "undefined") return false;

  const navigatorStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

  return (
    navigatorStandalone ||
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    window.matchMedia?.("(display-mode: fullscreen)").matches === true
  );
}

export function usePwaInstallPrompt() {
  const [promptEvent, setPromptEvent] =
    useState<PwaBeforeInstallPromptEvent | null>(null);
  const [installState, setInstallState] = useState<PwaInstallState>(() =>
    getStandaloneDisplayMode() ? "installed" : "unavailable"
  );
  const [lastOutcome, setLastOutcome] = useState<PwaInstallOutcome | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (getStandaloneDisplayMode()) {
      setInstallState("installed");
      return;
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as PwaBeforeInstallPromptEvent);
      setInstallState("available");
    };

    const handleAppInstalled = () => {
      setPromptEvent(null);
      setLastOutcome("accepted");
      setInstallState("installed");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!promptEvent || installState !== "available") return null;

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setPromptEvent(null);
    setLastOutcome(choice.outcome);
    if (choice.outcome === "accepted") {
      setInstallState("installed");
    } else {
      setInstallState("unavailable");
    }
    return choice.outcome;
  }, [installState, promptEvent]);

  return useMemo(
    () => ({
      canInstall: installState === "available" && promptEvent != null,
      isInstalled: installState === "installed",
      installState,
      lastOutcome,
      install,
    }),
    [install, installState, lastOutcome, promptEvent]
  );
}
