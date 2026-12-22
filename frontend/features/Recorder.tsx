import { useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, Square } from "lucide-react";
import { Capture, speechEngine } from "../services/capture";
import { plans } from "../services/mock";
import { Select } from "../components/ui/Select";
import { useApp, Dialog } from "./context";
import { AudioPlayer } from "./AudioPlayer";

type Phase = "idle" | "setup" | "waiting" | "live" | "paused" | "saving";
function clock(seconds: number) {
  const s = Math.floor(seconds);
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function Recorder({
  disabled,
  onActive,
  onText,
  onFinish,
}: {
  disabled: boolean;
  onActive: (v: boolean) => void;
  onText: (value: string) => void;
  onFinish: (blob: Blob, redirect: boolean) => Promise<void>;
}) {
  const { d, t, en, notify } = useApp();
  const max = plans.find((p) => p.name === d.plan)?.duration || 15;
  const [phase, set] = useState<Phase>("idle");
  const [devices, list] = useState<MediaDeviceInfo[]>([]);
  const [device, choose] = useState("");
  const [transcribe, enable] = useState(false);
  const [warning, warn] = useState("");
  const [backup, keep] = useState<Blob>();
  const [partial, preview] = useState("");
  const [elapsed, tick] = useState(0);
  const capture = useRef<Capture | null>(null);
  const mounted = useRef(true);
  const attempt = useRef(0);
  const meter = useRef<HTMLCanvasElement>(null);
  const live = phase === "live",
    paused = phase === "paused";
  const engine = speechEngine();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      attempt.current++;
      capture.current?.stop();
    };
  }, []);
  useEffect(() => {
    if (!live && !paused && phase !== "saving" && !backup) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [phase, live, paused, backup]);
  useEffect(() => {
    if (!live && !paused) return;
    const session = capture.current!;
    const ctx = meter.current?.getContext("2d");
    const analyser = session.analyser;
    const samples = new Uint8Array(analyser?.fftSize || 512);
    const bars = Array(28).fill(2);
    function update() {
      tick(session.seconds);
      if (!ctx || !analyser) return;
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const x of samples) peak = Math.max(peak, Math.abs(x - 128));
      bars.shift();
      bars.push(paused ? 2 : Math.min(32, 2 + peak * 0.65));
      ctx.clearRect(0, 0, 168, 36);
      ctx.fillStyle = getComputedStyle(ctx.canvas).color;
      bars.forEach((h, i) => ctx.fillRect(i * 6, 18 - h / 2, 3, h));
    }
    update();
    if (paused) return;
    const timer = setInterval(update, 65);
    return () => clearInterval(timer);
  }, [live, paused]);
  function reset() {
    attempt.current++;
    set("idle");
    onActive(false);
    preview("");
    enable(false);
  }
  async function setup() {
    warn("");
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      warn(
        t(
          "Запись недоступна. Откройте приложение по HTTPS в браузере с поддержкой записи.",
          "Recording unavailable. Use HTTPS and a supported browser.",
        ),
      );
      return;
    }
    set("setup");
    try {
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(
        (x) =>
          x.kind === "audioinput" && x.deviceId && x.deviceId !== "default",
      );
      list(inputs);
      if (!inputs.some((x) => x.deviceId === device)) choose("");
    } catch {
      list([]);
      choose("");
    }
  }
  async function discover() {
    const id = ++attempt.current;
    set("waiting");
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((x) => x.stop());
      if (attempt.current === id && mounted.current) await setup();
    } catch {
      if (attempt.current !== id) return;
      reset();
      warn(
        t(
          "Проверьте доступ к микрофону в браузере.",
          "Check microphone permissions in the browser.",
        ),
      );
    }
  }
  async function finish(blob: Blob) {
    try {
      if (!blob.size) {
        warn(
          t(
            "Нет звука для сохранения. Проверьте микрофон.",
            "No audio data. Check your microphone.",
          ),
        );
        return;
      }
      await onFinish(blob, mounted.current);
      keep(undefined);
    } catch {
      keep(blob);
      warn(
        t(
          "Не удалось сохранить запись. Скачайте её до выхода со страницы.",
          "Recording could not be saved. Download it before leaving.",
        ),
      );
    } finally {
      capture.current = null;
      reset();
    }
  }
  async function start() {
    const id = ++attempt.current;
    set("waiting");
    onActive(true);
    warn("");
    tick(0);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: device ? { deviceId: { exact: device } } : true,
      });
      if (attempt.current !== id || !mounted.current) {
        stream.getTracks().forEach((x) => x.stop());
        return;
      }
      const session = new Capture(stream, en ? "en-US" : "ru-RU", max * 60, {
        text: (final, interim) => {
          if (final) onText(final);
          preview(interim);
        },
        warning: (kind) => {
          if (kind === "speech")
            warn(
              t(
                "Распознавание недоступно. Запись звука продолжается.",
                "Speech recognition unavailable. Audio recording continues.",
              ),
            );
          else
            notify(
              kind === "limit"
                ? t("Достигнут лимит записи", "Recording limit reached")
                : t("Микрофон отключён", "Microphone disconnected"),
            );
        },
        stopping: () => set("saving"),
        complete: (blob) => {
          warn("");
          void finish(blob);
        },
      });
      capture.current = session;
      session.start(transcribe);
      set("live");
    } catch (e) {
      stream?.getTracks().forEach((x) => x.stop());
      if (attempt.current !== id) return;
      capture.current = null;
      reset();
      warn(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? t(
              "Разрешите доступ к микрофону в настройках браузера и повторите.",
              "Allow microphone access in browser settings and retry.",
            )
          : t(
              "Не удалось начать запись. Проверьте микрофон и повторите.",
              "Cannot start recording. Check your microphone and retry.",
            ),
      );
    }
  }
  return (
    <>
      {phase === "idle" && !backup && (
        <button className="recordStart" disabled={disabled} onClick={setup}>
          <Mic size={15} />
          {t("Записать", "Record")}
        </button>
      )}
      {(phase === "setup" || phase === "waiting") && (
        <Dialog title={t("Запись встречи", "Record meeting")} onDismiss={reset}>
          <div className="micSetup">
            <p>
              {t(
                "Записывается только микрофон. Аудио хранится в этом браузере. Предупредите участников о записи.",
                "Only microphone audio is recorded and stored in this browser. Inform participants before recording.",
              )}
            </p>
            <Select
              aria-label={t("Микрофон", "Microphone")}
              value={device}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">
                {t("Системный микрофон", "Default microphone")}
              </option>
              {devices.map((x, i) => (
                <option key={x.deviceId} value={x.deviceId}>
                  {x.label || t("Микрофон ", "Microphone ") + (i + 1)}
                </option>
              ))}
            </Select>
            {!devices.length && (
              <button
                className="btn"
                disabled={phase === "waiting"}
                onClick={discover}
              >
                {t(
                  "Разрешить доступ и показать микрофоны",
                  "Allow access and show microphones",
                )}
              </button>
            )}
            <label>
              <input
                type="checkbox"
                checked={transcribe}
                disabled={!engine || phase === "waiting"}
                onChange={(e) => enable(e.target.checked)}
              />
              {t("Расшифровывать речь", "Transcribe speech")}
            </label>
            <small>
              {!engine
                ? t(
                    "Распознавание речи в этом браузере недоступно.",
                    "Speech recognition is unavailable in this browser.",
                  )
                : t(
                    "Браузер может отправлять речь внешнему сервису и использовать системный микрофон для распознавания.",
                    "The browser may send speech to an external service and use its default microphone for recognition.",
                  )}
            </small>
            <button
              className="primary"
              disabled={phase === "waiting"}
              onClick={start}
            >
              <Mic size={15} />
              {phase === "waiting"
                ? t("Ожидаем доступ…", "Waiting for access…")
                : t("Начать запись", "Start recording")}
            </button>
            <small>
              {t("До ", "Up to ")}
              {max}
              {t(" мин на встречу", " min per meeting")}
            </small>
          </div>
        </Dialog>
      )}
      {(live || paused) && (
        <div className="liveControls">
          <span className="recordTime">
            <span className={paused ? "pausedDot" : "liveDot"} />
            {clock(elapsed)}
          </span>
          <canvas aria-hidden width={168} height={36} ref={meter} />
          <button
            className="icon"
            aria-label={live ? t("Пауза", "Pause") : t("Продолжить", "Resume")}
            title={live ? t("Пауза", "Pause") : t("Продолжить", "Resume")}
            onClick={() => {
              if (live) capture.current?.pause();
              else capture.current?.resume();
              set(live ? "paused" : "live");
            }}
          >
            {live ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button
            className="finishRecording"
            onClick={() => capture.current?.stop()}
          >
            <Square size={11} fill="currentColor" />
            {t("Завершить", "Finish")}
          </button>
        </div>
      )}
      {phase === "saving" && (
        <span role="status">{t("Сохраняем запись…", "Saving recording…")}</span>
      )}
      {partial && live && <p className="liveCaption">{partial}</p>}
      {warning && (
        <p className="recWarning" role="alert">
          {warning}
        </p>
      )}
      {backup && (
        <div className="recBackup">
          <AudioPlayer blob={backup} title="Stonary" />
          <button
            className="btn"
            onClick={() => {
              set("saving");
              onActive(true);
              void finish(backup);
            }}
          >
            {t("Повторить сохранение", "Retry save")}
          </button>
        </div>
      )}
    </>
  );
}
