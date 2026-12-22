"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  CalendarDays,
  NotebookPen,
  MessagesSquare,
  Eye,
} from "lucide-react";
import { DocumentLinks } from "./Documents";
import { CoverFlow, SourceRibbon } from "./CoverFlow";
import { PlanCards } from "./Plans";

import { Wordmark } from "../components/Brand";

const samples = [
  [
    CalendarDays,
    "Планёрка",
    "Planning",
    "Решили выпустить обновление в пятницу. Анна проверит новую форму входа до среды. Артём подготовит тестовый сервер к четвергу.",
    "We agreed to release on Friday. Anna will test sign-in by Wednesday. Artem will prepare the staging server by Thursday.",
  ],
  [
    MessagesSquare,
    "Встреча с клиентом",
    "Client call",
    "Клиент одобрил макет. До пятницы Илья отправит смету. Срок запуска пока открыт.",
    "The client approved the design. Ilya will send the estimate by Friday. The launch date is still open.",
  ],
  [
    NotebookPen,
    "Дизайн-ревью",
    "Design review",
    "Выбрали второй вариант главной страницы. Катя до среды адаптирует его для телефона. В четверг обсудим прототип.",
    "We chose the second homepage. Kate will adapt it for mobile by Wednesday. We will review the prototype on Thursday.",
  ],
] as const;

export function Cover({
  en,
  draft,
  change,
  demo,
}: {
  en: boolean;
  draft: string;
  change: (s: string) => void;
  demo: (submit: boolean) => void;
}) {
  const t = (ru: string, eng: string) => (en ? eng : ru);
  const [empty, warn] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const preview = en ? "/cover/workspace-en.png" : "/cover/workspace-ru.png";
  const [sample, select] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => setStill(localStorage.getItem("animations") === "off"), []);
  const results = [
    [
      t("Обновление выйдет в пятницу", "Release scheduled for Friday"),
      t(
        "Анна проверит форму входа до среды",
        "Anna will test sign-in by Wednesday",
      ),
      t(
        "Артём подготовит тестовый сервер к четвергу",
        "Artem will prepare staging by Thursday",
      ),
    ],
    [
      t("Клиент одобрил макет", "Client approved the design"),
      t(
        "Илья отправит смету до пятницы",
        "Ilya will send the estimate by Friday",
      ),
      t("Дата запуска пока не согласована", "Launch date still open"),
    ],
    [
      t("Команда выбрала второй макет главной", "Second homepage selected"),
      t(
        "Катя адаптирует макет для телефона до среды",
        "Kate will adapt the design for mobile by Wednesday",
      ),
      t(
        "В четверг команда обсудит прототип",
        "Team to review the prototype on Thursday",
      ),
    ],
  ];
  return (
    <div className="coverPage" data-still={still}>
      <div className="coverNav">
        <a href="#" aria-label="Stonary">
          <Wordmark />
        </a>
        <div className="coverAnchors">
          <a href="#how">{t("Как работает", "How it works")}</a>
          <a href="#pricing">{t("Тарифы", "Pricing")}</a>
        </div>
        <div className="coverActions">
          <button
            className="demoButton"
            type="button"
            onClick={() => demo(false)}
          >
            <Eye size={16} aria-hidden="true" />
            {t("Демо", "Demo")}
          </button>
          <a href="#login">{t("Войти", "Sign in")}</a>
          <a className="coverJoin" href="#register">
            {t("Регистрация", "Sign up")}
          </a>
        </div>
      </div>
      <div className="coverHero">
        <CoverFlow />
        <div className="coverContent">
          <h1>
            {t("Итоги встреч с", "Meeting notes with")} <span>Stonary</span>
          </h1>
          <p>
            {t(
              "ИИ выделит решения, задачи и сроки из разговора",
              "AI turns conversations into decisions, tasks and deadlines",
            )}
          </p>
          <form
            className="coverPrompt"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) {
                warn(true);
                field.current?.focus();
                return;
              }
              demo(true);
            }}
          >
            <textarea
              ref={field}
              rows={2}
              maxLength={8000}
              aria-label={t("Текст встречи", "Meeting text")}
              value={draft}
              placeholder={t(
                "Вставьте расшифровку встречи…",
                "Paste your meeting transcript…",
              )}
              onChange={(e) => {
                warn(false);
                change(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                  e.currentTarget.form?.requestSubmit();
              }}
            />
            <div>
              {empty && (
                <span role="alert">
                  {t("Добавьте текст встречи.", "Enter a transcript.")}
                </span>
              )}
              <button
                type="submit"
                aria-label={t("Начать анализ", "Start analysis")}
                title={t("Начать анализ", "Start analysis")}
              >
                <ArrowUp size={21} />
              </button>
            </div>
          </form>
          <div className="coverSuggestions">
            {samples.map(([Icon, ru, eng, text, english], i) => (
              <button
                type="button"
                key={ru}
                onClick={() => {
                  warn(false);
                  select(i);
                  change(t(text, english));
                  field.current?.focus();
                }}
              >
                <Icon size={15} />
                {t(ru, eng)}
              </button>
            ))}
          </div>
        </div>
        <SourceRibbon />
      </div>
      <div className="coverBody" id="how">
        <section className="coverDemo">
          <h2>{t("Как работает Stonary", "How Stonary works")}</h2>
          <a
            className="workspacePreview"
            href={preview}
            target="_blank"
            rel="noopener"
            aria-label={t(
              "Открыть скриншот приложения в полном размере",
              "Open full-size app screenshot",
            )}
          >
            <img
              src={preview}
              width={1800}
              height={1005}
              loading="lazy"
              alt={t(
                "Главная Stonary с расшифровкой планёрки перед анализом",
                "Stonary home with a planning transcript ready for analysis",
              )}
            />
          </a>
          <div className="demoTabs">
            {samples.map(([Icon, ru, eng], i) => (
              <button
                key={ru}
                aria-pressed={sample === i}
                onClick={() => select(i)}
              >
                <Icon size={16} />
                {t(ru, eng)}
              </button>
            ))}
          </div>
          <div className="demoExample" aria-live="polite">
            <div>
              <h3>{t("Расшифровка", "Transcript")}</h3>
              <p>{samples[sample][en ? 4 : 3]}</p>
            </div>
            <div>
              <h3>{t("Итоги встречи", "Meeting summary")}</h3>
              <strong>{results[sample][0]}</strong>
              <ul>
                {results[sample].slice(1).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
        <div id="pricing" className="coverPrices">
          <PlanCards t={t} />
        </div>
        <DocumentLinks en={en} />
      </div>
    </div>
  );
}
