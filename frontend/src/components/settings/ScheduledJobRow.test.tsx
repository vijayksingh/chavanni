import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ScheduledJobRow } from "./ScheduledJobRow";

type Job = React.ComponentProps<typeof ScheduledJobRow>["job"];

const JOB = {
  job_name: "sync-nav",
  label: "Daily NAVs",
  description: "Mutual fund NAVs",
  cron: "0 20 * * 1-6",
  enabled: true,
  next_run_at: "2020-01-04T14:30:00+00:00",
  last_status: "ok",
  last_started_at: "2020-01-03T14:30:00+00:00",
} as Job;

const onSave = vi.fn();

function Row({ job }: { job: Job }) {
  const [draft, setDraft] = useState(job.cron);
  return (
    <table>
      <tbody>
        <ScheduledJobRow
          job={job}
          draft={draft}
          onDraft={setDraft}
          busy={false}
          cantRun={false}
          onToggle={() => {}}
          onSave={() => onSave(draft)}
          onRun={() => {}}
        />
      </tbody>
    </table>
  );
}

const cronBox = () => screen.queryByLabelText("Cron expression for Daily NAVs") as HTMLInputElement | null;

describe("ScheduledJobRow", () => {
  it("says the schedule in words, and says nothing about a run that went well", () => {
    render(<Row job={JOB} />);
    expect(screen.getByRole("combobox").textContent).toContain("Mon–Sat 20:00");
    expect(cronBox()).toBeNull();
    expect(screen.getByRole("row").textContent).not.toMatch(/\bok\b/i);
  });

  it("shows cron for a schedule it has no words for, and saves what is typed", () => {
    render(<Row job={{ ...JOB, cron: "*/10 9-15 * * 1-5" }} />);
    expect(cronBox()!.value).toBe("*/10 9-15 * * 1-5");
    expect(screen.queryByRole("button", { name: /Save/ })).toBeNull();
    fireEvent.change(cronBox()!, { target: { value: "0 9 1 * 1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule for Daily NAVs" }));
    expect(onSave).toHaveBeenCalledWith("0 9 1 * 1");
  });

  it("keeps the cron box open while what is typed can be said in words", () => {
    render(<Row job={{ ...JOB, cron: "*/10 9-15 * * 1-5" }} />);
    fireEvent.change(cronBox()!, { target: { value: "0 9 * * 1" } });
    expect(cronBox()!.value).toBe("0 9 * * 1");
  });

  it("says that a run failed, and why", () => {
    render(<Row job={{ ...JOB, last_status: "failed", last_error: "Server refused" }} />);
    expect(screen.getByText(/^Failed 3 Jan 2020 20:00$/)).toBeTruthy();
    expect(screen.getByText("Server refused")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Daily NAVs again" }).textContent).toBe("Try again");
  });

  it("says Paused instead of a next run when the job is off", () => {
    render(<Row job={{ ...JOB, enabled: false }} />);
    expect(screen.getByText("Paused")).toBeTruthy();
  });
});
