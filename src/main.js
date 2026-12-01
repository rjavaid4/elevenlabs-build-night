import { createRace, formatTime, KMH } from "./game.js";
import { createRenderer } from "./render.js";
import { createRenderer3D } from "./render3d.js";
import { createCommentator } from "./commentator.js";
import { playSound } from "./sounds.js";

const params = new URLSearchParams(location.search);
const AGENT_ID = params.has("nocomm") ? "" : params.get("agent") || import.meta.env.VITE_ELEVENLABS_AGENT_ID; // ?nocomm races without commentary
const AI_PACE = Number(params.get("pace")) || 0.95; // ?pace=1.05 makes the AI faster
const LAPS = Number(params.get("laps")) || 3;
const AUTOPILOT = params.has("autopilot"); // ?autopilot: a bot drives (used to record the demo video)

// Bot driver: throttle and brake to the racing line's speed; the steering assist does the steering.
// It pushes a little too hard on purpose, so it runs wide now and then (the commentator roasts it).
function botInput() {
  const p = race.player;
  const limit = race.track.limit[p.idx ?? 0] * 1.04;
  return { up: p.speed < limit, down: p.speed > limit + 40, left: false, right: false };
}

const $ = (id) => document.getElementById(id);
const canvas = $("game");

let race = createRace({ playerName: "Raahim", aiPace: AI_PACE, laps: LAPS });
// 3D chase cam by default; ?view=2d for the top-down view.
const VIEW = params.get("view") === "2d" ? "2d" : "3d";
let renderer;
if (VIEW === "3d") {
  try {
    renderer = createRenderer3D(canvas, race.track, $("mini"));
    document.body.classList.add("view3d");
  } catch (err) {
    console.warn("3D view unavailable, using 2D", err);
  }
}
renderer = renderer || createRenderer(canvas, race.track);
let commentator = null;

// --- input ---------------------------------------------------------------
const input = { up: false, down: false, left: false, right: false };
const KEYS = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
addEventListener("keydown", (e) => {
  if (KEYS[e.code] && document.activeElement?.tagName !== "INPUT") { input[KEYS[e.code]] = true; e.preventDefault(); }
});
addEventListener("keyup", (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });

// --- HUD -----------------------------------------------------------------
let tickerTimer = null;
function ticker(text, kind) {
  const el = $("ticker");
  el.textContent = text;
  el.className = `show ${kind || ""}`;
  clearTimeout(tickerTimer);
  tickerTimer = setTimeout(() => (el.className = ""), 2600);
}

const TICKER = {
  overtake: ["OVERTAKE", "good"], lead: ["P1 — RACE LEADER", "good"], lost_place: ["POSITION LOST", "bad"],
  lost_lead: ["LEAD LOST", "bad"], wrong_way: ["WRONG WAY", "bad"],
  lap: ["LAP COMPLETE", ""], final_lap: ["FINAL LAP", "good"], slow: ["TOO SLOW", "bad"],
};

function onEvent(e) {
  commentator?.push(e);
  if (TICKER[e.type]) {
    const [label, kind] = TICKER[e.type];
    ticker(e.type === "overtake" ? `${label} — P${race.position}` : label, kind);
  }
  const SFX = { start: "start", overtake: "cheer", lead: "cheer", off_track: "screech", finish: "finish" };
  if (SFX[e.type]) playSound(SFX[e.type]);
  if (e.type === "finish") setTimeout(showResults, 2200);
}

function renderTower() {
  const order = race.standings();
  const leader = order[0];
  $("tower").innerHTML = order.map((c, i) => {
    const gap = i === 0 ? "LEADER" : c.finished && leader.finished ? "FIN" : `+${(Math.max(0, leader.dist - c.dist) / 430).toFixed(1)}`;
    return `<div class="row ${c.isPlayer ? "me" : ""}"><span class="pos">${i + 1}</span><span class="team" style="background:${c.color}"></span><span class="code">${c.isPlayer ? c.name.slice(0, 3).toUpperCase() : c.name.slice(0, 3).toUpperCase()}</span><span class="gap">${gap}</span></div>`;
  }).join("");
}

let towerClock = 0;
function updateHud(dt) {
  const s = race.snapshot();
  $("lap").textContent = `${s.lap}/${s.totalLaps}`;
  const t = race.phase === "racing" ? race.time - race.raceStart : race.phase === "finished" ? race.player.finishTime - race.raceStart : 0;
  $("timer").textContent = formatTime(t);
  $("best").textContent = formatTime(race.bestLap);
  $("kmh").textContent = Math.round(Math.abs(race.player.speed) * KMH);
  towerClock -= dt;
  if (towerClock <= 0) { renderTower(); towerClock = 0.2; }
  const lights = $("lights");
  lights.hidden = race.phase !== "lights";
  if (race.phase === "lights") [...lights.children].forEach((el, i) => el.classList.toggle("on", i < race.lightsOn));
}

let lineTimer = null;
function showLine(text) {
  const el = $("line");
  el.textContent = text;
  el.classList.remove("fade");
  clearTimeout(lineTimer);
  lineTimer = setTimeout(() => el.classList.add("fade"), 9000);
}

function showResults() {
  const order = race.standings();
  const pos = order.indexOf(race.player) + 1;
  $("result-title").textContent = pos === 1 ? `${race.player.name.toUpperCase()} WINS!` : `P${pos} — ${pos <= 3 ? "PODIUM!" : "BETTER LUCK NEXT TIME"}`;
  $("classification").innerHTML = order.map((c) => `<li class="${c.isPlayer ? "me" : ""}"><span class="team" style="background:${c.color}"></span>${c.name}</li>`).join("");
  $("results").hidden = false;
  document.body.classList.remove("racing");
}

// --- start -----------------------------------------------------------------
$("start").addEventListener("click", async () => {
  // Broadcast mode: full screen (must be requested right in the click) and no mouse cursor while racing.
  document.documentElement.requestFullscreen?.().catch(() => {});
  const name = $("name").value.trim() || "Rookie";
  $("start").disabled = true;
  race = createRace({ playerName: name, aiPace: AI_PACE, laps: LAPS, onEvent });
  if (!AGENT_ID) {
    $("menu-status").textContent = "No agent ID set (VITE_ELEVENLABS_AGENT_ID in .env). Racing without commentary.";
  } else {
    $("menu-status").textContent = "Connecting the commentator… allow the microphone prompt (it stays muted).";
    commentator = createCommentator({
      agentId: AGENT_ID,
      getSnapshot: () => race.snapshot(),
      onLine: showLine,
      onStatus: (s) => ($("status").textContent = s === "live" ? "" : ` · ${s}`),
      onSpeaking: (on) => $("commentary").classList.toggle("speaking", on),
    });
    try {
      await commentator.start();
    } catch (err) {
      console.error(err);
      commentator = null;
      $("menu-status").textContent = `Couldn't reach the commentator (${err?.message || err}). Check the agent ID and that the agent is public.`;
      $("start").disabled = false;
      return;
    }
  }
  $("menu").hidden = true;
  $("hud").hidden = false;
  document.body.classList.add("racing");
  race.startLights();
});

$("again").addEventListener("click", async () => {
  await commentator?.stop().catch(() => {});
  location.reload();
});

// --- loop ------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  race.update(dt, AUTOPILOT && race.phase === "racing" ? botInput() : input);
  renderer.draw(race, dt);
  if (!$("hud").hidden) updateHud(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Built and tested for Google Chrome.
const isChrome = /Chrome\//.test(navigator.userAgent) && !/Edg\/|OPR\//.test(navigator.userAgent);
$("browser-note").hidden = isChrome;
