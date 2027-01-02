import { expect, signInWithCreateSession, test } from "./fixtures";
import { addOverflowFailures, choose } from "./uiChecks";

test("Sync & Backups runs a chosen job, says a schedule in words, and fits a phone", async ({
  appServer,
  context,
  page,
}) => {
  await signInWithCreateSession(appServer, context);
  await page.goto(`${appServer.url}/#settings?tab=system`);

  const jobRuns: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() === "POST" && /^\/api\/jobs\/[^/]+\/run$/.test(pathname)) jobRuns.push(pathname);
  });
  const runJobNow = page.getByRole("button", { name: "Run a job now" });
  await runJobNow.click();
  await page.getByRole("menuitem", { name: "Daily database backup" }).click();
  await expect(page.getByText("Completed Daily database backup.")).toBeVisible();

  const backup = page.getByRole("row", { name: /Daily database backup/ });
  const schedule = backup.getByRole("combobox");
  await expect(backup.getByLabel(/^Cron expression/)).toHaveCount(0);
  await choose(schedule, "Custom (cron)");
  await backup.getByLabel(/^Cron expression/).fill("15 8 * * 1-6");
  await backup.getByRole("button", { name: /^Save schedule/ }).click();
  await expect(schedule).toContainText("Mon–Sat 08:15");

  const failures: string[] = [];
  for (const width of [360, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const look of ["passbook", "glaze", "lime", "quartz", "sodium"]) {
      await page.evaluate((id) => localStorage.setItem("chavanni_look", id), look);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-look", look);
      // The other four load their own styles a moment later.
      if (look !== "passbook") await expect(page.locator("html")).toHaveClass(new RegExp(look));
      await expect(schedule).toBeVisible();
      // A letter typed on the closed menu must not start the job it begins with.
      await runJobNow.focus();
      await expect(runJobNow).toBeFocused();
      await page.keyboard.press("d");
      await addOverflowFailures(page, `${look} at ${width}px`, failures);
    }
  }
  expect(failures, failures.join("\n")).toEqual([]);
  expect(jobRuns, "only the job picked from the menu ran").toEqual(["/api/jobs/backup/run"]);
});
