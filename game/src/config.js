// Every tuning number and colour in one place. The match is played on a fixed 1280x720
// logical pitch; the renderer scales it to the window, so no rule below depends on the
// screen size. Home (Foxes, ember orange) attacks right; away (Gulls, sea teal) attacks left.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the surround where the crowd and boards sit. */
export const PITCH = { x: 60, y: 84, width: 1160, height: 552 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match, in seconds of play. */
export const MATCH_SECONDS = 180;

/** Goal mouth height, in pitch units; goals sit centred on each end line. */
export const GOAL_HEIGHT = 150;
export const GOAL_DEPTH = 26;

export const BALL = {
  radius: 9,
  friction: 0.62,
  maxSpeed: 980,
  kickPower: 620,
  shootPower: 880,
  passPower: 540,
  stopSpeed: 12,
};

export const PLAYER = {
  radius: 15,
  runSpeed: 235,
  sprintSpeed: 305,
  accel: 1500,
  friction: 5.2,
  kickReach: 30,
  kickCooldown: 0.35,
};

export const AI = {
  /** How far from its formation spot a player may drift to chase the ball. */
  pressRadius: 260,
  /** Distance at which an opponent forward decides to shoot. */
  shootRange: 300,
  /** Seconds an AI dribbler keeps the ball before passing or shooting. */
  dribbleTime: 1.4,
  /** Goalkeeper's top speed when diving across the mouth. */
  keeperSpeed: 330,
  /** Seconds the keeper waits after a goal before the kickoff resumes. */
  celebrateSeconds: 2.6,
  /** Seconds a throw-in or goal kick takes before play resumes. */
  restartSeconds: 1.1,
};

export const TEAMS = {
  home: { key: 'home', name: 'FOXES', short: 'FOX', color: '#ff7a2f', dark: '#b34a12', kit: '#ff8c42' },
  away: { key: 'away', name: 'GULLS', short: 'GUL', color: '#2fb3a3', dark: '#14655c', kit: '#35c4b2' },
};

/** Formation spots as fractions of the pitch (x from the team's own goal, y across). */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0b1526',
  stand: '#12203a',
  standRoof: '#0d1830',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.85)',
  lineFaint: 'rgba(255,255,255,0.35)',
  board: '#e8e4d8',
  boardText: '#22303c',
  ball: '#f5f2e8',
  ballShadow: 'rgba(0,0,0,0.35)',
  text: '#f2f5f0',
  muted: '#aebac7',
  gold: '#f2c94c',
  panel: 'rgba(10,18,32,0.85)',
  panelEdge: '#3a4a63',
  whistle: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest home win) is kept between visits (this browser only). */
export const BEST_KEY = 'emberfield-cup.best';
