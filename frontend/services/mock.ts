export type Status = "todo" | "progress" | "done";
export type Task = {
  id: string;
  meetingId: string;
  title: string;
  assignee: string | null;
  deadlineText: string | null;
  dueDate: string | null;
  status: Status;
  confirmed: boolean;
};
export const modes = ["Fast", "Standart", "Hight", "Max"] as const;
export type Mode = (typeof modes)[number];
export const plans = [
  { name: "Free", price: 0, limit: 5, minutes: 30, duration: 15 },
  { name: "Pro", price: 599, limit: 150, minutes: 1200, duration: 120 },
  { name: "Business", price: 1490, limit: 500, minutes: 3600, duration: 180 },
] as const;
type Subscription = {
  plan: (typeof plans)[number]["name"];
  period: "month" | "year";
};
export type Meeting = {
  audioId?: string;
  mode?: Mode | "Local";
  id: string;
  title: string;
  createdAt: string;
  transcript: string;
  summary: string;
  status: "Draft" | "Analyzing" | "Ready" | "Failed";
  speakers: string[];
  keyDecisions: string[];
  openQuestions: string[];
  tags: string[];
  favorite: boolean;
  notes: string;
  error?: Fault;
};
export type Data = Partial<Subscription> & {
  guest?: "Available" | "Analyzing" | "Failed" | "Blocked" | "Used";
  guestError?:string;
  displayName?: string | null;
  monthUsed?: number;
  email?: string;
  callsLeft?: number;
  callLimit?: number;
  aiReady?: boolean;
  model?: string;
  limit?: number;
  tokens?: number | null;
  meetings: Meeting[];
  tasks: Task[];
  requests: string[];
  processed: number;
  session: string;
};
export type Fault =
  | "signedOut"
  | "registrationFailed"
  | "loginFailed"
  | "accountInput"
  | "unsafeText"
  | "dailyBudget"
  | "paidLength"
  | "notConfigured"
  | "providerLimit"
  | "credentials"
  | "missing"
  | "conflict"
  | "empty"
  | "long"
  | "limit"
  | "offline"
  | "interrupted"
  | "timeout"
  | "truncated"
  | "invalid"
  | "unavailable"
  | "storage";
export const limit = plans[0].limit,
  maxLength = 40000;
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function usage(d: Data) {
  const month = (
    d.aiReady === undefined ? day() : new Date().toISOString()
  ).slice(0, 7);
  return {
    requests: d.requests.length,
    month: d.monthUsed ?? d.requests.filter((x) => x.startsWith(month)).length,
    processed: d.processed,
    limit: d.limit ?? plans.find((x) => x.name === d.plan)?.limit ?? limit,
    tokens: d.tokens ?? null,
    cost: null,
  };
}
export const credits = { Fast: 1, Standart: 1, Hight: 1.5, Max: 2 } as const;
export function validate(
  text: string,
  d: Data,
  mode: Mode = "Standart",
): Fault | undefined {
  if (!text.trim()) return "empty";
  if (text.length > maxLength) return "long";
  if (usage(d).month + credits[mode] > usage(d).limit) return "limit";
}
export function task(
  meetingId: string,
  title = "",
  assignee: string | null = null,
  dueDate: string | null = null,
): Task {
  return {
    id: crypto.randomUUID(),
    meetingId,
    title,
    assignee,
    dueDate,
    deadlineText: null,
    status: "todo",
    confirmed: true,
  };
}
export function draft(
  transcript: string,
  id: string = crypto.randomUUID(),
): Meeting {
  return {
    id,
    title:
      transcript
        .trim()
        .split(/[.?!\n]/)[0]
        .slice(0, 75) || "Aether",
    transcript,
    createdAt: new Date().toISOString(),
    summary: "",
    status: "Analyzing",
    speakers: [],
    tags: [],
    keyDecisions: [],
    openQuestions: [],
    favorite: false,
    notes: "",
  };
}
export const example = `Планирование запуска
Анна: Обсудили первые отзывы клиентов и сроки запуска новой версии.
Решили: Открыть доступ для первых ста пользователей.
Задача: Илья — Подготовить инструкцию до пятницы
Задача: Обновить раздел помощи
Какие метрики будем отслеживать?`;
export function parse(m: Meeting) {
  const lines = m.transcript
    .trim()
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const summary: string[] = [],
    tasks: Task[] = [],
    speakers = new Set<string>(),
    keyDecisions: string[] = [],
    openQuestions: string[] = [];
  for (let line of lines) {
    const name = line.match(
      /^([А-ЯЁA-Z][а-яёa-z]+(?: [А-ЯЁA-Z][а-яёa-z]+)?):\s+/u,
    );
    if (
      name &&
      !/^(задача|поручение|решили|решение|task|decision|action|тема|topic|итог|вопрос)$/i.test(
        name[1],
      )
    ) {
      speakers.add(name[1]);
      line = line.slice(name[0].length);
    }
    if (line.endsWith("?")) {
      openQuestions.push(line);
      continue;
    }
    if (
      /^(решили|решение|договорились|decision|we agreed|agreed)[: ,]/i.test(
        line,
      )
    ) {
      keyDecisions.push(line.replace(/^[^:]+:\s*/, ""));
      continue;
    }
    const explicit = /^(задача|поручение|task|action item|action)\s*[:—-]\s*/i;
    const body = line.replace(explicit, "");
    const person = body.match(
      /^([А-ЯЁA-Z][а-яёa-z]+(?: [А-ЯЁA-Z][а-яёa-z]+)?)(?:\s*[:—–]\s*|\s+-\s+|\s+(?=подготовит|проверит|сделает|отправит|обновит|создаст|разработает|will ))/u,
    );
    if (
      explicit.test(line) ||
      person ||
      /^(надо |нужно |необходимо |подготовить |проверить |создать |сделать |обновить |разработать |отправить |todo:)/i.test(
        body,
      )
    ) {
      const title = body.slice(person?.[0].length || 0).trim();
      if (!title) continue;
      const t = task(m.id, title, person?.[1] || null);
      const date = title.match(/(?:^|\s)(\d{4}-\d\d-\d\d)\b/)?.[1];
      if (
        date &&
        Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().startsWith(date)
      )
        t.dueDate = date;
      else
        t.deadlineText =
          title.match(
            /(?:^|\s)((?:до |к |на |в |by |on )?(?:завтра|сегодня|пятниц[ыу]|понедельник[ау]?|вторник[ау]?|сред[ыу]|четверг[ау]?|следующей неделе|tomorrow|today|friday|monday|\d{1,2}(?:[./]\d{1,2}(?:[./]\d{2,4})?| (?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря))))[.!]?$/i,
          )?.[1] || null;
      if (t.deadlineText || t.dueDate) {
        const end = t.deadlineText || t.dueDate!;
        const prefix = title
          .slice(0, title.lastIndexOf(end))
          .replace(/\s+(до|к|by|on)\s*$/i, "")
          .trim();
        if (prefix) t.title = prefix;
      }
      tasks.push(t);
    } else summary.push(line);
  }
  const useful =
    lines.length > 1 && summary[0] === m.title ? summary.slice(1) : summary;
  return {
    meeting: {
      ...m,
      status: "Ready" as const,
      error: undefined,
      summary: (
        useful.join(" ") ||
        [...keyDecisions, ...tasks.map((x) => x.title)].join(" ") ||
        lines.join(" ")
      ).slice(
        0,
        { Local: 180, Fast: 180, Standart: 450, Hight: 900, Max: 1800 }[
          m.mode || "Standart"
        ],
      ),
      keyDecisions,
      speakers: [...speakers],
      openQuestions,
    },
    tasks,
  };
}
export function seed(): Data {
  const meetings: Meeting[] = [],
    tasks: Task[] = [];
  const rows = [
    [
      "Планирование спринта",
      "Определили приоритеты команды и распределили задачи на ближайшие две недели.",
      "Обновить бэклог спринта",
      "Анна",
      "Согласовать объём работ с командой",
    ],
    [
      "Дизайн-ревью мобильного приложения",
      "Обсудили навигацию и первые экраны онбординга.",
      "Подготовить макеты онбординга",
      "Михаил",
      "Собрать обратную связь",
    ],
    [
      "Синхронизация с командой маркетинга",
      "Уточнили сроки запуска кампании и согласовали материалы для лендинга.",
      "Согласовать текст лендинга",
      "Елена",
      "Проверить ссылки",
    ],
  ];
  rows.forEach(([title, summary, action, owner, extra], i) => {
    const time = new Date();
    time.setDate(time.getDate() - i);
    time.setHours(10 + i, 30, 0, 0);
    if (+time > Date.now()) time.setTime(Date.now() - 60000);
    const result = parse(
      draft(
        [
          title,
          owner + ": " + summary,
          "Решили: " + extra + ".",
          "Задача: " + owner + " — " + action + " до " + day(i),
        ].join("\n"),
      ),
    );
    meetings.push({
      ...result.meeting,
      createdAt: time.toISOString(),
      tags: [["Продукт", "Дизайн", "Маркетинг"][i]],
    });
    tasks.push({
      ...result.tasks[0],
      title: action,
      confirmed: true,
      status: i === 1 ? "progress" : "todo",
    });
  });
  return {
    meetings,
    tasks,
    requests: [],
    processed: 0,
    session: crypto.randomUUID().slice(0, 13),
  };
}
export type Command =
  | ({ type: "plan" } & Subscription)
  | {
      type: "meeting";
      id: string;
      patch: Partial<
        Pick<Meeting, "favorite" | "notes" | "title" | "transcript">
      >;
    }
  | { type: "remove" | "confirm" | "deleteTask"; id: string }
  | { type: "save"; task: Task }
  | { type: "recording"; meeting: Meeting }
  | { type: "start"; meeting: Meeting }
  | { type: "finish"; meeting: Meeting; tasks: Task[] };
export function update(d: Data, c: Command): Data {
  switch (c.type) {
    case "plan":
      return { ...d, plan: c.plan, period: c.period };
    case "meeting":
      return {
        ...d,
        meetings: d.meetings.map((m) =>
          m.id === c.id ? { ...m, ...c.patch } : m,
        ),
      };
    case "remove":
      return {
        ...d,
        meetings: d.meetings.filter((m) => m.id !== c.id),
        tasks: d.tasks.filter((t) => t.meetingId !== c.id),
      };
    case "confirm":
      return {
        ...d,
        tasks: d.tasks.map((t) =>
          t.meetingId === c.id ? { ...t, confirmed: true } : t,
        ),
      };
    case "deleteTask":
      return { ...d, tasks: d.tasks.filter((t) => t.id !== c.id) };
    case "save":
      return {
        ...d,
        tasks: d.tasks.some((t) => t.id === c.task.id)
          ? d.tasks.map((t) => (t.id === c.task.id ? c.task : t))
          : [...d.tasks, c.task],
      };
    case "recording":
      return {
        ...d,
        meetings: [
          c.meeting,
          ...d.meetings.filter((m) => m.id !== c.meeting.id),
        ],
      };
    case "start":
      return {
        ...d,
        meetings: [
          c.meeting,
          ...d.meetings.filter((m) => m.id !== c.meeting.id),
        ],
      };
    case "finish":
      return {
        ...d,
        requests:
          c.meeting.status === "Ready" ? [...d.requests, day()] : d.requests,
        processed: d.processed + Number(c.meeting.status === "Ready"),
        meetings: d.meetings.map((m) =>
          m.id === c.meeting.id ? c.meeting : m,
        ),
        tasks: [...d.tasks, ...c.tasks],
      };
  }
}
export async function analyze(
  m: Meeting,
): Promise<{ meeting: Meeting; tasks: Task[] }> {
  // Execute parsing in a separate browser task so the pending view can paint.
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => setTimeout(resolve, 0)),
  );
  const fault = !navigator.onLine
    ? "offline"
    : (["timeout", "invalid", "unavailable"] as const).find((k) =>
        m.transcript.startsWith("[" + k + "]"),
      );
  if (fault)
    return {
      meeting: { ...m, status: "Failed" as const, error: fault },
      tasks: [],
    };
  return parse(m);
}
