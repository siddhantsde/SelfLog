"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type DeskSoundId = "lofi" | "rain" | "fire" | "night";

export const DESK_SOUNDS: Array<{
  id: DeskSoundId;
  label: string;
  emoji: string;
}> = [
  { id: "lofi", label: "Lo-Fi", emoji: "🎹" },
  { id: "rain", label: "Rain", emoji: "🌧️" },
  { id: "fire", label: "Fire", emoji: "🔥" },
  { id: "night", label: "Night", emoji: "🌙" },
];

interface AmbientAudioContextValue {
  selectedSound: DeskSoundId;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  sfxEnabled: boolean;
  selectSound: (id: DeskSoundId) => void;
  togglePlay: () => void;
  pauseAudio: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleSfx: () => void;
  playSoftTap: () => void;
  playCardFlip: () => void;
}

const AmbientAudioContext = createContext<AmbientAudioContextValue | null>(
  null
);

export function useAmbientAudio() {
  const ctx = useContext(AmbientAudioContext);
  if (!ctx) {
    throw new Error("useAmbientAudio must be used inside AmbientAudioProvider");
  }
  return ctx;
}

// Warm major-7th & add9 electric piano chords (Hz)
const LOFI_CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0], // G6
];

export function AmbientAudioProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedSound, setSelectedSound] = useState<DeskSoundId>("lofi");
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(0.4);
  const [isMuted, setIsMuted] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const getOrCreateCtx = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctxRef.current || ctxRef.current.state === "closed") {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === "suspended") {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const stopEngine = useCallback((fadeMs = 400) => {
    const cleanup = cleanupRef.current;
    const gain = masterGainRef.current;
    const ctx = ctxRef.current;

    cleanupRef.current = null;
    masterGainRef.current = null;

    if (gain && ctx && ctx.state === "running") {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
      setTimeout(() => {
        cleanup?.();
      }, fadeMs + 40);
    } else {
      cleanup?.();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current();
      if (ctxRef.current && ctxRef.current.state !== "closed") {
        ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const effectiveGain = useCallback(
    (vol: number, muted: boolean) => (muted ? 0.0001 : Math.max(0.0001, vol * 0.42)),
    []
  );

  useEffect(() => {
    if (masterGainRef.current && ctxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        effectiveGain(volume, isMuted),
        ctxRef.current.currentTime,
        0.08
      );
    }
  }, [volume, isMuted, effectiveGain]);

  const startEngine = useCallback(
    (soundId: DeskSoundId, vol: number, muted: boolean) => {
      stopEngine(180);
      const ctx = getOrCreateCtx();
      if (!ctx) return;

      const masterGain = ctx.createGain();
      const now = ctx.currentTime;
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(
        effectiveGain(vol, muted),
        now + 0.4
      );
      masterGain.connect(ctx.destination);
      masterGainRef.current = masterGain;

      if (soundId === "lofi") {
        // Warm Rhodes-style ambient chords through 750Hz low-pass + gentle LFO
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 750;
        lp.Q.value = 0.7;
        lp.connect(masterGain);

        let chordIdx = 0;
        let stopped = false;

        const playChord = () => {
          if (stopped || !ctxRef.current) return;
          const t = ctx.currentTime;
          const chord = LOFI_CHORDS[chordIdx % LOFI_CHORDS.length];
          chordIdx++;

          chord.forEach((freq, i) => {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const voiceGain = ctx.createGain();
            const pan = ctx.createStereoPanner();

            osc1.type = "sine";
            osc2.type = "triangle";
            osc1.frequency.setValueAtTime(freq, t);
            osc2.frequency.setValueAtTime(freq * 1.0025, t); // gentle warmth detune

            pan.pan.setValueAtTime((i - 1.5) * 0.18, t);

            voiceGain.gain.setValueAtTime(0.0001, t);
            voiceGain.gain.linearRampToValueAtTime(0.09, t + 0.85);
            voiceGain.gain.exponentialRampToValueAtTime(0.001, t + 4.3);

            osc1.connect(voiceGain);
            osc2.connect(voiceGain);
            voiceGain.connect(pan);
            pan.connect(lp);

            osc1.start(t);
            osc2.start(t);
            osc1.stop(t + 4.4);
            osc2.stop(t + 4.4);
          });
        };

        playChord();
        const interval = setInterval(playChord, 4400);

        cleanupRef.current = () => {
          stopped = true;
          clearInterval(interval);
          try {
            lp.disconnect();
          } catch {}
        };
        return;
      }

      const bufferSize = ctx.sampleRate * 5;

      if (soundId === "rain") {
        // Layered warm brown rumble + silky pink rain (no harsh white hiss)
        const brownBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const brownOut = brownBuf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          brownOut[i] = lastOut * 1.4;
        }

        const pinkBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const pinkOut = pinkBuf.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          pinkOut[i] =
            (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.032;
          b6 = white * 0.115926;
        }

        const brownSrc = ctx.createBufferSource();
        brownSrc.buffer = brownBuf;
        brownSrc.loop = true;
        const brownLp = ctx.createBiquadFilter();
        brownLp.type = "lowpass";
        brownLp.frequency.value = 420;
        const brownGain = ctx.createGain();
        brownGain.gain.value = 0.55;
        brownSrc.connect(brownLp);
        brownLp.connect(brownGain);
        brownGain.connect(masterGain);

        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = pinkBuf;
        pinkSrc.loop = true;
        const pinkBp = ctx.createBiquadFilter();
        pinkBp.type = "bandpass";
        pinkBp.frequency.value = 1150;
        pinkBp.Q.value = 0.55;
        const pinkGain = ctx.createGain();
        pinkGain.gain.value = 0.65;

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.16;
        lfoGain.gain.value = 0.15;
        lfo.connect(lfoGain);
        lfoGain.connect(pinkGain.gain);

        pinkSrc.connect(pinkBp);
        pinkBp.connect(pinkGain);
        pinkGain.connect(masterGain);

        brownSrc.start();
        pinkSrc.start();
        lfo.start();

        cleanupRef.current = () => {
          try {
            brownSrc.stop();
            pinkSrc.stop();
            lfo.stop();
          } catch {}
        };
        return;
      }

      if (soundId === "fire") {
        // Warm 180Hz hearth rumble + soft organic wooden crackles
        const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const out = buf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.018 * white) / 1.018;
          out[i] = lastOut * 1.8;
        }

        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 190;
        src.connect(lp);
        lp.connect(masterGain);
        src.start();

        // Soft organic crackle impulses
        let stopped = false;
        const crackleLoop = () => {
          if (stopped || !ctxRef.current) return;
          const t = ctx.currentTime;
          const osc = ctx.createOscillator();
          const bp = ctx.createBiquadFilter();
          const g = ctx.createGain();
          const pan = ctx.createStereoPanner();

          osc.type = "triangle";
          osc.frequency.setValueAtTime(700 + Math.random() * 1400, t);
          bp.type = "bandpass";
          bp.frequency.value = 1200;
          bp.Q.value = 2;
          pan.pan.value = (Math.random() * 2 - 1) * 0.4;

          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.028 + Math.random() * 0.025, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

          osc.connect(bp);
          bp.connect(g);
          g.connect(pan);
          pan.connect(masterGain);
          osc.start(t);
          osc.stop(t + 0.05);

          setTimeout(crackleLoop, 180 + Math.random() * 620);
        };
        const timer = setTimeout(crackleLoop, 250);

        cleanupRef.current = () => {
          stopped = true;
          clearTimeout(timer);
          try {
            src.stop();
          } catch {}
        };
        return;
      }

      // Night Calm: gentle 140Hz warm harmonic pad + soft oscillating breeze
      const pad1 = ctx.createOscillator();
      const pad2 = ctx.createOscillator();
      pad1.type = "sine";
      pad2.type = "sine";
      pad1.frequency.value = 140;
      pad2.frequency.value = 210;

      const padGain = ctx.createGain();
      padGain.gain.value = 0.09;
      pad1.connect(padGain);
      pad2.connect(padGain);
      padGain.connect(masterGain);

      const breezeBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const breezeOut = breezeBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        breezeOut[i] = lastOut * 1.25;
      }
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = breezeBuf;
      breezeSrc.loop = true;

      const breezeLp = ctx.createBiquadFilter();
      breezeLp.type = "lowpass";
      breezeLp.frequency.value = 340;
      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.45;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(breezeLp.frequency);

      breezeSrc.connect(breezeLp);
      breezeLp.connect(breezeGain);
      breezeGain.connect(masterGain);

      pad1.start();
      pad2.start();
      breezeSrc.start();
      lfo.start();

      cleanupRef.current = () => {
        try {
          pad1.stop();
          pad2.stop();
          breezeSrc.stop();
          lfo.stop();
        } catch {}
      };
    },
    [effectiveGain, getOrCreateCtx, stopEngine]
  );

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      stopEngine(400);
      setIsPlaying(false);
    } else {
      startEngine(selectedSound, volume, isMuted);
      setIsPlaying(true);
    }
  }, [isPlaying, isMuted, selectedSound, startEngine, stopEngine, volume]);

  const pauseAudio = useCallback(() => {
    if (isPlaying) {
      stopEngine(250);
      setIsPlaying(false);
    }
  }, [isPlaying, stopEngine]);

  const selectSound = useCallback(
    (id: DeskSoundId) => {
      setSelectedSound(id);
      if (isPlaying) {
        startEngine(id, volume, isMuted);
      }
    },
    [isMuted, isPlaying, startEngine, volume]
  );

  const setVolume = useCallback((vol: number) => {
    setVolumeState(vol);
    if (vol > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((m) => !m);
  }, []);

  const toggleSfx = useCallback(() => {
    setSfxEnabled((s) => !s);
  }, []);

  const playSoftTap = useCallback(() => {
    if (!sfxEnabled) return;
    const ctx = getOrCreateCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.035);
    g.gain.setValueAtTime(0.035, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.045);
  }, [getOrCreateCtx, sfxEnabled]);

  const playCardFlip = useCallback(() => {
    if (!sfxEnabled) return;
    const ctx = getOrCreateCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bufLen = Math.floor(ctx.sampleRate * 0.055);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen) * 0.12;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(t);
  }, [getOrCreateCtx, sfxEnabled]);

  const value = useMemo<AmbientAudioContextValue>(
    () => ({
      selectedSound,
      isPlaying,
      volume,
      isMuted,
      sfxEnabled,
      selectSound,
      togglePlay,
      pauseAudio,
      setVolume,
      toggleMute,
      toggleSfx,
      playSoftTap,
      playCardFlip,
    }),
    [
      selectedSound,
      isPlaying,
      volume,
      isMuted,
      sfxEnabled,
      selectSound,
      togglePlay,
      pauseAudio,
      setVolume,
      toggleMute,
      toggleSfx,
      playSoftTap,
      playCardFlip,
    ]
  );

  return (
    <AmbientAudioContext.Provider value={value}>
      {children}
    </AmbientAudioContext.Provider>
  );
}
