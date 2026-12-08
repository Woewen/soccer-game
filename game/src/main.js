// Green Striker — the loop: read the input, step the match, draw the frame.
// Boots from ?shot= for a staged screenshot scene, or from the title screen.
// A fixed step keeps the rules the same at any display rate.

import { FIELD, HOME, STEP } from './config.js';
import { bindInput, clearEdges, moveVector, newInput } from './input.js';
import { render, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { newAudio, soundGoal, soundKick, soundPass, soundWhistle, unlockAudio } from './audio.js';
import {
  PHASE_END,
  PHASE_GOAL,
  PHASE_PLAY,
  PHASE_TITLE,
  doPass,
  doShoot,
  kickoff,
  newMatch,
  startMatch,
  stepMatch,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const state = newMatch(seed);
const input = newInput();
const audio = newAudio();
let screen = SCREEN_TITLE;
let staged = false;

if (shot) {
  // A staged scene: play it forward once, then hold the frame.
  const stagedShot = stageShot(shot, state);
  screen = stagedShot.screen;
  staged = true;
} else {
  // The title screen shows the kickoff formation behind it.
  kickoff(state, HOME);
}

/** Fit the 1280x720 field into the window, keeping its shape. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(FIELD.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}

/** A click on the canvas, in field coordinates. */
function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

bindInput(input, canvas, toField);
window.addEventListener('resize', fitCanvas);
window.addEventListener('keydown', () => unlockAudio(audio), { once: true });
window.addEventListener('mousedown', () => unlockAudio(audio), { once: true });
fitCanvas();

let last = performance.now();
let carry = 0;
let lastPhase = state.phase;
let lastScoreHome = state.scoreHome;
let lastScoreAway = state.scoreAway;

/** One animation frame: step the match in fixed slices, then draw. */
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!staged) {
    carry += dt;
    if (input.start && screen === SCREEN_TITLE) {
      startMatch(state);
      screen = SCREEN_PLAY;
    }
    if (input.restart && (screen === SCREEN_END || screen === SCREEN_PLAY)) {
      Object.assign(state, newMatch(state.seed + 1));
      screen = SCREEN_TITLE;
      kickoff(state, HOME);
    }
    if (screen === SCREEN_PLAY) {
      while (carry >= STEP) {
        carry -= STEP;
        const move = moveVector(input);
        const acted = { mx: move.mx, my: move.my, pass: input.pass, shoot: input.shoot, shootX: input.shootX, shootY: input.shootY };
        if (input.pass) soundPass(audio);
        if (input.shoot) soundKick(audio);
        stepMatch(state, acted, STEP);
        clearEdges(input);
      }
    } else {
      clearEdges(input);
    }
    // Sounds and the end screen follow the match's own phase changes.
    if (state.phase === PHASE_GOAL && lastPhase !== PHASE_GOAL) soundGoal(audio);
    if (state.phase === PHASE_END && lastPhase !== PHASE_END) {
      soundWhistle(audio);
      screen = SCREEN_END;
    }
    if (state.scoreHome !== lastScoreHome || state.scoreAway !== lastScoreAway) {
      lastScoreHome = state.scoreHome;
      lastScoreAway = state.scoreAway;
    }
    lastPhase = state.phase;
    // stepMatch advances elapsed during play; advance it here only on the
    // title and end screens, where the match does not step (the blink).
    if (screen !== SCREEN_PLAY) state.elapsed += dt;
  }
  render(ctx, state, screen);
  status.textContent =
    screen === SCREEN_TITLE
      ? '绿茵小将：按 Enter 开始比赛'
      : screen === SCREEN_END
        ? `全场结束：红队 ${state.scoreHome} 比 ${state.scoreAway} 蓝队`
        : `红队 ${state.scoreHome} 比 ${state.scoreAway} 蓝队，剩余 ${Math.max(0, Math.ceil(state.clock))} 秒`;
  if (!staged) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
