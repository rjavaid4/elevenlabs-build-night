# Lights Out 🏁

**A top-down Formula 1 race at Spa-Francorchamps in your browser with a live AI commentator who never stops talking.** Go off track and it roasts you. Overtake for the lead and it loses its mind.

Built solo at the Agentic AI @ UIUC x ElevenLabs Voice Agents Build Night (Nov 30, 2026).

## How it works
- **The game** (plain JS, three.js 3D chase cam + canvas 2D view): the real Spa-Francorchamps layout (from the open f1-circuits GeoJSON dataset) with Ardennes forest, arcade car physics with smoothed steering and a steering assist that follows the track when you let go, 5 AI rivals, 3 laps, F1-style timing tower, start lights. You start last.
- **The commentator** is an ElevenLabs voice agent. The game detects race events (off track, overtakes, lost places, taking the lead, laps, crawling, wrong way, the finish) and streams them into the live conversation.
- **It never goes silent:** every time the agent finishes a line, the game immediately sends the next race update (live position, gaps, speed, and what just happened), so the commentary flows nonstop for the whole race. The mic stays muted: the agent only reacts to your driving.

## ElevenLabs features used
- **Agents Platform:** a real-time voice agent as the race commentator (speech generation, turn-taking, low latency)
- **Voice Design:** a custom commentator voice
- **Live context injection:** race telemetry and events sent into the conversation with `sendUserMessage` from the `@elevenlabs/client` SDK
- **Sound Effects API:** start roar, crowd cheers, tire screech and finish celebration generated with `scripts/make-sounds.sh`

## Run it
```
npm install
cp .env.example .env      # add your public agent's ID (and an API key for sound effects)
bash scripts/make-sounds.sh   # optional: generate the sound effects
npm run dev
```
Open http://localhost:5173, enter your name, press **START RACE**, and allow the microphone (it stays muted). Drive with the arrow keys or WASD.

URL options: `?pace=1.05` makes the AI faster, `?laps=3` changes the race length, `?nocomm` races without commentary.

## Agent setup
The agent's system prompt is in [agent/commentator-prompt.md](agent/commentator-prompt.md). Authentication must be off (a public agent) so the game can connect with just the agent ID.

## Demo
**Demo video (1:23, bot driving, live ElevenLabs commentary):** https://rjavaid4.github.io/elevenlabs-build-night/demo.mp4

Devpost write-up: [DEVPOST.md](DEVPOST.md)

Build log: [LOG.md](LOG.md)
