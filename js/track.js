/**
 * track.js — Pistas predefinidas y editor de circuitos
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 */

function makeOvalTrack(W, H) {
  const cx = W / 2, cy = H / 2;
  const rx = W * 0.38, ry = H * 0.30;
  const innerRx = rx - 60, innerRy = ry - 60;
  const steps = 80;
  const walls = [];

  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    walls.push({ x1: cx + Math.cos(a0) * rx,      y1: cy + Math.sin(a0) * ry,
                 x2: cx + Math.cos(a1) * rx,      y2: cy + Math.sin(a1) * ry });
    walls.push({ x1: cx + Math.cos(a0) * innerRx, y1: cy + Math.sin(a0) * innerRy,
                 x2: cx + Math.cos(a1) * innerRx, y2: cy + Math.sin(a1) * innerRy });
  }

  const checkpoints = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    checkpoints.push({
      x: cx + Math.cos(a) * (rx + innerRx) / 2,
      y: cy + Math.sin(a) * (ry + innerRy) / 2,
      r: 32
    });
  }

  return { walls, startX: cx + (rx + innerRx) / 2, startY: cy, startAngle: -Math.PI / 2, checkpoints };
}

function makeChicaneTrack(W, H) {
  const lw = 55;
  const pad = 60;
  const spine = [
    { x: pad + lw, y: H * 0.15 }, { x: W * 0.35, y: H * 0.15 },
    { x: W * 0.45, y: H * 0.30 }, { x: W * 0.65, y: H * 0.30 },
    { x: W * 0.75, y: H * 0.15 }, { x: W - pad - lw, y: H * 0.15 },
    { x: W - pad - lw, y: H * 0.85 }, { x: W * 0.75, y: H * 0.85 },
    { x: W * 0.65, y: H * 0.70 }, { x: W * 0.45, y: H * 0.70 },
    { x: W * 0.35, y: H * 0.85 }, { x: pad + lw, y: H * 0.85 },
    { x: pad + lw, y: H * 0.15 },
  ];
  return buildTrackFromSpine(spine, lw, pad + lw, H * 0.5, 0);
}

function makeCityTrack(W, H) {
  const lw = 48;
  const spine = [
    { x: 90, y: H * 0.12 }, { x: W - 90, y: H * 0.12 },
    { x: W - 90, y: H * 0.38 }, { x: W * 0.55, y: H * 0.38 },
    { x: W * 0.55, y: H * 0.62 }, { x: W - 90, y: H * 0.62 },
    { x: W - 90, y: H * 0.88 }, { x: 90, y: H * 0.88 },
    { x: 90, y: H * 0.62 }, { x: W * 0.45, y: H * 0.62 },
    { x: W * 0.45, y: H * 0.38 }, { x: 90, y: H * 0.38 },
    { x: 90, y: H * 0.12 },
  ];
  return buildTrackFromSpine(spine, lw, 90, H * 0.25, Math.PI / 2);
}

function buildTrackFromSpine(spine, lw, startX, startY, startAngle) {
  const walls = [], checkpoints = [];
  for (let i = 0; i < spine.length - 1; i++) {
    const p0 = spine[i], p1 = spine[i + 1];
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len * lw, ny = dx / len * lw;
    walls.push({ x1: p0.x + nx, y1: p0.y + ny, x2: p1.x + nx, y2: p1.y + ny });
    walls.push({ x1: p0.x - nx, y1: p0.y - ny, x2: p1.x - nx, y2: p1.y - ny });
    if (i % 2 === 0) {
      checkpoints.push({ x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2, r: 28 });
    }
  }
  return { walls, startX, startY, startAngle, checkpoints };
}

class TrackManager {
  constructor(canvas) {
    this.canvas       = canvas;
    this.currentName  = 'oval';
    this.customWalls  = [];
    this.customCheckpoints = [];
    this.customStart  = { x: 0, y: 0, angle: 0 };
    this.isCustom     = false;
    this._editorActive = false;
    this._drawMode    = 'wall';
    this._isDrawing   = false;
    this._drawStart   = { x: 0, y: 0 };
    this._previewEnd  = { x: 0, y: 0 };
    this._bindEditorEvents();
  }

  getTrack() {
    const W = this.canvas.width / (window.devicePixelRatio || 1);
    const H = this.canvas.height / (window.devicePixelRatio || 1);
    if (this.isCustom) {
      return {
        walls: this.customWalls,
        startX: this.customStart.x || W / 2,
        startY: this.customStart.y || H / 2,
        startAngle: this.customStart.angle || 0,
        checkpoints: this.customCheckpoints,
      };
    }
    switch (this.currentName) {
      case 'chicane': return makeChicaneTrack(W, H);
      case 'city':    return makeCityTrack(W, H);
      default:        return makeOvalTrack(W, H);
    }
  }

  setTrack(name) { this.currentName = name; this.isCustom = false; }

  setEditorActive(active) {
    this._editorActive = active;
    if (active && this.customWalls.length === 0) {
      const t = this.getTrack();
      this.customWalls       = t.walls.slice();
      this.customCheckpoints = t.checkpoints.slice();
      this.customStart       = { x: t.startX, y: t.startY, angle: t.startAngle };
      this.isCustom = true;
    }
  }

  setDrawMode(mode) { this._drawMode = mode; }

  clearCustom() {
    const W = this.canvas.width / (window.devicePixelRatio || 1);
    const H = this.canvas.height / (window.devicePixelRatio || 1);
    this.customWalls = [];
    this.customCheckpoints = [];
    this.customStart = { x: W / 2, y: H / 2, angle: 0 };
  }

  exportTrack() {
    const data = JSON.stringify({ walls: this.customWalls, checkpoints: this.customCheckpoints, start: this.customStart }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), { href: url, download: 'custom-track.json' });
    a.click(); URL.revokeObjectURL(url);
  }

  importTrack(json) {
    try {
      const d = JSON.parse(json);
      this.customWalls       = d.walls || [];
      this.customCheckpoints = d.checkpoints || [];
      this.customStart       = d.start || { x: 0, y: 0, angle: 0 };
      this.isCustom = true;
    } catch (e) { console.error('Error importando pista:', e); }
  }

  getPreviewSegment() {
    if (!this._editorActive || !this._isDrawing) return null;
    return { x1: this._drawStart.x, y1: this._drawStart.y, x2: this._previewEnd.x, y2: this._previewEnd.y };
  }

  _getCanvasPos(e) {
    const rect   = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width  / rect.width  / (window.devicePixelRatio || 1);
    const scaleY = this.canvas.height / rect.height / (window.devicePixelRatio || 1);
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (cx - rect.left) * scaleX, y: (cy - rect.top) * scaleY };
  }

  _bindEditorEvents() {
    const c = this.canvas;
    c.addEventListener('mousedown', (e) => {
      if (!this._editorActive) return;
      e.preventDefault();
      const pos = this._getCanvasPos(e);
      if (this._drawMode === 'start') { this.customStart = { x: pos.x, y: pos.y, angle: 0 }; return; }
      this._isDrawing = true;
      this._drawStart = { ...pos }; this._previewEnd = { ...pos };
    });
    c.addEventListener('mousemove', (e) => {
      if (!this._editorActive || !this._isDrawing) return;
      e.preventDefault();
      this._previewEnd = this._getCanvasPos(e);
    });
    c.addEventListener('mouseup', (e) => {
      if (!this._editorActive || !this._isDrawing) return;
      e.preventDefault();
      this._isDrawing = false;
      const end = this._previewEnd;
      if (Math.hypot(end.x - this._drawStart.x, end.y - this._drawStart.y) < 5) return;
      if (this._drawMode === 'wall') {
        this.customWalls.push({ x1: this._drawStart.x, y1: this._drawStart.y, x2: end.x, y2: end.y });
      } else if (this._drawMode === 'erase') {
        const th = 20;
        this.customWalls = this.customWalls.filter(s => {
          return Math.hypot((s.x1 + s.x2) / 2 - this._drawStart.x, (s.y1 + s.y2) / 2 - this._drawStart.y) > th;
        });
      }
    });
  }
}
