// Ember Ridge Grand Prix — the rival drivers and the screenshot autopilot.
// Rivals chase a point ahead on the centreline and brake for corners by curvature, each with its
// own racing line offset and top speed, so the field spreads out and stays close. The same steering
// brain drives the player's car in the screenshot scenes, so every shot is a real race.

import { pointAtDistance } from './track.js';

/** Steer a car toward a point `lookAhead` metres up the centreline from its current position. */
export function steerTowardPoint(car, lookAhead, lateralTarget) {
  const target = pointAtDistance(car.distanceAlongTrack + lookAhead);
  // Aim at the centreline point, shifted sideways onto this car's racing line.
  const nx = Math.cos(target.heading + Math.PI / 2);
  const ny = Math.sin(target.heading + Math.PI / 2);
  const tx = target.x + nx * lateralTarget;
  const ty = target.y + ny * lateralTarget;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.max(-1, Math.min(1, diff * 2.2));
}

/** How much the track bends `lookAhead` metres up the road: 0 on a straight, near 1 in a hairpin. */
export function curvatureAhead(car, lookAhead) {
  const now = pointAtDistance(car.distanceAlongTrack);
  const ahead = pointAtDistance(car.distanceAlongTrack + lookAhead);
  let diff = ahead.heading - now.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.abs(diff);
}

/** One rival's brain: steering, throttle and braking for this step. */
export function driveRival(car, lateralTarget) {
  const steer = steerTowardPoint(car, 140, lateralTarget);
  // Brake early for corners: the sharper the bend ahead, the earlier the lift. Rivals brake a
  // touch later than the autopilot, so they hold the player's pace through the twisty bits.
  const bend = curvatureAhead(car, 160);
  const cornerSpeed = bend > 0.9 ? 260 : bend > 0.5 ? 360 : bend > 0.25 ? 460 : car.topSpeed;
  const throttle = car.speed < cornerSpeed ? 1 : 0;
  const brake = car.speed > cornerSpeed + 40 ? 1 : 0;
  return { steer, throttle, brake };
}

/** The screenshot autopilot: drives the player's car like a keen amateur — full throttle on the
 *  straights, braking into corners, never leaving the asphalt on purpose. */
export function driveAutopilot(car) {
  const steer = steerTowardPoint(car, 120, 0);
  const bend = curvatureAhead(car, 140);
  const cornerSpeed = bend > 0.9 ? 250 : bend > 0.5 ? 340 : bend > 0.25 ? 440 : car.topSpeed;
  const throttle = car.speed < cornerSpeed ? 1 : 0;
  const brake = car.speed > cornerSpeed + 30 ? 1 : 0;
  return { steer, throttle, brake };
}
