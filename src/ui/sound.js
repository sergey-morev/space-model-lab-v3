// Turns the waves of a merger into a tone: the same pitch pattern, raised if a small speaker could not play it.
export function createSound() {
  let audio = null;
  let on = false;

  return {
    isOn: () => on,
    toggle() {
      on = !on;
      if (on && !audio) {
        const Context = window.AudioContext ?? window.webkitAudioContext;
        if (!Context) return;
        const context = new Context();
        const tone = context.createOscillator();
        const volume = context.createGain();
        volume.gain.value = 0;
        tone.connect(volume).connect(context.destination);
        tone.start();
        audio = { context, tone, volume };
      }
      audio?.context.resume();
    },
    update(hertz, strength) {
      if (!audio) return;
      const now = audio.context.currentTime;
      const audible = on && hertz > 0 ? 0.25 * Math.min(1, 0.15 + strength) : 0;
      if (hertz > 0) audio.tone.frequency.setTargetAtTime(Math.min(4000, hertz), now, 0.01);
      audio.volume.gain.setTargetAtTime(audible, now, 0.03);
    }
  };
}
