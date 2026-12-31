let audio: AudioContext | undefined;
/** Browsers allow sound only after a tap, so the tap that leads to a sound also wakes the audio. */
export function wakeAudio() { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* no sound here */ } }
function play(notes: Array<[pitch: number, delay: number, length: number]>) {
  if (!audio) return;
  notes.forEach(([pitch, delay, length]) => {
    const tone = audio!.createOscillator(); const volume = audio!.createGain(); const at = audio!.currentTime + delay;
    tone.frequency.value = pitch; volume.gain.setValueAtTime(0.18, at); volume.gain.exponentialRampToValueAtTime(0.001, at + length);
    tone.connect(volume).connect(audio!.destination); tone.start(at); tone.stop(at + length);
  });
}
export function beep() { play([[880, 0, 0.18], [1175, 0.2, 0.18]]); }
export function chime() { play([[659, 0, 0.25], [988, 0.11, 0.25], [1319, 0.22, 0.7], [1661, 0.22, 0.7]]); }
