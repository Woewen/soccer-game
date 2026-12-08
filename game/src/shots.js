// Green Striker — the screenshot scenes behind ?shot=start|play|goal|end.
// Each one plays the real rules forward from a fresh match for a fixed time,
// steered by a simple autopilot (chase the ball, dribble at the goal, shoot
// when close, pass when crowded), so every frame is what a real game looks
// like and the same seed always gives the same frame.

import { AWAY, FIELD, HOME, STEP } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  PHASE_END,
  PHASE_GOAL,
  PHASE_PLAY,
  controlledPlayer,
  doShoot,
  goalOf,
  kickoff,
  newMatch,
  startMatch,
  stepMatch,
} from './world.js';

const START_SEED = 7;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 90;
const END_LIMIT_SECONDS = 200;
const SAMPLE = STEP;

/** Where the autopilot wants the controlled player to run, and whether to pass or shoot. */
function autopilot(state) {
  const me = controlledPlayer(state);
  const ball = state.ball;
  const goal = goalOf(HOME);
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  if (ball.owner === me) {
    const dGoal = dist(me.x, me.y, goal.x, goal.y);
    const nearestFoe = Math.min(...state.players.filter((p) => p.team === AWAY).map((o) => dist(me.x, me.y, o.x, o.y)));
    if (dGoal < 280) return { mx: 0, my: 0, pass: false, shoot: true, shootX: null, shootY: null };
    if (nearestFoe < 48) return { mx: 0, my: 0, pass: true, shoot: false, shootX: null, shootY: null };
    return steerToward(me.x, me.y, goal.x, me.y + (goal.y - me.y) * 0.25);
  }
  if (ball.owner && ball.owner.team === AWAY) {
    return steerToward(me.x, me.y, ball.owner.x, ball.owner.y);
  }
  return steerToward(me.x, me.y, ball.x, ball.y);
}

/** A unit move vector from (x, y) toward (tx, ty). */
function steerToward(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy) || 1;
  return { mx: dx / d, my: dy / d, pass: false, shoot: false, shootX: null, shootY: null };
}

/** Run the match forward for `seconds`, steered by the autopilot. */
function simulate(state, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(state, autopilot(state), SAMPLE);
    if (state.phase === PHASE_END || state.phase === PHASE_GOAL) return;
  }
}

/**
 * Set `state` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    Object.assign(state, newMatch(START_SEED));
    startMatch(state);
    simulate(state, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    Object.assign(state, newMatch(START_SEED + 1));
    startMatch(state);
    // Play until red scores; the autopilot usually manages it inside a minute.
    const steps = Math.floor(GOAL_LIMIT_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      stepMatch(state, autopilot(state), SAMPLE);
      if (state.phase === PHASE_GOAL && state.scorer === HOME) break;
      if (state.phase === PHASE_END) break;
    }
    if (!(state.phase === PHASE_GOAL && state.scorer === HOME)) {
      // No goal yet: a point-blank finish at the far bottom corner, where the
      // keeper — glued to the middle of the line — cannot reach in time.
      Object.assign(state, newMatch(START_SEED + 2));
      startMatch(state);
      const me = controlledPlayer(state);
      me.x = FIELD.right - 40;
      me.y = 360 + 55;
      me.faceX = 1;
      me.faceY = 0;
      state.ball.owner = me;
      state.ball.x = me.x + 27;
      state.ball.y = me.y;
      doShoot(state, FIELD.right + 5, 360 + 55);
      for (let i = 0; i < 60; i += 1) {
        stepMatch(state, { mx: 0, my: 0, pass: false, shoot: false, shootX: null, shootY: null }, SAMPLE);
        if (state.phase === PHASE_GOAL) break;
      }
    }
    // Step a little into the celebration so the banner is up.
    for (let i = 0; i < Math.floor(0.9 / SAMPLE); i += 1) {
      stepMatch(state, { mx: 0, my: 0, pass: false, shoot: false, shootX: null, shootY: null }, SAMPLE);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    Object.assign(state, newMatch(START_SEED + 3));
    startMatch(state);
    const steps = Math.floor(END_LIMIT_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      stepMatch(state, autopilot(state), SAMPLE);
      if (state.phase === PHASE_END) break;
    }
    return { screen: SCREEN_END };
  }
  // Start: the kickoff formation under the title screen.
  Object.assign(state, newMatch(START_SEED));
  kickoff(state, HOME);
  return { screen: SCREEN_TITLE };
}
