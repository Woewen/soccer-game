// Green Striker — the match itself: players, ball, rules, AI and the clock.
// Pure simulation: a fixed step, a seeded random stream, no DOM, no sound.
// The renderer draws `state`; the input layer feeds `move`, `pass`, `shoot`.

import { AWAY, BALL, FIELD, GOAL, HOME, MATCH_SECONDS, PLAYER, STEP, WIN_GOALS } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

/** A tiny deterministic random stream (mulberry32), so a seed replays the same match. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const len = (x, y) => Math.hypot(x, y) || 1;

/** Home (red) formation: goalkeeper, two defenders, one midfielder, one striker. */
function homeSpots() {
  return [
    { role: 'gk', x: FIELD.left + 26, y: 360 },
    { role: 'def', x: FIELD.left + 190, y: 220 },
    { role: 'def', x: FIELD.left + 190, y: 500 },
    { role: 'mid', x: 560, y: 360 },
    { role: 'fwd', x: 800, y: 360 },
  ];
}

/** Away (blue) formation, mirrored: they attack the left-hand goal. */
function awaySpots() {
  return [
    { role: 'gk', x: FIELD.right - 26, y: 360 },
    { role: 'def', x: FIELD.right - 190, y: 220 },
    { role: 'def', x: FIELD.right - 190, y: 500 },
    { role: 'mid', x: 720, y: 360 },
    { role: 'fwd', x: 480, y: 360 },
  ];
}

/** A fresh player: number, team, role, position and a home base to return to. */
function makePlayer(team, index, spot) {
  return {
    id: `${team === HOME ? 'H' : 'A'}${index + 1}`,
    team,
    role: spot.role,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    faceX: team.attacks,
    faceY: 0,
    stealAt: -10,
  };
}

/** A brand-new match, ready for kickoff. */
export function newMatch(seed = 1) {
  const players = [
    ...homeSpots().map((s, i) => makePlayer(HOME, i, s)),
    ...awaySpots().map((s, i) => makePlayer(AWAY, i, s)),
  ];
  return {
    seed,
    rng: makeRng(seed),
    players,
    ball: { x: 640, y: 360, vx: 0, vy: 0, owner: null, lastTouch: null },
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseAt: 0,
    elapsed: 0,
    scorer: null, // the team that just scored, while the banner shows
    endAfterGoal: false, // a third goal ends the match after its banner
    winner: null, // set when the match ends
    controlledId: 'H5', // the home striker starts with the ball
    events: [], // short text log, newest first
    kicks: 0, // kickoffs taken, for the opening tip
  };
}

/** Put everyone back in formation; `kickingOff` takes the ball at the centre spot. */
export function kickoff(state, kickingOff) {
  const spots = [...homeSpots(), ...awaySpots()];
  state.players.forEach((p, i) => {
    p.x = spots[i].x;
    p.y = spots[i].y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.team.attacks;
    p.faceY = 0;
  });
  state.ball.x = 640;
  state.ball.y = 360;
  state.ball.vx = 0;
  state.ball.vy = 0;
  const kicker = state.players.find((p) => p.id === (kickingOff === HOME ? 'H5' : 'A5'));
  state.ball.owner = kicker;
  state.ball.lastTouch = kicker;
  state.controlledId = kickingOff === HOME ? 'H5' : state.controlledId;
  state.kicks += 1;
}

/** The goal a team attacks: its centre and the line the ball must cross. */
export function goalOf(team) {
  const right = team.attacks === 1;
  return { x: right ? FIELD.right : FIELD.left, y: 360, dir: team.attacks };
}

function teamOf(state, team) {
  return state.players.filter((p) => p.team === team);
}
function otherTeam(team) {
  return team === HOME ? AWAY : HOME;
}
function goalkeeperOf(state, team) {
  return teamOf(state, team).find((p) => p.role === 'gk');
}
export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId) ?? state.players[4];
}

/** Steer `p` toward (tx, ty) at `speed`, with simple acceleration. */
function steer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = len(dx, dy);
  const want = d < 4 ? 0 : speed;
  const txv = (dx / d) * want;
  const tyv = (dy / d) * want;
  p.vx += clamp(txv - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  p.vy += clamp(tyv - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  p.x = clamp(p.x + p.vx * dt, FIELD.left + 14, FIELD.right - 14);
  p.y = clamp(p.y + p.vy * dt, FIELD.top + 14, FIELD.bottom - 14);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 12) {
    p.faceX = p.vx / len(p.vx, p.vy);
    p.faceY = p.vy / len(p.vx, p.vy);
  }
}

/** The ball, carried by its owner, rides just ahead of them. */
function carryBall(state) {
  const owner = state.ball.owner;
  if (!owner) return;
  const bx = owner.x + owner.faceX * (PLAYER.radius + BALL.radius + 2);
  const by = owner.y + owner.faceY * (PLAYER.radius + BALL.radius + 2);
  state.ball.x = clamp(bx, FIELD.left, FIELD.right);
  state.ball.y = clamp(by, FIELD.top, FIELD.bottom);
  state.ball.vx = 0;
  state.ball.vy = 0;
}

/** A loose ball rolls, slows, and bounces off every wall but a goal mouth. */
function freeBall(state, dt) {
  const b = state.ball;
  const damp = Math.max(0, 1 - BALL.friction * dt);
  b.vx *= damp;
  b.vy *= damp;
  if (len(b.vx, b.vy) < 6) {
    b.vx = 0;
    b.vy = 0;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.y < FIELD.top + BALL.radius) {
    b.y = FIELD.top + BALL.radius;
    b.vy = Math.abs(b.vy) * 0.6;
  }
  if (b.y > FIELD.bottom - BALL.radius) {
    b.y = FIELD.bottom - BALL.radius;
    b.vy = -Math.abs(b.vy) * 0.6;
  }
  const inMouth = Math.abs(b.y - 360) < FIELD.goalHalf;
  if (b.x < FIELD.left + BALL.radius && !inMouth) {
    b.x = FIELD.left + BALL.radius;
    b.vx = Math.abs(b.vx) * 0.6;
  }
  if (b.x > FIELD.right - BALL.radius && !inMouth) {
    b.x = FIELD.right - BALL.radius;
    b.vx = -Math.abs(b.vx) * 0.6;
  }
}

/** Has the ball crossed a goal line inside the mouth? Returns the scoring team or null.
 *  Home attacks right, so a ball over the right line is theirs; away attacks left. */
function goalScored(state) {
  const b = state.ball;
  if (Math.abs(b.y - 360) >= FIELD.goalHalf) return null;
  if (b.x <= FIELD.left - 2) return AWAY; // into the left goal, which blue attacks
  if (b.x >= FIELD.right + 2) return HOME; // into the right goal, which red attacks
  return null;
}

/** Which team the ball belongs to right now, for AI decisions. */
function ballTeam(state) {
  if (state.ball.owner) return state.ball.owner.team;
  return null;
}

/** Pick the teammate best placed to receive a pass from `from`. */
function passTarget(state, from) {
  const mates = teamOf(state, from.team).filter((p) => p !== from);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - from.x) * from.team.attacks;
    const open = Math.min(...teamOf(state, otherTeam(from.team)).map((o) => dist(m.x, m.y, o.x, o.y)));
    const score = forward * 1.4 + open * 1.1 - dist(from.x, from.y, m.x, m.y) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** Kick the ball from `from` toward (tx, ty) at `speed`; it is loose until someone takes it. */
function kick(state, from, tx, ty, speed) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = len(dx, dy);
  state.ball.owner = null;
  state.ball.lastTouch = from;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.x = from.x + (dx / d) * (PLAYER.radius + BALL.radius + 2);
  state.ball.y = from.y + (dy / d) * (PLAYER.radius + BALL.radius + 2);
}

/** The controlled player passes to the best-placed teammate. */
export function doPass(state) {
  const p = controlledPlayer(state);
  if (state.ball.owner !== p) return false;
  const target = passTarget(state, p);
  if (!target) return false;
  // Lead the receiver slightly along their run.
  kick(state, p, target.x + target.vx * 0.3, target.y + target.vy * 0.3, BALL.passSpeed);
  state.events.unshift(`${p.id} 传球`);
  return true;
}

/** The controlled player shoots at the goal they attack (or toward a clicked point). */
export function doShoot(state, tx, ty) {
  const p = controlledPlayer(state);
  if (state.ball.owner !== p) return false;
  const g = goalOf(p.team);
  const aimX = tx ?? g.x;
  const aimY = ty ?? g.y + (state.rng() - 0.5) * FIELD.goalHalf * 1.2;
  kick(state, p, aimX, aimY, BALL.shootSpeed);
  state.events.unshift(`${p.id} 射门！`);
  return true;
}

/** Goalkeeper brain: guard the line, track the ball, rush out when it comes close. */
function runGoalkeeper(state, gk, dt) {
  const b = state.ball;
  const gx = gk.team.attacks === 1 ? FIELD.left + 30 : FIELD.right - 30;
  const dBall = dist(gk.x, gk.y, b.x, b.y);
  if (!b.owner && dBall < 190) {
    steer(gk, b.x, b.y, PLAYER.gkSpeed, dt);
  } else {
    const guardY = clamp(b.y, 360 - FIELD.goalHalf - 6, 360 + FIELD.goalHalf + 6);
    steer(gk, gx, guardY, PLAYER.gkSpeed * 0.85, dt);
  }
}

/** One AI outfield player: press, support, dribble or shoot, by the ball's owner. */
function runOutfield(state, p, dt) {
  const b = state.ball;
  const owner = b.owner;
  const mine = owner && owner.team === p.team;
  const g = goalOf(p.team);
  if (mine && owner === p) {
    // I have it: dribble at goal, shoot when close, pass when crowded.
    const dGoal = dist(p.x, p.y, g.x, g.y);
    const nearestFoe = Math.min(...teamOf(state, otherTeam(p.team)).map((o) => dist(p.x, p.y, o.x, o.y)));
    if (dGoal < 270) {
      kick(state, p, g.x, g.y + (state.rng() - 0.5) * FIELD.goalHalf, BALL.shootSpeed);
      state.events.unshift(`${p.id} 射门！`);
    } else if (nearestFoe < 55 && state.rng() < 0.6) {
      const target = passTarget(state, p);
      if (target) kick(state, p, target.x, target.y, BALL.passSpeed);
    } else {
      steer(p, g.x, clamp(p.y + (g.y - p.y) * 0.2, FIELD.top + 40, FIELD.bottom - 40), PLAYER.aiSpeed, dt);
    }
    return;
  }
  if (mine) {
    // A teammate has it: spread out ahead of the ball for the pass.
    const lane = p.role === 'fwd' ? 0.72 : p.role === 'mid' ? 0.45 : 0.18;
    const tx = clamp(b.x + p.team.attacks * 190 * lane + (p.homeX - 640) * 0.25, FIELD.left + 50, FIELD.right - 50);
    const ty = clamp(p.homeY + (b.y - 360) * 0.3, FIELD.top + 50, FIELD.bottom - 50);
    steer(p, tx, ty, PLAYER.aiSpeed * 0.8, dt);
    return;
  }
  if (owner) {
    // They have it: the nearest two press, the rest hold a line.
    const mates = teamOf(state, p.team).filter((m) => m.role !== 'gk');
    const sorted = [...mates].sort((a, c) => dist(a.x, a.y, owner.x, owner.y) - dist(c.x, c.y, owner.x, owner.y));
    if (sorted[0] === p || sorted[1] === p) {
      steer(p, owner.x, owner.y, PLAYER.aiSpeed, dt);
    } else {
      const tx = clamp((p.homeX + owner.x) / 2, FIELD.left + 50, FIELD.right - 50);
      steer(p, tx, p.homeY, PLAYER.aiSpeed * 0.7, dt);
    }
    return;
  }
  // Loose ball: the nearest of my team chases it.
  const mates = teamOf(state, p.team).filter((m) => m.role !== 'gk');
  const nearest = mates.reduce((a, c) => (dist(a.x, a.y, b.x, b.y) <= dist(c.x, c.y, b.x, b.y) ? a : c));
  if (nearest === p) steer(p, b.x, b.y, PLAYER.aiSpeed, dt);
  else steer(p, p.homeX, p.homeY, PLAYER.aiSpeed * 0.6, dt);
}

/** A defender close to a dribbling carrier can win the ball, once per cooldown. */
function trySteal(state, p) {
  const owner = state.ball.owner;
  if (!owner || owner.team === p.team) return;
  if (state.elapsed - p.stealAt < BALL.stealCooldown) return;
  if (dist(p.x, p.y, owner.x, owner.y) < BALL.steal + PLAYER.radius * 0.4) {
    p.stealAt = state.elapsed;
    state.ball.owner = p;
    state.ball.lastTouch = p;
    state.events.unshift(`${p.id} 断球！`);
  }
}

/** A loose ball is taken by the first player close enough. */
function tryPickup(state) {
  if (state.ball.owner) return;
  const b = state.ball;
  let best = null;
  let bestD = BALL.pickUp + PLAYER.radius * 0.5;
  for (const p of state.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    state.ball.owner = best;
    state.ball.lastTouch = best;
    if (best.team === HOME) state.controlledId = best.id;
  }
}

/** Keep the controlled player on the home player nearest the ball. */
function updateControl(state) {
  const home = teamOf(state, HOME).filter((p) => p.role !== 'gk');
  const b = state.ball;
  let best = home[0];
  let bestD = Infinity;
  for (const p of home) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  state.controlledId = best.id;
}

/** One fixed step of the match. `input` is {mx, my, pass, shoot, shootX, shootY}. */
export function stepMatch(state, input, dt = STEP) {
  if (state.phase !== PHASE_PLAY && state.phase !== PHASE_GOAL) return;
  state.elapsed += dt;

  if (state.phase === PHASE_GOAL) {
    if (state.elapsed - state.phaseAt >= GOAL.celebrate) {
      if (state.endAfterGoal) {
        // A third goal closes the match once the banner has shown.
        state.endAfterGoal = false;
        endMatch(state);
        return;
      }
      // Back to play: the team that conceded kicks off.
      kickoff(state, state.scorer === HOME ? AWAY : HOME);
      state.phase = PHASE_PLAY;
      state.scorer = null;
    }
    return;
  }

  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state);
    return;
  }

  // The controlled player moves with the keys; everyone else thinks.
  const me = controlledPlayer(state);
  const speed = (state.ball.owner === me ? PLAYER.speed * PLAYER.withBall : PLAYER.speed);
  if (input && (input.mx !== 0 || input.my !== 0)) {
    const d = len(input.mx, input.my);
    steer(me, me.x + (input.mx / d) * 100, me.y + (input.my / d) * 100, speed, dt);
  } else {
    me.vx *= 0.9;
    me.vy *= 0.9;
    me.x = clamp(me.x + me.vx * dt, FIELD.left + 14, FIELD.right - 14);
    me.y = clamp(me.y + me.vy * dt, FIELD.top + 14, FIELD.bottom - 14);
  }
  if (input && input.pass) doPass(state);
  if (input && input.shoot) doShoot(state, input.shootX, input.shootY);

  for (const p of state.players) {
    if (p === me) continue;
    if (p.role === 'gk') runGoalkeeper(state, p, dt);
    else runOutfield(state, p, dt);
    trySteal(state, p);
  }
  trySteal(state, me);

  if (state.ball.owner) carryBall(state);
  else {
    freeBall(state, dt);
    tryPickup(state);
  }

  // A goal ends the celebration clock; three goals end the match.
  const scorer = goalScored(state);
  if (scorer) {
    if (scorer === HOME) state.scoreHome += 1;
    else state.scoreAway += 1;
    state.scorer = scorer;
    state.phase = PHASE_GOAL;
    state.phaseAt = state.elapsed;
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.events.unshift(`${scorer === HOME ? '红队' : '蓝队'} 进球！ ${state.scoreHome} : ${state.scoreAway}`);
    if (state.scoreHome >= WIN_GOALS || state.scoreAway >= WIN_GOALS) {
      // Let the banner show, then the match ends.
      state.endAfterGoal = true;
    }
    return;
  }
  updateControl(state);
}

/** The whistle: decide the result and freeze the match. */
function endMatch(state) {
  state.phase = PHASE_END;
  state.phaseAt = state.elapsed;
  const winner =
    state.scoreHome > state.scoreAway ? HOME : state.scoreAway > state.scoreHome ? AWAY : null;
  state.winner = winner;
  state.events.unshift(
    winner ? `${winner === HOME ? '红队' : '蓝队'} 获胜！` : '平局！',
  );
}

/** After a goal celebration, a third goal closes the match.
 *  (Kept for the shot stager: the live loop handles it inside stepMatch.) */
export function afterGoalCheck(state) {
  if (state.endAfterGoal && state.phase === PHASE_PLAY) {
    endMatch(state);
    state.endAfterGoal = false;
  }
}

/** Start a fresh match from the title screen. */
export function startMatch(state) {
  const fresh = newMatch(state.seed + 1);
  Object.assign(state, fresh);
  state.phase = PHASE_PLAY;
  kickoff(state, HOME);
}

/** Seconds left, as M:SS. */
export function clockText(state) {
  const total = Math.max(0, Math.ceil(state.clock));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** One-line result for the end screen. */
export function resultText(state) {
  if (!state.winner) return '平局 DRAW';
  return state.winner === HOME ? '红队获胜 RED WINS' : '蓝队获胜 BLUE WINS';
}
