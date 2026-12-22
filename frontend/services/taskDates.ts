import { day, type Task } from "./mock";

const weekdays = [
  ["воскресенье", "воскресенья", "sunday"],
  ["понедельник", "понедельника", "monday"],
  ["вторник", "вторника", "tuesday"],
  ["среду", "среды", "wednesday"],
  ["четверг", "четверга", "thursday"],
  ["пятницу", "пятницы", "friday"],
  ["субботу", "субботы", "saturday"],
];
// Only interpret standalone relative deadlines. Never rewrite the stored transcript.
export function taskDate(task: Task, createdAt?: string) {
  if (task.dueDate || !task.deadlineText || !createdAt) return task.dueDate;
  const base = new Date(createdAt);
  if (!Number.isFinite(+base)) return null;
  const name = task.deadlineText
    .trim()
    .toLowerCase()
    .replace(/^(до|на|к|в|by|on)\s+/, "")
    .replace(/[.!]$/, "");
  const weekday = weekdays.findIndex((names) => names.includes(name));
  const offset =
    weekday >= 0
      ? (weekday - base.getDay() + 7) % 7
      : ["сегодня", "today"].includes(name)
        ? 0
        : ["завтра", "tomorrow"].includes(name)
          ? 1
          : ["послезавтра", "day after tomorrow"].includes(name)
            ? 2
            : null;
  if (offset === null) return null;
  base.setDate(base.getDate() + offset);
  return new Date(+base - base.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function urgency(task: Task, date: string | null): "late" | "urgent" | "later" | "none" | "done" {
  if (task.status === "done") return "done";
  if (!date) return "none";
  if (date < day()) return "late";
  return date <= day(1) ? "urgent" : "later";
}
