import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MicrosoftTeamsIcon,
  SlackIcon,
  NotionIcon,
  DiscordIcon,
  TelegramIcon,
  GoogleDocIcon,
  WhatsappIcon,
  TrelloIcon,
} from "@hugeicons/core-free-icons";

const sources = [
  ["zoom", null],
  ["robotsguild", null],
  ["Microsoft Teams", MicrosoftTeamsIcon],
  ["slack", SlackIcon],
  ["Notion", NotionIcon],
  ["Discord", DiscordIcon],
  ["Telegram", TelegramIcon],
  ["Google Docs", GoogleDocIcon],
  ["WhatsApp", WhatsappIcon],
  ["Trello", TrelloIcon],
] as const;

export function SourceRibbon() {
  return (
    <div className="sourceRibbon">
      <div className="sourceMask">
        <div className="sourceTrack">
          {[0, 1, 2].map((n) => (
            <div key={n} aria-hidden={n !== 0}>
              {sources.map(([name, icon]) => (
                <span key={name} className={name}>
                  {name === "zoom" ? (
                    name
                  ) : icon ? (
                    <>
                      <HugeiconsIcon icon={icon} size={27} strokeWidth={2} />
                      {name}
                    </>
                  ) : (
                    <img
                      src="/cover/robotsguild.png"
                      alt={name}
                      width="155"
                      height="39"
                    />
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Draw in normalized coordinates. The soft backdrop needs no device-pixel scaling.
export function CoverFlow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    const hero = canvas.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      time = 0,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      visible = true;
    ctx.setTransform(canvas.width, 0, 0, canvas.height, 0, 0);
    function paint(t: number) {
      const c = ctx!;
      const a = Math.sin(t * 0.36),
        b = Math.cos(t * 0.28),
        d = Math.sin(t * 0.44 + 1);
      const base = c.createLinearGradient(0, 0.1, 0.76, 1);
      base.addColorStop(0, "#512738");
      base.addColorStop(0.5, "#973c4c");
      base.addColorStop(1, "#ca656b");
      c.fillStyle = base;
      c.fillRect(0, 0, 1, 1);
      function glow(cx: number, cy: number, r: number, color: string) {
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, color);
        g.addColorStop(1, color + "00");
        c.fillStyle = g;
        c.fillRect(0, 0, 1, 1);
      }
      glow(0.4 + 0.18 * a + x, 0.32 + 0.1 * b + y, 0.58, "#c85961");
      glow(0.99 + 0.12 * b + x, 0.02 + 0.11 * d + y, 0.56, "#ffd1bd");
      glow(0.12 + 0.09 * d, 0.12 + 0.14 * a, 0.38, "#b67880");
      c.beginPath();
      c.moveTo(0, 0.47 + 0.09 * a + y);
      c.bezierCurveTo(
        0.19,
        0.79 + 0.2 * b,
        0.32 + x,
        0.35 + 0.21 * d,
        0.54 + x,
        0.75 + 0.13 * a + y,
      );
      c.bezierCurveTo(
        0.73,
        0.99 + 0.17 * b,
        0.85,
        0.58 + 0.12 * d,
        1,
        0.65 + 0.13 * b,
      );
      c.lineTo(1, 1);
      c.lineTo(0, 1);
      c.closePath();
      const fold = c.createLinearGradient(0.07, 0.96, 0.91, 0.67);
      fold.addColorStop(0, "#260f20");
      fold.addColorStop(0.47, "#681f34");
      fold.addColorStop(1, "#e77a7700");
      c.fillStyle = fold;
      c.fill();
      glow(0.28 + 0.1 * b + x, 0.62 + 0.18 * a + y, 0.34, "#b74354");
      glow(0.64 + 0.17 * d, 0.82 + 0.12 * a, 0.29, "#631c31");
      glow(0.49, 0.31, 0.29, "#922f43");
    }
    function tick(now: number) {
      if (now - last >= 1000 / 30) {
        time += Math.min(now - last, 60) / 1000;
        last = now;
        x += (tx - x) * 0.075;
        y += (ty - y) * 0.075;
        paint(time);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (reduced.matches || localStorage.getItem("animations") === "off") {
        paint(0);
        return;
      }
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function move(e: PointerEvent) {
      const r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 0.24;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 0.21;
    }
    function reset() {
      tx = ty = 0;
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    paint(0);
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);
  return (
    <canvas
      aria-hidden="true"
      className="coverGradient"
      width={400}
      height={240}
      ref={ref}
    />
  );
}
