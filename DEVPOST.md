# Devpost submission: copy and paste

Submit at https://agentic-ai-elevenlabs-night.devpost.com by **9:00 PM**.

## Project name
Lights Out

## Elevator pitch (short tagline)
An F1 race at Spa-Francorchamps with a live AI commentator that never stops talking: it roasts you when you go off track and hypes you when you take the lead.

## About the project

### Inspiration
F1 commentary makes a race. I wanted a commentator who actually watches *you*: one who notices when you run wide at La Source and lets you hear about it, and loses their mind when you go from last to first.

### What it does
Lights Out is an F1 race in the browser, in 3D with a chase camera (or top-down 2D), on the real Spa-Francorchamps layout. You start last against 5 AI rivals over 3 laps. An ElevenLabs voice agent commentates the whole race live and never goes quiet. It roasts you when you go off track, lose places, crawl, or drive the wrong way. It hypes you on every overtake, when you take the lead, and at the chequered flag. Between big moments it analyzes the gaps and your pace, and it calls corners by name: Eau Rouge, the Kemmel Straight, Pouhon, the Bus Stop.

### How I built it
- **Game:** plain JavaScript + HTML canvas, built with Vite. The circuit is the real Spa layout from the open f1-circuits GPS dataset, smoothed into a spline. Car physics with smoothed steering and a steering assist; AI cars follow a racing line with braking zones; F1-style timing tower, start lights, and minimap.
- **Commentator:** an ElevenLabs agent connected with the `@elevenlabs/client` SDK. The game detects race events (off track, overtakes, lead changes, laps, the finish) and streams them into the live conversation with `sendUserMessage`.
- **Never silent:** each time the agent finishes a line, the game sends the next race update (position, gaps, speed, corner, and what just happened), so the commentary flows nonstop. The mic stays muted, so the agent reacts only to the race.

### Challenges
Keeping the voice talking nonstop without it talking over itself: the fix was to send each update only when the agent switches from speaking to listening. Also making the real Spa layout drivable at arcade speed.

### What I learned
How to drive a real-time voice agent from game state instead of a microphone, and how much personality a good prompt plus a strong voice adds.

### What's next
Multiple camera angles, team radio from a race engineer agent, and real F1 data from OpenF1 for replaying real races.

## Built with
javascript, three.js, html5, canvas, vite, elevenlabs, elevenlabs-agents, github-pages

## ElevenLabs features used
- **ElevenLabs Agents Platform:** a real-time conversational voice agent as the race commentator
- **Live context injection:** race telemetry and events sent into the conversation with `sendUserMessage` (`@elevenlabs/client` SDK)
- **Expressive voice:** the commentator's voice with audio tags for excitement and drama
- _(Add "Voice Design" only if you designed the voice in Voice Design. Add "Sound Effects API" only if you generated the sounds.)_

## Links
- Try it: https://rjavaid4.github.io/elevenlabs-build-night/
- Code: https://github.com/rjavaid4/elevenlabs-build-night
- Video: https://rjavaid4.github.io/elevenlabs-build-night/demo.mp4 (or your unlisted YouTube link)

## Team
Solo (no teammates to add).
