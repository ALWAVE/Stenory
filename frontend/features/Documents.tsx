"use client";
import { useEffect, useRef, useState } from "react";
import { Cookie, ShieldCheck, X } from "lucide-react";

type Page = "privacy" | "cookies";
const paragraphs = {
  privacy: [
    [
      "Что мы храним",
      "Для входа Stonary хранит имя, адрес электронной почты, хеш пароля с солью и данные сессий. Встречи, заметки, расшифровки, результаты анализа и задачи хранятся в базе данных сервиса.",
      "What we store",
      "Stonary stores your name, email, salted password hash and session records for sign-in. Meetings, notes, transcripts, analyses and tasks are stored in the service database.",
    ],
    [
      "Как работает анализ",
      "При запуске анализа расшифровка или выбранный текст заметок отправляется в REG.Cloud для обработки моделью ИИ. Не включайте пароли, ключи доступа и сведения, которые нельзя передавать провайдеру.",
      "How analysis works",
      "Starting analysis sends the transcript or selected notes to REG.Cloud for AI processing. Leave out passwords, access keys and content that must not be shared with the provider.",
    ],
    [
      "Записи и черновики",
      "Аудиозаписи хранятся в этом браузере. Для распознавания речи браузер может использовать внешний сервис. Перед записью предупредите участников. Черновики хранятся во вкладке, а настройки оформления — в браузере.",
      "Recordings and drafts",
      "Audio stays in this browser. Browser speech recognition may use an external service. Inform participants before recording. Drafts are stored in the tab and appearance settings in the browser.",
    ],
    [
      "Как удалить данные",
      "В меню встречи выберите «Удалить». Вместе с ней удалятся связанные задачи. Счётчики использования сохраняются отдельно. Выход завершает текущую сессию и сохраняет аккаунт и встречи.",
      "Deleting data",
      "Choose Delete in the meeting menu to remove it and its tasks. Usage counters are kept separately. Signing out ends the current session and preserves your account and meetings.",
    ],
  ],
  cookies: [
    [
      "Гостевое демо",
      "Защищённая cookie stonary.guest действует 30 дней. Для ограничения повторных запросов сервер хранит идентификатор попытки и хеш сетевого адреса до 30 дней. Демо доступно в этом браузере 24 часа. При регистрации в этот срок встречи и задачи переходят в аккаунт. Невостребованные тексты и результаты удаляются в течение 15 минут после истечения срока.",
      "Guest demo",
      "The protected stonary.guest cookie lasts 30 days. We keep a trial identifier and a network address hash for up to 30 days to limit repeat requests. The demo is accessible in this browser for 24 hours. Signing up during this time transfers the meetings and tasks to your account. Unclaimed transcripts and results are removed within 15 minutes after expiry.",
    ],
    [
      "Зачем нужны cookie",
      "Cookie помогают Stonary узнавать вас после входа и сохранять доступ к встречам. Без них вход не будет работать. Рекламные cookie мы не используем.",
      "Why we use cookies",
      "Stonary uses cookies to keep you signed in and give you access to your meetings. Sign-in requires them. We do not use advertising cookies.",
    ],
    [
      "Доступ к аккаунту",
      "stenory.access действует 10 минут. stenory.refresh обновляет доступ в пределах 30 дней с момента входа. Эти cookie недоступны для чтения скриптам страницы.",
      "Account access",
      "stenory.access lasts 10 minutes. stenory.refresh renews access for up to 30 days after sign-in. Page scripts cannot read these cookies.",
    ],
    [
      "Настройки браузера",
      "Выбор темы, языка, анимаций и отметку о прочтении уведомления мы запоминаем в локальном хранилище браузера.",
      "Browser preferences",
      "Theme, language, animation preferences and your acknowledgement of this notice are saved in browser local storage.",
    ],
    [
      "Как управлять cookie",
      "Чтобы завершить сеанс, нажмите «Выйти» в настройках. Удалить или заблокировать cookie можно в браузере. Очистка всех данных сайта также удалит локальные аудиозаписи.",
      "Managing cookies",
      "Sign out in Settings to end the session. You can delete or block cookies in your browser. Clearing all site data also deletes local recordings.",
    ],
  ],
};
const key = "stonary.cookies.v1";
function DocumentDialog({
  page,
  en,
  close,
}: {
  page: Page;
  en: boolean;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const Icon = page === "privacy" ? ShieldCheck : Cookie;
  return (
    <dialog
      ref={ref}
      className="documentPanel"
      aria-labelledby="documentTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div>
          <Icon size={22} />
          <button
            type="button"
            className="icon"
            aria-label={en ? "Close" : "Закрыть"}
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        <h2 id="documentTitle">
          {page === "privacy"
            ? en
              ? "Privacy policy"
              : "Политика конфиденциальности"
            : en
              ? "Cookies"
              : "Файлы cookie"}
        </h2>
        {paragraphs[page].map(([heading, text, title, body]) => (
          <div key={heading}>
            <h3>{en ? title : heading}</h3>
            <p>{en ? body : text}</p>
          </div>
        ))}
      </article>
    </dialog>
  );
}
export function DocumentLinks({ en }: { en: boolean }) {
  const [page, show] = useState<Page>();
  return (
    <div className="legalLinks">
      <button type="button" onClick={() => show("privacy")}>
        {en ? "Privacy policy" : "Политика конфиденциальности"}
      </button>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={() => show("cookies")}>
        {en ? "Cookies" : "Файлы cookie"}
      </button>
      {page && (
        <DocumentDialog page={page} en={en} close={() => show(undefined)} />
      )}
    </div>
  );
}
export function CookieNotice() {
  const [open, setOpen] = useState(false),
    [show, more] = useState(false),
    [en, english] = useState(false);
  useEffect(() => {
    try {
      english(localStorage.getItem("lang") === "en");
      setOpen(!localStorage.getItem(key));
    } catch {
      setOpen(true);
    }
  }, []);
  if (!open) return null;
  return (
    <div className="cookieNote" role="region" aria-label="Cookie">
      <Cookie size={24} strokeWidth={1.6} />
      <div>
        <b>{en ? "We use cookies" : "Наш сайт использует cookie"}</b>
        <p>
          {en
            ? "They keep you signed in."
            : "Без них никуда — они помогают оставаться в аккаунте."}{" "}
          <button type="button" onClick={() => more(true)}>
            {en ? "Learn more" : "Подробнее"}
          </button>
        </p>
      </div>
      <button
        type="button"
        className="agree"
        onClick={() => {
          try {
            localStorage.setItem(key, "1");
          } catch {}
          setOpen(false);
        }}
      >
        {en ? "Got it" : "Согласен"}
      </button>
      {show && (
        <DocumentDialog en={en} page="cookies" close={() => more(false)} />
      )}
    </div>
  );
}
