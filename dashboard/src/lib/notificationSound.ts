let sharedAudioCtx: AudioContext | null = null;
let unlockInstalled = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function installNotificationSoundUnlock(): void {
  if (unlockInstalled || typeof window === 'undefined') return;
  unlockInstalled = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function playNotificationChime(): void {
  if (typeof window !== 'undefined' && typeof window.Audio === 'function') {
    try {
      const audio = new window.Audio('/notification-sound.mp3');
      audio.volume = 0.9;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => playSynthFallback());
      }
      return;
    } catch {
      // Fall back to synthesized Web Audio chime
    }
  }
  playSynthFallback();
}

function playSynthFallback(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const playNotes = () => {
    const now = ctx.currentTime;
    const notes = [
      { freq: 659.25, start: 0, dur: 0.16 },
      { freq: 880.0, start: 0.14, dur: 0.24 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
    }
  };

  try {
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(playNotes)
        .catch(() => undefined);
    } else {
      playNotes();
    }
  } catch {
    // Ignore autoplay restrictions before user gesture
  }
}
