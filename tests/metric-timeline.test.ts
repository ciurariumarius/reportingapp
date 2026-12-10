import { describe, expect, it } from "vitest";
import { buildMetricTimeline } from "@/lib/reporting/metric-timeline";

describe("selectable metric timeline", () => {
  it("keeps cost and conversion types separate by source and day", () => {
    const timeline = buildMetricTimeline({
      googleAds: {
        kpis: {},
        daily: [{ date: "2026-08-02", cost: 10.5, clicks: 20, conversions: 2 }],
        dailyConversions: [
          { date: "2026-08-02", name: "Phone call", value: 1 },
          { date: "2026-08-02", name: "Form", value: 1 }
        ],
        campaigns: [], conversions: [], devices: [], locations: []
      },
      meta: {
        kpis: {},
        daily: [{ date: "2026-08-02", spend: 4.25, leads: 3, outbound_clicks: 15 }],
        dailyConversions: [{ date: "2026-08-02", name: "Form", value: 3 }],
        campaigns: [], actions: []
      },
      ga4: {
        kpis: {},
        daily: [{ date: "2026-08-01", sessions: 40, users: 32, key_events: 2 }],
        dailyConversions: [{ date: "2026-08-01", name: "generate_lead", value: 2 }],
        channels: [], events: [], landingPages: []
      }
    });

    expect(timeline.rows.map((row) => row.date)).toEqual(["2026-08-01", "2026-08-02"]);
    expect(timeline.rows[1]).toMatchObject({
      total_cost: 14.75,
      google_cost: 10.5,
      meta_cost: 4.25,
      google_conversions: 2,
      meta_conversions: 3
    });
    expect(timeline.rows[0].total_cost).toBeUndefined();
    const forms = timeline.metrics.filter((metric) => metric.label === "Form");
    expect(forms).toHaveLength(2);
    expect(forms.map((metric) => metric.source)).toEqual(["googleAds", "meta"]);
    expect(forms.map((metric) => metric.total)).toEqual([1, 3]);
    expect(timeline.metrics.find((metric) => metric.label === "generate_lead")?.source).toBe("ga4");
  });

  it("omits series for unavailable sources", () => {
    const timeline = buildMetricTimeline({
      ga4: {
        kpis: {}, daily: [{ date: "2026-08-01", sessions: 5, key_events: 1 }],
        channels: [], events: [], landingPages: []
      }
    });
    expect(timeline.metrics.some((metric) => metric.source === "googleAds" || metric.source === "meta")).toBe(false);
  });
});
