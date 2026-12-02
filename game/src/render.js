// Ember Ridge Grand Prix — rendering: the whole picture on one canvas.
// World space: the camera follows the player's car and draws the grass, the asphalt ribbon with
// its kerbs and centre dashes, the chequered start line, the four cars, drift smoke and speed
// streaks. Screen space: the HUD — lap counter, speed readout, lap times, position, minimap —
// and the title, countdown and results screens. Buttons are drawn here and their rectangles are
// exported so game.js can answer mouse clicks.

import { CENTRELINE, TRACK_TOTAL_LENGTH } from './track.js';
import { PLAYER_COLOR, RACE_LAPS, TRACK_LENGTH_METRES, TRACK_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACING = 'racing';
export const SCREEN_FINISHED = 'finished';

export const START_BUTTON = { x: VIEW_WIDTH / 2 - 130, y: 640, w: 260, h: 64 };
export const RESTART_BUTTON = { x: VIEW_WIDTH / 2 - 130, y: 668, w: 260, h: 64 };
export const MUTE_BUTTON = { x: VIEW_WIDTH / 2 - 50, y: 16, w: 100, h: 36 };

const GRASS_DARK = '#2e7d32';
const GRASS_LIGHT = '#388e3c';
const ASPHALT = '#3a3f4a';
const ASPHALT_EDGE = '#e8e8e8';
const KERB_RED = '#d32f2f';
const KERB_WHITE = '#f5f5f5';

/** Draw a rounded rectangle path on `ctx`. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The asphalt ribbon: a thick stroke along the centreline, with pale edge lines. */
function drawTrackSurface(ctx, camera) {
  const { samples } = CENTRELINE;
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Asphalt.
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK_WIDTH;
  ctx.beginPath();
  samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = ASPHALT_EDGE;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    samples.forEach((s, i) => {
      const nx = Math.cos(s.heading + Math.PI / 2) * side * (TRACK_WIDTH / 2 - 6);
      const ny = Math.sin(s.heading + Math.PI / 2) * side * (TRACK_WIDTH / 2 - 6);
      if (i === 0) ctx.moveTo(s.x + nx, s.y + ny);
      else ctx.lineTo(s.x + nx, s.y + ny);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Red-and-white kerbs flanking the start straight, either side of the finish line. */
function drawKerbs(ctx, camera) {
  const start = CENTRELINE.samples[0];
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i += 1) {
      const along = (i - 5) * 14;
      const cx = start.x + Math.cos(start.heading) * along;
      const cy = start.y + Math.sin(start.heading) * along;
      const nx = Math.cos(start.heading + Math.PI / 2) * side;
      const ny = Math.sin(start.heading + Math.PI / 2) * side;
      ctx.fillStyle = i % 2 === 0 ? KERB_RED : KERB_WHITE;
      ctx.fillRect(cx + nx * (TRACK_WIDTH / 2 - 2) - 7, cy + ny * (TRACK_WIDTH / 2 - 2) - 7, 14, 14);
    }
  }
  ctx.restore();
}

/** The chequered finish line across the track at the start line. */
function drawFinishLine(ctx, camera) {
  const start = CENTRELINE.samples[0];
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.translate(start.x, start.y);
  ctx.rotate(start.heading);
  const rows = 2;
  const cols = 12;
  const cell = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-8 + r * 8, -TRACK_WIDTH / 2 + c * cell, 8, cell);
    }
  }
  ctx.restore();
}

/** Grass with mown stripes, trees and a few grandstand blocks, drawn in world space. */
function drawScenery(ctx, camera) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  // Mown stripes across the whole world.
  const stripe = 160;
  for (let x = 0; x < 2400; x += stripe) {
    ctx.fillStyle = (x / stripe) % 2 === 0 ? GRASS_DARK : GRASS_LIGHT;
    ctx.fillRect(x, 0, stripe, 1400);
  }
  // Trees: deterministic pseudo-random positions from a fixed seed list.
  for (let i = 0; i < 60; i += 1) {
    const tx = (i * 397) % 2300 + 50;
    const ty = (i * 613) % 1300 + 50;
    if (Math.abs(tx - 1200) < 260 && Math.abs(ty - 700) < 420) continue;
    ctx.fillStyle = '#1b5e20';
    ctx.beginPath();
    ctx.arc(tx, ty, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(tx - 6, ty - 6, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstand beside the start straight.
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(560, 1290, 420, 46);
  ctx.fillStyle = '#8d6e63';
  for (let i = 0; i < 8; i += 1) ctx.fillRect(572 + i * 50, 1296, 38, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('EMBER RIDGE', 640, 1322);
  ctx.restore();
}

/** One car: a rounded body in its colour, nose, windshield, number roundel and wheels. */
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const len = 44;
  const wid = 22;
  // Wheels.
  ctx.fillStyle = '#111111';
  ctx.fillRect(-14, -wid / 2 - 3, 12, 6);
  ctx.fillRect(8, -wid / 2 - 3, 12, 6);
  ctx.fillRect(-14, wid / 2 - 3, 12, 6);
  ctx.fillRect(8, wid / 2 - 3, 12, 6);
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe and windshield.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(6, -wid / 2 + 3, 12, wid - 6);
  ctx.fillStyle = '#10243a';
  roundRect(ctx, -6, -wid / 2 + 4, 12, wid - 8, 3);
  ctx.fill();
  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.number, -2, 0.5);
  ctx.restore();
}

/** Drift smoke puffs and speed streaks trailing a fast car. */
function drawParticles(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife) * 0.45;
    ctx.fillStyle = `rgba(220,220,220,${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Speed streaks at the screen edges when the player is flat out. */
function drawSpeedLines(ctx, speedKmh) {
  if (speedKmh < 200) return;
  const alpha = Math.min(0.5, (speedKmh - 200) / 300);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const y = ((i * 97) % 960);
    const len = 40 + ((i * 53) % 90);
    const x = i % 2 === 0 ? 20 : VIEW_WIDTH - 20 - len;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Format seconds as M:SS.mmm for lap times. */
export function formatLapTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** The HUD: lap counter, speed readout, position, lap times, race clock and minimap. */
function drawHud(ctx, hud) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap counter and position.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, 16, 16, 250, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(hud.lap, RACE_LAPS)}/${RACE_LAPS}`, 32, 54);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(`P${hud.position}  of 4`, 32, 88);
  // Top-right: speed readout.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, VIEW_WIDTH - 266, 16, 250, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(hud.speedKmh)}`, VIEW_WIDTH - 86, 62);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#b0bec5';
  ctx.fillText('km/h', VIEW_WIDTH - 32, 62);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = hud.onTrack ? '#a5d6a7' : '#ef9a9a';
  ctx.fillText(hud.onTrack ? 'ON TRACK' : 'OFF TRACK — SLOW', VIEW_WIDTH - 32, 90);
  // Bottom-left: lap times.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, 16, VIEW_HEIGHT - 128, 300, 112, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(hud.lap, RACE_LAPS)}  ${formatLapTime(hud.currentLapTime)}`, 32, VIEW_HEIGHT - 96);
  ctx.fillStyle = '#b0bec5';
  ctx.font = '16px sans-serif';
  ctx.fillText(`BEST  ${formatLapTime(hud.bestLapTime)}`, 32, VIEW_HEIGHT - 68);
  ctx.fillText(`RACE  ${formatLapTime(hud.raceTime)}`, 32, VIEW_HEIGHT - 40);
  // Minimap, bottom-right.
  const mapW = 230;
  const mapH = 150;
  const mapX = VIEW_WIDTH - mapW - 16;
  const mapY = VIEW_HEIGHT - mapH - 16;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, mapX - 8, mapY - 8, mapW + 16, mapH + 16, 10);
  ctx.fill();
  const scaleX = mapW / 2400;
  const scaleY = mapH / 1400;
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 5;
  ctx.beginPath();
  CENTRELINE.samples.forEach((s, i) => {
    const mx = mapX + s.x * scaleX;
    const my = mapY + s.y * scaleY;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  for (const dot of hud.minimapDots) {
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(mapX + dot.x * scaleX, mapY + dot.y * scaleY, dot.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Mute button.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  roundRect(ctx, MUTE_BUTTON.x, MUTE_BUTTON.y, MUTE_BUTTON.w, MUTE_BUTTON.h, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(hud.muted ? 'SOUND OFF' : 'SOUND ON', MUTE_BUTTON.x + MUTE_BUTTON.w / 2, MUTE_BUTTON.y + 24);
  ctx.restore();
}

/** Big centred panel helper for title / countdown / results screens. */
function drawPanel(ctx, title, lines, button, buttonLabel) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = 'rgba(10,14,20,0.88)';
  roundRect(ctx, VIEW_WIDTH / 2 - 330, 150, 660, 560, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(title, VIEW_WIDTH / 2, 230);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 300 + i * 38));
  if (button) {
    ctx.fillStyle = '#ffd54f';
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(buttonLabel, button.x + button.w / 2, button.y + 42);
  }
  ctx.restore();
}

/** Draw one frame. `scene` carries the world, the cars, particles and HUD numbers. */
export function drawFrame(ctx, scene) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const camera = {
    x: scene.player.x - VIEW_WIDTH / 2,
    y: scene.player.y - VIEW_HEIGHT / 2,
  };
  drawScenery(ctx, camera);
  drawTrackSurface(ctx, camera);
  drawKerbs(ctx, camera);
  drawFinishLine(ctx, camera);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  // Draw rivals behind the player so the player's car reads first.
  const cars = [...scene.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of cars) drawCar(ctx, car);
  drawParticles(ctx, scene.particles);
  ctx.restore();
  drawSpeedLines(ctx, scene.hud.speedKmh);

  if (scene.screen === SCREEN_TITLE) {
    drawPanel(ctx, 'EMBER RIDGE', [
      'Grand Prix  ·  3 laps  ·  3.42 km circuit',
      'Beat Vex, Mara and Juno to the chequered flag.',
      '',
      'Steer: ← → or A / D      Pedal: ↑ or W',
      'Brake / reverse: ↓, S or Space      Restart: R',
      'Stay on the asphalt — the grass is slow.',
      'Click START or press Enter.',
    ], START_BUTTON, 'START RACE');
    return;
  }
  drawHud(ctx, scene.hud);
  if (scene.screen === SCREEN_COUNTDOWN) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = scene.countdownNumber === 'GO!' ? '#69f0ae' : '#ff5252';
    ctx.font = 'bold 120px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(scene.countdownNumber, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 40);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Lights out in a moment — hold the throttle', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 30);
    ctx.restore();
  }
  if (scene.screen === SCREEN_FINISHED) {
    const lines = [
      `You finished ${scene.results.positionText} of 4`,
      `Total time  ${formatLapTime(scene.results.totalTime)}`,
      `Best lap  ${formatLapTime(scene.results.bestLap)}`,
      '',
      ...scene.results.standings.map((row) => `${row.position}. ${row.name}   ${formatLapTime(row.totalTime)}`),
    ];
    drawPanel(ctx, 'RACE COMPLETE', lines, RESTART_BUTTON, 'RACE AGAIN');
  }
}

export { TRACK_LENGTH_METRES };
