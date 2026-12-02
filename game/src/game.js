// Ember Ridge Grand Prix — the race itself: screens, laps, timing and positions.
// The game runs title → countdown → racing → finished. Lap times are recorded per lap, positions
// come from total race distance, and the race ends for the player the moment they cross the line
// after lap 3 — rivals keep their times from their own crossings.

import { COUNTDOWN_SECONDS, PLAYER, PLAYER_COLOR, PLAYER_NAME, RACE_LAPS, RIVAL_COLORS, RIVAL_NAMES, RIVAL_TOP_SPEEDS, STEP } from './config.js';
import { LapTracker, TRACK_TOTAL_LENGTH, pointAtDistance } from './track.js';
import { Car, gridSlot } from './car.js';
import { driveAutopilot, driveRival } from './ai.js';
import { MUTE_BUTTON, RESTART_BUTTON, SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_RACING, SCREEN_TITLE, START_BUTTON } from './render.js';

function inside(rect, click) {
  return click && click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

export class Race {
  constructor(input, sound) {
    this.input = input;
    this.sound = sound;
    this.screen = SCREEN_TITLE;
    this.countdownLeft = COUNTDOWN_SECONDS;
    this.countdownShown = '';
    this.raceTime = 0;
    this.currentLapTime = 0;
    this.lapTimes = [];
    this.bestLapTime = Infinity;
    this.playerLap = 1;
    this.position = 4;
    this.particles = [];
    this.results = null;
    this.finished = false;
    this.autopilot = false;
    this.buildGrid();
  }

  /** Place all four cars on the start grid, player at the back, rivals ahead. */
  buildGrid() {
    const start = pointAtDistance(0);
    const drivers = [
      { name: PLAYER_NAME, color: PLAYER_COLOR, number: 7, topSpeed: PLAYER.maxSpeed, isPlayer: true },
      ...RIVAL_NAMES.map((name, i) => ({ name, color: RIVAL_COLORS[i], number: 11 + i * 7, topSpeed: RIVAL_TOP_SPEEDS[i], isPlayer: false })),
    ];
    // Player starts last (slot 3), rivals in slots 0..2, so the race is a fight forward.
    const order = [drivers[1], drivers[2], drivers[3], drivers[0]];
    this.cars = order.map((driver, slot) => {
      const { behind, across } = gridSlot(slot, 4);
      const at = pointAtDistance(-behind);
      const nx = Math.cos(at.heading + Math.PI / 2);
      const ny = Math.sin(at.heading + Math.PI / 2);
      const car = new Car({
        x: at.x + nx * across,
        y: at.y + ny * across,
        heading: at.heading,
        color: driver.color,
        name: driver.name,
        number: driver.number,
        topSpeed: driver.topSpeed,
        grip: PLAYER.grip,
        isPlayer: driver.isPlayer,
      });
      car.trackIndex = at.index;
      car.distanceAlongTrack = at.distance;
      return car;
    });
    this.player = this.cars.find((car) => car.isPlayer);
    this.rivals = this.cars.filter((car) => !car.isPlayer);
    this.rivalOffsets = [-26, 0, 26];
    this.rivalLaps = this.rivals.map(() => 1);
    this.rivalLapTimes = this.rivals.map(() => []);
    this.rivalTotalTimes = this.rivals.map(() => null);
    this.playerTracker = new LapTracker();
    this.rivalTrackers = this.rivals.map(() => new LapTracker());
    // The grid sits behind the start line, so seed each tracker with its car's real distance:
    // otherwise the first step would trip every checkpoint at once.
    this.playerTracker.lastDistance = this.player.distanceAlongTrack;
    this.rivals.forEach((rival, i) => {
      this.rivalTrackers[i].lastDistance = rival.distanceAlongTrack;
    });
    this.rivalLapStart = this.rivals.map(() => 0);
  }

  /** Start the countdown from the title screen. */
  startRace() {
    this.sound.ensure();
    this.screen = SCREEN_COUNTDOWN;
    this.countdownLeft = COUNTDOWN_SECONDS;
    this.countdownShown = String(COUNTDOWN_SECONDS);
    this.sound.countdownBeep(false);
  }

  /** Reset everything and go back to the title screen. */
  resetToTitle() {
    this.screen = SCREEN_TITLE;
    this.raceTime = 0;
    this.currentLapTime = 0;
    this.lapTimes = [];
    this.bestLapTime = Infinity;
    this.playerLap = 1;
    this.position = 4;
    this.particles = [];
    this.results = null;
    this.finished = false;
    this.buildGrid();
  }

  /** The player's lap just ended: record it, chime, and check for the finish. */
  completePlayerLap() {
    this.lapTimes.push(this.currentLapTime);
    if (this.currentLapTime < this.bestLapTime) this.bestLapTime = this.currentLapTime;
    this.currentLapTime = 0;
    this.playerLap += 1;
    if (this.playerLap > RACE_LAPS) {
      this.finishRace();
    } else {
      this.sound.lapChime();
    }
  }

  /** Work out the final standings from total times and show the results screen. */
  finishRace() {
    this.finished = true;
    this.screen = SCREEN_FINISHED;
    const totalTime = this.raceTime;
    const rows = [{ name: PLAYER_NAME, totalTime, isPlayer: true }];
    this.rivals.forEach((rival, i) => {
      const done = this.rivalTotalTimes[i];
      // A rival still racing is projected from its own pace: remaining distance at its last lap
      // speed, so the standings read like a real gap, not a flat penalty.
      const lastLap = this.rivalLapTimes[i].length > 0 ? this.rivalLapTimes[i][this.rivalLapTimes[i].length - 1] : 18;
      const remainingDistance = (RACE_LAPS - this.rivalLaps[i]) * TRACK_TOTAL_LENGTH + (TRACK_TOTAL_LENGTH - rival.distanceAlongTrack);
      const rivalTime = done ?? totalTime + (remainingDistance / TRACK_TOTAL_LENGTH) * lastLap;
      rows.push({ name: rival.name, totalTime: rivalTime, isPlayer: false });
    });
    rows.sort((a, b) => a.totalTime - b.totalTime);
    const standings = rows.map((row, i) => ({ position: i + 1, name: row.name, totalTime: row.totalTime }));
    const playerRow = standings.find((row) => row.name === PLAYER_NAME);
    const ordinals = ['1st', '2nd', '3rd', '4th'];
    this.results = {
      position: playerRow.position,
      positionText: ordinals[playerRow.position - 1],
      totalTime,
      bestLap: this.bestLapTime,
      standings,
    };
    this.sound.finishFanfare();
  }

  /** Live position from total race distance: who has covered the most ground. */
  updatePosition() {
    const playerDistance = this.player.raceDistance(this.playerLap);
    let ahead = 0;
    this.rivals.forEach((rival, i) => {
      if (rival.raceDistance(this.rivalLaps[i]) > playerDistance) ahead += 1;
    });
    this.position = ahead + 1;
  }

  /** Drift smoke puffs behind a sliding car. */
  spawnDriftSmoke(car) {
    if (!car.drifting) return;
    const backX = car.x - Math.cos(car.heading) * 20;
    const backY = car.y - Math.sin(car.heading) * 20;
    this.particles.push({ x: backX, y: backY, size: 8 + Math.random() * 6, life: 0.7, maxLife: 0.7 });
  }

  updateParticles(dt) {
    for (const p of this.particles) p.life -= dt;
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** One fixed step of the race, whatever screen is showing. */
  step(dt) {
    const click = this.input.takeClick();
    if (click && inside(MUTE_BUTTON, click)) {
      this.sound.ensure();
      this.sound.toggleMute();
    }
    if (this.screen === SCREEN_TITLE) {
      if ((click && inside(START_BUTTON, click)) || this.input.startPressed()) this.startRace();
      return;
    }
    if (this.screen === SCREEN_FINISHED) {
      if ((click && inside(RESTART_BUTTON, click)) || this.input.restartPressed()) this.resetToTitle();
      return;
    }
    if (this.screen === SCREEN_COUNTDOWN) {
      this.countdownLeft -= dt;
      const shown = this.countdownLeft > 0 ? String(Math.ceil(this.countdownLeft)) : 'GO!';
      if (shown !== this.countdownShown) {
        this.countdownShown = shown;
        this.sound.countdownBeep(shown === 'GO!');
      }
      if (this.countdownLeft <= -0.4) this.screen = SCREEN_RACING;
      return;
    }

    // Racing.
    this.raceTime += dt;
    this.currentLapTime += dt;
    const driving = this.autopilot ? driveAutopilot(this.player) : this.input.driving();
    this.player.step(dt, driving.steer, driving.throttle, driving.brake);
    this.spawnDriftSmoke(this.player);
    if (this.playerTracker.update(this.player.distanceAlongTrack)) this.completePlayerLap();
    this.rivals.forEach((rival, i) => {
      const brain = driveRival(rival, this.rivalOffsets[i]);
      rival.step(dt, brain.steer, brain.throttle, brain.brake);
      this.spawnDriftSmoke(rival);
      if (this.rivalTrackers[i].update(rival.distanceAlongTrack)) {
        this.rivalLapTimes[i].push(this.raceTime - this.rivalLapStart[i]);
        this.rivalLapStart[i] = this.raceTime;
        this.rivalLaps[i] += 1;
        if (this.rivalLaps[i] > RACE_LAPS && this.rivalTotalTimes[i] === null) {
          this.rivalTotalTimes[i] = this.raceTime;
        }
      }
    });
    this.updatePosition();
    this.updateParticles(dt);
    this.sound.update(this.player.speedKmh(), this.player.drifting, true);
  }

  /** Everything render.js needs for one frame. */
  scene() {
    return {
      screen: this.screen,
      player: this.player,
      cars: this.cars,
      particles: this.particles,
      countdownNumber: this.countdownShown,
      results: this.results,
      hud: {
        lap: this.playerLap,
        position: this.position,
        speedKmh: this.player.speedKmh(),
        onTrack: this.player.onTrack,
        currentLapTime: this.currentLapTime,
        bestLapTime: this.bestLapTime,
        raceTime: this.raceTime,
        muted: this.sound.muted,
        minimapDots: this.cars.map((car) => ({ x: car.x, y: car.y, color: car.color, isPlayer: car.isPlayer })),
      },
    };
  }
}

export { STEP };
