"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UserProfileRepo, TelemetryRepo } from "@/lib/db";
import { UserInterestProfile } from "@/lib/recommendation/UserInterestProfile";
import { getStateExportService } from "@/lib/services/StateExportService";
import {
  DEFAULT_APPEARANCE,
  FONT_FAMILIES,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
  READING_WIDTHS,
  THEMES,
  applyAppearance,
  loadAppearance,
  saveAppearance,
} from "@/lib/settings/appearance";
import type {
  AppearanceSettings,
  FontFamilyId,
  ReadingWidthId,
  ThemeId,
} from "@/lib/settings/appearance";
import type { TopicSummary } from "@/lib/recommendation/UserInterestProfile";

interface SettingsPanelProps {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [diversityRatio, setDiversityRatio] = useState(0.2);
  const [telemetryEnabled, setTelemetryEnabled] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => loadAppearance());

  function updateAppearance(patch: Partial<AppearanceSettings>) {
    const next = { ...appearance, ...patch };
    setAppearance(next);
    saveAppearance(next);
    applyAppearance(next);
  }

  const profileRepo = new UserProfileRepo();
  const telemetryRepo = new TelemetryRepo();
  const interestProfile = new UserInterestProfile();
  const exportService = getStateExportService();

  async function load() {
    const profile = await profileRepo.getOrCreate();
    setDiversityRatio(profile.diversityRatio);
    setTelemetryEnabled(profile.telemetryEnabled);
    const t = await interestProfile.getTopics();
    setTopics(t);
  }

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveDiversity(value: number) {
    setDiversityRatio(value);
    await profileRepo.update({ diversityRatio: value });
  }

  async function toggleTelemetry() {
    const next = !telemetryEnabled;
    setTelemetryEnabled(next);
    await profileRepo.update({ telemetryEnabled: next });
  }

  async function resetPreferences() {
    if (!confirm("Reset all learned preferences? This cannot be undone.")) return;
    setIsResetting(true);
    await profileRepo.reset();
    await telemetryRepo.clear();
    setTopics([]);
    setIsResetting(false);
    setStatusMsg("PREFERENCES RESET");
    setTimeout(() => setStatusMsg(null), 2000);
  }

  async function deleteTopic(key: string) {
    await profileRepo.deleteTopic(key);
    await load();
  }

  async function handleExportOPML() {
    await exportService.exportOPML();
    setStatusMsg("OPML EXPORTED");
    setTimeout(() => setStatusMsg(null), 2000);
  }

  async function handleExportJSON() {
    await exportService.exportJSON();
    setStatusMsg("STATE EXPORTED");
    setTimeout(() => setStatusMsg(null), 2000);
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith(".opml") || file.name.endsWith(".xml")) {
      const result = await exportService.importOPML(file);
      setStatusMsg(`IMPORTED ${result.added} FEEDS (${result.skipped} skipped)`);
    } else if (file.name.endsWith(".json")) {
      const result = await exportService.importJSON(file);
      setStatusMsg(
        `IMPORTED ${result.feeds} FEEDS, ${result.collections} ITEMS${result.profileRestored ? ", PROFILE RESTORED" : ""}`
      );
    } else {
      setStatusMsg("UNSUPPORTED FILE TYPE");
    }

    setTimeout(() => setStatusMsg(null), 3000);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div
      className="absolute inset-0 z-50 flex items-start justify-center overflow-y-auto py-8 px-4"
      style={{
        backgroundColor: "color-mix(in srgb, var(--color-bg) 95%, transparent)",
      }}
    >
      <div
        className="w-full max-w-lg border"
        style={{ borderColor: "var(--color-border)" }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: "var(--color-border)" }}
        >
          <span
            className="text-sm font-bold tracking-widest glow"
            style={{ color: "var(--color-primary)" }}
          >
            SETTINGS
          </span>
          <button
            onClick={onClose}
            className="text-xs tracking-wider"
            style={{ color: "var(--color-dim)" }}
          >
            ESC CLOSE
          </button>
        </div>

        <div className="p-4 flex flex-col gap-6">
          {/* Status message */}
          {statusMsg && (
            <div
              className="text-xs tracking-wider px-3 py-2 border"
              style={{
                borderColor: "var(--color-primary)",
                color: "var(--color-primary)",
              }}
            >
              {statusMsg}
            </div>
          )}

          {/* Appearance */}
          <section>
            <h2
              className="text-xs tracking-widest mb-4"
              style={{ color: "var(--color-dim)" }}
            >
              APPEARANCE
            </h2>
            <div className="flex flex-col gap-4">
              <SettingRow label="COLOR">
                {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                  <OptionButton
                    key={id}
                    active={appearance.theme === id}
                    onClick={() => updateAppearance({ theme: id })}
                  >
                    {THEMES[id].label}
                  </OptionButton>
                ))}
              </SettingRow>

              <SettingRow label="FONT">
                {(Object.keys(FONT_FAMILIES) as FontFamilyId[]).map((id) => (
                  <OptionButton
                    key={id}
                    active={appearance.fontFamily === id}
                    onClick={() => updateAppearance({ fontFamily: id })}
                  >
                    {FONT_FAMILIES[id].label}
                  </OptionButton>
                ))}
              </SettingRow>

              <SettingRow label="TEXT SIZE">
                <Stepper
                  display={`${appearance.fontSize}PX`}
                  onDecrease={() =>
                    updateAppearance({
                      fontSize: Math.max(
                        FONT_SIZE_RANGE.min,
                        appearance.fontSize - FONT_SIZE_RANGE.step
                      ),
                    })
                  }
                  onIncrease={() =>
                    updateAppearance({
                      fontSize: Math.min(
                        FONT_SIZE_RANGE.max,
                        appearance.fontSize + FONT_SIZE_RANGE.step
                      ),
                    })
                  }
                  decreaseDisabled={appearance.fontSize <= FONT_SIZE_RANGE.min}
                  increaseDisabled={appearance.fontSize >= FONT_SIZE_RANGE.max}
                />
              </SettingRow>

              <SettingRow label="LINE SPACING">
                <Stepper
                  display={appearance.lineHeight.toFixed(1)}
                  onDecrease={() =>
                    updateAppearance({
                      lineHeight: Number(
                        Math.max(
                          LINE_HEIGHT_RANGE.min,
                          appearance.lineHeight - LINE_HEIGHT_RANGE.step
                        ).toFixed(1)
                      ),
                    })
                  }
                  onIncrease={() =>
                    updateAppearance({
                      lineHeight: Number(
                        Math.min(
                          LINE_HEIGHT_RANGE.max,
                          appearance.lineHeight + LINE_HEIGHT_RANGE.step
                        ).toFixed(1)
                      ),
                    })
                  }
                  decreaseDisabled={appearance.lineHeight <= LINE_HEIGHT_RANGE.min}
                  increaseDisabled={appearance.lineHeight >= LINE_HEIGHT_RANGE.max}
                />
              </SettingRow>

              <SettingRow label="READING WIDTH">
                {(Object.keys(READING_WIDTHS) as ReadingWidthId[]).map((id) => (
                  <OptionButton
                    key={id}
                    active={appearance.readingWidth === id}
                    onClick={() => updateAppearance({ readingWidth: id })}
                  >
                    {READING_WIDTHS[id].label}
                  </OptionButton>
                ))}
              </SettingRow>

              <SettingRow label="SCANLINES">
                <OptionButton
                  active={appearance.scanlines}
                  onClick={() => updateAppearance({ scanlines: true })}
                >
                  ON
                </OptionButton>
                <OptionButton
                  active={!appearance.scanlines}
                  onClick={() => updateAppearance({ scanlines: false })}
                >
                  OFF
                </OptionButton>
              </SettingRow>

              <SettingRow label="TEXT GLOW">
                <OptionButton
                  active={appearance.glow}
                  onClick={() => updateAppearance({ glow: true })}
                >
                  ON
                </OptionButton>
                <OptionButton
                  active={!appearance.glow}
                  onClick={() => updateAppearance({ glow: false })}
                >
                  OFF
                </OptionButton>
              </SettingRow>

              <div>
                <button
                  onClick={() => updateAppearance({ ...DEFAULT_APPEARANCE })}
                  className="text-xs tracking-wider border px-4 py-2"
                  style={{
                    borderColor: "var(--color-border)",
                    color: "var(--color-dim)",
                  }}
                >
                  RESET APPEARANCE
                </button>
              </div>
            </div>
          </section>

          {/* Diversity ratio */}
          <section>
            <h2
              className="text-xs tracking-widest mb-3"
              style={{ color: "var(--color-dim)" }}
            >
              CURATION MIX
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs" style={{ color: "var(--color-dim)" }}>
                PERSONALIZED
              </span>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.05}
                value={diversityRatio}
                onChange={(e) => saveDiversity(Number(e.target.value))}
                className="flex-1"
                style={{ accentColor: "var(--color-primary)" }}
                aria-label="Exploration ratio"
              />
              <span className="text-xs" style={{ color: "var(--color-dim)" }}>
                EXPLORE
              </span>
            </div>
            <div
              className="text-xs mt-1 text-center"
              style={{ color: "var(--color-dim)" }}
            >
              {Math.round((1 - diversityRatio) * 100)}% personalized ·{" "}
              {Math.round(diversityRatio * 100)}% exploratory
            </div>
          </section>

          {/* Telemetry toggle */}
          <section>
            <h2
              className="text-xs tracking-widest mb-3"
              style={{ color: "var(--color-dim)" }}
            >
              BEHAVIORAL TELEMETRY
            </h2>
            <button
              onClick={toggleTelemetry}
              className="flex items-center gap-3 text-sm"
            >
              <span
                className="text-sm px-1 border"
                style={{
                  borderColor: telemetryEnabled
                    ? "var(--color-primary)"
                    : "var(--color-border)",
                  color: telemetryEnabled
                    ? "var(--color-primary)"
                    : "var(--color-dim)",
                }}
              >
                {telemetryEnabled ? "[ON]" : "[OFF]"}
              </span>
              <span style={{ color: "var(--color-dim)" }} className="text-xs">
                {telemetryEnabled
                  ? "Reading behavior is tracked to improve recommendations"
                  : "Reading behavior is NOT tracked"}
              </span>
            </button>
          </section>

          {/* Inferred interests */}
          <section>
            <h2
              className="text-xs tracking-widest mb-3"
              style={{ color: "var(--color-dim)" }}
            >
              INFERRED INTERESTS
            </h2>
            {topics.length === 0 ? (
              <span className="text-xs" style={{ color: "var(--color-border)" }}>
                No interests learned yet. Read some articles to calibrate.
              </span>
            ) : (
              <div className="flex flex-col gap-2">
                {topics.map((t) => (
                  <div key={t.key} className="flex items-center gap-3">
                    <div
                      className="h-1.5 rounded-none"
                      style={{
                        width: `${Math.min(100, (t.weight / 10) * 100)}%`,
                        maxWidth: "160px",
                        minWidth: "20px",
                        backgroundColor: "var(--color-primary)",
                      }}
                    />
                    <span
                      className="text-xs flex-1"
                      style={{ color: "var(--color-dim)" }}
                    >
                      {t.label.toUpperCase()}
                    </span>
                    <span
                      className="text-xs"
                      style={{ color: "var(--color-border)" }}
                    >
                      {t.weight.toFixed(1)}
                    </span>
                    <button
                      onClick={() => deleteTopic(t.key)}
                      className="text-xs"
                      style={{ color: "var(--color-dim)" }}
                      aria-label={`Remove ${t.label} interest`}
                    >
                      [×]
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={resetPreferences}
              disabled={isResetting}
              className="mt-4 text-xs tracking-wider border px-3 py-1"
              style={{
                borderColor: "#ff4444",
                color: "#ff4444",
                opacity: isResetting ? 0.5 : 1,
              }}
            >
              {isResetting ? "RESETTING..." : "RESET ALL PREFERENCES"}
            </button>
          </section>

          {/* Export / Import */}
          <section>
            <h2
              className="text-xs tracking-widest mb-3"
              style={{ color: "var(--color-dim)" }}
            >
              DATA PORTABILITY
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleExportOPML}
                className="text-xs border px-3 py-1 tracking-wider"
                style={{
                  borderColor: "var(--color-border)",
                  color: "var(--color-dim)",
                }}
              >
                EXPORT OPML
              </button>
              <button
                onClick={handleExportJSON}
                className="text-xs border px-3 py-1 tracking-wider"
                style={{
                  borderColor: "var(--color-border)",
                  color: "var(--color-dim)",
                }}
              >
                EXPORT JSON
              </button>
              <label
                className="text-xs border px-3 py-1 tracking-wider cursor-pointer"
                style={{
                  borderColor: "var(--color-border)",
                  color: "var(--color-dim)",
                }}
              >
                IMPORT FILE
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".opml,.xml,.json"
                  onChange={handleImport}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-xs mt-2" style={{ color: "var(--color-border)" }}>
              OPML imports subscriptions. JSON imports full state (feeds,
              collections, profile). Newer data wins on conflict.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

// ── Small building blocks for the Appearance section ──────────

function SettingRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <span
        className="text-xs tracking-wider"
        style={{ color: "var(--color-dim)" }}
      >
        {label}
      </span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

function OptionButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="text-xs tracking-wider border px-3 py-1.5"
      style={{
        borderColor: active ? "var(--color-primary)" : "var(--color-border)",
        backgroundColor: active ? "var(--color-bg-selected)" : "transparent",
        color: active ? "var(--color-primary)" : "var(--color-dim)",
      }}
    >
      {children}
    </button>
  );
}

function Stepper({
  display,
  onDecrease,
  onIncrease,
  decreaseDisabled,
  increaseDisabled,
}: {
  display: string;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseDisabled: boolean;
  increaseDisabled: boolean;
}) {
  const buttonStyle = (disabled: boolean) => ({
    borderColor: "var(--color-border)",
    color: disabled ? "var(--color-border)" : "var(--color-primary)",
    cursor: disabled ? "default" : "pointer",
  });

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={onDecrease}
        disabled={decreaseDisabled}
        className="text-xs border px-3 py-1.5"
        style={buttonStyle(decreaseDisabled)}
        aria-label="Decrease"
      >
        [ − ]
      </button>
      <span
        className="text-xs tracking-wider text-center"
        style={{ color: "var(--color-primary)", minWidth: "4ch" }}
      >
        {display}
      </span>
      <button
        onClick={onIncrease}
        disabled={increaseDisabled}
        className="text-xs border px-3 py-1.5"
        style={buttonStyle(increaseDisabled)}
        aria-label="Increase"
      >
        [ + ]
      </button>
    </div>
  );
}
