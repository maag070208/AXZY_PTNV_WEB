/**
 * Motor de música navideña sintetizada con Web Audio (sin archivos de audio).
 * Melodías de dominio público con ondas square/triangle y sonido chiptune 8-bit (series de luces navideñas) y
 * planificación con anticipación (lookahead) para un tempo estable.
 */

type Note = readonly [midi: number, beats: number]; // midi 0 = silencio
export type SongId = "jingleBells" | "weWish" | "joy" | "deckHalls" | "adeste" | "silentNight";

interface Song {
  /** Clave i18n del nombre (music.songs.<id>) */
  id: SongId;
  bpm: number;
  /** Tónica (MIDI) usada para derivar el bajo */
  tonic: number;
  notes: readonly Note[];
}

// Popurrí de villancicos de dominio público
const SONGS: readonly Song[] = [
  {
    // Jingle Bells (estribillo)
    id: "jingleBells",
    bpm: 152,
    tonic: 60,
    notes: [
      [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2],
      [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
      [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
      [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    ],
  },
  {
    // We Wish You a Merry Christmas
    id: "weWish",
    bpm: 144,
    tonic: 55,
    notes: [
      [74, 1],
      [79, 1], [79, 0.5], [81, 0.5], [79, 0.5], [78, 0.5],
      [76, 1], [76, 1], [76, 1],
      [81, 1], [81, 0.5], [83, 0.5], [81, 0.5], [79, 0.5],
      [78, 1], [74, 1], [74, 1],
      [83, 1], [83, 0.5], [84, 0.5], [83, 0.5], [81, 0.5],
      [79, 1], [76, 1], [74, 0.5], [74, 0.5],
      [76, 1], [81, 1], [78, 1],
      [79, 3],
    ],
  },
  {
    // Joy to the World
    id: "joy",
    bpm: 140,
    tonic: 60,
    notes: [
      [84, 1], [83, 0.75], [81, 0.25], [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 2],
      [79, 1], [81, 1], [81, 1], [83, 1], [83, 1], [84, 2],
    ],
  },
  {
    // Deck the Halls
    id: "deckHalls",
    bpm: 148,
    tonic: 60,
    notes: [
      [79, 1.5], [77, 0.5], [76, 1], [74, 1],
      [72, 1], [74, 1], [76, 1], [72, 1],
      [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5],
      [72, 1], [71, 1], [72, 2],
    ],
  },
  {
    // Adeste Fideles
    id: "adeste",
    bpm: 128,
    tonic: 55,
    notes: [
      [79, 1], [79, 2], [74, 1], [79, 1], [81, 2], [74, 2],
      [83, 1], [81, 1], [83, 1], [84, 1], [83, 2], [81, 1], [79, 1], [79, 3],
    ],
  },
  {
    // Noche de Paz (más lenta, 3/4)
    id: "silentNight",
    bpm: 84,
    tonic: 60,
    notes: [
      [79, 1.5], [81, 0.5], [79, 1], [76, 3],
      [79, 1.5], [81, 0.5], [79, 1], [76, 3],
      [86, 2], [86, 1], [83, 3],
      [84, 2], [84, 1], [79, 3],
      [81, 2], [81, 1], [84, 1.5], [83, 0.5], [81, 1],
      [79, 1.5], [81, 0.5], [79, 1], [76, 3],
    ],
  },
];

/** Ids de las canciones, en orden de la lista de reproducción. */
export const SONG_IDS: readonly SongId[] = SONGS.map((song) => song.id);

const MASTER_VOLUME = 0.06; // ganancia máxima (volumen 100%)
const LOOKAHEAD_SEC = 0.15;
const TICK_MS = 30;
const RAMP_SEC = 0.04; // rampa corta para evitar clics

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type AudioCtor = typeof AudioContext;
const getCtor = (): AudioCtor | undefined =>
  typeof window === "undefined"
    ? undefined
    : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext);

/** ¿El navegador soporta Web Audio? */
export const isMusicAvailable = (): boolean => !!getCtor();

export interface MusicState {
  song: number;
  playing: boolean;
  /** 0..1 */
  volume: number;
  muted: boolean;
}

let state: MusicState = { song: 0, playing: false, volume: 0.7, muted: false };
const listeners = new Set<() => void>();

const setState = (patch: Partial<MusicState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

/** Estado actual (referencia estable entre cambios, apto para useSyncExternalStore). */
export const getState = (): MusicState => state;
export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** Ganancia de la canción en curso: al saltar de canción se corta para no encimar notas. */
let songGain: GainNode | null = null;
let timer: number | null = null;
let noteIdx = 0;
let beatPos = 0;
let nextTime = 0;

const targetGain = () => (state.muted ? 0 : state.volume * MASTER_VOLUME);

/** Nota "beep" chiptune: ataque inmediato, mantenida y corte rápido (staccato). */
const beep = (
  c: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  midi: number,
  when: number,
  dur: number,
  vol: number,
) => {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = midiToFreq(midi);
  g.gain.setValueAtTime(vol, when);
  g.gain.setValueAtTime(vol, when + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g).connect(out);
  osc.start(when);
  osc.stop(when + dur + 0.02);
};

/** Bajo: tónica si la melodía pertenece a la tríada de la tónica; si no, dominante. */
const bassFor = (song: Song, midi: number) => {
  const rel = (((midi - song.tonic) % 12) + 12) % 12;
  const root = [0, 4, 7].includes(rel) ? song.tonic : song.tonic + 7;
  return root - 12;
};

/** Corta lo ya programado a futuro y abre una ganancia nueva para la canción. */
const resetSongGain = () => {
  if (!ctx || !master) return;
  const old = songGain;
  if (old) {
    const t = ctx.currentTime;
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(old.gain.value, t);
    old.gain.linearRampToValueAtTime(0, t + 0.02);
    window.setTimeout(() => old.disconnect(), 120);
  }
  songGain = ctx.createGain();
  songGain.connect(master);
};

const schedule = () => {
  if (!ctx || !songGain) return;
  while (nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
    const song = SONGS[state.song];
    const [midi, beats] = song.notes[noteIdx];
    const secPerBeat = 60 / song.bpm;
    const dur = beats * secPerBeat;
    if (midi > 0) {
      beep(ctx, songGain, "square", midi, nextTime, dur * 0.85, 0.5);
      // Bajo triangular en cada tiempo fuerte (inicio de pulso entero, cada 2 tiempos)
      if (Number.isInteger(beatPos) && beatPos % 2 === 0) {
        beep(ctx, songGain, "triangle", bassFor(song, midi), nextTime, Math.min(2, Math.max(beats, 1)) * secPerBeat * 0.9, 0.9);
      }
    }
    nextTime += dur;
    beatPos += beats;
    noteIdx += 1;
    if (noteIdx >= song.notes.length) {
      // Al terminar pasa a la siguiente (loop de la lista)
      noteIdx = 0;
      beatPos = 0;
      nextTime += secPerBeat; // breve respiro entre villancicos
      setState({ song: (state.song + 1) % SONGS.length });
    }
  }
};

const clearTimer = () => {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
};

const wrap = (i: number) => ((i % SONGS.length) + SONGS.length) % SONGS.length;

/** Elige canción sin reproducir (si ya suena, salta a ella). */
export const selectSong = (index: number) => {
  const next = wrap(index);
  const changed = next !== state.song;
  noteIdx = 0;
  beatPos = 0;
  if (changed) setState({ song: next });
  if (ctx && state.playing) {
    resetSongGain();
    nextTime = ctx.currentTime + 0.05;
  }
};

/** Inicia (o reanuda) la música. Debe llamarse dentro de un gesto del usuario. */
export const startMusic = (): boolean => {
  const Ctor = getCtor();
  if (!Ctor) return false;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = targetGain();
    // Filtro paso bajo suave para que el square no raspe
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3500;
    master.connect(lp).connect(ctx.destination);
    songGain = null;
  }
  void ctx.resume();
  if (!songGain) resetSongGain();
  nextTime = Math.max(nextTime, ctx.currentTime + 0.05);
  clearTimer();
  timer = window.setInterval(schedule, TICK_MS);
  setState({ playing: true });
  schedule();
  return true;
};

/** Reproduce una canción concreta (gesto del usuario). */
export const playSong = (index: number): boolean => {
  if (!ctx) {
    noteIdx = 0;
    beatPos = 0;
    nextTime = 0;
    setState({ song: wrap(index) });
    return startMusic();
  }
  selectSong(index);
  if (!state.playing) return startMusic();
  return true;
};

export const nextSong = () => playSong(state.song + 1);
export const prevSong = () => playSong(state.song - 1);

/** Pausa la música y suspende el contexto de audio (se puede reanudar). */
export const pauseMusic = () => {
  clearTimer();
  if (ctx && ctx.state === "running") void ctx.suspend();
  if (state.playing) setState({ playing: false });
};

/** Detiene por completo y libera el contexto de audio. */
export const stopMusic = () => {
  clearTimer();
  if (ctx) {
    void ctx.close().catch(() => undefined);
    ctx = null;
    master = null;
    songGain = null;
  }
  noteIdx = 0;
  beatPos = 0;
  if (state.playing) setState({ playing: false });
};

const applyGain = () => {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(targetGain(), t + RAMP_SEC);
};

/** Volumen 0..1 con rampa corta (sin clics). */
export const setVolume = (v: number) => {
  setState({ volume: Math.min(1, Math.max(0, v)), muted: false });
  applyGain();
};

export const setMuted = (muted: boolean) => {
  setState({ muted });
  applyGain();
};

// En desarrollo (HMR) el módulo se vuelve a cargar: sin esto el contexto de audio
// viejo sigue sonando y se oyen dos canciones encimadas.
if (import.meta.hot) import.meta.hot.dispose(() => stopMusic());
