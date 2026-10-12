/**
 * car.js — Física 2D del vehículo autónomo
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 */

const CAR_W          = 18;
const CAR_H          = 30;
const MAX_SPEED      = 4.5;
const ACCELERATION   = 0.22;
const FRICTION       = 0.96;
const LATERAL_FRICTION = 0.75;
const STEER_SPEED    = 0.045;

/** Intersección de dos segmentos de línea */
function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(denom) < 1e-10) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / denom;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** Punto dentro de polígono (ray-casting) */
function pointInPolygon(px, py, poly) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

class Car {
  constructor(x, y, angle, brain) {
    this.x     = x;
    this.y     = y;
    this.angle = angle || 0;
    this.speed = 0;
    this.velX  = 0;
    this.velY  = 0;

    this.alive             = true;
    this.fitness           = 0;
    this.checkpointsPassed = 0;
    this.lastCheckpointTime = 0;
    this.framesAlive       = 0;

    this.width  = CAR_W;
    this.height = CAR_H;

    // Red neuronal: clonar del padre o crear nueva
    this.brain  = brain ? brain.clone() : new NeuralNetwork([7, 6, 4]);
    this.sensorReadings = new Array(7).fill(0);
    this.polygon = [];

    this.color  = 'hsl(160, 70%, 50%)';
    this.isBest = false;
  }

  update(controls, walls, checkpoints, frame) {
    if (!this.alive) return;
    this.framesAlive++;

    const forward   = controls[0] > 0.5 ? 1 : 0;
    const brake     = controls[1] > 0.5 ? 1 : 0;
    const turnLeft  = controls[2];
    const turnRight = controls[3];

    this.speed += forward * ACCELERATION;
    this.speed -= brake   * ACCELERATION * 0.6;
    this.speed  = Math.min(MAX_SPEED, Math.max(-MAX_SPEED * 0.4, this.speed));
    this.speed *= FRICTION;

    const steer = (turnRight - turnLeft) * STEER_SPEED * Math.min(Math.abs(this.speed) / MAX_SPEED, 1.0);
    this.angle += steer;

    const fwdX = Math.sin(this.angle);
    const fwdY = -Math.cos(this.angle);
    this.velX  = fwdX * this.speed;
    this.velY  = fwdY * this.speed;

    // Fricción lateral
    const latX  = Math.cos(this.angle), latY = Math.sin(this.angle);
    const latDot = this.velX * latX + this.velY * latY;
    this.velX   -= latX * latDot * (1 - LATERAL_FRICTION);
    this.velY   -= latY * latDot * (1 - LATERAL_FRICTION);

    this.x += this.velX;
    this.y += this.velY;

    // Polígono de colisión
    this.polygon = this._buildPolygon();

    // Colisión con muros
    for (const wall of walls) {
      if (this._polygonIntersectsSegment(this.polygon, wall)) {
        this.alive = false;
        this.color = 'hsl(0, 60%, 45%)';
        return;
      }
    }

    // Checkpoints
    if (checkpoints.length > 0) {
      const nextCp = checkpoints[this.checkpointsPassed % checkpoints.length];
      if (nextCp) {
        const dist = Math.hypot(this.x - nextCp.x, this.y - nextCp.y);
        if (dist < nextCp.r + this.height / 2) {
          this.checkpointsPassed++;
          this.lastCheckpointTime = frame;
          this.fitness += 1;
        }
      }

      const curCp = checkpoints[this.checkpointsPassed % checkpoints.length];
      if (curCp) {
        const d = Math.hypot(this.x - curCp.x, this.y - curCp.y);
        this.fitness = this.checkpointsPassed + Math.max(0, 1 - d / 400);
      }
    }

    // Timeout por inactividad
    const timeout = this.checkpointsPassed === 0 ? 300 : 200;
    if (frame - this.lastCheckpointTime > timeout) {
      this.alive = false;
      this.color = 'hsl(30, 60%, 45%)';
    }
  }

  _buildPolygon() {
    const hw = this.width / 2, hh = this.height / 2;
    const cos = Math.cos(this.angle), sin = Math.sin(this.angle);
    return [
      { x: this.x + (-hw) * cos - (-hh) * sin, y: this.y + (-hw) * sin + (-hh) * cos },
      { x: this.x + ( hw) * cos - (-hh) * sin, y: this.y + ( hw) * sin + (-hh) * cos },
      { x: this.x + ( hw) * cos - ( hh) * sin, y: this.y + ( hw) * sin + ( hh) * cos },
      { x: this.x + (-hw) * cos - ( hh) * sin, y: this.y + (-hw) * sin + ( hh) * cos },
    ];
  }

  _polygonIntersectsSegment(poly, seg) {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      if (segmentsIntersect(a.x, a.y, b.x, b.y, seg.x1, seg.y1, seg.x2, seg.y2)) return true;
    }
    return false;
  }

  draw(ctx, showSensors, sensorReadings, sensorRays) {
    if (showSensors && sensorRays && sensorRays.length > 0) {
      this._drawSensors(ctx, sensorReadings, sensorRays);
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowBlur  = this.isBest ? 14 : 0;
    ctx.shadowColor = this.isBest ? 'hsl(195, 100%, 65%)' : 'transparent';

    ctx.fillStyle   = this.alive ? this.color : 'hsl(0, 25%, 30%)';
    ctx.strokeStyle = this.isBest ? 'hsl(195, 100%, 80%)' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth   = this.isBest ? 1.5 : 0.5;

    ctx.beginPath();
    ctx.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    ctx.fill();
    ctx.stroke();

    // Parabrisas
    ctx.fillStyle = 'hsla(195,80%,70%,0.5)';
    ctx.fillRect(-this.width / 2 + 2, -this.height / 2 + 3, this.width - 4, this.height * 0.28);

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  _drawSensors(ctx, readings, rays) {
    rays.forEach((ray, i) => {
      const danger = readings[i] || 0;
      ctx.beginPath();
      ctx.strokeStyle = `hsla(195,80%,65%,${0.15 + (1 - danger) * 0.4})`;
      ctx.lineWidth   = 0.7;
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(ray.ex, ray.ey);
      ctx.stroke();

      if (danger > 0.1) {
        ctx.beginPath();
        ctx.strokeStyle = `hsla(0,90%,60%,${0.3 + danger * 0.5})`;
        ctx.moveTo(ray.ex, ray.ey);
        ctx.lineTo(
          this.x + Math.sin(ray.angle) * danger * ray.len,
          this.y - Math.cos(ray.angle) * danger * ray.len
        );
        ctx.stroke();
      }
    });
  }
}
