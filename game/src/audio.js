export function createAudio() {
  let context = null;
  let master = null;

  function unlock() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    context = new AudioEngine();
    master = context.createGain();
    master.gain.value = 0.22;
    master.connect(context.destination);
  }

  function tone(frequency, duration, shape = 'sine', volume = 0.22, bend = 1) {
    if (!context || !master) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * bend), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  }

  function play(event) {
    if (!context || context.state !== 'running') return;
    if (event === 'shot') tone(690, 0.07, 'triangle', 0.075, 0.48);
    else if (event === 'hit') { tone(240, 0.13, 'sawtooth', 0.13, 2.1); tone(910, 0.09, 'sine', 0.1, 0.62); }
    else if (event === 'shard') { tone(1080, 0.12, 'sine', 0.12, 1.36); tone(1460, 0.16, 'triangle', 0.06, 0.9); }
    else if (event === 'nova') { tone(110, 0.68, 'sawtooth', 0.25, 0.24); tone(460, 0.48, 'sine', 0.16, 0.16); }
    else if (event === 'wave') { tone(330, 0.36, 'triangle', 0.15, 1.25); tone(495, 0.48, 'sine', 0.13, 1.18); }
    else if (event === 'damage') { tone(180, 0.32, 'sawtooth', 0.23, 0.38); tone(85, 0.36, 'triangle', 0.17, 0.55); }
    else if (event === 'over') { tone(280, 0.7, 'triangle', 0.19, 0.6); tone(190, 1.05, 'sine', 0.14, 0.48); }
  }

  return { unlock, play };
}
