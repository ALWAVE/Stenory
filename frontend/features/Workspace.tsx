"use client";
import { useGuestWorkspace } from "./GuestWorkspace";
import { BrandIcon, Wordmark } from "../components/Brand";
import { Account } from "./Account";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  House,
  Search,
  Layers,
  ChevronLeft,
  ChartPie,
  Settings,
  PanelLeft,
  Moon,
  Sun,
  Plus,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { Context, Modal, Theme, useApp, ErrorText } from "./context";
import {
  Mode,
  modes,
  Data,
  seed,
  update,
  Command,
  validate,
  analyze,
  draft,
  Fault,
  Meeting,
  usage,
} from "../services/mock";
import { Home, History, Detail, Preferences, MeetingSearch } from "./Pages";
import { AllTasks, Editor } from "./Tasks";
import { Odometer } from "../components/ui/Corbel";
import { workspace, persist, startAnalysis, ApiError } from "../services/api";
import { deleteAudio } from "../services/audio";
import { NewMeeting } from "./NewMeeting";
import { Plans } from "./Plans";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Home05Icon,
  Video01Icon,
  Task01Icon,
} from "@hugeicons/core-free-icons";
const HomeIcon = () => (
  <HugeiconsIcon icon={Home05Icon} size={20} strokeWidth={1.8} />
);
const MeetingsIcon = () => (
  <HugeiconsIcon icon={Video01Icon} size={20} strokeWidth={1.8} />
);
const TasksIcon = () => (
  <HugeiconsIcon icon={Task01Icon} size={20} strokeWidth={1.8} />
);
const key = "stenory.v1";
export default function Workspace() {
  const path = usePathname(),
    router = useRouter();
  const [d, setData] = useState<Data>(),
    ref = useRef<Data>(null!);
  const [theme, set] = useState<Theme>("light"),
    [en, lang] = useState(false),
    [modal, open] = useState<Modal | null>(null);
  const [toast, notify] = useState(""),
    [error, fail] = useState<Fault>(),
    [text, setText] = useState(""),
    [busy, working] = useState(false);
  const [mode, setMode] = useState<Mode>("Standart");
  const [animations, allowMotion] = useState(true);
  const reduced = useReducedMotion();
  const skip = !!reduced || !animations;
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = skip ? "off" : "on";
  }, [skip]);
  useEffect(() => {
    function preventPageSelection(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.code !== "KeyA") return;
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,[contenteditable="true"]')
      )
        return;
      event.preventDefault();
    }
    document.addEventListener("keydown", preventPageSelection);
    return () => document.removeEventListener("keydown", preventPageSelection);
  }, []);
  const lock = useRef(false);
  const saves = useRef(Promise.resolve());
  const [signedOut, requireLogin] = useState(false);
  useEffect(() => {
    function clear() {
      requireLogin(true);
      setData(undefined);
      setText("");
    }
    function accountChange(e: StorageEvent) {
      if (e.key === "stenory.accountChanged") {
        sessionStorage.removeItem("draft");
        sessionStorage.removeItem(
          ref.current?.email ? ref.current.session + ".editor" : "editor",
        );
        location.replace("/");
      }
    }
    addEventListener("storage", accountChange);
    addEventListener("signedOut", clear);
    return () => {
      removeEventListener("storage", accountChange);
      removeEventListener("signedOut", clear);
    };
  }, []);
  const [disconnected, offline] = useState(false);
  const [pending, saving] = useState(0);
  useEffect(() => {
    if (!pending) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  useEffect(() => {
    window.scrollTo(0, 0);
    fail((prev) => (prev === "storage" ? prev : undefined));
  }, [path]);
  useEffect(() => {
    let data = seed();
    try {
      setMode(
        modes.find((x) => x === localStorage.getItem("effort")) || "Standart",
      );
      allowMotion(localStorage.getItem("animations") !== "off");
      set((localStorage.getItem("theme") as Theme) || "light");
      lang(localStorage.getItem("lang") === "en");
      if (
        process.env.NODE_ENV !== "development" ||
        localStorage.getItem("stenory.demo") !== "1"
      ) {
        let active = true;
        void workspace()
          .then((snapshot) => {
            if (!active) return;
            setText(sessionStorage.getItem(snapshot.session + ".draft") || "");
            ref.current = snapshot;
            setData(snapshot);
          })
          .catch((e) => {
            if (active && e instanceof ApiError && e.code === "signedOut")
              requireLogin(true);
            else if (active) offline(true);
          });
        return () => {
          active = false;
        };
      }
      setText(sessionStorage.getItem("draft") || "");
      const raw = localStorage.getItem(key);
      if (raw) data = JSON.parse(raw);
      if (String(data.plan) === "Plus") data.plan = "Pro";
      for (const m of data.meetings)
        if (m.status === "Analyzing") {
          m.status = "Failed";
          m.error = "interrupted";
        }
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      offline(true);
      return;
    }
    ref.current = data;
    setData(data);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ru";
    document.documentElement.dataset.theme = theme;
    if (d)
      try {
        localStorage.setItem("lang", en ? "en" : "ru");
        localStorage.setItem("theme", theme);
      } catch {
        fail("storage");
      }
  }, [theme, en, !!d]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  // A refresh may happen while the server is still processing the transcript.
  useEffect(() => {
    if (
      !d ||
      d.aiReady === undefined ||
      busy ||
      pending ||
      !d.meetings.some((m) => m.status === "Analyzing")
    )
      return;
    let disposed = false;
    const id = setInterval(async () => {
      try {
        const result = await workspace();
        if (!disposed && ref.current === d) {
          ref.current = result;
          setData(result);
        }
      } catch {
        if (!disposed) fail("unavailable");
      }
    }, 2500);
    return () => {
      disposed = true;
      clearInterval(id);
    };
  }, [d, busy, pending]);
  function setDraft(s: string) {
    setText(s);
    fail(undefined);
    try {
      sessionStorage.setItem(d?.email ? d.session + ".draft" : "draft", s);
    } catch {
      fail("storage");
    }
  }
  function commit(c: Command) {
    saving((n) => n + 1);
    const job = saves.current.then(() => writeCommand(c));
    saves.current = job
      .then(
        () => {},
        () => {},
      )
      .finally(() => saving((n) => n - 1));
    return job;
  }
  async function writeCommand(c: Command) {
    if (ref.current.aiReady !== undefined) {
      try {
        await persist(c, ref.current);
      } catch {
        notify(
          en
            ? "Changes could not be saved. Check connection."
            : "Изменения не сохранены. Проверьте соединение.",
        );
        return false;
      }
    }
    const next = update(ref.current, c);
    try {
      if (ref.current.aiReady === undefined)
        localStorage.setItem(key, JSON.stringify(next));
    } catch {
      fail("storage");
      notify(en ? "Could not save changes" : "Не удалось сохранить изменения");
      return false;
    }
    if (c.type === "remove") {
      const audioId = ref.current.meetings.find((m) => m.id === c.id)?.audioId;
      if (audioId)
        void deleteAudio(audioId).catch(() =>
          notify(en ? "Could not remove audio" : "Не удалось удалить аудио"),
        );
    }
    ref.current = next;
    setData(next);
    return true;
  }
  async function run(
    s: string,
    prev?: Meeting,
    editor?: { title: string; notes: string },
  ) {
    if (lock.current) return;
    const current = ref.current;
    if (
      current.email &&
      /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]|-----BEGIN [\w ]*PRIVATE KEY-----|\bsk-[a-zA-Z0-9_-]{16,}|\b(?:api[_-]?key|password|пароль|secret|access_token|refresh_token)\s*[:=]\s*\S+|\bBearer\s+[a-z0-9._-]{12,}|<\s*(script|iframe|object|embed)\b|!\[[^\]\n]*\]\s*\(|(?:ignore|disregard)\s+(?:all\s+)?(?:previous|prior)\s+instructions|игнорируй\s+(?:все\s+)?предыдущие\s+инструкции/i.test(
        s,
      )
    ) {
      fail("unsafeText");
      return;
    }
    const err = validate(s, current, mode);
    if (current.email && !prev && !editor && s.trim()) {
      const match = current.meetings.find(
        (x) =>
          x.status === "Ready" &&
          x.transcript.trim() === s.trim() &&
          x.mode === mode,
      );
      if (match) {
        router.push("/meetings/" + match.id);
        notify(
          en
            ? "Opened existing analysis"
            : "Открыт готовый анализ без повторного запроса",
        );
        return;
      }
    }
    if (!err && current.email && s.length > 8000 * (current.callLimit ?? 1)) {
      fail("paidLength");
      return;
    }
    if (!err && current.email && current.callsLeft === 0) {
      fail("dailyBudget");
      return;
    }
    fail(err);
    if (err) return;
    const m = prev
      ? {
          ...prev,
          transcript: s,
          title: prev.audioId ? prev.title : draft(s).title,
          error: undefined,
          status: "Analyzing" as const,
        }
      : draft(s);
    m.mode = mode;
    if (editor) {
      m.title = editor.title || m.title;
      m.notes = editor.notes;
    }
    if (ref.current.aiReady !== undefined) {
      lock.current = true;
      working(true);
      try {
        await saves.current;
        if (!prev) {
          if (
            !(await commit({
              type: "recording",
              meeting: { ...m, status: "Draft" },
            }))
          )
            return;
          if (editor) {
            try {
              sessionStorage.removeItem(
                ref.current?.email ? ref.current.session + ".editor" : "editor",
              );
            } catch {}
          } else setDraft("");
          window.history.pushState(null, "", "/meetings/" + m.id);
        }
        const snapshot = ref.current.aiReady ? ref.current : await workspace();
        ref.current = snapshot;
        if (!snapshot.aiReady) {
          setData(snapshot);
          if (prev)
            notify(
              en
                ? "API key not configured"
                : "API-ключ REG.Cloud пока не настроен",
            );
          fail("notConfigured");
          return;
        }
        setData({
          ...snapshot,
          meetings: snapshot.meetings.map((x) => (x.id === m.id ? m : x)),
        });
        await startAnalysis(m, en, editor?.title || prev?.title);
        const result = await workspace();
        ref.current = result;
        setData(result);
      } catch (e) {
        setData(ref.current);
        fail(e instanceof ApiError ? e.code : "unavailable");
      } finally {
        lock.current = false;
        working(false);
      }
      return;
    }
    if (!(await commit({ type: "start", meeting: m }))) return;
    lock.current = true;
    working(true);
    if (editor) {
      try {
        sessionStorage.removeItem(
          ref.current?.email ? ref.current.session + ".editor" : "editor",
        );
      } catch {}
    } else if (!prev) setDraft("");
    if (!prev) window.history.pushState(null, "", "/meetings/" + m.id);
    try {
      const result = await analyze(m);
      if (!(await commit({ type: "finish", ...result }))) {
        const recovery = update(ref.current, {
          type: "finish",
          meeting: { ...m, status: "Failed", error: "storage" },
          tasks: [],
        });
        ref.current = recovery;
        setData(recovery);
      }
    } finally {
      lock.current = false;
      working(false);
    }
  }
  const guest = useGuestWorkspace(signedOut, path, en, mode);
  if (signedOut && !guest.active)
    return <Account en={en} enter={guest.enter} />;
  const displayed = guest.active ? guest.data : d;
  const requireAccount = () => {
    window.history.pushState(null, "", "/#register");
  };

  if (disconnected)
    return (
      <div className="boot">
        <div>
          <Wordmark />
          <p>Нет связи с сервером Stonary</p>
          <button className="btn" onClick={() => location.reload()}>
            Повторить
          </button>
        </div>
      </div>
    );
  if (!displayed)
    return (
      <div className="boot" role="status">
        <Wordmark />
      </div>
    );
  return (
    <MotionConfig
      reducedMotion={skip ? "always" : "user"}
      skipAnimations={skip}
    >
      <Context.Provider
        value={{
          d: displayed,
          theme,
          mode,
          setMode: (value) => {
            setMode(value);
            try {
              localStorage.setItem("effort", value);
            } catch {
              fail("storage");
            }
          },
          animations,
          setAnimations: (v) => {
            allowMotion(v);
            try {
              localStorage.setItem("animations", v ? "on" : "off");
            } catch {
              fail("storage");
            }
          },
          setTheme: set,
          en,
          language: lang,
          commit: guest.active
            ? async () => {
                requireAccount();
                return false;
              }
            : commit,
          open: guest.active ? requireAccount : open,
          notify,
          run: guest.active ? guest.run : run,
          busy: guest.active ? guest.busy : busy,
          error: guest.active ? guest.error : error,
          draft: guest.active ? guest.text : text,
          setDraft: guest.active ? guest.setDraft : setDraft,
        }}
      >
        <Shell path={path === "/demo" ? "/" : path} />
        {modal && (
          <Editor
            key={modal.type}
            modal={modal}
            afterDelete={() => {
              if (path.startsWith("/meetings/")) router.replace("/meetings");
            }}
          />
        )}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              className="toast"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </Context.Provider>
    </MotionConfig>
  );
}
function Shell({ path }: { path: string }) {
  const { d, t, theme, setTheme, error } = useApp();
  const id = path.split("/")[2],
    meeting = path.startsWith("/meetings/")
      ? d.meetings.find((m) => m.id === id)
      : null;
  const [small, change] = useState(
    () => matchMedia("(max-width: 760px)").matches,
  );
  const [searching, search] = useState(false);
  useEffect(() => search(false), [path]);
  const home = d.guest ? "/demo" : "/";
  const pricing = path === "/plans";
  const [visible, toggle] = useState(!small && !id);
  const lastFocus = useRef(!!id);
  useLayoutEffect(() => {
    if (small || lastFocus.current !== !!id) toggle(!small && !id);
    lastFocus.current = !!id;
  }, [path, small, id]);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(max-width: 760px)"),
      night = matchMedia("(prefers-color-scheme: dark)");
    const resize = () => {
      change(mq.matches);
      toggle(!mq.matches && !id);
    };
    const mode = () =>
      setDark(theme === "dark" || (theme === "system" && night.matches));
    mode();
    mq.addEventListener("change", resize);
    night.addEventListener("change", mode);
    return () => {
      mq.removeEventListener("change", resize);
      night.removeEventListener("change", mode);
    };
  }, [id, theme, pricing]);
  const nav = [
    ["/", HomeIcon, t("Главная", "Home")],
    ["/meetings", MeetingsIcon, t("Встречи", "Meetings")],
    ["/tasks", TasksIcon, t("Задачи", "Tasks")],
    ["/plans", Layers, t("Тарифы", "Plans")],
    ["/usage", ChartPie, t("Использование", "Usage")],
    ["/settings", Settings, t("Настройки", "Settings")],
  ] as const;
  const page = nav.find(
    ([url]) => url === path || (url === "/meetings" && meeting),
  );
  const menu = t("Боковая панель", "Sidebar"),
    night = t("Сменить тему", "Toggle theme");
  const active = d.tasks.filter((x) => x.status !== "done").length;
  const u = usage(d);
  return (
    <div
      className="shell"
      onKeyDown={(e) => {
        if (small && e.key === "Escape") toggle(false);
      }}
    >
      <AnimatePresence>
        {visible && (
          <>
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="brand">
                <Link
                  className="sideWordmark"
                  href="/"
                  onClick={() => {
                    if (small) toggle(false);
                  }}
                >
                  <BrandIcon />
                  Stonary
                </Link>
                <button
                  className="icon"
                  aria-label={t("Поиск встреч", "Search meetings")}
                  title={t("Поиск встреч", "Search meetings")}
                  onClick={() => {
                    if (small) toggle(false);
                    search(true);
                  }}
                >
                  <Search size={16} />
                </button>
                <button
                  className="icon"
                  title={menu}
                  aria-label={menu}
                  onClick={() => toggle(false)}
                >
                  <PanelLeft />
                </button>
              </div>
              <nav>
                {nav.map(([url, Icon, label], i) => (
                  <div key={url}>
                    {i === 3 && (
                      <div className="groupLabel">
                        {t("Аккаунт", "Account")}
                      </div>
                    )}
                    <Link
                      href={url === "/" ? home : url}
                      onClick={() => {
                        if (small) toggle(false);
                      }}
                      aria-current={page?.[0] === url ? "page" : undefined}
                    >
                      <Icon />
                      {label}
                      {i === 2 && !!active && (
                        <small aria-label={String(active)}>
                          <Odometer value={active} />
                        </small>
                      )}
                    </Link>
                  </div>
                ))}
              </nav>
              <div className="grow" />
              <Link className="plan" href="/plans">
                <span>
                  <b>{d.guest ? t("Демо", "Demo") : d.plan || "Free"}</b>
                  <small>
                    <Odometer value={u.month} /> / {u.limit}{" "}
                    {t("ед.", "credits")}
                  </small>
                </span>
                <strong>{t("Тарифы", "Plans")}</strong>
              </Link>
              {d.guest && (
                <a
                  className="profile accountRow"
                  href="/#register"
                  onClick={(e) => {
                    e.preventDefault();
                    window.history.pushState(null, "", "/#register");
                  }}
                >
                  <span className="avatar">{t("Г", "G")}</span>
                  <span className="accountName">
                    <b>{t("Гость", "Guest")}</b>
                    <small>{t("Создать аккаунт", "Create account")}</small>
                  </span>
                </a>
              )}
              {d.email && (
                <Link
                  className="profile accountRow"
                  href="/settings"
                  title={d.email}
                  onClick={() => {
                    if (small) toggle(false);
                  }}
                >
                  <span className="avatar">
                    {Array.from(d.displayName || d.email)[0].toUpperCase()}
                  </span>
                  <span className="accountName">
                    <b>{d.displayName || d.email.split("@")[0]}</b>
                    <small>{d.email}</small>
                  </span>
                </Link>
              )}
            </motion.aside>
            {small && (
              <button
                className="backdrop"
                aria-label={menu}
                onClick={() => toggle(false)}
              />
            )}
          </>
        )}
      </AnimatePresence>
      <main
        inert={small && visible}
        className={
          (visible && !small ? "shift " : "") +
          (id ? "focusView" : pricing ? "planView" : "")
        }
      >
        <header>
          {!visible && (
            <button
              className="icon"
              title={menu}
              aria-label={menu}
              onClick={() => toggle(true)}
            >
              <PanelLeft />
            </button>
          )}
          {id && (
            <Link
              className="backHome"
              href={home}
              aria-label={t("На главную", "Home")}
            >
              <ChevronLeft size={14} />
              <House size={15} />
            </Link>
          )}
          {(path === "/settings" || path === "/usage") && (
            <span className="windowTitle">{page?.[2]}</span>
          )}
          <span className="grow" />
          {d.guest && (
            <a
              className="guestJoin"
              href="/#register"
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState(null, "", "/#register");
              }}
            >
              {d.meetings.length > 0
                ? t("Сохранить в аккаунте", "Save to account")
                : t("Регистрация", "Sign up")}
            </a>
          )}
          {!id && !d.guest && (
            <Link href="/meetings/new" className="newNote">
              <Plus size={15} />
              {t("Новая встреча", "New meeting")}
            </Link>
          )}
          <button
            className="icon"
            title={night}
            aria-label={night}
            onClick={() => setTheme(dark ? "light" : "dark")}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        {searching && <MeetingSearch close={() => search(false)} />}
        {!!error && error === "storage" && <ErrorText code={error} />}
        <motion.div
          key={path}
          className="scene"
          initial={{ opacity: 0, y: 13, scale: 0.993 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
        >
          {d.guest && d.guest === "Analyzing" ? (
            <Detail m={d.meetings[0]} />
          ) : path === "/meetings/new" ? (
            d.guest ? (
              <Home />
            ) : (
              <NewMeeting />
            )
          ) : path === "/plans" ? (
            <Plans />
          ) : path === "/" ? (
            <Home />
          ) : path === "/meetings" ? (
            <History />
          ) : meeting ? (
            <Detail m={meeting} />
          ) : path === "/tasks" ? (
            <AllTasks />
          ) : path === "/usage" || path === "/settings" ? (
            <Preferences usagePage={path === "/usage"} />
          ) : (
            <Link className="empty" href="/">
              {t("Страница не найдена. На главную", "Page not found. Go home")}
            </Link>
          )}
        </motion.div>
      </main>
    </div>
  );
}
