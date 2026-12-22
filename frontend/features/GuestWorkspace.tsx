import { useEffect, useRef, useState } from "react";
import {
  ApiError,
  guestSession,
  guestAnalysis,
  type Trial,
} from "../services/api";
import {
  draft,
  task,
  credits,
  type Mode,
  type Data,
  type Fault,
} from "../services/mock";
import "./guest.css";

function snapshot(trial: Trial, text: string, mode: Mode): Data {
  const meetings = trial.results.map(
    ({ meetingId, started, transcript, report, mode }) => {
      const { tasks, ...summary } = report;
      return {
        ...draft(transcript, meetingId),
        ...summary,
        createdAt: started,
        mode,
        status: "Ready" as const,
      };
    },
  );
  const processing =
    trial.status === "Analyzing" ? [{ ...draft(text, "guest"), mode }] : [];
  return {
    guest: trial.status,
    guestError: trial.error,
    session: "guest",
    limit: 2,
    monthUsed: 2 - trial.credits,
    processed: meetings.length,
    requests: [],
    meetings: [...processing, ...meetings],
    tasks: trial.results.flatMap(({ meetingId, report }) =>
      report.tasks.map((x) => ({ ...task(meetingId), ...x })),
    ),
    aiReady: true,
  };
}

export function useGuestWorkspace(
  signedOut: boolean,
  path: string,
  en: boolean,
  mode: Mode,
) {
  const active =
    signedOut &&
    (path === "/demo" ||
      (path !== "/" && sessionStorage.getItem("stonary.guest") === "1"));
  const [data, setData] = useState<Data>();
  const [text, change] = useState("");
  const [error, fail] = useState<Fault>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pending = useRef<string | null>(null);
  function setDraft(value: string) {
    change(value);
    fail(undefined);
    sessionStorage.setItem("stonary.guestDraft", value);
  }
  function enter(value: string, submit: boolean) {
    sessionStorage.setItem("stonary.guest", "1");
    setDraft(value || sessionStorage.getItem("stonary.guestDraft") || "");
    pending.current = submit ? value : null;
    setData(undefined);
    window.history.pushState(null, "", "/demo");
  }
  async function load(input?: string) {
    if (lock.current) return;
    if (input !== undefined && !input.trim()) {
      fail("empty");
      return;
    }
    if (input && input.length > 8000) {
      fail("paidLength");
      return;
    }
    if (
      input &&
      data?.guest === "Available" &&
      credits[mode] > 2 - (data.monthUsed ?? 0)
    ) {
      fail("limit");
      return;
    }
    lock.current = true;
    setBusy(true);
    fail(undefined);
    const source = input ?? sessionStorage.getItem("stonary.guestDraft") ?? "";
    change(source);
    let trial: Trial = { status: "Available", credits: 2, results: [] };
    if (input)
      setData(snapshot({ ...trial, status: "Analyzing" }, source, mode));
    try {
      trial = await guestSession();
      let awaitingResult = data?.guest === "Analyzing";
      if (input && trial.status === "Available") {
        if (credits[mode] > trial.credits) fail("limit");
        else {
          trial = await guestAnalysis(input, en, mode, trial.lastId);
          awaitingResult = true;
        }
      }
      const latest = trial.results[0];
      if (latest) sessionStorage.setItem("stonary.saveGuest", latest.meetingId);
      else sessionStorage.removeItem("stonary.saveGuest");
      if (
        awaitingResult &&
        latest &&
        latest.meetingId === trial.lastId &&
        latest.transcript === source &&
        location.pathname === "/demo"
      ) {
        setDraft("");
        window.history.pushState(null, "", "/meetings/" + latest.meetingId);
      }
      if (trial.status === "Available" && trial.error && input)
        fail("unavailable");
      setData(snapshot(trial, source, mode));
    } catch (e) {
      setData(snapshot(trial, source, mode));
      fail(e instanceof ApiError ? e.code : "offline");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!active) return;
    sessionStorage.setItem("stonary.guest", "1");
    if (busy || (data && data.guest !== "Analyzing")) return;
    const timer = setTimeout(
      () => {
        const input = pending.current;
        pending.current = null;
        void load(input ?? undefined);
      },
      data ? 2200 : 0,
    );
    return () => clearTimeout(timer);
  }, [active, data, busy]);
  useEffect(() => {
    if (error === "limit" && credits[mode] <= 2 - (data?.monthUsed ?? 0))
      fail(undefined);
  }, [mode, error, data]);
  return { active, data, enter, text, error, setDraft, busy, run: load };
}
