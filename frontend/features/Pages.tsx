import { saveName } from "../services/api";
import { Logout } from "./Account";
import { taskDate } from "../services/taskDates";
import { AudioPlayer } from "./AudioPlayer";
import { Select } from "../components/ui/Select";
import { RiseTitle, Switch } from "../components/ui/Corbel";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import Link from "next/link";
import {
  Monitor,
  Languages,
  Activity,
  ArrowRight,
  Plus,
  ChevronRight,
  Copy,
  Search,
  Ellipsis,
  Trash2,
  Pencil,
  FileText,
  Check,
  Heart,
  Download,
  ArrowDownUp,
  CalendarDays,
  Clock3,
  ListChecks,
  StickyNote,
} from "lucide-react";
import { Meeting, usage, example, task, day } from "../services/mock";
import { useApp, ErrorText, Theme, Dialog } from "./context";
import { Table } from "./Tasks";
import PromptBar from "../components/PromptBox";
import PulseHeart from "../components/PulseHeart";
import ThoughtLine from "../components/ThoughtLine";
function Actions({ m }: { m: Meeting }) {
  const { t, open } = useApp();
  const [show, set] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [show]);
  return (
    <div
      className="relative"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          set(false);
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
    >
      <button
        className="icon"
        aria-label={t("Действия", "Actions")}
        aria-expanded={show}
        onClick={() => set(!show)}
      >
        <Ellipsis />
      </button>
      <AnimatePresence>
        {show && (
          <motion.div
            className="popover"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <button
              onClick={() => {
                open({ type: "rename", meeting: m });
                set(false);
              }}
            >
              <Pencil size={15} />
              {t("Переименовать", "Rename")}
            </button>
            <button
              className="accent"
              onClick={() => {
                open({ type: "remove", meeting: m });
                set(false);
              }}
            >
              <Trash2 size={15} />
              {t("Удалить", "Delete")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
function Favorite({ m }: { m: Meeting }) {
  const { commit, t } = useApp();
  return (
    <PulseHeart
      className="heart"
      size={17}
      label={t("Избранное", "Favorite")}
      showCount={false}
      liked={m.favorite}
      idleColor="var(--muted)"
      likedColor="#D63845"
      pillColor="transparent"
      textColor="var(--fg)"
      onChange={(favorite) =>
        commit({ type: "meeting", id: m.id, patch: { favorite } })
      }
    />
  );
}
function Meetings({ rows, home = false }: { rows: Meeting[]; home?: boolean }) {
  const { t, d, time, relative } = useApp();
  return (
    <div>
      {rows.map((m) => {
        const count = d.tasks.filter((x) => x.meetingId === m.id).length;
        const state =
          m.status === "Ready"
            ? t("Готово", "Ready")
            : m.status === "Failed"
              ? t("Ошибка", "Failed")
              : m.status === "Draft"
                ? m.audioId
                  ? t("Запись", "Recording")
                  : t("Черновик", "Draft")
                : t("Анализ", "Processing");
        return (
          <div className="meeting" key={m.id}>
            <Link href={"/meetings/" + m.id} className="meetingLink">
              <span className="doc">
                <FileText size={19} />
              </span>
              <div className="min-w-0 grow">
                <div className="truncate font-medium">{m.title}</div>
                <p className="truncate">{m.summary || state}</p>
              </div>
              <span className="count" title={t("Задачи", "Tasks")}>
                <ListChecks size={15} />
                {count}
              </span>
              <span className="when">
                {home ? relative(localDay(m)) : time(m.createdAt)}
                <small className={m.status === "Failed" ? "accent" : ""}>
                  {m.status === "Ready" ? <Check size={12} /> : null}
                  {state}
                </small>
              </span>
              {home && <ChevronRight className="muted" size={16} />}
            </Link>
            {!home && (
              <>
                <Favorite m={m} />
                <Actions m={m} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
function localDay(m: Meeting) {
  const x = new Date(m.createdAt);
  return new Date(+x - x.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function GuestUpgrade({ remaining = false }: { remaining?: boolean }) {
  const { d, t } = useApp();
  const title = remaining
    ? t(
        "Ещё один анализ в Fast или Standart",
        "One more analysis in Fast or Standart",
      )
    : d.guest === "Failed"
      ? t("Анализ не завершился", "Analysis failed")
      : d.guestError === "dailyBudget"
        ? t("На сегодня демо закончились", "No demos left today")
        : d.guestError === "guestLimit"
          ? t(
              "В этой сети уже использовали демо",
              "This network has already used the demo",
            )
          : t("Вы использовали демо", "You’ve used your demo credits");
  return (
    <div className="guestUpgrade" role="status">
      <div>
        <strong>{title}</strong>
        <p>
          {t(
            "Создайте аккаунт, чтобы сохранить встречи и получать 5 бесплатных единиц каждый месяц.",
            "Sign up to keep your meetings and get 5 free credits every month.",
          )}
        </p>
        {!remaining && d.meetings.length > 0 && (
          <Link href={"/meetings/" + d.meetings[0].id}>
            {t("Открыть итоги встречи", "Open meeting results")}
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={() => window.history.pushState(null, "", "/#register")}
      >
        {t("Создать аккаунт", "Sign up free")}
      </button>
    </div>
  );
}

export function Home() {
  const { d, t, en, run, draft, setDraft, error, busy } = useApp();
  const h = new Date().getHours();
  const [recent, showRecent] = useState(false);
  return (
    <section className="home">
      <div className="homeCenter">
        <div className="composer">
          <h1>
            {h < 6 || h >= 18
              ? t("Добрый вечер", "Good evening")
              : h < 12
                ? t("Доброе утро", "Good morning")
                : t("Добрый день", "Good afternoon")}
            {d.displayName ? ", " + d.displayName : ""}
          </h1>
          {d.guest && d.guest !== "Available" ? (
            <GuestUpgrade />
          ) : (
            <>
              <PromptBar
                draft={draft}
                setDraft={setDraft}
                busy={busy}
                onSend={() => run(draft)}
                en={en}
                sample={
                  en
                    ? "Release planning\nAnna: We discussed launch dates and customer feedback.\nDecision: Open the beta on Friday.\nTask: Alex — Write release notes by Friday\nWho will lead the demo?"
                    : example
                }
              />
              {d.guest && error === "limit" ? (
                <GuestUpgrade remaining />
              ) : (
                <ErrorText code={error} />
              )}
            </>
          )}
          <div className="shortcuts">
            {d.guest === "Available" && (
              <button
                onClick={() =>
                  setDraft(
                    t(
                      "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.",
                      "We agreed to launch the first version on Friday. Anna will prepare the design and Boris will test the form.",
                    ),
                  )
                }
              >
                {t("Вставить пример", "Use example")}
              </button>
            )}
            <button aria-haspopup="dialog" onClick={() => showRecent(true)}>
              <Clock3 />
              {t("Недавние", "Recent")}
            </button>
            <Link href="/tasks">
              <ListChecks />
              {t("Задачи", "Tasks")}
            </Link>
          </div>
        </div>
      </div>
      {recent && (
        <Dialog
          title={t("Недавние встречи", "Recent meetings")}
          onDismiss={() => showRecent(false)}
        >
          <div className="recentList">
            {d.meetings.length ? (
              <Meetings home rows={d.meetings.slice(0, 5)} />
            ) : (
              <p className="empty">
                {t(
                  "Здесь появятся ваши встречи",
                  "Your meetings will appear here",
                )}
              </p>
            )}
            <Link href="/meetings" className="line">
              {t("Все встречи", "All meetings")}
              <ArrowRight size={14} />
            </Link>
          </div>
        </Dialog>
      )}
    </section>
  );
}
export function MeetingSearch({ close }: { close: () => void }) {
  const { d, t } = useApp();
  const [query, filter] = useState("");
  const rows = d.meetings.filter((m) =>
    m.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog title={t("Поиск встреч", "Search meetings")} onDismiss={close}>
      <div className="recentList">
        <label className="search">
          <Search size={16} />
          <input
            autoFocus
            aria-label={t("Название", "Title")}
            placeholder={t("Название встречи", "Meeting title")}
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        {rows.length ? (
          <div
            onClick={(e) => {
              if ((e.target as Element).closest("a")) close();
            }}
          >
            <Meetings home rows={rows} />
          </div>
        ) : (
          <p className="empty">
            {t("Встречи не найдены", "No meetings found")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
function DayCard() {
  const { d, t, en } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(
      () => setNow(new Date()),
      60000 - (Date.now() % 60000),
    );
    return () => clearTimeout(timer);
  }, [now]);
  const locale = en ? "en-US" : "ru-RU";
  const date = day();
  const today = d.tasks.filter(
    (x) =>
      x.status !== "done" &&
      taskDate(x, d.meetings.find((m) => m.id === x.meetingId)?.createdAt) ===
        date,
  );
  const title = now.toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const rotate = (degrees: number) => "rotate(" + degrees + " 28 28)";
  return (
    <div className="dayCard">
      <Link href={today.length ? "/tasks?due=today" : "/tasks"}>
        <svg className="dayClock" viewBox="0 0 56 56" aria-hidden="true">
          <circle
            cx="28"
            cy="28"
            r="27"
            fill="var(--float)"
            stroke="var(--line)"
          />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M28 5v3"
              transform={rotate(i * 30)}
              stroke="currentColor"
              opacity={i % 3 === 0 ? 0.7 : 0.25}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          ))}
          <path
            d="M28 28V16"
            transform={rotate(now.getHours() * 30 + now.getMinutes() / 2)}
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M28 31V10"
            transform={rotate(now.getMinutes() * 6)}
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="28" cy="28" r="2.6" fill="var(--accent)" />
        </svg>
        <span className="daySummary">
          <time dateTime={date}>{title}</time>
          <small>
            {today.length
              ? today[0].title
              : t("На сегодня задач нет", "Nothing due today")}
          </small>
        </span>
        <span className="dayAction">
          {today.length
            ? t("На сегодня", "Due today") + " · " + today.length
            : t("Все задачи", "All tasks")}
        </span>
      </Link>
    </div>
  );
}
export function History() {
  const { d, t, relative } = useApp();
  const [q, search] = useState(""),
    [asc, sort] = useState(false),
    [fav, filter] = useState(false);
  const rows = d.meetings
    .filter(
      (m) =>
        (!fav || m.favorite) &&
        m.title.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => (asc ? 1 : -1) * a.createdAt.localeCompare(b.createdAt));
  return (
    <section className="library">
      <RiseTitle text={t("Встречи", "Meetings")} />
      {!q && !fav && <DayCard />}
      <div className="tools">
        <label className="search">
          <Search size={16} />
          <input
            type="search"
            placeholder={t("Поиск по названию", "Search by title")}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button className="btn" aria-pressed={fav} onClick={() => filter(!fav)}>
          <Heart size={15} />
          {t("Избранное", "Favorites")}
        </button>
        <button className="btn" onClick={() => sort(!asc)}>
          <ArrowDownUp size={15} />
          {asc
            ? t("Сначала старые", "Oldest first")
            : t("Сначала новые", "Newest first")}
        </button>
      </div>
      {[...new Set(rows.map(localDay))].map((k) => (
        <div key={k} className="history">
          <h3>{relative(k)}</h3>
          <Meetings rows={rows.filter((m) => localDay(m) === k)} />
        </div>
      ))}
      {!rows.length && (
        <p className="empty">{t("Встречи не найдены", "No meetings found")}</p>
      )}
    </section>
  );
}
function Retry({ m }: { m: Meeting }) {
  const { run, en, error, busy } = useApp();
  const [s, set] = useState(m.transcript);
  return (
    <>
      <ErrorText code={error || m.error} />
      <PromptBar
        draft={s}
        setDraft={set}
        busy={busy}
        en={en}
        onSend={() => run(s, m)}
      />
    </>
  );
}
function RecordingDraft({ m }: { m: Meeting }) {
  const { d, t, commit, run, busy, error, open } = useApp();
  const [value, set] = useState(m.transcript);
  return (
    <div className="recordDraft">
      <label>
        {t("Расшифровка", "Transcript")}
        <textarea
          rows={7}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            commit({
              type: "meeting",
              id: m.id,
              patch: { transcript: e.target.value },
            });
          }}
          placeholder={t(
            "Вставьте текст встречи или используйте заметки ниже…",
            "Paste a transcript or use your notes below…",
          )}
        />
      </label>
      <h2>{t("Заметки", "Notes")}</h2>
      <Notes m={m} />
      <ErrorText code={error === "notConfigured" ? undefined : error} />
      <p className="hint">
        {d.aiReady === false
          ? t(
              "Черновик сохранён. Для анализа настройте ключ REG.Cloud на сервере.",
              "Draft saved. Configure REG.Cloud on the server to analyze.",
            )
          : d.aiReady
            ? t(
                "Для анализа в REG.Cloud отправляется расшифровка или, если она пуста, заметки.",
                "REG.Cloud analyzes the transcript or your notes if there is no transcript.",
              )
            : t(
                "Демо анализирует текст по локальным правилам. Без расшифровки используются заметки.",
                "Demo uses local text rules. Without a transcript, it uses your notes.",
              )}
      </p>
      <button
        className="primary"
        disabled={busy || !(value.trim() || m.notes.trim())}
        onClick={() => run(value.trim() ? value : m.notes, m)}
      >
        {t("Анализировать", "Analyze")}
      </button>
      <div className="blockTitle">
        <h2>{t("Задачи", "Tasks")}</h2>
        <button
          className="btn"
          onClick={() =>
            open({ type: "edit", task: { ...task(m.id), confirmed: true } })
          }
        >
          <Plus size={14} />
          {t("Добавить", "Add task")}
        </button>
      </div>
      <Table rows={d.tasks.filter((x) => x.meetingId === m.id)} />
    </div>
  );
}
export function Detail({ m }: { m: Meeting }) {
  const { d, t, date, time, open, notify } = useApp();
  const [tab, set] = useState(0);
  const rows = d.tasks.filter((x) => x.meetingId === m.id);
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      notify(t("Скопировано", "Copied"));
    } catch {
      notify(t("Не удалось скопировать", "Copy failed"));
    }
  };
  const md = [
    "# " + m.title,
    m.summary,
    ...m.keyDecisions.map((x) => "- " + x),
    ...rows.map(
      (x) =>
        "- [" +
        (x.status === "done" ? "x" : " ") +
        "] " +
        [x.title, x.assignee, x.dueDate || x.deadlineText]
          .filter(Boolean)
          .join(" · "),
    ),
    ...m.openQuestions,
    m.notes,
  ].join("\n\n");
  if (m.status === "Analyzing")
    return (
      <section className="analysisStage">
        <motion.div
          className="analysisPanel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26 }}
        >
          <div className="analysisMeta">
            <span>
              <Check size={14} />
              {t("Текст получен", "Transcript received")}
            </span>
            <span>{m.mode}</span>
          </div>
          <h1 className="sr-only">{t("Анализ встречи", "Meeting analysis")}</h1>
          <ThoughtLine
            working
            showTimer
            label={t("Aether анализирует встречу", "Aether is analyzing")}
            glyph="dot"
            glyphColor="var(--accent)"
            color="var(--fg)"
            fontSize={17}
            breathDepth={0.18}
            shimmerDuration={2.2}
          />
          <p>
            {t(
              "Ищем решения, поручения и открытые вопросы.",
              "Looking for decisions, tasks and open questions.",
            )}
          </p>
          <div className="analysisPreview" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </motion.div>
        <details className="analysisSource">
          <summary>{t("Расшифровка", "Transcript")}</summary>
          <p>{m.transcript}</p>
        </details>
      </section>
    );
  const ready = m.status === "Ready";
  return (
    <section className="detail">
      <h1>{m.title}</h1>
      {d.guest && (
        <p className="guestHint">
          {t(
            "Демо доступно 24 часа. Зарегистрируйтесь, чтобы сохранить встречу и задачи.",
            "Demo available for 24 hours. Sign up to keep the meeting and tasks.",
          )}
        </p>
      )}
      <div className="line muted">
        <CalendarDays size={15} />
        {date(m.createdAt)}, {time(m.createdAt)}{" "}
        {m.mode !== "Local" && m.mode && " · Aether " + m.mode}
        <span className="grow" />
        {!d.guest && (ready || m.status === "Draft" || m.audioId) && (
          <>
            <Favorite m={m} />
            <Actions m={m} />
          </>
        )}
      </div>
      {m.audioId && !ready && <AudioPlayer id={m.audioId} title={m.title} />}
      {m.status === "Draft" ? (
        <RecordingDraft m={m} />
      ) : !ready ? (
        <Retry m={m} />
      ) : (
        <motion.div
          initial={{ opacity: 0.75 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16 }}
        >
          <dl>
            {!!m.speakers.length && (
              <>
                <dt>{t("Участники", "Speakers")}</dt>
                <dd>{m.speakers.join(", ")}</dd>
              </>
            )}
            {!!m.tags.length && (
              <>
                <dt>{t("Метки", "Tags")}</dt>
                <dd>{m.tags.join(", ")}</dd>
              </>
            )}
            <dt>{t("Источник", "Source")}</dt>
            <dd>
              {m.audioId
                ? t("Запись встречи", "Meeting recording")
                : t("Текст встречи", "Text transcript")}
            </dd>
          </dl>
          <div className="tabs">
            {[
              t("Обзор", "Overview"),
              t("Расшифровка", "Transcript"),
              t("Заметки", "Notes"),
            ]
              .slice(0, d.guest ? 2 : 3)
              .map((s, i) => (
                <button key={i} aria-pressed={tab === i} onClick={() => set(i)}>
                  {i === tab && (
                    <motion.span
                      layoutId="overviewTab"
                      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                  {s}
                </button>
              ))}
          </div>
          <motion.div
            key={tab}
            initial={{ opacity: 0.7, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
          >
            {tab === 2 ? (
              <Notes m={m} />
            ) : (
              <>
                <div className="tools">
                  <button
                    className="btn"
                    onClick={() => copy(tab ? m.transcript : md)}
                  >
                    <Copy size={14} />
                    {t("Копировать", "Copy")}
                  </button>
                  {!tab && (
                    <a
                      download={m.title + ".md"}
                      className="btn"
                      href={
                        "data:text/markdown;charset=utf-8," +
                        encodeURIComponent(
                          md
                            .replaceAll("&", "&amp;")
                            .replaceAll("<", "&lt;")
                            .replaceAll(">", "&gt;")
                            .replaceAll("[", "&#91;")
                            .replaceAll("]", "&#93;"),
                        )
                      }
                    >
                      <Download size={14} />
                      Markdown
                    </a>
                  )}
                </div>
                {tab ? (
                  <>
                    <p className="original">{m.transcript}</p>
                    {m.audioId && (
                      <details className="analysisSource">
                        <summary>{t("Аудиозапись", "Audio recording")}</summary>
                        <AudioPlayer id={m.audioId} title={m.title} />
                      </details>
                    )}
                  </>
                ) : (
                  <>
                    <h2>
                      {m.mode === "Max"
                        ? t("Подробный разбор", "Detailed review")
                        : m.mode === "Hight"
                          ? t("Итоги по темам", "Topic summary")
                          : t("Краткое резюме", "Executive summary")}
                    </h2>
                    <p className="whitespace-pre-line">{m.summary}</p>
                    {!!m.keyDecisions.length && (
                      <>
                        <h2>{t("Ключевые решения", "Key decisions")}</h2>
                        <ul>
                          {m.keyDecisions.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className="blockTitle">
                      <h2>{t("Поручения", "Action items")}</h2>
                      <button
                        className="btn"
                        onClick={() => open({ type: "edit", task: task(m.id) })}
                      >
                        <Plus size={14} />
                        {t("Добавить", "Add task")}
                      </button>
                    </div>
                    {rows.length ? (
                      <Table rows={rows} />
                    ) : (
                      <p>
                        {t(
                          "В этой встрече не выявлено конкретных поручений.",
                          "No action items identified.",
                        )}
                      </p>
                    )}

                    {!!m.openQuestions.length && (
                      <>
                        <h2>{t("Открытые вопросы", "Open questions")}</h2>
                        <ul>
                          {m.openQuestions.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {!d.guest && <Notes m={m} />}
                  </>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </section>
  );
}
function Notes({ m }: { m: Meeting }) {
  const { commit, t } = useApp();
  const [notes, set] = useState(m.notes);
  return (
    <div className="notes">
      <StickyNote size={18} />
      <textarea
        rows={2}
        placeholder={t("Запишите важные моменты…", "Add private notes…")}
        value={notes}
        onChange={(e) => {
          set(e.target.value);
          commit({
            type: "meeting",
            id: m.id,
            patch: { notes: e.target.value },
          });
        }}
      />
    </div>
  );
}
export function Preferences({ usagePage }: { usagePage: boolean }) {
  const {
    d,
    t,
    theme,
    setTheme,
    en,
    language,
    notify,
    animations,
    setAnimations,
  } = useApp();

  const u = usage(d);
  return (
    <section className="prefs">
      <h1>
        {usagePage ? t("Использование", "Usage") : t("Настройки", "Settings")}
      </h1>
      {usagePage ? (
        <>
          <div className="quota">
            <h2>
              <Link href="/plans">
                {d.plan || "Free"} · {t("Тарифы", "Plans")} →
              </Link>
            </h2>
            <p>
              {t("Единиц за месяц", "Credits this month")} · {u.month} /{" "}
              {u.limit}
            </p>
            <progress value={u.month} max={u.limit} />
          </div>
          <div className="preferenceGroup">
            {[
              [t("Обработано встреч", "Meetings processed"), u.processed],
              ...(d.email
                ? [
                    [
                      t("Осталось запросов ИИ сегодня", "AI calls left today"),
                      d.callsLeft,
                    ],
                    [
                      t("Лимит символов с ИИ", "AI character limit"),
                      8000 * (d.callLimit ?? 1),
                    ],
                  ]
                : [[t("Запросы", "Requests"), u.requests]]),
              [
                t("Входящие и исходящие токены", "Input and output tokens"),
                u.tokens ?? "—",
              ],
              [t("Стоимость", "Cost"), "—"],
            ].map(([label, value]) => (
              <div className="setting" key={label}>
                {label}
                <b>{value}</b>
              </div>
            ))}
          </div>
          <p className="hint">
            {d.aiReady !== undefined
              ? t(
                  "Fast и Standart — 1 ед., Hight — 1,5, Max — 2. Списываем только за успешный анализ. Сброс первого числа по UTC. Стоимость уточняйте в REG.Cloud.",
                  "Fast and Standart cost 1 credit, Hight 1.5 and Max 2. Only successful analyses count. Resets monthly in UTC. Check pricing in REG.Cloud.",
                )
              : t(
                  "Демо учитывает только успешные анализы. Лимит обновляется первого числа каждого месяца. Данных о токенах и стоимости нет.",
                  "Only successful demo analyses count. Resets on the first day of each month. Tokens and costs are unavailable.",
                )}
          </p>
        </>
      ) : (
        <>
          <div className="appearance">
            {d.email && (
              <>
                <h2>{t("Аккаунт", "Account")}</h2>
                <div className="preferenceGroup">
                  <div className="setting">
                    <span className="accountEmail">{d.email}</span>
                    <Logout en={en} />
                  </div>
                  <form
                    className="setting editName"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const name = String(
                        new FormData(e.currentTarget).get("name") || "",
                      );
                      try {
                        await saveName(name);
                        location.reload();
                      } catch {
                        notify(
                          t(
                            "Проверьте имя и повторите попытку",
                            "Check the name and try again",
                          ),
                        );
                      }
                    }}
                  >
                    <label>
                      {t("Ваше имя", "Your name")}
                      <input
                        name="name"
                        defaultValue={d.displayName || ""}
                        maxLength={48}
                        required
                      />
                    </label>
                    <button className="btn">{t("Сохранить", "Save")}</button>
                  </form>
                </div>
              </>
            )}
            <h2>{t("Оформление", "Appearance")}</h2>
            <div className="preferenceGroup">
              <div className="setting">
                <span className="line">
                  <Monitor size={17} />
                  <span>
                    {t("Тема", "Theme")}
                    <small>
                      {t(
                        "Цветовая схема приложения",
                        "Choose your interface color scheme",
                      )}
                    </small>
                  </span>
                </span>
                <Select
                  aria-label={t("Тема", "Theme")}
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as Theme)}
                >
                  <option value="system">{t("Системная", "System")}</option>
                  <option value="light">{t("Светлая", "Light")}</option>
                  <option value="dark">{t("Тёмная", "Dark")}</option>
                </Select>
              </div>
              <div className="setting">
                <span className="line">
                  <Languages size={17} />
                  <span>
                    {t("Язык интерфейса", "Interface language")}
                    <small>
                      {t("Меню и подписи элементов", "Menus and controls")}
                    </small>
                  </span>
                </span>
                <Select
                  aria-label={t("Язык интерфейса", "Interface language")}
                  value={en ? "en" : "ru"}
                  onChange={(e) => language(e.target.value === "en")}
                >
                  <option value="ru">Русский</option>
                  <option value="en">English</option>
                </Select>
              </div>
              <div className="setting">
                <span className="line">
                  <Activity size={17} />
                  <span>
                    {t("Анимации интерфейса", "Interface animations")}
                    <small>
                      {t(
                        "Плавные переходы между экранами",
                        "Smooth page transitions",
                      )}
                    </small>
                  </span>
                </span>
                <Switch
                  on={animations}
                  onChange={setAnimations}
                  label={t("Анимации интерфейса", "Interface animations")}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
