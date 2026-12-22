import { useState } from "react";

import { motion } from "motion/react";
import {
  Check,
  Minus,
  Feather,
  Layers,
  Orbit,
  ChevronDown,
  CalendarCheck,
  NotebookTabs,
  Headphones,
  Users,
  Video,
  Sparkles,
  Download,
  History,
  ListChecks,
  AudioLines,
  Timer,
  Star,
  ShieldCheck,
} from "lucide-react";
import { Count, Segmented, EXPO } from "../components/ui/Corbel";
import { useApp } from "./context";
import { plans } from "../services/mock";
import "./pricing.css";

const number = (n: number) =>
  Math.round(n).toLocaleString("ru-RU").replace(/\s/g, "\u00a0");
const comparison = [
  [NotebookTabs, "Единицы анализа", "Analysis credits", "limit"],
  [AudioLines, "Транскрибация", "Transcription", "minutes"],
  [Timer, "Максимальная запись", "Max recording", "duration"],
  [History, "История встреч", "Meeting history", "all"],
  [ListChecks, "Управление задачами", "Task management", "all"],
  [Sparkles, "Продвинутый анализ", "Advanced analysis", "paid"],
  [Download, "Экспорт", "Export", "paid"],
  [CalendarCheck, "Интеграция календаря", "Calendar integration", "paid"],
  [Users, "Командное пространство", "Team workspace", "team"],
  [Video, "Интеграции видеоконференций", "Video conferencing", "team"],
  [Headphones, "Приоритетная поддержка", "Priority support", "team"],
] as const;

export function Plans() {
  const state = useApp();
  return <PlanCards t={state.t} account={state.d.guest ? undefined : state} />;
}

export function PlanCards({
  t,
  account,
}: {
  t: (ru: string, en: string) => string;
  account?: ReturnType<typeof useApp>;
}) {
  const d = account?.d;
  const Title = account ? "h1" : "h2";
  const Name = account ? "h2" : "h3";
  const [period, choose] = useState<"month" | "year">(d?.period || "month");
  const [compare, expand] = useState(false);
  const annual = period === "year";
  return (
    <section className="pricing">
      <Title>{t("Тарифные планы", "Choose a plan")}</Title>
      <Segmented
        label={t("Период", "Billing period")}
        items={[
          { id: "month", label: t("Месяц", "Monthly") },
          { id: "year", label: t("Год · −17%", "Yearly · −17%") },
        ]}
        value={period}
        onChange={choose}
      />
      <div className="tiers" id="tiers">
        {plans.map((p, i) => {
          const pro = p.name === "Pro";
          const Icon = [Feather, Layers, Orbit][i];
          const current =
            d &&
            (d.plan || "Free") === p.name &&
            (!p.price || period === (d.period || "month"));
          const price = annual ? (p.price * 10) / 12 : p.price;
          return (
            <motion.article
              key={p.name}
              aria-label={p.name}
              className={pro ? "pro" : ""}
              data-current={current}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, delay: i * 0.06, ease: EXPO }}
            >
              <div className="tierName">
                <Name>
                  <Icon size={20} />
                  {p.name}
                </Name>
                {pro && (
                  <span>
                    <Star size={11} fill="currentColor" />
                    {t("Популярный", "Popular")}
                  </span>
                )}
              </div>
              <div className="price">
                <Count duration={0.36} value={price} format={number} /> ₽{" "}
                <small>{t("/ мес.", "/ mo.")}</small>
              </div>
              <div className="bill">
                {!p.price
                  ? t("Всегда бесплатно", "Always free")
                  : annual
                    ? number(p.price * 10) + t(" ₽ за год", " ₽ billed yearly")
                    : t("Ежемесячная оплата", "Billed monthly")}
              </div>
              {!account ? (
                <button
                  className="primary"
                  disabled={!!p.price}
                  onClick={() => {
                    location.href = "/#register";
                  }}
                >
                  {p.price
                    ? t("Скоро", "Coming soon")
                    : t("Начать бесплатно", "Start free")}
                </button>
              ) : (
                <button
                  disabled={current || account.d.aiReady !== undefined}
                  className={current ? "btn" : "primary"}
                  onClick={async () => {
                    if (
                      await account.commit({
                        type: "plan",
                        plan: p.name,
                        period,
                      })
                    )
                      account.notify(
                        t("Выбран демо-тариф ", "Demo plan selected · ") +
                          p.name,
                      );
                  }}
                >
                  {current ? (
                    <>
                      <Check size={15} />
                      {t("Текущий план", "Current plan")}
                    </>
                  ) : account.d.aiReady !== undefined ? (
                    t("Скоро", "Coming soon")
                  ) : (
                    t("Выбрать ", "Choose ") + p.name
                  )}
                </button>
              )}
              {comparison.map(([, ru, en, key]) => {
                const text =
                  key === "limit"
                    ? number(p.limit)
                    : key === "minutes" || key === "duration"
                      ? number(p[key]) + t(" мин", " min")
                      : null;
                const yes =
                  text !== null ||
                  key === "all" ||
                  (key === "paid" && p.name !== "Free") ||
                  p.name === "Business";
                if (!compare && !yes) return null;
                return (
                  <div key={en} className="feature" data-included={yes}>
                    {yes ? <Check size={15} /> : <Minus size={15} />}
                    <span>{t(ru, en)}</span>
                    {text && <b>{text}</b>}
                  </div>
                );
              })}
            </motion.article>
          );
        })}
      </div>
      <button
        className="compare"
        aria-expanded={compare}
        aria-controls="tiers"
        onClick={() => expand(!compare)}
      >
        {compare
          ? t("Только включённые функции", "Included features only")
          : t("Сравнить все возможности", "Compare all features")}
        <ChevronDown size={16} />
      </button>
      <footer>
        <ShieldCheck size={15} />
        {!account
          ? t(
              "Списываем единицы только за успешный анализ. Платные тарифы скоро появятся.",
              "Only successful analyses count. Paid plans are coming soon.",
            )
          : account.d.aiReady !== undefined
            ? t(
                "Fast и Standart — 1 ед., Hight — 1,5, Max — 2. Оплата пока недоступна.",
                "Free plan active. Payments are not connected.",
              )
            : t(
                "Демо-режим. План меняет лимит анализов без списаний.",
                "Demo mode. Switching plans changes the analysis limit without payment.",
              )}
      </footer>
    </section>
  );
}
