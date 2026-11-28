import { TelemetryRepo, UserProfileRepo } from "@/lib/db";
import type { TelemetryEvent } from "@/lib/db";
import { getSignalProcessor } from "@/lib/recommendation/SignalProcessor";

/**
 * Collects reading behavior telemetry and writes it to IndexedDB.
 * Respects the user's telemetryEnabled preference.
 */
export class TelemetryCollector {
  private telemetryRepo = new TelemetryRepo();
  private profileRepo = new UserProfileRepo();

  private async isEnabled(): Promise<boolean> {
    const profile = await this.profileRepo.get();
    return profile?.telemetryEnabled ?? true;
  }

  async record(articleId: string, event: TelemetryEvent): Promise<void> {
    if (!(await this.isEnabled())) return;
    await this.telemetryRepo.record(articleId, event);

    // Implicit signals feed the interest profile (only when telemetry is on)
    const processor = getSignalProcessor();
    if (event === "open") await processor.onOpen(articleId);
    else if (event === "read_50") await processor.onRead50(articleId);
    else if (event === "read_80") await processor.onRead80(articleId);
    else if (event === "quick_exit") await processor.onQuickExit(articleId);
  }
}

// Singleton
let _instance: TelemetryCollector | null = null;
export function getTelemetryCollector(): TelemetryCollector {
  if (!_instance) _instance = new TelemetryCollector();
  return _instance;
}
