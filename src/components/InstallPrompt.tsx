"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, Smartphone } from "lucide-react";
import { SecondaryButton } from "./Buttons";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeDisplayMode(notify: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const InstallContext = createContext<{
  prompt: BeforeInstallPromptEvent | null;
  installed: boolean;
  clear: () => void;
}>({ prompt: null, installed: false, clear: () => {} });

// Capture Android’s one-time prompt even when Settings hasn’t been opened.
export function InstallProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const ready = (event: Event) => {
      event.preventDefault();
      setPrompt(event as BeforeInstallPromptEvent);
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  return <InstallContext.Provider value={{ prompt, installed, clear: () => setPrompt(null) }}>
    {children}
  </InstallContext.Provider>;
}

function subscribeWorker(update: () => void) {
  const sw = navigator.serviceWorker;
  sw?.addEventListener("controllerchange", update);
  return () => sw?.removeEventListener("controllerchange", update);
}

export function InstallPrompt() {
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => false);
  const offline = useSyncExternalStore(subscribeWorker, () => Boolean(navigator.serviceWorker?.controller), () => false);
  const { installed, prompt, clear } = useContext(InstallContext);
  const [failed, setFailed] = useState(false);

  const install = async () => {
    if (!prompt) return;
    clear();
    setFailed(false);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      setFailed(true);
    }
  };

  return (
    <details className="group border-y border-[var(--color-border)]">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 font-medium [&::-webkit-details-marker]:hidden">
        <Smartphone aria-hidden size={19} className="shrink-0 text-[var(--color-primary)]" />
        <span className="flex-1">{standalone || installed ? "Installation and offline use" : "Add to home screen"}</span>
        <ChevronDown aria-hidden size={18} className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-5 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
        {standalone || installed ? (
          <p role="status">Walk Instead is installed.</p>
        ) : (
          <>
            <p>Put Walk Instead beside an app you often open without thinking.</p>
            {prompt && <SecondaryButton onClick={install}>Install Walk Instead</SecondaryButton>}
            {failed && <p role="status">Try your browser menu instead.</p>}
            <p><strong>iPhone or iPad</strong> · In Safari, tap Share, then Add to Home Screen.</p>
            <p><strong>Android</strong> · In Chrome’s menu, choose Add to Home screen or Install app.</p>
            <p>On a computer, use your browser’s install menu or bookmark the home page.</p>
          </>
        )}
        <p>
          <strong>Offline</strong> · {offline ? "The main screens are ready for offline use in this browser."
            : "Open the app online first. Wait for offline setup to finish. Some browsers may block it."}
        </p>
      </div>
    </details>
  );
}
