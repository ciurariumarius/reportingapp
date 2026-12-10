import { expect, test } from "@playwright/test";
import { buildMockReportResponse } from "@/lib/reporting/mock-data";

test("client report is public by slug", async ({ page }) => {
  const report = buildMockReportResponse(
    {
      name: "DigitalDot Demo",
      slug: "digitaldot-demo",
      timezone: "Europe/Bucharest",
      currency: "RON",
      locale: "ro",
      reportType: "lead",
      websiteUrl: "https://digitaldot.ro",
      logoUrl: null,
      ga4PropertyId: "properties/123456789",
      metaAdAccountId: "act_123456789",
      googleAdsSheetUrl: "https://docs.google.com/spreadsheets/d/demo-sheet-id/edit"
    },
    {
      startDate: "2026-08-01",
      endDate: "2026-08-07"
    }
  );

  await page.route("**/api/client/digitaldot-demo/report?**", async (route) => {
    await route.fulfill({ json: report });
  });

  await page.goto("/r/digitaldot-demo");
  await expect(page.getByText("DigitalDot Demo")).toBeVisible();
  const timeline = page.getByRole("heading", { name: "Evoluția conversiilor și a traficului" }).locator("..");
  await expect(timeline).toBeVisible();
  await timeline.getByRole("tab", { name: "Cost" }).click();
  await expect(timeline.getByRole("button", { name: /Cost Google Ads/ })).toBeVisible();
  await timeline.getByRole("button", { name: /Cost Google Ads/ }).click();
  await expect(timeline.getByRole("button", { name: /Cost Google Ads/ })).toHaveAttribute("aria-pressed", "true");
  await timeline.getByRole("tab", { name: "Conversii" }).click();
  await expect(timeline.getByRole("button", { name: /Lead form submit/ })).toBeVisible();
  await expect(page.getByText("Ce optimizăm mai departe")).toBeVisible();
  await expect(page.getByText("Detalii Google Ads")).toBeVisible();
  await expect(page.getByText("Status tehnic și sincronizare date")).toBeVisible();
  await expect(page.getByText("Campanii").first()).toBeHidden();
});
