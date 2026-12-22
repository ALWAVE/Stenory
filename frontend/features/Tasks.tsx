import { taskDate, urgency } from "../services/taskDates";
import { Select } from "../components/ui/Select";
import { RiseTitle } from "../components/ui/Corbel";
import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useApp, Dialog, Modal } from "./context";
import { day, Status, Task } from "../services/mock";
import SpringCheck from "../components/SpringCheck";
import Link from "next/link";
import {
  Pencil,
  Trash2,
  CalendarDays,
  SlidersHorizontal,
  RotateCcw,
  UserRound,
  Search,
} from "lucide-react";
const statuses = ["todo", "progress", "done"] as const;
function useLabels() {
  const { t } = useApp();
  return {
    todo: t("К выполнению", "To do"),
    progress: t("В работе", "In progress"),
    done: t("Готово", "Done"),
  };
}
export function Table({
  rows,
  source = false,
}: {
  rows: Task[];
  source?: boolean;
}) {
  const { d, commit, t, relative, open } = useApp(),
    labels = useLabels();
  return (
    <div className="tasks" role="list">
      {rows.map((x) => {
        const meeting = d.meetings.find((m) => m.id === x.meetingId);
        const date = taskDate(x, meeting?.createdAt);
        const edit = () => open({ type: "edit", task: x }),
          save = (status: Status) =>
            commit({ type: "save", task: { ...x, status } });
        return (
          <div
            className="task"
            key={x.id}
            role="listitem"
            data-status={x.status}
            data-urgency={urgency(x, date)}
          >
            <div className="taskTitle">
              <SpringCheck
                label={x.title}
                ariaLabel={x.title}
                checked={x.status === "done"}
                color="var(--fg)"
                fillColor="var(--accent)"
                checkColor="light-dark(#ffffff,#101011)"
                boxSize={23}
                boxRadius={7}
                doneOpacity={0.72}
                strike="none"
                onChange={(v) => save(v ? "done" : "todo")}
              />
              <div className="taskMeta">
                {source && (
                  <Link
                    className="block hint"
                    href={"/meetings/" + x.meetingId}
                  >
                    {meeting?.title}
                  </Link>
                )}
              </div>
            </div>
            <footer className="taskFoot">
              <button className="owner" onClick={edit}>
                {x.assignee ? (
                  <span
                    className="avatar"
                    data-tone={x.assignee.charCodeAt(0) % 3}
                  >
                    {x.assignee[0]}
                  </span>
                ) : (
                  <UserRound size={15} />
                )}
                <span>{x.assignee || t("Назначить", "Assign")}</span>
              </button>
              <button
                className="deadline"
                title={date || undefined}
                onClick={edit}
              >
                <CalendarDays size={15} />
                {date
                  ? relative(date)
                  : x.deadlineText || t("Без даты", "No date")}
              </button>
              <Select
                aria-label={t("Статус", "Status") + " · " + x.title}
                className={"status " + x.status}
                value={x.status}
                onChange={(e) => save(e.target.value as Status)}
              >
                {statuses.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </Select>
            </footer>
            <button
              className="icon"
              aria-label={t("Изменить", "Edit") + " · " + x.title}
              onClick={edit}
            >
              <Pencil size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
export function AllTasks() {
  const { d, t, en } = useApp(),
    labels = useLabels();
  const [status, set] = useState(""),
    [person, assign] = useState(""),
    [priority, rank] = useState(""),
    [order, sort] = useState("urgent");
  const router = useRouter(),
    query = useSearchParams().get("due") || "";
  const due =
    ["today", "late", "none", "future", "week"].includes(query) ||
    /^\d{4}-\d{2}-\d{2}$/.test(query)
      ? query
      : "";
  const filter = (date: string) =>
    router.replace(date ? "/tasks?due=" + date : "/tasks", { scroll: false });
  const names = [
    ...new Set(
      d.tasks.map((x) => x.assignee?.trim()).filter((v): v is string => !!v),
    ),
  ].sort((a, b) => a.localeCompare(b, en ? "en" : "ru"));
  const meetings = new Map(d.meetings.map((m) => [m.id, m.createdAt]));
  const all = d.tasks.map((task) => {
    const date = taskDate(task, meetings.get(task.meetingId));
    return { task, date, level: urgency(task, date) };
  });
  const dates = [
    ...new Set(all.map((x) => x.date).filter((v): v is string => !!v)),
  ].sort();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const count = [status, person, due, priority].filter(Boolean).length;
  const needle = search.trim().toLowerCase();
  const levels = { late: 0, urgent: 1, later: 2, none: 3, done: 4 };
  const rows = all
    .filter(
      ({ task: x, date, level }) =>
        x.title.toLowerCase().includes(needle) &&
        (!status || x.status === status) &&
        (!person ||
          (person === "-"
            ? !x.assignee?.trim()
            : x.assignee?.trim() === person.slice(1))) &&
        (!priority || level === priority) &&
        (!due ||
          date === due ||
          (due === "today" && date === day()) ||
          (due === "week" && date && date >= day() && date <= day(6)) ||
          (due === "future" && date && date > day()) ||
          (due === "late" && level === "late") ||
          (due === "none" && !date)),
    )
    .sort((a, b) => {
      const byDate = (a.date || "z").localeCompare(b.date || "z");
      if (order === "name")
        return (
          (a.task.assignee || "\uffff").localeCompare(
            b.task.assignee || "\uffff",
            en ? "en" : "ru",
          ) || byDate
        );
      if (order === "title")
        return a.task.title.localeCompare(b.task.title, en ? "en" : "ru");
      return (
        (order === "urgent" ? levels[a.level] - levels[b.level] : 0) || byDate
      );
    })
    .map((x) => x.task);
  const reset = () => {
    setSearch("");
    set("");
    assign("");
    rank("");
    sort("urgent");
    filter("");
  };
  return (
    <section className="taskPage">
      <div className="taskHeading">
        <RiseTitle text={t("Задачи", "Tasks")} />
        <span aria-live="polite">
          {rows.length} {t("из", "of")} {all.length}
        </span>
      </div>
      <div className="taskLayout">
        <div
          role="group"
          className="tools taskFilters"
          aria-label={t("Фильтры задач", "Task filters")}
        >
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              placeholder={t("Поиск по названию", "Search by title")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            className="btn"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal size={15} />
            {t("Фильтры", "Filters")}
            {count ? " · " + count : ""}
          </button>
          <Select
            aria-label={t("Сортировка", "Sort")}
            value={order}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="urgent">{t("По срочности", "By urgency")}</option>
            <option value="date">{t("По дате", "By date")}</option>
            <option value="name">{t("По исполнителю", "By assignee")}</option>
            <option value="title">{t("По названию", "By title")}</option>
          </Select>
          {(count > 0 || search || order !== "urgent") && (
            <button
              className="resetFilters"
              onClick={reset}
              aria-label={t("Сбросить фильтры", "Reset filters")}
            >
              <RotateCcw size={14} />
              {t("Сбросить", "Reset")}
            </button>
          )}
          {expanded && (
            <div className="taskOptions">
              <Select
                aria-label={t("Статус", "Status")}
                value={status}
                onChange={(e) => set(e.target.value)}
              >
                <option value="">{t("Все статусы", "All statuses")}</option>
                {statuses.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t("Исполнитель", "Assignee")}
                value={person}
                onChange={(e) => assign(e.target.value)}
              >
                <option value="">
                  {t("Все исполнители", "All assignees")}
                </option>
                <option value="-">{t("Без исполнителя", "Unassigned")}</option>
                {names.map((n) => (
                  <option key={n} value={"@" + n}>
                    {n}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t("Срок", "Due date")}
                value={due}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">{t("Все сроки", "All dates")}</option>
                <option value="today">{t("Сегодня", "Today")}</option>
                <option value="week">
                  {t("Ближайшие 7 дней", "Next 7 days")}
                </option>
                <option value="future">{t("Предстоящие", "Upcoming")}</option>
                <option value="late">{t("Просрочено", "Overdue")}</option>
                <option value="none">{t("Без даты", "No date")}</option>
                {dates.map((date) => (
                  <option key={date} value={date}>
                    {new Date(date + "T12:00").toLocaleDateString(
                      en ? "en" : "ru",
                      { day: "numeric", month: "short", year: "numeric" },
                    )}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t("Срочность", "Urgency")}
                value={priority}
                onChange={(e) => rank(e.target.value)}
              >
                <option value="">{t("Срочность", "Any urgency")}</option>
                <option value="late">{t("Просрочено", "Overdue")}</option>
                <option value="urgent">
                  {t("Сегодня и завтра", "Today or tomorrow")}
                </option>
                <option value="later">{t("Не срочно", "Later")}</option>
                <option value="none">
                  {t("Срок не задан", "No deadline")}
                </option>
              </Select>
            </div>
          )}
        </div>
        {rows.length ? (
          <Table rows={rows} source />
        ) : (
          <p className="empty">
            {t("Нет задач по этим условиям.", "No tasks match.")}
          </p>
        )}
      </div>
    </section>
  );
}
export function Editor({
  modal,
  afterDelete,
}: {
  modal: Modal;
  afterDelete: () => void;
}) {
  const { d, t, open, commit, notify } = useApp(),
    labels = useLabels();
  const original = "task" in modal ? modal.task : null,
    m = "meeting" in modal ? modal.meeting : null;
  const [title, setTitle] = useState(original?.title ?? m?.title ?? ""),
    [x, set] = useState(original);
  const exists = d.tasks.some((a) => a.id === x?.id);
  const heading = {
    edit: exists
      ? t("Изменить задачу", "Edit task")
      : t("Новая задача", "New task"),
    deleteTask: t("Удалить задачу?", "Delete task?"),
    rename: t("Переименовать встречу", "Rename meeting"),
    remove: t("Удалить встречу?", "Delete meeting?"),
  }[modal.type];
  const deleting = modal.type === "remove" || modal.type === "deleteTask";
  return (
    <Dialog title={heading}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!deleting && !title.trim()) return;
          const ok = await commit(
            modal.type === "remove"
              ? { type: "remove", id: m!.id }
              : modal.type === "deleteTask"
                ? { type: "deleteTask", id: x!.id }
                : modal.type === "rename"
                  ? {
                      type: "meeting",
                      id: m!.id,
                      patch: { title: title.trim() },
                    }
                  : {
                      type: "save",
                      task: {
                        ...x!,
                        title: title.trim(),
                        assignee: x?.assignee?.trim() || null,
                      },
                    },
          );
          if (ok) {
            open(null);
            notify(
              deleting ? t("Удалено", "Deleted") : t("Сохранено", "Saved"),
            );
            if (modal.type === "remove") afterDelete();
          }
        }}
      >
        {deleting ? (
          <p>
            «{title}»{" "}
            {m &&
              t(
                m.audioId
                  ? "вместе с аудиозаписью и задачами будет удалена без возможности восстановления."
                  : "и все связанные задачи будут удалены без возможности восстановления.",
                m.audioId
                  ? "and its audio and tasks will be permanently deleted."
                  : "and its tasks will be permanently deleted.",
              )}
          </p>
        ) : (
          <label>
            {t("Название", "Title")}
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        )}
        {x && !deleting && (
          <>
            <label>
              {t("Исполнитель", "Assignee")}
              <input
                value={x.assignee || ""}
                onChange={(e) => set({ ...x, assignee: e.target.value })}
              />
            </label>
            <label>
              {t("Срок", "Due date")} {x.deadlineText}
              <input
                type="date"
                value={x.dueDate || ""}
                onChange={(e) =>
                  set({
                    ...x,
                    dueDate: e.target.value || null,
                    deadlineText: null,
                  })
                }
              />
            </label>
            <label>
              {t("Статус", "Status")}
              <Select
                value={x.status}
                onChange={(e) =>
                  set({ ...x, status: e.target.value as Status })
                }
              >
                {statuses.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </Select>
            </label>
          </>
        )}
        <div className="line">
          {x && exists && !deleting && (
            <button
              type="button"
              className="icon accent"
              aria-label={t("Удалить задачу", "Delete task")}
              onClick={() => open({ type: "deleteTask", task: x })}
            >
              <Trash2 />
            </button>
          )}
          <span className="grow" />
          <button className="btn" type="button" onClick={() => open(null)}>
            {t("Отмена", "Cancel")}
          </button>
          <button className="primary" disabled={!deleting && !title.trim()}>
            {deleting ? t("Удалить", "Delete") : t("Сохранить", "Save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
