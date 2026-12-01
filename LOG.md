# ElevenLabs Build Night: Build Log

## Event
- **Date / time limit:**
- **Host:** ElevenLabs
- **Theme / prompt:**
- **Team:**
- **Rules (allowed tools, AI allowed?, starter code?):**
- **Judging criteria:**
- **Submission (what, where, deadline):**

## Idea
- **One-sentence pitch:**
- **Who it's for / problem it solves:**
- **Must-have for the demo (cut everything else):**
  - [ ]
  - [ ]
  - [ ]
- **Nice-to-have if time is left:**
  - [ ]

## Plan
| Time | Goal | Done? |
|---|---|---|
| 0:00 | Pick idea, set up repo, split work | |
| | Core feature working end to end (ugly is fine) | |
| | Second must-have | |
| | Polish the demo path only | |
| last 30 min | Freeze code, rehearse demo, submit | |

## Stack
- ElevenLabs API (key goes in `.env`, never commit it). Check which products the event wants used: text-to-speech, speech-to-text, voice agents, sound effects.
- 

## Log
Add an entry each time you finish something, get stuck, or change plans. Newest at the bottom.

### 2026-11-30
- Created this log.
- Created public repo.
- Picked the idea: "Lights Out", a top-down F1 game with a live ElevenLabs commentator that roasts you off track and hypes you when you win.
- Built the race engine (track, physics, 5 AI cars, laps, positions, events) and tested it headless: a simulated driver goes P6 to P1, goes off track, and finishes.
- Switched the circuit to Spa-Francorchamps (real layout from GPS data) with corner names in the commentary; removed the off-track pop-up.
- Recorded the demo video automatically: a bot drives the race in a hidden browser while the commentator's voice is captured from the page, then muxed into demo.mp4.
- Added a 3D chase-cam view (three.js) of the same race: Spa as a 3D road with kerbs, pine forest, sky and fog. ?view=2d keeps the top-down view.
- Made it easier to drive: smoothed steering, more grip, and a steering assist that follows the track when you are not steering.
- Wired the commentator: each time the agent finishes a line, the game sends the next race update with sendUserMessage, so it never goes quiet. Mic stays muted.

## Decisions
| Decision | Why | Alternatives skipped |
|---|---|---|
| | | |

## Demo
- [ ] Demo script written (problem → live demo → what's next), under 2 min
- [ ] Happy path tested 3 times in a row
- [ ] Backup: screenshots or a screen recording in case the live demo breaks
- [ ] Submitted

## After
- **What worked:**
- **What I'd do differently:**
- **What to reuse next time:**
- **Resume bullet:**
