/**
 * sensor.js — Ray-casting 2D para sensores del vehículo
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 *
 * 7 rayos en abanico de 144°. Cada rayo retorna valor [0,1]:
 *   1 = muro inmediatamente enfrente (peligro)
 *   0 = camino totalmente libre
 */

const RAY_COUNT  = 7;
const RAY_LENGTH = 180;
const RAY_SPREAD = Math.PI * 0.8; // 144°

/** Intersección paramétrica rayo-segmento. Retorna t ∈ [0,1] o null. */
function raySegmentIntersect(rx, ry, rdx, rdy, len, seg) {
  const ex = rx + rdx * len, ey = ry + rdy * len;
  const denom = (ex - rx) * (seg.y2 - seg.y1) - (ey - ry) * (seg.x2 - seg.x1);
  if (Math.abs(denom) < 1e-10) return null;
  const t = ((seg.x1 - rx) * (seg.y2 - seg.y1) - (seg.y1 - ry) * (seg.x2 - seg.x1)) / denom;
  const u = ((seg.x1 - rx) * (ey - ry)         - (seg.y1 - ry) * (ex - rx))           / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return t;
  return null;
}

function lerpVal(a, b, t) { return a + (b - a) * t; }

class Sensor {
  constructor() {
    this.rays     = [];
    this.readings = new Array(RAY_COUNT).fill(0);
  }

  update(carX, carY, carAngle, walls) {
    this.rays     = [];
    this.readings = [];

    for (let i = 0; i < RAY_COUNT; i++) {
      const t         = RAY_COUNT === 1 ? 0 : i / (RAY_COUNT - 1);
      const rayAngle  = carAngle + lerpVal(-RAY_SPREAD / 2, RAY_SPREAD / 2, t);
      const rdx       = Math.sin(rayAngle);
      const rdy       = -Math.cos(rayAngle);
      let   minT      = 1;

      for (const wall of walls) {
        const tHit = raySegmentIntersect(carX, carY, rdx, rdy, RAY_LENGTH, wall);
        if (tHit !== null && tHit < minT) minT = tHit;
      }

      const hitDist = minT * RAY_LENGTH;
      this.rays.push({ angle: rayAngle, len: RAY_LENGTH, ex: carX + rdx * hitDist, ey: carY + rdy * hitDist });
      // lectura: 1 = peligro cerca, 0 = libre
      this.readings.push(1 - minT);
    }
  }

  getInputs() { return this.readings; }
}
