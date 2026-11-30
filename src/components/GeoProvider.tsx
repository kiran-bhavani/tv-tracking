"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";
import { useNotificationEngine } from "@/hooks/useNotificationEngine";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function GeoProvider({ children }: { children: React.ReactNode }) {
  const {
    isRegionOverridden,
    setRegionPreferences,
    language,
    countryCode,
    timezone,
    geoLastSyncedAt,
  } = useStore();
  useNotificationEngine();

  useEffect(() => {
    let active = true;

    async function initializeGeo() {
      const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";

      if (!isRegionOverridden) {
        // Cache region lookup for 7 days so page loads do not fire Server Action POSTs
        if (geoLastSyncedAt && Date.now() - geoLastSyncedAt < SEVEN_DAYS_MS) {
          if (timezone !== localTimezone) {
            setRegionPreferences(countryCode, language, localTimezone, false);
          }
          return;
        }

        try {
          const res = await fetch('/api/geo', { signal: AbortSignal.timeout(4000) });
          const data = res.ok ? await res.json() : { countryCode: "US" };
          if (active) {
            setRegionPreferences(data?.countryCode || "US", language || "en-US", localTimezone, false);
          }
        } catch {
          if (active) {
            setRegionPreferences("US", language || "en-US", localTimezone, false);
          }
        }
      } else if (timezone !== localTimezone) {
        setRegionPreferences(countryCode, language, localTimezone, true);
      }
    }

    initializeGeo();
    return () => {
      active = false;
    };
  }, [isRegionOverridden, setRegionPreferences, timezone, countryCode, language, geoLastSyncedAt]);

  return <>{children}</>;
}
