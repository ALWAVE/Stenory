import { createContext, useContext, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import {
  Mode,
  Command,
  Data,
  Meeting,
  Task,
  Fault,
  day,
} from "../services/mock";
export type Modal =
  | { type: "rename" | "remove"; meeting: Meeting }
  | { type: "edit" | "deleteTask"; task: Task };
export type Theme = "light" | "dark" | "system";
export type State = {
  animations: boolean;
  setAnimations: (v: boolean) => void;
  d: Data;
  en: boolean;
  theme: Theme;
  setTheme: (t: Theme) => void;
  language: (v: boolean) => void;
  commit: (c: Command) => Promise<boolean>;
  open: (m: Modal | null) => void;
  notify: (s: string) => void;
  run: (
    s: string,
    m?: Meeting,
    editor?: { title: string; notes: string },
  ) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
  busy: boolean;
  error?: Fault;
  draft: string;
  setDraft: (s: string) => void;
};
export const Context = createContext<State>(null!);
export function useApp() {
  const state = useContext(Context);
  const t = (ru: string, en: string) => (state.en ? en : ru);
  const date = (iso: string) => {
    const x = new Date(iso.length === 10 ? iso + "T12:00" : iso);
    return x.toLocaleDateString(t("ru-RU", "en-US"), {
      day: "numeric",
      month: "short",
      year:
        x.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    });
  };
  const relative = (iso: string) =>
    iso === day()
      ? t("Сегодня", "Today")
      : iso === day(-1)
        ? t("Вчера", "Yesterday")
        : iso === day(1)
          ? t("Завтра", "Tomorrow")
          : date(iso);
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(t("ru-RU", "en-GB"), {
      hour: "2-digit",
      minute: "2-digit",
    });
  return { ...state, t, date, time, relative };
}
export function ErrorText({ code }: { code?: Fault }) {
  const { t } = useApp();
  if (!code) return null;
  return (
    <p role="alert">
      {
        {
          notConfigured: t(
            "Для анализа настройте ключ REG.Cloud на сервере. Текст сохранён.",
            "Configure the REG.Cloud key on the server. Text saved.",
          ),
          providerLimit: t(
            "Проверьте баланс и ограничения запросов REG.Cloud или повторите позже.",
            "Check the provider balance and rate limits or retry later.",
          ),
          credentials: t(
            "Проверьте ключ и доступ к модели в REG.Cloud.",
            "Check your REG.Cloud credentials and model access.",
          ),
          conflict: t(
            "Встреча уже обрабатывается или обновлена. Перезагрузите страницу.",
            "Already processing or updated. Reload this page.",
          ),
          missing: t(
            "Запись не найдена в этом профиле.",
            "Item not found in this profile.",
          ),
          empty: t("Добавьте текст встречи.", "Enter a transcript."),
          long: t(
            "Сократите текст до 40 000 символов.",
            "Limit the text to 40,000 characters.",
          ),
          limit: t(
            "Для этого режима не хватает единиц. Выберите более экономный режим или дождитесь нового месяца.",
            "Insufficient credits. Choose a lower mode or wait until next month.",
          ),
          offline: t(
            "Нет подключения. Проверьте сеть и повторите.",
            "Offline. Reconnect and retry.",
          ),
          interrupted: t(
            "Анализ был прерван. Повторите попытку.",
            "Analysis interrupted. Retry.",
          ),
          truncated: t(
            "Ответ ИИ превысил лимит. Разделите текст встречи на части и повторите анализ.",
            "The AI response exceeded its limit. Split the transcript and retry.",
          ),
          signedOut: t("Войдите снова.", "Sign in again."),
          loginFailed: t(
            "Проверьте почту и пароль.",
            "Check email and password.",
          ),
          registrationFailed: t(
            "Не удалось создать аккаунт.",
            "Registration failed.",
          ),
          accountInput: t("Проверьте данные.", "Check your details."),
          unsafeText: t(
            "Обнаружены признаки небезопасного текста или секреты. Удалите их перед анализом.",
            "Remove unsafe content or secrets before analysis.",
          ),
          dailyBudget: t(
            "Дневной лимит ИИ исчерпан. Он обновится в 00:00 UTC.",
            "AI daily cap reached. Resets at 00:00 UTC.",
          ),
          paidLength: t(
            "Текст превышает лимит платного анализа. Сократите текст или разделите встречу на части.",
            "Over the paid analysis limit. Shorten or split the transcript.",
          ),
          invalid: t("Не удалось прочитать ответ.", "Invalid response."),
          timeout: t("Превышено время ожидания.", "Request timed out."),
          unavailable: t("Сервис временно недоступен.", "Service unavailable."),
          storage: t(
            "Не удалось сохранить данные. Проверьте хранилище браузера.",
            "Cannot save. Check browser storage.",
          ),
        }[code]
      }
    </p>
  );
}
export function Dialog({
  onDismiss,
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = onDismiss ?? (() => open(null));
  const { open, t } = useApp();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="dialogBody"
      >
        <div className="line">
          <h2 className="grow">{title}</h2>
          <button
            className="icon"
            aria-label={t("Закрыть", "Close")}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </motion.div>
    </dialog>
  );
}
