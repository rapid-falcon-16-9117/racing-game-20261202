// Ember Ridge Grand Prix — screenshot scenes behind ?shot=start|race|finish.
// Each scene plays the real race forward from the grid for a fixed number of steps, the player's
// car driven by the autopilot, so the frame is what a real race looks like and the same scene
// always gives the same frame. No step is faked: the HUD, lap counter and positions are the
// game's own numbers at that moment.

import { STEP } from './config.js';
import { driveAutopilot } from './ai.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_RACING, SCREEN_TITLE } from './render.js';

const START_SECONDS = 1.2;
const RACE_SECONDS = 42;
const FINISH_LIMIT_SECONDS = 600;

/**
 * Set `race` to the named scene (start, race or finish; any other name is start) and return the
 * screen to draw. The race scene is mid-race on lap 2 with the field spread out; the finish scene
 * runs until the player crosses the line after lap 3, then shows the results.
 */
export function stageShot(name, race) {
  if (name !== 'race' && name !== 'finish') {
    race.startRace();
    for (let i = 0; i < START_SECONDS / STEP; i += 1) race.step(STEP);
    return { screen: SCREEN_COUNTDOWN };
  }
  race.autopilot = true;
  race.startRace();
  // Skip the countdown: jump straight to racing.
  race.screen = SCREEN_RACING;
  race.countdownLeft = 0;
  race.countdownShown = 'GO!';
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : RACE_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    race.step(STEP);
    if (race.screen === SCREEN_FINISHED) break;
  }
  return { screen: race.screen };
}

export { SCREEN_TITLE };
