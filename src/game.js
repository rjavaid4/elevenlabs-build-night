// Race engine: player physics, AI cars, positions, laps, and the events the commentator reacts to.
// No DOM in here, so it can be tested in Node.
import { buildTrack, HALF_WIDTH } from "./track.js";

export const DEFAULT_LAPS = 3;
export const KMH = 0.5; // px/s -> km/h shown on screen

const MAX_SPEED = 620, ACCEL = 430, BRAKE = 1050, REVERSE_MAX = 150, COAST = 0.28, TURN = 3.0;
const STEER_RAMP = 6; // how fast the wheel turns (full lock in ~0.17s), so taps don't snap the car
const ASSIST = 2.2; // rad/s of steering assist that follows the track when you're not steering
const GRASS_CAP = 280, GRASS_DRAG = 1.2, AI_ACCEL = 400, AI_BRAKE = 800, GRID_GAP = 58;

const AI_DRIVERS = [
  { name: "Marchetti", color: "#e10600", skill: 0.88 },
  { name: "Okafor", color: "#ff8700", skill: 0.86 },
  { name: "Lindqvist", color: "#00d2be", skill: 0.84 },
  { name: "Tanaka", color: "#3671c6", skill: 0.82 },
  { name: "Dubois", color: "#f596c8", skill: 0.8 },
];

export function formatTime(t) {
  if (t == null || !isFinite(t)) return "--";
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function createRace({ playerName = "Rookie", aiPace = 0.95, laps = DEFAULT_LAPS, onEvent = () => {} } = {}) {
  const TOTAL_LAPS = laps;
  const track = buildTrack();
  const { L } = track;
  const cars = [];
  const total = AI_DRIVERS.length + 1;

  function placeOnGrid(car, slot) {
    car.dist = -slot * GRID_GAP;
    car.s = L + car.dist;
    car.lane = slot % 2 ? -30 : 30;
    const p = track.pointAt(car.s);
    car.x = p.x - Math.sin(p.angle) * car.lane;
    car.y = p.y + Math.cos(p.angle) * car.lane;
    car.angle = p.angle;
    car.idx = p.i;
  }

  AI_DRIVERS.forEach((d, i) => {
    const car = { ...d, isPlayer: false, speed: 0, finished: false, phase: i * 1.7 };
    placeOnGrid(car, i + 1);
    cars.push(car);
  });
  const player = { name: playerName, color: "#ffd400", isPlayer: true, speed: 0, finished: false, offTrack: false };
  placeOnGrid(player, total);
  cars.push(player);

  const race = {
    track, cars, player, total, phase: "grid", time: 0, raceStart: 0, lightsOn: 0,
    lapStart: 0, lastLap: null, bestLap: null, lapsDone: 0, position: total, finishOrder: [],
  };

  const emit = (type, text, priority = 1) => onEvent({ type, text, priority, t: race.time });

  // Event bookkeeping
  let grassTime = 0, offSince = 0, reportedPos = total, posChangedAt = 0, pendingPos = total;
  let slowTime = 0, lastSlowEvent = -99, wrongTime = 0, lastWrongEvent = -99, lastPlayerS = player.s;

  race.startLights = () => { race.phase = "lights"; race.time = 0; race.lightsOn = 0; };

  function locate(car) {
    const hit = track.nearest(car.x, car.y, car.idx);
    car.idx = hit.i;
    car.lat = hit.dist;
    car.offTrack = hit.dist > HALF_WIDTH + 6;
  }

  function updatePlayer(dt, input) {
    const p = player;
    const max = p.offTrack ? GRASS_CAP : MAX_SPEED;
    if (input.up) p.speed += (p.offTrack ? ACCEL * 0.6 : ACCEL) * dt;
    else if (input.down) p.speed -= (p.speed > 0 ? BRAKE : ACCEL * 0.5) * dt;
    else p.speed -= p.speed * COAST * dt;
    if (p.speed > max) p.speed -= Math.min(p.speed - max, GRASS_DRAG * p.speed * dt);
    p.speed = Math.max(-REVERSE_MAX, Math.min(MAX_SPEED, p.speed));
    // Smoothed steering: the wheel ramps toward the key instead of snapping to full lock.
    const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.steer = p.steer ?? 0;
    p.steer += Math.max(-STEER_RAMP * dt, Math.min(STEER_RAMP * dt, want - p.steer));
    const v = Math.abs(p.speed);
    const rate = TURN * (1 - 0.15 * Math.min(1, v / MAX_SPEED)) * Math.min(1, v / 120);
    p.angle += p.steer * rate * dt * (p.speed < 0 ? -1 : 1);
    // Steering assist: when you're not steering, the car gently follows the track ahead.
    if (want === 0 && p.speed > 40 && p.idx != null) {
      const ahead = track.pointAt(track.cum[p.idx] + 70 + v * 0.2);
      const aim = Math.atan2(ahead.y - p.y, ahead.x - p.x);
      const err = Math.atan2(Math.sin(aim - p.angle), Math.cos(aim - p.angle));
      p.angle += Math.max(-1, Math.min(1, err * 3)) * ASSIST * dt;
    }
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    locate(p);
    const s = track.cum[p.idx];
    let ds = s - lastPlayerS;
    if (ds > L / 2) ds -= L;
    if (ds < -L / 2) ds += L;
    p.dist += ds;
    p.s = s;
    lastPlayerS = s;
  }

  function updateAI(car, dt) {
    const pace = car.finished ? 0.55 : car.skill * aiPace;
    const target = track.limit[car.idx] * pace;
    if (car.speed < target) car.speed = Math.min(target, car.speed + AI_ACCEL * dt);
    else car.speed = Math.max(target, car.speed - AI_BRAKE * dt);
    car.dist += car.speed * dt;
    car.s = ((car.dist % L) + L) % L;
    const p = track.pointAt(car.s);
    const lane = car.lane * 0.6 + Math.sin(race.time * 0.35 + car.phase) * 18;
    car.x = p.x - Math.sin(p.angle) * lane;
    car.y = p.y + Math.cos(p.angle) * lane;
    car.angle = p.angle;
    car.idx = p.i;
  }

  function standings() {
    return [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.dist - a.dist;
    });
  }
  race.standings = standings;

  function gapTo(other) {
    return Math.abs(other.dist - player.dist) / 430;
  }

  race.update = (dt, input) => {
    race.time += dt;
    if (race.phase === "lights") {
      race.lightsOn = Math.min(5, Math.floor(race.time / 0.8));
      if (race.time >= 4.0 + 0.6) {
        race.phase = "racing";
        race.raceStart = race.time;
        race.lapStart = race.time;
        emit("start", `LIGHTS OUT! The race is on. ${player.name} starts from the very back of the grid, P${total}.`, 3);
      }
      return;
    }
    if (race.phase !== "racing") return;

    updatePlayer(dt, input);
    for (const car of cars) if (!car.isPlayer) updateAI(car, dt);

    // AI finishing
    for (const car of cars) {
      if (!car.isPlayer && !car.finished && car.dist >= TOTAL_LAPS * L) {
        car.finished = true;
        car.finishTime = race.time;
        race.finishOrder.push(car.name);
      }
    }

    // Laps
    const done = Math.max(0, Math.floor(player.dist / L));
    if (done > race.lapsDone) {
      race.lapsDone = done;
      const lapTime = race.time - race.lapStart;
      race.lapStart = race.time;
      race.lastLap = lapTime;
      const pb = race.bestLap == null || lapTime < race.bestLap;
      if (pb) race.bestLap = lapTime;
      if (done >= TOTAL_LAPS) {
        player.finished = true;
        player.finishTime = race.time;
        race.finishOrder.push(player.name);
        race.phase = "finished";
        race.position = standings().indexOf(player) + 1;
        const verdict = race.position === 1 ? "WINS THE RACE" : `finishes P${race.position}`;
        emit("finish", `CHEQUERED FLAG! ${player.name} ${verdict}. Final lap ${formatTime(lapTime)}, best lap ${formatTime(race.bestLap)}.`, 3);
        return;
      }
      emit("lap", `${player.name} completes lap ${done} in ${formatTime(lapTime)}${pb && done > 1 ? ", a new personal best" : ""}.`, 1);
      if (done === TOTAL_LAPS - 1) emit("final_lap", `Final lap! ${player.name} is P${race.position}.`, 2);
    }

    // Off track
    if (player.offTrack) {
      grassTime += dt;
      if (grassTime > 0.25 && !offSince) {
        offSince = race.time;
        emit("off_track", `${player.name} GOES OFF TRACK at ${track.corner[player.idx]}, onto the grass!`, 3);
      }
    } else {
      if (offSince) emit("back_on", `${player.name} rejoins after ${(race.time - offSince).toFixed(1)} seconds on the grass.`, 1);
      grassTime = 0;
      offSince = 0;
    }

    // Positions (debounced so side-by-side moments don't spam)
    const pos = standings().indexOf(player) + 1;
    race.position = pos;
    if (pos !== pendingPos) { pendingPos = pos; posChangedAt = race.time; }
    if (pendingPos !== reportedPos && race.time - posChangedAt > 0.5) {
      const order = standings();
      if (pendingPos < reportedPos) {
        const passed = order[pendingPos]; // car now right behind the player
        if (pendingPos === 1) emit("lead", `${player.name} passes ${passed.name} and TAKES THE LEAD!`, 3);
        else emit("overtake", `${player.name} overtakes ${passed.name} for P${pendingPos}!`, 2);
      } else {
        const by = order[pendingPos - 2]; // car now right ahead of the player
        if (reportedPos === 1) emit("lost_lead", `${by.name} snatches the lead from ${player.name}! Down to P${pendingPos}.`, 3);
        else emit("lost_place", `${by.name} gets past ${player.name}, who drops to P${pendingPos}.`, 2);
      }
      reportedPos = pendingPos;
    }

    // Crawling / stopped
    const kmh = Math.abs(player.speed) * KMH;
    slowTime = kmh < 70 && race.time - race.raceStart > 4 ? slowTime + dt : 0;
    if (slowTime > 2.5 && race.time - lastSlowEvent > 9) {
      lastSlowEvent = race.time;
      emit("slow", `${player.name} is crawling at ${Math.round(kmh)} km/h. Is the car broken, or the driver?`, 2);
    }

    // Wrong way
    const tangent = track.angle[player.idx];
    const facing = Math.cos(player.angle - tangent) * Math.sign(player.speed || 1);
    wrongTime = facing < -0.3 && Math.abs(player.speed) > 80 ? wrongTime + dt : 0;
    if (wrongTime > 1.2 && race.time - lastWrongEvent > 8) {
      lastWrongEvent = race.time;
      emit("wrong_way", `${player.name} is driving the WRONG WAY around the circuit!`, 3);
    }
  };

  race.snapshot = () => {
    const order = standings();
    const i = order.indexOf(player);
    const ahead = order[i - 1], behind = order[i + 1];
    return {
      name: player.name,
      phase: race.phase,
      position: i + 1,
      total,
      lap: Math.min(TOTAL_LAPS, race.lapsDone + 1),
      totalLaps: TOTAL_LAPS,
      kmh: Math.round(Math.abs(player.speed) * KMH),
      onTrack: !player.offTrack,
      corner: track.corner[player.idx],
      ahead: ahead ? { name: ahead.name, gap: gapTo(ahead) } : null,
      behind: behind ? { name: behind.name, gap: gapTo(behind) } : null,
      lastLap: race.lastLap,
      bestLap: race.bestLap,
    };
  };

  return race;
}
