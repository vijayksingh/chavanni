import { describe, expect, it } from "vitest";
import { CRON_PRESETS, cronInWords } from "./cron";

describe("cronInWords", () => {
  it.each([
    ["30 3 * * *", "Daily 03:30"],
    ["0 19 * * 1-5", "Weekdays 19:00"],
    ["0 20 * * 1-6", "Mon–Sat 20:00"],
    ["0 5 * * 2-6", "Tue–Sat 05:00"],
    ["0 7 * * 0", "Sun 07:00"],
    ["0 6 15 * *", "Monthly, 15th 06:00"],
    ["0 6 1 * *", "Monthly, 1st 06:00"],
    ["0 6 22 * *", "Monthly, 22nd 06:00"],
    ["0 */6 * * *", "Every 6 hours"],
  ])("says %s as %s", (cron, words) => expect(cronInWords(cron)).toBe(words));

  it.each(["0 */5 * * *", "0 */24 * * *", "0 6 31 * *", "*/10 * * * *", "0 9 1 * 1", "0 9 * 4 *", "61 9 * * *", "0 25 * * *", "nonsense", ""])(
    "doesn't guess at %s",
    (cron) => expect(cronInWords(cron)).toBeNull()
  );

  it("offers each preset schedule under the time it runs", () => {
    expect(CRON_PRESETS.map((cron) => [cron, cronInWords(cron)])).toEqual([
      ["30 3 * * *", "Daily 03:30"],
      ["30 23 * * *", "Daily 23:30"],
      ["0 19 * * 1-5", "Weekdays 19:00"],
      ["45 23 * * 1-5", "Weekdays 23:45"],
      ["0 */6 * * *", "Every 6 hours"],
      ["0 4 * * 0", "Sun 04:00"],
      ["0 6 15 * *", "Monthly, 15th 06:00"],
    ]);
  });
});
