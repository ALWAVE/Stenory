"use client";
import { useEffect, useRef, useState } from "react";
import { modes } from "../services/mock";
import { useApp } from "../features/context";
import VoicePill from "./VoiceRecording";
import OriginalBar from "./OriginalBar";
import {
  Attachment01Icon,
  File02Icon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
export type Speech = {
  lang: string;
  continuous: boolean;
  start(track?: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
  onerror: (event?: { error: string }) => void;
  onend: () => void;
  onresult: (e: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
};
type Engine = new () => Speech;
export default function PromptBar({
  draft,
  setDraft,
  onSend,
  busy,
  en,
  sample,
  hint,
  extraReady,
  onRecording,
  capturing,
}: {
  draft: string;
  setDraft: (s: string) => void;
  onSend: () => void;
  busy: boolean;
  en: boolean;
  sample?: string;
  hint?: string;
  extraReady?: boolean;
  capturing?: boolean;
  onRecording?: (v: boolean) => void;
}) {
  const { d, mode, setMode } = useApp();
  const [cycle, setCycle] = useState(0),
    [active, setActive] = useState(false),
    [error, setError] = useState(false);
  useEffect(() => onRecording?.(active), [active, onRecording]);
  const speech = useRef<Speech | null>(null),
    current = useRef(draft);
  current.current = draft;
  const w = window as Window & {
    SpeechRecognition?: Engine;
    webkitSpeechRecognition?: Engine;
  };
  const Engine = w.SpeechRecognition || w.webkitSpeechRecognition;
  useEffect(
    () => () => {
      const s = speech.current;
      speech.current = null;
      s?.abort();
    },
    [],
  );
  const mic = en ? "Voice input" : "Голосовой ввод";
  const placeholder = en
    ? "Paste your meeting transcript..."
    : "Вставьте расшифровку встречи...";
  const action = sample
    ? en
      ? "Analyze"
      : "Анализировать"
    : en
      ? "Retry"
      : "Повторить";
  const [ink, setInk] = useState("#fafafa");
  function start() {
    setInk(
      getComputedStyle(document.documentElement).colorScheme === "dark"
        ? "#fafafa"
        : "#19191b",
    );
    if (!Engine) return;
    setActive(true);
    setError(false);
    const s = (speech.current = new Engine());
    s.lang = en ? "en-US" : "ru-RU";
    s.continuous = true;
    s.onresult = (e) => {
      if (speech.current !== s) return;
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal)
          current.current +=
            (current.current ? " " : "") + e.results[i][0].transcript;
      setDraft(current.current);
    };
    s.onend = () => {
      if (speech.current === s) {
        speech.current = null;
        setActive(false);
        setCycle((n) => n + 1);
      }
    };
    s.onerror = () => {
      if (speech.current === s) {
        setError(true);
        s.onend();
      }
    };
    try {
      s.start();
    } catch {
      s.onerror();
    }
  }
  const consent = useRef(false);
  const warning = en
    ? "Your browser may send speech to an external service. Enable voice input?"
    : "Браузер может передавать речь внешнему сервису. Включить голосовой ввод?";
  const voice =
    Engine && navigator.mediaDevices ? (
      <VoicePill
        key={cycle}
        ariaLabel={mic}
        reactive="mic"
        background="light-dark(#fff,#1c1c1e)"
        iconColor="light-dark(#454549,#d4d4d8)"
        accentColor={ink}
        beforeStart={() => (consent.current ||= window.confirm(warning))}
        onStart={start}
        onStop={({ reason }) => {
          if (reason === "mic-denied") setError(true);
          if (
            reason === "cancel" ||
            reason === "escape" ||
            reason === "mic-denied" ||
            reason === "unmount"
          ) {
            const s = speech.current;
            speech.current = null;
            s?.abort();
            setActive(false);
          } else speech.current?.stop();
        }}
      />
    ) : null;
  const entries = [
    ...(sample
      ? [
          {
            key: "sample",
            name: en ? "Try example" : "Пример",
            icon: File02Icon,
            text: sample,
          },
        ]
      : []),
    {
      key: "decision",
      name: en ? "Decision" : "Решение",
      icon: Calendar03Icon,
      text: en ? "Decision: " : "Решили: ",
    },
    {
      key: "task",
      name: en ? "Action item" : "Поручение",
      icon: File02Icon,
      text: en ? "Task: " : "Задача: ",
    },
  ];
  return (
    <>
      <OriginalBar
        className="stenoryBar mx-auto"
        value={draft}
        onValue={setDraft}
        voiceSlot={capturing ? null : voice}
        sendingLabel={action}
        recording={active || !!capturing}
        en={en}
        placeholder={hint || placeholder}
        extraReady={d.guest ? true : extraReady}
        width={740}
        busy={busy}
        onSend={onSend}
        sources={[
          {
            key: "file",
            name: en ? "Attach file" : "Прикрепить файл",
            description: "TXT, MD, SRT, VTT",
            attach: true,
            icon: Attachment01Icon,
          },
          ...entries,
        ]}
        commands={entries.map((row) => ({
          ...row,
          name: "/" + row.key,
          description: row.name,
        }))}
        insert={(key) => entries.find((row) => row.key === key)?.text || ""}
        models={[
          {
            key: "aether",
            name: "Aether",
            tag:
              d.aiReady !== undefined
                ? d.aiReady
                  ? d.model || "REG.Cloud"
                  : en
                    ? "Key required"
                    : "Нужен ключ"
                : en
                  ? "Local demo"
                  : "Локальное демо",
          },
        ]}
        efforts={[...modes]}
        defaultEffort={mode}
        onEffortChange={(x) => setMode(modes.find((v) => v === x)!)}
        background="light-dark(#fff,#19191b)"
        color="light-dark(#19191b,#fafafa)"
        menuBackground="light-dark(#fff,#19191b)"
      />
      {error && (
        <p role="alert">
          {en
            ? "Voice input unavailable. Continue typing."
            : "Голосовой ввод недоступен. Продолжите вручную."}
        </p>
      )}
    </>
  );
}
