let context: AudioContext | undefined;

/** Two short notes. Browsers allow sound only after a first tap on the page. */
export function chime() {
  context ??= new AudioContext();
  void context.resume();
  const start = context.currentTime;
  [880, 1175].forEach((frequency, index) => {
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    const at = start + index * 0.16;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.45);
  });
}
