import type { Speech } from "../components/PromptBox";

type Recognition = Speech & { interimResults: boolean };
type Engine = new () => Recognition;
export function speechEngine() {
  const w = window as Window & {
    SpeechRecognition?: Engine;
    webkitSpeechRecognition?: Engine;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

type Events = {
  text: (final: string, interim: string) => void;
  warning: (type: "speech" | "device" | "limit") => void;
  complete: (blob: Blob) => void;
  stopping: () => void;
};

export class Capture {
  private recorder: MediaRecorder;
  private chunks: Blob[] = [];
  private since = 0;
  private elapsed = 0;
  private timer?: number;
  private recognition?: Recognition;
  private speechDone: Promise<void> = Promise.resolve();
  private listening = false;
  private finishing = false;
  private context?: AudioContext;
  analyser?: AnalyserNode;
  constructor(
    private stream: MediaStream,
    private lang: string,
    private maxSeconds: number,
    private events: Events,
  ) {
    const type = [
      "audio/webm;codecs=opus",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ].find((x) => MediaRecorder.isTypeSupported(x));
    this.recorder = new MediaRecorder(stream, {
      mimeType: type || "",
      audioBitsPerSecond: 64000,
    });
  }
  get seconds() {
    return (
      (this.elapsed + (this.since ? performance.now() - this.since : 0)) / 1000
    );
  }
  start(transcribe: boolean) {
    const rec = this.recorder;
    rec.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data);
    };
    rec.onstop = async () => {
      this.stop();
      await this.speechDone;
      this.abortSpeech();
      this.events.complete(
        new Blob(this.chunks, { type: this.chunks[0]?.type || rec.mimeType }),
      );
      this.chunks = [];
    };
    const interrupted = () => {
      if (!this.finishing) {
        this.events.warning("device");
        this.stop();
      }
    };
    rec.onerror = interrupted;
    this.stream.getAudioTracks()[0].onended = interrupted;
    rec.start(3000);
    this.since = performance.now();
    this.timer = window.setInterval(() => {
      if (this.seconds >= this.maxSeconds) {
        this.events.warning("limit");
        this.stop();
      }
    }, 300);
    try {
      const ac = (this.context = new AudioContext());
      this.analyser = ac.createAnalyser();
      this.analyser.fftSize = 512;
      ac.createMediaStreamSource(this.stream).connect(this.analyser);
    } catch {
      /* Level metering is optional. */
    }
    this.listening = transcribe;
    this.listen();
  }
  private listen() {
    if (
      !this.listening ||
      this.finishing ||
      this.recorder.state !== "recording"
    )
      return;
    const Engine = speechEngine();
    if (!Engine) return;
    try {
      const s = (this.recognition = new Engine());
      s.lang = this.lang;
      s.interimResults = true;
      s.continuous = true;
      let done: () => void;
      this.speechDone = new Promise<void>((resolve) => {
        done = resolve;
      });
      s.onresult = (e) => {
        if (this.recognition !== s) return;
        const final: string[] = [],
          partial: string[] = [];
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          (r.isFinal ? final : partial).push(r[0].transcript.trim());
        }
        this.events.text(final.join(" "), partial.join(" "));
      };
      s.onend = () => {
        done();
        if (this.recognition !== s) return;
        this.recognition = undefined;
        if (!this.finishing)
          window.setTimeout(() => {
            if (!this.recognition) this.listen();
          }, 350);
      };
      s.onerror = (event) => {
        if (this.recognition !== s) return;
        if (
          event?.error === "no-speech" ||
          this.finishing ||
          this.recorder.state === "paused"
        ) {
          s.onend();
          return;
        }
        this.listening = false;
        this.events.text("", "");
        this.events.warning("speech");
        s.onend();
      };
      s.start(this.stream.getAudioTracks()[0]);
    } catch {
      this.listening = false;
      this.abortSpeech();
      this.events.warning("speech");
    }
  }
  private abortSpeech() {
    const s = this.recognition;
    this.recognition = undefined;
    try {
      s?.abort();
    } catch {}
    this.speechDone = Promise.resolve();
  }
  private endSpeech() {
    const s = this.recognition;
    if (!s) return;
    try {
      s.stop();
      this.speechDone = Promise.race([
        this.speechDone,
        new Promise<void>((resolve) => window.setTimeout(resolve, 1400)),
      ]);
    } catch {
      this.abortSpeech();
    }
  }
  private freeze() {
    if (this.since) this.elapsed += performance.now() - this.since;
    this.since = 0;
  }
  pause() {
    if (this.finishing) return;
    this.recorder.pause();
    this.freeze();
    this.endSpeech();
    this.stream.getAudioTracks()[0].enabled = false;
  }
  resume() {
    if (this.finishing) return;
    this.abortSpeech();
    this.stream.getAudioTracks()[0].enabled = true;
    this.recorder.resume();
    this.events.text("", "");
    this.since = performance.now();
    this.listen();
  }
  stop() {
    if (this.finishing) return;
    this.finishing = true;
    this.freeze();
    clearInterval(this.timer);
    this.events.stopping();
    this.endSpeech();
    if (this.recorder.state !== "inactive") this.recorder.stop();
    this.stream.getTracks().forEach((track) => track.stop());
    void this.context?.close();
  }
}
