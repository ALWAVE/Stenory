import type { Command, Data, Fault, Meeting, Mode } from "./mock";

export class ApiError extends Error {
  constructor(readonly code: Fault) {
    super(code);
  }
}

let refreshing: Promise<void> | undefined;
export function auth<T = void>(
  action: "register" | "login" | "logout" | "refresh",
  data?: object,
) {
  return request<T>("auth/" + action, "POST", data, false);
}
let profile = "";
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  renew = true,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: {
      "X-Stenory": "1",
      ...(profile && !path.startsWith("auth/") ? { "X-Profile": profile } : {}),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401 && renew) {
    try {
      refreshing ??= auth("refresh").finally(() => {
        refreshing = undefined;
      });
      await refreshing;
    } catch (e) {
      if (e instanceof ApiError && e.code === "signedOut")
        window.dispatchEvent(new Event("signedOut"));
      throw e;
    }
    return request<T>(path, method, body, false);
  }
  if (response.status === 401 && !path.startsWith("auth/"))
    window.dispatchEvent(new Event("signedOut"));
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new ApiError(
      data?.error ??
        (response.status === 429 ? "providerLimit" : "unavailable"),
    );
  return data;
}
export const workspace = async () => {
  const result = await request<Data>("workspace");
  profile = result.session;
  return result;
};
export const startAnalysis = (m: Meeting, en: boolean, customTitle?: string) =>
  request<Meeting>("meetings/" + m.id + "/retry", "POST", {
    transcript: m.transcript,
    mode: m.mode,
    title: customTitle,
    language: en ? "en" : "ru",
  });
export async function persist(c: Command, data: Data) {
  switch (c.type) {
    case "recording":
      return request<Meeting>("meetings", "POST", c.meeting);
    case "remove":
      return request("meetings/" + c.id, "DELETE");
    case "meeting":
      return request("meetings/" + c.id, "PATCH", c.patch);
    case "confirm":
      return request("meetings/" + c.id + "/tasks/confirm", "POST");
    case "save":
      return data.tasks.some((x) => x.id === c.task.id)
        ? request("tasks/" + c.task.id, "PATCH", c.task)
        : request("meetings/" + c.task.meetingId + "/tasks", "POST", c.task);
    case "deleteTask":
      return request("tasks/" + c.id, "DELETE");
    default:
      throw new ApiError("invalid");
  }
}

export const saveName = (name: string) =>
  request<{ displayName: string }>("profile", "PATCH", { name });

export type Trial = {
  status: "Available" | "Analyzing" | "Blocked" | "Failed" | "Used";
  credits: number;
  lastId?: string;
  error?: string;
  results: {
    meetingId: string;
    started: string;
    mode: Mode;
    transcript: string;
    report: Pick<
      Meeting,
      | "title"
      | "summary"
      | "keyDecisions"
      | "openQuestions"
      | "tags"
      | "speakers"
    > & {
      tasks: Pick<
        Data["tasks"][number],
        "title" | "assignee" | "dueDate" | "deadlineText"
      >[];
    };
  }[];
};
export const guestSession = () =>
  request<Trial>("auth/demo", "POST", undefined, false);
export const guestAnalysis = (
  transcript: string,
  en: boolean,
  mode: Mode,
  previous?: string,
) =>
  request<Trial>(
    "auth/demo/analyze",
    "POST",
    { transcript, language: en ? "en" : "ru", mode, previous },
    false,
  );
