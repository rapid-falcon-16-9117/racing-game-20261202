// Ember Ridge Grand Prix — shared constants: track shape, car physics, race rules.
// Every number the rest of the game needs lives here so a track or handling tweak is one edit.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 960;

/** The circuit centreline, as control points in world pixels. Catmull-Rom in track.js turns these
 *  into a smooth closed loop: a long start straight, a fast right kink, a tight hairpin, an
 *  S-curve through the ridge, then a sweeping left back onto the straight. */
export const TRACK_POINTS = [
  [300, 1180], [760, 1180], [1180, 1180], [1560, 1140], [1880, 1000],
  [2060, 780], [2040, 520], [1820, 340], [1500, 300], [1240, 420],
  [1080, 640], [860, 760], [560, 700], [360, 520], [300, 300],
  [420, 140], [760, 110], [1060, 180], [1240, 360], [1180, 620],
  [980, 760], [760, 700], [520, 560], [380, 760], [340, 1000],
];
export const TRACK_WIDTH = 96;
export const TRACK_LENGTH_METRES = 3420;

/** How many laps make a race. */
export const RACE_LAPS = 3;
/** Checkpoints (fractions of one lap) a car must pass before the start line counts as a lap. */
export const LAP_CHECKPOINTS = [0.25, 0.5, 0.75];

/** Player car physics, in world pixels and seconds. */
export const PLAYER = {
  acceleration: 460,
  braking: 720,
  reverseAcceleration: 260,
  maxSpeed: 560,
  maxReverseSpeed: 150,
  offTrackMaxSpeed: 210,
  steering: 2.6,
  grip: 8.5,
  offTrackGrip: 4.2,
  drag: 0.35,
  offTrackDrag: 1.6,
  length: 44,
  width: 22,
};
/** Rival cars: same physics, near-player top speeds so the field stays close but beatable. */
export const RIVAL_TOP_SPEEDS = [535, 522, 508];
export const RIVAL_NAMES = ['Vex', 'Mara', 'Juno'];
export const RIVAL_COLORS = ['#e74c3c', '#2ecc71', '#f1c40f'];
export const PLAYER_COLOR = '#3498db';
export const PLAYER_NAME = 'You';

/** Countdown before the lights go out. */
export const COUNTDOWN_SECONDS = 3;
/** A lap slower than this is shown as a dash, not a time. */
export const LAP_TIME_CAP_SECONDS = 240;

export const STEP = 1 / 60;
