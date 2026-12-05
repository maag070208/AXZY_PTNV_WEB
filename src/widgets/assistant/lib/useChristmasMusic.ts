import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getState,
  isMusicAvailable,
  nextSong,
  pauseMusic,
  playSong,
  prevSong,
  selectSong,
  setMuted,
  setVolume,
  SONG_IDS,
  startMusic,
  stopMusic,
  subscribe,
} from "./christmasMusic";

const STORAGE_KEY = "ptnv-christmas-music";
const VOLUME_KEY = "ptnv-christmas-music-volume";
const SONG_KEY = "ptnv-christmas-music-song";

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* almacenamiento no disponible */
  }
};

/**
 * Música navideña opcional. Empieza apagada; la preferencia (encendida, volumen y
 * última canción) persiste y, si estaba encendida, se reanuda en la primera
 * interacción (los navegadores bloquean el autoplay). Solo actúa cuando `enabled`
 * es true (temporada navideña). Úsese una sola vez (en el asistente).
 */
export const useChristmasMusic = (enabled: boolean) => {
  const available = enabled && isMusicAvailable();
  const snap = useSyncExternalStore(subscribe, getState, getState);
  // Encendida por defecto en temporada; solo se queda apagada si el usuario la apagó.
  const [wanted, setWanted] = useState<boolean>(() => read(STORAGE_KEY) !== "0");
  // ¿Sonaba antes de ocultarse la pestaña?
  const resumeOnVisible = useRef(false);

  // Restaurar volumen y última canción guardados
  useEffect(() => {
    if (!available) return;
    const v = Number(read(VOLUME_KEY));
    if (read(VOLUME_KEY) !== null && Number.isFinite(v)) setVolume(v);
    const s = Number(read(SONG_KEY));
    if (read(SONG_KEY) !== null && Number.isInteger(s) && s >= 0 && s < SONG_IDS.length) selectSong(s);
  }, [available]);

  // Persistir volumen y canción
  useEffect(() => {
    if (available) write(VOLUME_KEY, String(snap.volume));
  }, [available, snap.volume]);
  useEffect(() => {
    if (available) write(SONG_KEY, String(snap.song));
  }, [available, snap.song]);

  // Reanudar tras el primer gesto si estaba encendida
  useEffect(() => {
    if (!available || !wanted || snap.playing) return;
    const go = () => {
      startMusic();
    };
    window.addEventListener("pointerdown", go, { once: true });
    window.addEventListener("keydown", go, { once: true });
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [available, wanted, snap.playing]);

  // Pausar con la pestaña oculta y reanudar al volver
  useEffect(() => {
    if (!available) return;
    const onVis = () => {
      if (document.hidden) {
        resumeOnVisible.current = getState().playing;
        if (resumeOnVisible.current) pauseMusic();
      } else if (resumeOnVisible.current) {
        resumeOnVisible.current = false;
        startMusic();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [available]);

  // Detener si deja de ser temporada y al desmontar
  useEffect(() => {
    if (!available) stopMusic();
  }, [available]);
  useEffect(() => () => stopMusic(), []);

  const remember = (on: boolean) => {
    setWanted(on);
    write(STORAGE_KEY, on ? "1" : "0");
  };

  /** Play / pausa */
  const toggle = useCallback(() => {
    if (getState().playing) {
      pauseMusic();
      remember(false);
    } else if (startMusic()) {
      remember(true);
    }
  }, []);

  const play = useCallback((index: number) => {
    if (playSong(index)) remember(true);
  }, []);
  const next = useCallback(() => {
    nextSong();
    remember(true);
  }, []);
  const prev = useCallback(() => {
    prevSong();
    remember(true);
  }, []);
  const toggleMute = useCallback(() => setMuted(!getState().muted), []);

  return {
    available,
    playing: snap.playing,
    song: snap.song,
    songIds: SONG_IDS,
    volume: snap.volume,
    muted: snap.muted,
    toggle,
    play,
    next,
    prev,
    setVolume,
    toggleMute,
  };
};
