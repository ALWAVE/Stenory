import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { readAudio } from "../services/audio";
import { useApp } from "./context";

export function AudioPlayer({
  id,
  blob,
  title,
}: {
  id?: string;
  blob?: Blob;
  title: string;
}) {
  const { t } = useApp();
  const [file, set] = useState<{ url: string; extension: string } | null>();
  useEffect(() => {
    let alive = true,
      url = "";
    set(undefined);
    async function load() {
      const data = blob || (id && (await readAudio(id)));
      if (!alive) return;
      if (!data) {
        set(null);
        return;
      }
      url = URL.createObjectURL(data);
      set({
        url,
        extension: data.type.includes("mp4")
          ? "m4a"
          : data.type.includes("ogg")
            ? "ogg"
            : "webm",
      });
    }
    load().catch(() => {
      if (alive) set(null);
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, blob]);
  if (!file)
    return file === null ? (
      <p role="alert">
        {t(
          "Аудио недоступно в этом браузере",
          "Audio unavailable in this browser",
        )}
      </p>
    ) : null;
  const label = t("Скачать запись", "Download recording");
  return (
    <div className="audioPlayback">
      <audio
        controls
        preload="metadata"
        src={file.url}
        aria-label={t("Запись встречи", "Meeting recording")}
      />
      <a
        className="icon"
        aria-label={label}
        title={label}
        download={title + "." + file.extension}
        href={file.url}
      >
        <Download size={17} />
      </a>
    </div>
  );
}
