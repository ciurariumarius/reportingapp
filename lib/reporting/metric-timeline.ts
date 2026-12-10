import type { DailyConversion, ReportResponse } from "../types/report";

export type TimelineMetric = {
  id: string;
  label: string;
  group: "traffic" | "cost" | "conversions";
  source: "googleAds" | "meta" | "ga4" | "total";
  unit: "currency" | "number";
  total: number;
};

export type MetricTimeline = {
  rows: Array<Record<string, string | number | null>>;
  metrics: TimelineMetric[];
};

function finite(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function buildMetricTimeline(
  report: Pick<ReportResponse, "googleAds" | "meta" | "ga4">,
  locale: "ro" | "en" = "ro"
): MetricTimeline {
  const dates = new Map<string, Record<string, string | number | null>>();
  const metrics: TimelineMetric[] = [];

  function dateRow(date: unknown) {
    const key = String(date ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    let row = dates.get(key);
    if (!row) {
      row = { date: key };
      dates.set(key, row);
    }
    return row;
  }

  function addMetric(
    id: string,
    label: string,
    group: TimelineMetric["group"],
    source: TimelineMetric["source"],
    unit: TimelineMetric["unit"],
    values: Array<{ date: unknown; value: unknown }>
  ) {
    let total = 0;
    for (const { date, value } of values) {
      const row = dateRow(date);
      if (!row) continue;
      const numeric = finite(value);
      row[id] = round(finite(row[id]) + numeric);
      total += numeric;
    }
    if (values.length) metrics.push({ id, label, group, source, unit, total: round(total) });
  }

  const googleDaily = report.googleAds?.daily ?? [];
  const metaDaily = report.meta?.daily ?? [];
  const ga4Daily = report.ga4?.daily ?? [];
  const label = (ro: string, en: string) => locale === "en" ? en : ro;

  addMetric("ga4_sessions", label("Sesiuni GA4", "GA4 sessions"), "traffic", "ga4", "number",
    ga4Daily.map((row) => ({ date: row.date, value: row.sessions })));
  addMetric("ga4_users", label("Utilizatori GA4", "GA4 users"), "traffic", "ga4", "number",
    ga4Daily.map((row) => ({ date: row.date, value: row.users })));
  addMetric("google_clicks", label("Clickuri Google Ads", "Google Ads clicks"), "traffic", "googleAds", "number",
    googleDaily.map((row) => ({ date: row.date, value: row.clicks })));
  addMetric("meta_clicks", label("Clickuri outbound Meta", "Meta outbound clicks"), "traffic", "meta", "number",
    metaDaily.map((row) => ({ date: row.date, value: row.outbound_clicks ?? row.link_clicks })));
  addMetric("meta_lpv", label("Vizualizări pagină de destinație Meta", "Meta landing page views"), "traffic", "meta", "number",
    metaDaily.map((row) => ({ date: row.date, value: row.landing_page_views })));

  addMetric("total_cost", label("Cost total ads", "Total ads cost"), "cost", "total", "currency",
    [...googleDaily.map((row) => ({ date: row.date, value: row.cost })),
      ...metaDaily.map((row) => ({ date: row.date, value: row.spend }))]);
  addMetric("google_cost", label("Cost Google Ads", "Google Ads cost"), "cost", "googleAds", "currency",
    googleDaily.map((row) => ({ date: row.date, value: row.cost })));
  addMetric("meta_cost", label("Cost Meta", "Meta cost"), "cost", "meta", "currency",
    metaDaily.map((row) => ({ date: row.date, value: row.spend })));

  addMetric("google_conversions", label("Conversii Google Ads", "Google Ads conversions"), "conversions", "googleAds", "number",
    googleDaily.map((row) => ({ date: row.date, value: row.conversions })));
  addMetric("meta_conversions", label("Conversii Meta", "Meta conversions"), "conversions", "meta", "number",
    metaDaily.map((row) => ({ date: row.date, value: row.leads })));
  addMetric("ga4_conversions", "GA4 key events", "conversions", "ga4", "number",
    ga4Daily.map((row) => ({ date: row.date, value: row.key_events })));

  function addConversionTypes(source: "googleAds" | "meta" | "ga4", conversions: DailyConversion[] = []) {
    const grouped = new Map<string, DailyConversion[]>();
    for (const conversion of conversions) {
      const name = conversion.name.trim();
      if (!name || finite(conversion.value) <= 0) continue;
      const entries = grouped.get(name) ?? [];
      entries.push(conversion);
      grouped.set(name, entries);
    }
    [...grouped.entries()]
      .sort(([first], [second]) => first.localeCompare(second))
      .forEach(([name, values], index) => {
        addMetric(`${source}_type_${index}`, name, "conversions", source, "number", values);
      });
  }

  addConversionTypes("googleAds", report.googleAds?.dailyConversions);
  addConversionTypes("meta", report.meta?.dailyConversions);
  addConversionTypes("ga4", report.ga4?.dailyConversions);

  return { rows: [...dates.values()].sort((first, second) => String(first.date).localeCompare(String(second.date))), metrics };
}
