// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, with both teams driven by the match AI, so
// the frame is what a real game looks like and the same seed always gives the same frame.
import { FIELD, PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_GOAL, PHASE_OVER, PHASE_PLAY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { mx: 0, my: 0, sprint: false, kick: null };
const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

/** Step the world until `done(state)` is true or the step budget runs out. */
function runUntil(world, maxSeconds, done) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    const events = world.step(STEP, IDLE, true);
    if (done(world.state, events)) return true;
  }
  return false;
}

function kickoff(world) {
  world.startCountdown();
  runUntil(world, 4, (state) => state.phase === PHASE_PLAY);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best result
 * to show. Any name other than play, goal or end is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, IDLE, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  kickoff(world);
  if (name === 'play') {
    runUntil(world, PLAY_SECONDS, () => false);
    // If the tape stops mid-celebration, let the kickoff resume so the frame is open play.
    if (world.state.phase === PHASE_GOAL) {
      runUntil(world, 4, (state) => state.phase === PHASE_PLAY);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    const scored = runUntil(world, GOAL_LIMIT_SECONDS, (state, events) => (events & EVENT_GOAL) !== 0);
    if (!scored) {
      // No goal in open play: stage a penalty-box chance and let the forward finish it.
      world.reset();
      kickoff(world);
      const state = world.state;
      const forward = state.players[4];
      forward.x = PITCH.x + PITCH.width - 250;
      forward.y = FIELD.height / 2;
      forward.faceX = 1;
      forward.faceY = 0;
      state.ball.x = forward.x + 22;
      state.ball.y = forward.y;
      state.owner = 4;
      runUntil(world, 30, (s, events) => (events & EVENT_GOAL) !== 0);
    }
    // Hold the celebration a beat so the GOAL banner is fully up in the frame.
    if (world.state.phase === PHASE_GOAL) {
      runUntil(world, 1.2, () => false);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the whole match, to the final whistle.
  runUntil(world, END_LIMIT_SECONDS, (state, events) => (events & EVENT_OVER) !== 0 || state.phase === PHASE_OVER);
  const home = world.state.score.home;
  const away = world.state.score.away;
  return { screen: SCREEN_OVER, best: home > away ? home - away : 0 };
}
