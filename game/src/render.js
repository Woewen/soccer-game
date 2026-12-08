// Green Striker — everything the eye sees: the striped pitch, the goals, the
// players, the ball, the scoreboard and the screens. Draws `state` onto a
// 1280x720 canvas; the canvas itself scales to the window.

import { AWAY, BALL, FIELD, HOME, PALETTE } from './config.js';
import { clockText, controlledPlayer, PHASE_END, PHASE_GOAL, PHASE_TITLE, resultText } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

const TAU = Math.PI * 2;

/** The pitch: mowing stripes, touchlines, halfway line, circle and boxes. */
function drawPitch(ctx) {
  const { left, right, top, bottom } = FIELD;
  const w = right - left;
  const stripeW = w / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
    ctx.fillRect(left + i * stripeW, top, stripeW + 1, bottom - top);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, w, bottom - top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(640, top);
  ctx.lineTo(640, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 360, 90, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(640, 360, 5, 0, TAU);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const dir of [-1, 1]) {
    const x0 = dir === -1 ? left : right;
    ctx.strokeRect(dir === -1 ? left : right - 170, 360 - 150, 170, 300);
    ctx.strokeRect(dir === -1 ? left : right - 70, 360 - 90, 70, 180);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(dir === -1 ? left + 120 : right - 120, 360, 4, 0, TAU);
    ctx.fill();
    // Corner arcs.
    const cx = dir === -1 ? left : right;
    for (const cy of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, TAU);
      ctx.stroke();
    }
  }
}

/** A goal: white frame, net mesh and a soft shadow behind the line.
 *  `onRight` picks the end; home defends the left goal, away the right. */
function drawGoal(ctx, onRight) {
  const gx = onRight ? FIELD.right : FIELD.left;
  const depth = FIELD.goalDepth;
  const x0 = onRight ? gx : gx - depth;
  ctx.fillStyle = PALETTE.shadow;
  ctx.fillRect(x0 - 3, 360 - FIELD.goalHalf - 3, depth + 6, FIELD.goalHalf * 2 + 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x0, 360 - FIELD.goalHalf, depth, FIELD.goalHalf * 2);
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 1;
  for (let x = x0 + 6; x < x0 + depth; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, 360 - FIELD.goalHalf);
    ctx.lineTo(x, 360 + FIELD.goalHalf);
    ctx.stroke();
  }
  for (let y = 360 - FIELD.goalHalf + 7; y < 360 + FIELD.goalHalf; y += 7) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + depth, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(x0, 360 - FIELD.goalHalf, depth, FIELD.goalHalf * 2);
  // The posts.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(gx, 360 - FIELD.goalHalf, 6, 0, TAU);
  ctx.arc(gx, 360 + FIELD.goalHalf, 6, 0, TAU);
  ctx.fill();
}

/** One player: a filled circle, a kit number, a facing tick; the controlled
 *  one gets a gold ring, the goalkeepers a darker shirt. */
function drawPlayer(ctx, p, controlled) {
  const c = p.team;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 5, 17, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = p.role === 'gk' ? c.dark : c.main;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 16, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (controlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.id.slice(1), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * 16, p.y + p.faceY * 16);
  ctx.lineTo(p.x + p.faceX * 24, p.y + p.faceY * 24);
  ctx.stroke();
}

/** The ball: white with a dark pentagon and a little shadow. */
function drawBall(ctx, b) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 4, 10, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL.radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#9a9a9a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ballMark;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 3.5, 0, TAU);
  ctx.fill();
}

/** The scoreboard: team names, score, clock and a thin progress bar. */
function drawScoreboard(ctx, state) {
  const w = 460;
  const x = 640 - w / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 52, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = HOME.light;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`${HOME.name} ${HOME.nameEn}`, x + 92, y + 19);
  ctx.fillStyle = AWAY.light;
  ctx.fillText(`${AWAY.name} ${AWAY.nameEn}`, x + w - 92, y + 19);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.scoreHome} : ${state.scoreAway}`, 640, y + 20);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`⏱ ${clockText(state)}`, 640, y + 43);
  ctx.fillStyle = HOME.main;
  ctx.fillText('绿茵小将', x + 92, y + 43);
  ctx.fillStyle = AWAY.main;
  ctx.fillText('GREEN STRIKER', x + w - 92, y + 43);
  // Match progress bar.
  const used = 1 - state.clock / 90;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 8, y + 48, w - 16, 3);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + 8, y + 48, (w - 16) * Math.min(1, Math.max(0, used)), 3);
}

/** The GOAL banner across the middle of the pitch. */
function drawGoalBanner(ctx, state) {
  const team = state.scorer;
  const label = team === HOME ? '红队进球！' : '蓝队进球！';
  const sub = team === HOME ? 'GOAL! RED SCORES' : 'GOAL! BLUE SCORES';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 280, 1280, 160);
  ctx.textAlign = 'center';
  ctx.fillStyle = team === HOME ? HOME.light : AWAY.light;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(`⚽ ${label}`, 640, 340);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${sub}   ${state.scoreHome} : ${state.scoreAway}`, 640, 400);
}

/** The title screen: name, how to play, and the press-Enter prompt. */
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6, 20, 11, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('⚽ 绿茵小将', 640, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('GREEN STRIKER · 5 v 5 ARCADE SOCCER', 640, 268);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('方向键 / WASD 带球 · Z 传球 · X 或点击鼠标 射门', 640, 340);
  ctx.fillText('Arrow keys move · Z pass · X or click to shoot', 640, 378);
  ctx.fillText('先进 3 球获胜，或 90 秒结束时比分领先者赢', 640, 416);
  ctx.fillText('First to 3 goals wins, or lead when the 90-second clock ends', 640, 454);
  const blink = Math.floor(state.elapsed * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('按 Enter 开始 · PRESS ENTER TO KICK OFF', 640, 540);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('红队由你指挥 · 金圈是你控制的球员 · R 重新开始', 640, 600);
}

/** The full-time screen: result, final score and the play-again prompt. */
function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6, 20, 11, 0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('全场结束', 640, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 272);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${HOME.name} ${state.scoreHome} : ${state.scoreAway} ${AWAY.name}`, 640, 370);
  ctx.fillStyle = state.winner === HOME ? HOME.light : state.winner === AWAY ? AWAY.light : PALETTE.muted;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(resultText(state), 640, 450);
  const blink = Math.floor(state.elapsed * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('按 R 再来一局 · PRESS R TO PLAY AGAIN', 640, 540);
  }
}

/** A small hint line at the foot of the screen during play. */
function drawHint(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '16px system-ui, sans-serif';
  const me = controlledPlayer(state);
  ctx.fillText(
    `控制 ${me.id} · 方向键移动 Z 传球 X 射门 · R 重开 · Arrow keys move, Z pass, X shoot, R restart`,
    640,
    706,
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw one frame. `screen` is title, play or end; the world draws under every screen. */
export function render(ctx, state, screen) {
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1280, 720);
  drawPitch(ctx);
  drawGoal(ctx, false); // the left goal, defended by red
  drawGoal(ctx, true); // the right goal, defended by blue
  const me = controlledPlayer(state);
  for (const p of state.players) drawPlayer(ctx, p, p === me && screen === SCREEN_PLAY);
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (screen === SCREEN_END) drawEnd(ctx, state);
  else {
    if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state);
    drawHint(ctx, state);
  }
}
