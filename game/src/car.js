// Ember Ridge Grand Prix — car physics: one arcade model for the player and the rivals.
// A car has a position, a heading and a forward speed; steering turns the heading in proportion
// to speed, acceleration pushes forward, and drag plus surface grip shape the feel. Off the asphalt
// the car tops out slow and slides, so staying on the racing line matters.

import { PLAYER } from './config.js';
import { nearestOnTrack, TRACK_TOTAL_LENGTH } from './track.js';

/** A car on the circuit. `topSpeed` and `grip` tune how it drives; the player gets PLAYER's. */
export class Car {
  constructor({ x, y, heading, color, name, number, topSpeed, grip, isPlayer }) {
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.speed = 0;
    this.color = color;
    this.name = name;
    this.number = String(number ?? 1);
    this.topSpeed = topSpeed;
    this.grip = grip;
    this.isPlayer = isPlayer;
    this.trackIndex = 0;
    this.distanceAlongTrack = 0;
    this.lateralOffset = 0;
    this.onTrack = true;
    this.drifting = false;
    this.offTrackTime = 0;
  }

  /**
   * One physics step. `steer` is -1..1 (left..right), `throttle` 0..1, `brake` 0..1.
   * Returns nothing; the car's position, heading and speed are updated in place.
   */
  step(dt, steer, throttle, brake) {
    const onTrack = this.onTrack;
    const maxSpeed = onTrack ? this.topSpeed : Math.min(this.topSpeed, PLAYER.offTrackMaxSpeed);
    const grip = onTrack ? this.grip : PLAYER.offTrackGrip;
    const drag = onTrack ? PLAYER.drag : PLAYER.offTrackDrag;

    // Steering bites harder the faster the car goes, then fades near the top so it stays stable.
    const steerAuthority = Math.min(1, Math.abs(this.speed) / 140);
    this.heading += steer * PLAYER.steering * steerAuthority * dt * Math.sign(this.speed || 1);

    if (throttle > 0) this.speed += PLAYER.acceleration * throttle * dt;
    if (brake > 0) {
      if (this.speed > 5) this.speed -= PLAYER.braking * brake * dt;
      else this.speed -= PLAYER.reverseAcceleration * brake * dt;
    }
    // Rolling drag, stronger off track; the car never creeps backwards on its own.
    this.speed -= this.speed * drag * dt;
    if (this.speed > maxSpeed) this.speed = Math.max(maxSpeed, this.speed - PLAYER.braking * dt);
    if (this.speed < -PLAYER.maxReverseSpeed) this.speed = -PLAYER.maxReverseSpeed;
    if (Math.abs(this.speed) < 2 && throttle === 0 && brake === 0) this.speed = 0;

    this.x += Math.cos(this.heading) * this.speed * dt;
    this.y += Math.sin(this.heading) * this.speed * dt;

    const near = nearestOnTrack(this.x, this.y, this.trackIndex);
    this.trackIndex = near.index;
    this.distanceAlongTrack = near.distance;
    this.lateralOffset = near.lateral;
    this.onTrack = Math.abs(near.lateral) <= 48;
    this.drifting = Math.abs(steer) > 0.7 && Math.abs(this.speed) > 300 && onTrack;
    this.offTrackTime = this.onTrack ? 0 : this.offTrackTime + dt;
  }

  /** Total race progress in metres: completed laps plus distance along the current lap.
   *  On lap 1 a car still behind the start line counts negative, so the grid order reads right. */
  raceDistance(lap) {
    let along = this.distanceAlongTrack;
    if (lap === 1 && along > TRACK_TOTAL_LENGTH * 0.9) along -= TRACK_TOTAL_LENGTH;
    return (lap - 1) * TRACK_TOTAL_LENGTH + along;
  }

  /** Speed in kilometres per hour, for the HUD. */
  speedKmh() {
    return Math.abs(this.speed) * 0.55;
  }
}

/** Place a car on the start grid: staggered rows behind the start line, offset across the track. */
export function gridSlot(slot, totalSlots) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const behind = 60 + row * 70;
  const across = side * 22;
  return { behind, across };
}
