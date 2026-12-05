import { ITButton, ITFlex, ITSlider, ITText } from "@axzydev/axzy_ui_system";
import { LuPause, LuPlay, LuSkipBack, LuSkipForward, LuVolume2, LuVolumeX } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import { LangostinAvatar } from "@shared/ui/langostin";
import { usePrefersReducedMotion } from "@shared/lib/usePrefersReducedMotion";
import type { useChristmasMusic } from "../lib/useChristmasMusic";

type Music = ReturnType<typeof useChristmasMusic>;

/** Mini reproductor de villancicos: canción actual, controles, volumen y lista. */
export default function MusicPlayer({ music }: { music: Music }) {
  const { t } = useTranslation("langostin");
  const reduced = usePrefersReducedMotion();
  const silent = music.muted || music.volume === 0;

  return (
    <div className="relative z-[1] flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
      {/* Ahora suena */}
      <ITFlex
        align="center"
        gap={3}
        className="rounded-2xl bg-[color-mix(in_srgb,currentColor_5%,transparent)] px-4 py-3"
      >
        <LangostinAvatar anim="dj" size={56} animated={!reduced && music.playing} />
        <ITFlex direction="column" gap={0.5} className="min-w-0 flex-1">
          <ITText muted className="!text-[11px] font-bold uppercase tracking-[0.06em]">
            {music.playing ? t("help.music.nowPlaying") : t("help.music.paused")}
          </ITText>
          <ITText className="truncate !text-[15px] font-bold leading-tight">
            {t(`help.music.songs.${music.songIds[music.song]}`)}
          </ITText>
        </ITFlex>
      </ITFlex>

      {/* Controles */}
      <ITFlex align="center" justify="center" gap={2}>
        <ITButton variant="text" color="secondary" onClick={music.prev} ariaLabel={t("help.music.prev")} title={t("help.music.prev")}>
          <LuSkipBack size={20} />
        </ITButton>
        <ITButton
          variant="filled"
          color="primary"
          onClick={music.toggle}
          ariaLabel={music.playing ? t("help.music.pause") : t("help.music.play")}
          title={music.playing ? t("help.music.pause") : t("help.music.play")}
        >
          {music.playing ? <LuPause size={20} /> : <LuPlay size={20} />}
        </ITButton>
        <ITButton variant="text" color="secondary" onClick={music.next} ariaLabel={t("help.music.next")} title={t("help.music.next")}>
          <LuSkipForward size={20} />
        </ITButton>
      </ITFlex>

      {/* Volumen */}
      <ITFlex align="center" gap={2}>
        <ITButton
          variant="text"
          color="secondary"
          size="sm"
          onClick={music.toggleMute}
          ariaLabel={silent ? t("help.music.unmute") : t("help.music.mute")}
          title={silent ? t("help.music.unmute") : t("help.music.mute")}
        >
          {silent ? <LuVolumeX size={18} /> : <LuVolume2 size={18} />}
        </ITButton>
        <ITSlider
          className="min-w-0 flex-1"
          value={music.muted ? 0 : Math.round(music.volume * 100)}
          onChange={(v) => music.setVolume(v / 100)}
          min={0}
          max={100}
          step={5}
        />
      </ITFlex>

      {/* Lista de reproducción */}
      <ITText muted className="mt-1 !text-[11px] font-bold uppercase tracking-[0.06em]">
        {t("help.music.playlist")}
      </ITText>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {music.songIds.map((id, i) => {
          const current = i === music.song;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => music.play(i)}
                aria-current={current}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                  current
                    ? "bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)] font-bold text-[color:var(--color-primary)]"
                    : "hover:bg-[color-mix(in_srgb,currentColor_6%,transparent)]"
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[12px]">
                  {current && music.playing ? <LuPlay size={13} /> : i + 1}
                </span>
                <ITText as="span" className="min-w-0 flex-1 truncate !text-[13.5px]">
                  {t(`help.music.songs.${id}`)}
                </ITText>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
