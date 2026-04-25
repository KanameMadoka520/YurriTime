import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePwaInstallPrompt } from "./usePwaInstallPrompt";

type BeforeInstallPromptInit = {
  outcome?: "accepted" | "dismissed";
};

function createBeforeInstallPromptEvent(input: BeforeInstallPromptInit = {}) {
  const event = new Event("beforeinstallprompt", {
    cancelable: true,
  }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  };
  event.prompt = vi.fn(async () => undefined);
  event.userChoice = Promise.resolve({
    outcome: input.outcome ?? "accepted",
    platform: "web",
  });
  return event;
}

describe("usePwaInstallPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window.navigator, "standalone", {
      configurable: true,
      value: false,
    });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it("captures beforeinstallprompt and installs when accepted", async () => {
    const { result } = renderHook(() => usePwaInstallPrompt());
    const event = createBeforeInstallPromptEvent({
      outcome: "accepted",
    });
    const preventDefault = vi.spyOn(event, "preventDefault");

    act(() => {
      window.dispatchEvent(event);
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(result.current.canInstall).toBe(true);
    expect(result.current.isInstalled).toBe(false);

    await act(async () => {
      await expect(result.current.install()).resolves.toBe("accepted");
    });

    expect(event.prompt).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(result.current.canInstall).toBe(false);
      expect(result.current.isInstalled).toBe(true);
      expect(result.current.lastOutcome).toBe("accepted");
    });
  });

  it("clears the prompt without marking installed when dismissed", async () => {
    const { result } = renderHook(() => usePwaInstallPrompt());
    const event = createBeforeInstallPromptEvent({
      outcome: "dismissed",
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(result.current.canInstall).toBe(true);

    await act(async () => {
      await expect(result.current.install()).resolves.toBe("dismissed");
    });

    expect(result.current.canInstall).toBe(false);
    expect(result.current.isInstalled).toBe(false);
    expect(result.current.installState).toBe("unavailable");
    expect(result.current.lastOutcome).toBe("dismissed");
  });

  it("detects standalone display mode on mount", () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { result } = renderHook(() => usePwaInstallPrompt());

    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canInstall).toBe(false);
  });

  it("marks installed when appinstalled fires", () => {
    const { result } = renderHook(() => usePwaInstallPrompt());
    const event = createBeforeInstallPromptEvent();

    act(() => {
      window.dispatchEvent(event);
    });
    expect(result.current.canInstall).toBe(true);

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(result.current.canInstall).toBe(false);
    expect(result.current.isInstalled).toBe(true);
    expect(result.current.lastOutcome).toBe("accepted");
  });

  it("returns null when install is requested without an available prompt", async () => {
    const { result } = renderHook(() => usePwaInstallPrompt());

    await act(async () => {
      await expect(result.current.install()).resolves.toBeNull();
    });

    expect(result.current.canInstall).toBe(false);
    expect(result.current.installState).toBe("unavailable");
  });
});
