export function createSound(settings) {
  let context = null;
  const notes = {
    coin: [740, 0.07],
    jump: [440, 0.09],
    powerup: [880, 0.14],
    crash: [120, 0.22],
    click: [560, 0.04]
  };

  function play(name) {
    if (!settings.sound || !notes[name]) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!context) context = new AudioContext();
      if (context.state === "suspended") context.resume();
      const [frequency, duration] = notes[name];
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = name === "crash" ? "sawtooth" : "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.06, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch (error) {
      console.warn("Sound playback is unavailable.", error);
    }
  }
  return { play };
}
