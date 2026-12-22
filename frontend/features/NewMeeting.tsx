import { useState, useRef, useEffect } from "react";
import { motion } from "motion/react";
import { StickyNote, AudioLines, CalendarDays } from "lucide-react";
import PromptBar from "../components/PromptBox";
import { ErrorText, useApp } from "./context";
import { Recorder } from "./Recorder";
import { saveAudio, deleteAudio } from "../services/audio";
import { example, draft } from "../services/mock";
import { EXPO } from "../components/ui/Corbel";
export function NewMeeting() {
  const { d, t, en, busy, run, commit, error, date, notify } = useApp();
  const editorKey = d.email ? d.session + ".editor" : "editor";
  const [recording, setRecording] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [tab, select] = useState(0);
  const [doc, write] = useState(() => {
    try {
      return (
        (JSON.parse(sessionStorage.getItem(editorKey) || "null") as {
          notes: string;
          title: string;
          transcript: string;
          extra: string;
        }) || blank()
      );
    } catch {
      return blank();
    }
  });
  function blank() {
    return { title: "", notes: "", transcript: "", extra: "" };
  }
  const field = tab ? "transcript" : "notes";
  const editor = useRef<HTMLTextAreaElement>(null);
  const title = t("Новая встреча", "New meeting");
  const latest = useRef(doc);
  function patch(change: Partial<typeof doc>) {
    const next = { ...latest.current, ...change };
    latest.current = next;
    write(next);
    try {
      sessionStorage.setItem(editorKey, JSON.stringify(next));
    } catch {
      notify(t("Не удалось сохранить черновик", "Unable to save draft"));
    }
  }
  useEffect(() => {
    editor.current?.focus();
  }, [tab]);
  useEffect(() => {
    const el = editor.current;
    if (capturing && tab && el && el.selectionStart === el.value.length)
      el.scrollTop = el.scrollHeight;
  }, [doc.transcript, tab, capturing]);
  const body = [doc.transcript, doc.extra].filter((s) => s.trim()).join("\n");
  const ready = !!(body || doc.notes.trim());
  const submit = () =>
    !recording &&
    !capturing &&
    run(body || doc.notes, undefined, {
      title: doc.title.trim(),
      notes: doc.notes,
    });
  return (
    <section className="studio">
      <motion.div
        initial={{ opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EXPO }}
        className="paper"
      >
        <input
          className="paperTitle"
          placeholder={title}
          aria-label={title}
          value={doc.title}
          onChange={(e) => patch({ title: e.target.value })}
          maxLength={150}
        />
        <div className="studioTools">
          {d.email && (
            <span className="guestChip">
              <b>{d.email[0].toUpperCase()}</b>
              {t("Вы", "You")}
            </span>
          )}
          <Recorder
            disabled={recording || busy}
            onActive={setCapturing}
            onText={(value) => {
              const old = latest.current.transcript;
              patch({
                transcript:
                  old + (old && !old.endsWith("\n") ? "\n" : "") + value,
              });
            }}
            onFinish={async (blob, redirect) => {
              const m = draft("");
              await saveAudio(m.id, blob);
              const current = latest.current;
              m.title =
                current.title.trim() ||
                t("Встреча · ", "Meeting · ") + date(m.createdAt);
              m.notes = current.notes;
              m.transcript = [current.transcript, current.extra]
                .filter(Boolean)
                .join("\n");
              m.audioId = m.id;
              m.status = "Draft";
              if (!(await commit({ type: "recording", meeting: m }))) {
                await deleteAudio(m.id).catch(() => {});
                throw Error("Storage");
              }
              try {
                sessionStorage.removeItem(editorKey);
              } catch {}
              if (redirect && location.pathname === "/meetings/new")
                window.history.pushState(null, "", "/meetings/" + m.id);
              else
                notify(
                  t(
                    "Запись сохранена во встречах",
                    "Recording saved in Meetings",
                  ),
                );
            }}
          />
          <div className="viewSwitch">
            {[t("Мои заметки", "My notes"), t("Расшифровка", "Transcript")].map(
              (s, i) => (
                <button
                  key={i}
                  aria-label={s}
                  title={s}
                  aria-pressed={i === tab}
                  onClick={() => select(i)}
                >
                  {i === tab && (
                    <motion.span
                      layoutId="paperTab"
                      transition={{ duration: 0.25, ease: EXPO }}
                    />
                  )}
                  {i ? <AudioLines size={15} /> : <StickyNote size={15} />}
                </button>
              ),
            )}
          </div>
          <span className="line muted">
            <CalendarDays size={15} />
            {date(new Date().toISOString())}
          </span>
        </div>
        <textarea
          key={tab}
          ref={editor}
          className="sheet"
          aria-label={
            tab ? t("Текст встречи", "Meeting text") : t("Заметки", "Notes")
          }
          value={doc[field]}
          onChange={(e) => patch({ [field]: e.target.value })}
          placeholder={
            tab
              ? t("Вставьте расшифровку встречи…", "Paste your transcript…")
              : t("Запишите важные моменты…", "Write notes…")
          }
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") submit();
          }}
        />
      </motion.div>
      <div className="dock">
        <ErrorText code={error} />
        <PromptBar
          capturing={capturing}
          onRecording={setRecording}
          draft={doc.extra}
          setDraft={(extra) => patch({ extra })}
          busy={busy}
          onSend={submit}
          en={en}
          sample={
            en ? "Release planning\nTask: Anna — Review launch notes" : example
          }
          extraReady={ready}
          hint={t("Добавьте детали встречи…", "Add text or dictate details…")}
        />
      </div>
    </section>
  );
}
