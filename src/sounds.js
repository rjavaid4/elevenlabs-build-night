// Sound effects generated with the ElevenLabs Sound Effects API (scripts/make-sounds.sh).
// Missing files are skipped, so the game works without them.
const FILES = { start: "/sounds/start.mp3", cheer: "/sounds/cheer.mp3", screech: "/sounds/screech.mp3", finish: "/sounds/finish.mp3" };
const cache = {};

export function playSound(name, volume = 0.45) {
  const src = FILES[name];
  if (!src) return;
  const audio = cache[name] ?? (cache[name] = new Audio(src));
  try {
    audio.volume = volume;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch {}
}
