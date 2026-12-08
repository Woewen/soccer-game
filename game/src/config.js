// Green Striker （绿茵小将） — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 720,
  // Playable bounds inside the touchlines.
  left: 60,
  right: 1220,
  top: 70,
  bottom: 650,
  goalHalf: 62, // half the width of a goal mouth
  goalDepth: 26,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts 90 seconds of play. First to 3 goals ends it early. */
export const MATCH_SECONDS = 90;
export const WIN_GOALS = 3;

export const PLAYER = {
  radius: 16,
  speed: 265, // the player-controlled striker
  aiSpeed: 245, // every other outfield player
  gkSpeed: 235,
  accel: 2600,
  withBall: 0.92, // dribbling is a touch slower
};

export const BALL = {
  radius: 9,
  friction: 0.35, // per-second velocity damping while rolling free
  maxSpeed: 980,
  passSpeed: 520,
  shootSpeed: 880,
  pickUp: 26, // how close a player must be to take a loose ball
  steal: 21, // how close a defender must be to win a dribbled ball
  stealCooldown: 0.55,
};

export const GOAL = {
  celebrate: 2.4, // seconds the GOAL banner stays up
};

/** Team colours, names and which way they attack. */
export const HOME = {
  name: '红队',
  nameEn: 'RED',
  main: '#e23b3b',
  dark: '#8f1d1d',
  light: '#ff8a80',
  kit: '#ffffff',
  attacks: 1, // toward the right-hand goal
};
export const AWAY = {
  name: '蓝队',
  nameEn: 'BLUE',
  main: '#2f6fe0',
  dark: '#173a7d',
  light: '#82b1ff',
  kit: '#ffffff',
  attacks: -1, // toward the left-hand goal
};

export const PALETTE = {
  backdrop: '#0d1f14',
  stripeA: '#2e8b47',
  stripeB: '#2a7f41',
  line: 'rgba(255,255,255,0.9)',
  panel: 'rgba(10, 26, 16, 0.82)',
  panelEdge: 'rgba(255,255,255,0.25)',
  text: '#f4f7f4',
  muted: '#b9cbbd',
  gold: '#ffd54a',
  ball: '#f8f8f8',
  ballMark: '#222222',
  net: 'rgba(255,255,255,0.55)',
  shadow: 'rgba(0,0,0,0.25)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'green-striker.best';
