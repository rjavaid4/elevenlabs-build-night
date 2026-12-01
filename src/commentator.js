// Live commentary: every time the ElevenLabs agent finishes a line, send it the next race update,
// so it never goes quiet. The mic stays muted: the agent only reacts to the game.
import { Conversation, stripAudioTags } from "@elevenlabs/client";
import { formatTime } from "./game.js";

const INSTRUCTION =
  "[RACE UPDATE] Belgian Grand Prix at Spa-Francorchamps. Commentate on this right now in 1 to 3 short, punchy spoken sentences. " +
  "Roast mistakes ruthlessly but playfully, hype great driving like a champion, otherwise analyze the battle and the gaps. " +
  "Never ask questions and never mention updates or data.";

function describe(s) {
  if (s.phase !== "racing" && s.phase !== "finished") {
    return `${s.name} is on the grid in P${s.total}, dead last. The five red lights are coming on.`;
  }
  const parts = [`${s.name} is P${s.position} of ${s.total}`, `lap ${s.lap} of ${s.totalLaps}`, `${s.kmh} km/h`, s.onTrack ? `on track through ${s.corner}` : `OFF TRACK on the grass at ${s.corner}`];
  parts.push(s.ahead ? `${s.ahead.gap.toFixed(1)} seconds behind ${s.ahead.name} in P${s.position - 1}` : "leading the race");
  if (s.behind) parts.push(`${s.behind.name} is ${s.behind.gap.toFixed(1)} seconds behind`);
  if (s.bestLap) parts.push(`best lap ${formatTime(s.bestLap)}`);
  return parts.join(", ") + ".";
}

export function createCommentator({ agentId, getSnapshot, onLine, onStatus, onSpeaking }) {
  let convo = null;
  let mode = "listening";
  let awaiting = false;
  let ready = false;
  let lastSent = 0;
  let pending = [];
  let finishQueued = false;
  let finishSent = false;
  let watchdog = null;
  let readyTimer = null;

  function send() {
    if (!convo || !ready || awaiting || mode === "speaking" || finishSent) return;
    const snap = getSnapshot();
    const top = pending.sort((a, b) => b.priority - a.priority || a.t - b.t).slice(0, 5).sort((a, b) => a.t - b.t);
    pending = [];
    const happened = top.length ? top.map((e) => e.text).join(" ") : "Nothing new. Analyze the pace, the gaps, and what the driver needs to do next.";
    convo.sendUserMessage(`${INSTRUCTION}\nLive: ${describe(snap)}\nJust happened: ${happened}`);
    if (finishQueued) finishSent = true;
    awaiting = true;
    lastSent = performance.now();
  }

  return {
    async start() {
      onStatus("connecting");
      convo = await Conversation.startSession({
        agentId,
        onConnect: () => onStatus("live"),
        onDisconnect: () => { onStatus("off air"); clearInterval(watchdog); convo = null; },
        onError: (message) => { console.error("commentator error", message); onStatus("error"); },
        onMessage: ({ message, role, source }) => {
          if ((role ?? (source === "ai" ? "agent" : "user")) === "agent") onLine(stripAudioTags(message).trim());
        },
        onModeChange: ({ mode: next }) => {
          mode = next;
          onSpeaking(next === "speaking");
          if (next === "speaking") {
            awaiting = false;
          } else {
            if (!ready) { ready = true; clearTimeout(readyTimer); }
            if (finishSent) { setTimeout(() => convo?.endSession(), 2500); return; }
            setTimeout(send, 250);
          }
        },
      });
      try { convo.setMicMuted(true); } catch (e) { console.warn("could not mute mic", e); }
      // If the agent has no first message, start the loop anyway.
      readyTimer = setTimeout(() => { ready = true; send(); }, 6000);
      watchdog = setInterval(() => {
        if (!convo || finishSent && !awaiting) return;
        const now = performance.now();
        if (awaiting && now - lastSent > 8000) awaiting = false; // agent never answered: try again
        if (mode === "listening" && !awaiting) send();
      }, 700);
    },
    push(event) {
      pending.push(event);
      if (event.type === "finish") finishQueued = true;
      if (pending.length > 12) pending = pending.slice(-12);
    },
    async stop() {
      clearInterval(watchdog);
      clearTimeout(readyTimer);
      if (convo) await convo.endSession();
    },
  };
}
