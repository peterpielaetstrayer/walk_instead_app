"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, LifeBuoy, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { HydrationGate } from "@/components/HydrationGate";
import { SectionNav } from "@/components/SectionNav";
import { InstallPrompt } from "@/components/InstallPrompt";
import { PrimaryButton, SecondaryButton } from "@/components/Buttons";
import { ConfirmationDialog } from "@/components/Dialog";
import { Screen } from "@/components/ui";
import { DURATION_PRESETS_SECONDS, INTENTION_PRESETS, type IntentionPreset } from "@/lib/types";
import { useWalkStore } from "@/lib/walk-store";

const field =
  "mt-2 min-h-12 w-full rounded-[var(--radius-md)] border border-[var(--color-control-border)] bg-[var(--color-surface)] p-3 text-base text-[var(--color-text)]";
const paragraph = "text-[15px] leading-relaxed text-[var(--color-text-secondary)]";

export default function SettingsPage() {
  return (
    <HydrationGate>
      <SectionNav page="settings" />
      <SettingsContent />
    </HydrationGate>
  );
}

function SettingsContent() {
  const router = useRouter();
  const { data, updateSettings, exportJson, deleteAllData } = useWalkStore();
  const { defaultDurationSeconds, implementationIntention: intention } = data.settings;
  const [editing, setEditing] = useState(false);
  const [preset, setPreset] = useState<IntentionPreset | "">("");
  const [customText, setCustomText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmExport, setConfirmExport] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const moment = intention?.preset === "other" ? intention.customText : intention?.preset || intention?.customText;

  const openEditor = () => {
    setPreset(intention?.preset || (intention?.customText ? "other" : ""));
    setCustomText(intention?.customText ?? "");
    setEditing(true);
  };

  const closeEditor = () => {
    setEditing(false);
    setCustomText("");
    setPreset("");
  };

  const saveIntention = () => {
    updateSettings({
      implementationIntention: preset
        ? { preset, customText: preset === "other" ? customText.trim() : undefined }
        : undefined,
    });
    closeEditor();
  };

  const handleExport = () => {
    setConfirmExport(false);
    try {
      const blob = new Blob([exportJson()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "walk-instead-export.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setExportMessage("Check your downloads for walk-instead-export.json. Store the file somewhere private.");
    } catch {
      setExportMessage("Export unavailable. Check your browser’s download settings and try again.");
    }
  };

  return (
    <>
      <Screen className="pt-5">
        <h1 className="editorial-heading step-heading">Settings</h1>
        <fieldset className="mt-8 min-w-0">
          <legend className="font-semibold">Default pause length</legend>
          <p className={`mt-1 ${paragraph}`}>
            Applies to your next session. You can finish at any time.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 min-[340px]:grid-cols-4">
            {DURATION_PRESETS_SECONDS.map((seconds) => (
              <label key={seconds} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="default-walk-duration"
                  value={seconds}
                  checked={defaultDurationSeconds === seconds}
                  onChange={() => updateSettings({ defaultDurationSeconds: seconds })}
                />
                <span className="flex min-h-12 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-control-border)] px-1 py-2 text-center text-[15px] font-medium tabular-nums transition-colors peer-checked:border-[var(--color-primary)] peer-checked:bg-[var(--color-primary)] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-primary)]">
                  {seconds / 60} min
                </span>
              </label>
            ))}
          </div>
          {!DURATION_PRESETS_SECONDS.includes(defaultDurationSeconds) && (
            <p className={`mt-2 ${paragraph}`}>
              Your current setting is {Math.round(defaultDurationSeconds / 60)} minutes.
            </p>
          )}
        </fieldset>

        <section className="my-7 rounded-[var(--radius-lg)] bg-[var(--color-primary-subtle)] px-5 pt-5 pb-2">
          <h2 className="step-kicker">
            {moment ? "My intention" : "An example intention"}
          </h2>
          <p className="editorial-heading mt-3 text-[1.3rem] leading-snug [overflow-wrap:anywhere]">
            When I notice myself {moment || "stuck scrolling"}, I’ll pause before deciding what to do next.
          </p>
          <button
            type="button"
            onClick={openEditor}
            className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline"
          >
            <Pencil aria-hidden size={15} /> {moment ? "Edit intention" : "Set my intention"}
          </button>
        </section>

        <InstallPrompt />

        <section id="privacy" className="scroll-mt-4 py-6">
          <h2 className="flex items-center gap-3 font-semibold">
            <ShieldCheck aria-hidden size={19} className="shrink-0 text-[var(--color-primary)]" />
            Data and privacy
          </h2>
          <p className={`mt-3 ${paragraph}`}>
            Walk Instead saves your sessions, notes and settings in this browser on this device.
            Anyone using this browser can read them. There’s no account or cloud sync.
          </p>
          <p className={`mt-3 ${paragraph}`}>
            The app has no usage analytics. When you’re online, the hosting provider may log
            your IP address and page requests. Older bookmarks may send a session ID.
            Your browser history can include session links.
          </p>
          <p className={`mt-3 ${paragraph}`}>
            Clearing site data or removing the app can erase your history.
            You can download a copy for your records, but the app can’t restore it.
          </p>
          <div className="mt-5">
            <SecondaryButton aria-haspopup="dialog" onClick={() => {
              setExportMessage("");
              setConfirmExport(true);
            }}>
              <Download aria-hidden size={17} /> Export data as JSON
            </SecondaryButton>
            <p className={`mt-2 ${paragraph}`} role="status">{exportMessage}</p>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg text-[15px] font-medium text-[#8a4032] underline-offset-4 hover:underline"
            >
              <Trash2 aria-hidden size={16} /> Delete all data
            </button>
          </div>
        </section>

        <details className="group border-y border-[var(--color-border)]">
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 font-medium [&::-webkit-details-marker]:hidden">
            <LifeBuoy aria-hidden size={19} className="shrink-0 text-[var(--color-primary)]" />
            <span className="flex-1">Safety and beta feedback</span>
            <ChevronDown aria-hidden size={18} className="shrink-0 group-open:rotate-180" />
          </summary>
          <div className={`space-y-3 pb-5 ${paragraph}`}>
            <p>
              Walk only when it’s safe. Stop somewhere safe before using your phone.
              Never use it while driving. To stay where you are, choose Pause in place.
            </p>
            <p>
              Walk Instead cannot provide medical care or crisis support.
              Seek urgent medical help for dangerous withdrawal symptoms or immediate danger.
            </p>
            <p>
              <strong>Testing the beta?</strong> Reply to the person who invited you.
              Share your device, browser and what got in the way. Leave out private
              details, notes and exports.
            </p>
          </div>
        </details>

        <a
          href="/third-party-notices.txt"
          className="mt-2 inline-flex min-h-12 items-center self-start rounded-md text-[15px] font-medium text-[var(--color-primary)] underline underline-offset-4"
        >
          Third-party licenses
        </a>
      </Screen>

      <ConfirmationDialog
        open={editing}
        title={moment ? "Edit intention" : "Set my intention"}
        onClose={closeEditor}
        actions={
          <>
            <PrimaryButton
              onClick={saveIntention}
              disabled={(!moment && !preset) || (preset === "other" && !customText.trim())}
            >
              {moment && !preset ? "Clear intention" : "Save"}
            </PrimaryButton>
            <SecondaryButton onClick={closeEditor}>Cancel</SecondaryButton>
          </>
        }
      >
        <label className="block">
          When I notice myself…
          <select
            className={field}
            value={preset}
            onChange={(event) => setPreset(event.target.value as IntentionPreset | "")}
          >
            <option value="">{moment ? "No intention" : "Choose a moment"}</option>
            {INTENTION_PRESETS.map((option) => (
              <option key={option} value={option}>{option === "other" ? "Use my own words" : option}</option>
            ))}
          </select>
        </label>
        {preset === "other" && (
          <label className="mt-3 block">
            In your own words
            <input
              type="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={customText}
              onChange={(event) => setCustomText(event.target.value)}
              className={field}
              placeholder="reaching for my phone"
              maxLength={80}
            />
          </label>
        )}
        <p className="mt-3">I’ll pause before deciding what to do next.</p>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={confirmExport}
        title="Download your private data?"
        onClose={() => setConfirmExport(false)}
        actions={
          <>
            <SecondaryButton onClick={() => setConfirmExport(false)}>Cancel</SecondaryButton>
            <PrimaryButton onClick={handleExport}>Download JSON file</PrimaryButton>
          </>
        }
      >
        Anyone with the file can read your sessions, notes and settings in plain text.
        Save it somewhere private. Deleting data in the app leaves downloaded copies intact.
        Walk Instead can’t restore data from this file.
      </ConfirmationDialog>

      <ConfirmationDialog
        open={confirmDelete}
        title="Delete all data?"
        onClose={() => setConfirmDelete(false)}
        actions={
          <>
            <SecondaryButton onClick={() => setConfirmDelete(false)}>Keep my data</SecondaryButton>
            <PrimaryButton onClick={() => {
              setConfirmDelete(false);
              if (deleteAllData()) router.replace("/");
            }}>
              Delete everything
            </PrimaryButton>
          </>
        }
      >
        This erases your sessions, notes and settings from this browser. Downloaded
        copies remain. You can’t undo this.
      </ConfirmationDialog>
    </>
  );
}
