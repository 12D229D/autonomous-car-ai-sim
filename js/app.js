/**
 * app.js — Punto de entrada e integración
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 *
 * Depende (en orden de carga en index.html):
 *   neural-network.js → sensor.js → car.js → track.js → genetic-algorithm.js → visualizer.js
 */

// ── Referencias DOM ──────────────────────────────────────────────────────────
const mainCanvas   = document.getElementById('main-canvas');
const ctx          = mainCanvas.getContext('2d');
const nnCanvas     = document.getElementById('nn-canvas');
const chartCanvas  = document.getElementById('chart-canvas');

const statGenEl      = document.getElementById('stat-generation');
const statAliveEl    = document.getElementById('stat-alive');
const statDeadEl     = document.getElementById('stat-dead');
const statBestFitEl  = document.getElementById('stat-best-fitness');
const statAvgFitEl   = document.getElementById('stat-avg-fitness');
const fpsCounterEl   = document.getElementById('fps-counter');
const simSpeedBadge  = document.getElementById('sim-speed-badge');

const btnStartPause   = document.getElementById('btn-start-pause');
const btnNextGen      = document.getElementById('btn-next-gen');
const inputPop        = document.getElementById('input-population');
const inputMut        = document.getElementById('input-mutation');
const popValueEl      = document.getElementById('population-value');
const mutValueEl      = document.getElementById('mutation-value');

const toggleRaysEl      = document.getElementById('toggle-rays');
const toggleBestOnlyEl  = document.getElementById('toggle-best-only');
const toggleFollowEl    = document.getElementById('toggle-follow-best');

const btnToggleEditor   = document.getElementById('btn-toggle-editor');
const editorOverlay     = document.getElementById('editor-overlay');
const btnEditorDraw     = document.getElementById('btn-editor-draw');
const btnEditorErase    = document.getElementById('btn-editor-erase');
const btnEditorClear    = document.getElementById('btn-editor-clear');
const btnEditorSetStart = document.getElementById('btn-editor-set-start');
const btnEditorExport   = document.getElementById('btn-editor-export');
const btnEditorImport   = document.getElementById('btn-editor-import');
const btnEditorClose    = document.getElementById('btn-editor-close');
const inputImportTrack  = document.getElementById('input-import-track');

// ── Estado ───────────────────────────────────────────────────────────────────
let running       = false;
let simSpeed      = 1;
let showRays      = true;
let showBestOnly  = false;
let followBest    = true;
let simFrame      = 0;
let rafId         = null;
let popSize       = 100;
let mutRate       = 0.1;
let camX = 0, camY = 0;
let dpr  = 1;

// FPS
let lastFpsTime = 0, fpsCnt = 0, fps = 60;

// Módulos
let trackManager, ga, visualizer;
let vizCounter = 0;

// ── Canvas ────────────────────────────────────────────────────────────────────
function resizeCanvas() {
  const area = document.getElementById('canvas-area');
  const rect = area.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;

  mainCanvas.width  = Math.floor(rect.width  * dpr);
  mainCanvas.height = Math.floor(rect.height * dpr);
  mainCanvas.style.width  = rect.width  + 'px';
  mainCanvas.style.height = rect.height + 'px';

  // IMPORTANTE: scale solo una vez por resize, el canvas ya resetea el contexto
  ctx.scale(dpr, dpr);
}

function logW() { return mainCanvas.width  / dpr; }
function logH() { return mainCanvas.height / dpr; }

// ── Init ──────────────────────────────────────────────────────────────────────
function init() {
  trackManager = new TrackManager(mainCanvas);
  visualizer   = new Visualizer(nnCanvas, chartCanvas);
  ga = new GeneticAlgorithm(popSize, [7, 6, 4]);

  const track = trackManager.getTrack();
  ga.placeAtStart(track.startX, track.startY, track.startAngle);
  camX = logW() / 2 - track.startX;
  camY = logH() / 2 - track.startY;
  simFrame = 0;
}

function restartSimulation(resetEvolution) {
  if (resetEvolution) {
    ga = new GeneticAlgorithm(popSize, [7, 6, 4]);
  }
  const track = trackManager.getTrack();
  ga.placeAtStart(track.startX, track.startY, track.startAngle);
  simFrame = 0;
  camX = logW() / 2 - track.startX;
  camY = logH() / 2 - track.startY;
  updateHUD();
}

// ── Loop ─────────────────────────────────────────────────────────────────────
function gameLoop() {
  if (!running) return;

  for (let t = 0; t < simSpeed; t++) {
    tick();
  }

  renderFrame();
  vizCounter++;
  if (vizCounter % 3 === 0) updateVisualizerPanels();
  updateHUD();
  updateFPS();

  rafId = requestAnimationFrame(gameLoop);
}

function tick() {
  const track = trackManager.getTrack();
  ga.update(track.walls, track.checkpoints, simFrame);
  simFrame++;
  if (ga.countAlive() === 0) evolveGeneration();
}

function evolveGeneration() {
  const track = trackManager.getTrack();
  ga.evolve(track.startX, track.startY, track.startAngle, mutRate);
  simFrame = 0;
  btnNextGen.disabled = false;
}

// ── Render ────────────────────────────────────────────────────────────────────
function renderFrame() {
  const W = logW(), H = logH();
  ctx.fillStyle = 'hsl(220,25%,7%)';
  ctx.fillRect(0, 0, W, H);

  drawGrid(W, H);

  ctx.save();
  ctx.translate(camX, camY);

  const track = trackManager.getTrack();
  drawCheckpoints(track.checkpoints);
  drawWalls(track.walls);

  // Preview editor
  if (trackManager._editorActive) {
    const prev = trackManager.getPreviewSegment();
    if (prev) {
      ctx.beginPath();
      ctx.strokeStyle = 'hsla(45,90%,65%,0.8)';
      ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.moveTo(prev.x1, prev.y1); ctx.lineTo(prev.x2, prev.y2);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(track.startX, track.startY, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'hsla(45,90%,60%,0.5)'; ctx.fill();
    ctx.strokeStyle = 'hsl(45,90%,80%)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // Autos
  const bestCar = ga.getBest();
  for (let i = 0; i < ga.population.length; i++) {
    const car = ga.population[i];
    if (showBestOnly && !car.isBest) continue;
    car.draw(ctx, showRays && car.isBest, ga.sensors[i].readings, ga.sensors[i].rays);
  }

  // Cámara suave siguiendo al mejor
  if (followBest && bestCar && bestCar.alive) {
    const tX = W / 2 - bestCar.x;
    const tY = H / 2 - bestCar.y;
    camX += (tX - camX) * 0.06;
    camY += (tY - camY) * 0.06;
  }

  ctx.restore();
}

function drawGrid(W, H) {
  const gs = 40;
  ctx.strokeStyle = 'hsl(220,20%,11%)'; ctx.lineWidth = 0.5;
  const sx = ((camX % gs) + gs) % gs, sy = ((camY % gs) + gs) % gs;
  ctx.beginPath();
  for (let x = sx; x < W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = sy; y < H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
}

function drawWalls(walls) {
  ctx.strokeStyle = 'hsl(195,60%,50%)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.shadowBlur = 4; ctx.shadowColor = 'hsla(195,80%,55%,0.3)';
  ctx.beginPath();
  for (const w of walls) { ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); }
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawCheckpoints(checkpoints) {
  if (!checkpoints || !checkpoints.length) return;
  const best   = ga.getBest();
  const nextIdx = best ? (best.checkpointsPassed % checkpoints.length) : 0;
  checkpoints.forEach((cp, i) => {
    const isNext = i === nextIdx;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, cp.r, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? 'hsla(45,90%,65%,0.7)' : 'hsla(195,50%,40%,0.12)';
    ctx.lineWidth   = isNext ? 1.5 : 0.8;
    ctx.setLineDash(isNext ? [5, 4] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

// ── Paneles laterales ─────────────────────────────────────────────────────────
function updateVisualizerPanels() {
  const best = ga.getBest();
  if (best && best.brain) {
    const bestIdx = ga.population.indexOf(best);
    const readings = (bestIdx >= 0 && ga.sensors[bestIdx]) ? ga.sensors[bestIdx].readings : new Array(7).fill(0);
    visualizer.drawNetwork(best.brain, readings);
  }
  visualizer.drawFitnessChart(ga.fitnessHistory);
}

// ── HUD ───────────────────────────────────────────────────────────────────────
function updateHUD() {
  const alive = ga.countAlive();
  const best  = ga.getBest();
  statGenEl.textContent     = ga.generation;
  statAliveEl.textContent   = alive;
  statDeadEl.textContent    = ga.populationSize - alive;
  statBestFitEl.textContent = (best ? best.fitness : 0).toFixed(2);
  statAvgFitEl.textContent  = ga.getAverageFitness().toFixed(2);
}

function updateFPS() {
  fpsCnt++;
  const now = performance.now();
  if (now - lastFpsTime >= 600) {
    fps = Math.round(fpsCnt / ((now - lastFpsTime) / 1000));
    fpsCnt = 0; lastFpsTime = now;
    fpsCounterEl.textContent = fps + ' FPS';
  }
}

// ── UI ────────────────────────────────────────────────────────────────────────
btnStartPause.addEventListener('click', function () {
  running = !running;
  btnStartPause.textContent = running ? '⏸ Pausar' : '▶ Iniciar';
  btnStartPause.setAttribute('aria-pressed', running);
  btnNextGen.disabled = !running;
  if (running) {
    lastFpsTime = performance.now(); fpsCnt = 0;
    gameLoop();
  } else {
    if (rafId) cancelAnimationFrame(rafId);
  }
});

btnNextGen.addEventListener('click', function () {
  evolveGeneration();
  updateHUD();
  updateVisualizerPanels();
});

document.querySelectorAll('.btn-speed').forEach(function (btn) {
  btn.addEventListener('click', function () {
    simSpeed = parseInt(btn.dataset.speed);
    document.querySelectorAll('.btn-speed').forEach(function (b) {
      b.classList.remove('active'); b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active'); btn.setAttribute('aria-pressed', 'true');
    simSpeedBadge.textContent = simSpeed + '×';
  });
});

document.querySelectorAll('.btn-track').forEach(function (btn) {
  btn.addEventListener('click', function () {
    trackManager.setTrack(btn.dataset.track);
    document.querySelectorAll('.btn-track').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    restartSimulation(true);
    camX = 0; camY = 0;
    renderFrame();
  });
});

inputPop.addEventListener('input', function () {
  popSize = parseInt(inputPop.value);
  popValueEl.textContent = popSize;
});

inputMut.addEventListener('input', function () {
  mutRate = parseInt(inputMut.value) / 100;
  ga.mutationRate = mutRate;
  mutValueEl.textContent = inputMut.value + '%';
});

toggleRaysEl.addEventListener('change', function () { showRays = toggleRaysEl.checked; });
toggleBestOnlyEl.addEventListener('change', function () { showBestOnly = toggleBestOnlyEl.checked; });
toggleFollowEl.addEventListener('change', function () { followBest = toggleFollowEl.checked; });

// Editor
btnToggleEditor.addEventListener('click', function () {
  const open = !editorOverlay.classList.contains('hidden');
  if (open) { editorOverlay.classList.add('hidden'); trackManager.setEditorActive(false); }
  else       { editorOverlay.classList.remove('hidden'); trackManager.setEditorActive(true); }
});
btnEditorDraw.addEventListener('click', function () { trackManager.setDrawMode('wall');  setEditorActive(btnEditorDraw); });
btnEditorErase.addEventListener('click', function () { trackManager.setDrawMode('erase'); setEditorActive(btnEditorErase); });
btnEditorSetStart.addEventListener('click', function () { trackManager.setDrawMode('start'); setEditorActive(btnEditorSetStart); });
btnEditorClear.addEventListener('click', function () { trackManager.clearCustom(); trackManager.setEditorActive(true); });
btnEditorExport.addEventListener('click', function () { trackManager.exportTrack(); });
btnEditorImport.addEventListener('click', function () { inputImportTrack.click(); });
inputImportTrack.addEventListener('change', function () {
  var file = inputImportTrack.files && inputImportTrack.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (e) { trackManager.importTrack(e.target.result); restartSimulation(true); };
  reader.readAsText(file);
  inputImportTrack.value = '';
});
btnEditorClose.addEventListener('click', function () {
  editorOverlay.classList.add('hidden');
  trackManager.setEditorActive(false);
  trackManager.isCustom = true;
  restartSimulation(true);
});

function setEditorActive(activeBtn) {
  [btnEditorDraw, btnEditorErase, btnEditorSetStart].forEach(function (b) { b.classList.remove('active'); });
  activeBtn.classList.add('active');
}

// Teclado
document.addEventListener('keydown', function (e) {
  if (e.target.tagName === 'INPUT') return;
  switch (e.key) {
    case ' ': case 'Spacebar': e.preventDefault(); btnStartPause.click(); break;
    case 'n': case 'N': if (running) btnNextGen.click(); break;
    case 'r': case 'R': restartSimulation(true); break;
    case '1': clickSpeed(1); break;
    case '2': clickSpeed(2); break;
    case '3': clickSpeed(5); break;
    case '4': clickSpeed(10); break;
    case 's': case 'S':
      toggleRaysEl.checked = !toggleRaysEl.checked;
      showRays = toggleRaysEl.checked; break;
  }
});

function clickSpeed(speed) {
  var btn = document.querySelector('.btn-speed[data-speed="' + speed + '"]');
  if (btn) btn.click();
}

// Resize
window.addEventListener('resize', function () {
  clearTimeout(window._rt);
  window._rt = setTimeout(function () { resizeCanvas(); if (trackManager) renderFrame(); }, 200);
});

// ── Arranque ──────────────────────────────────────────────────────────────────
resizeCanvas();
init();
renderFrame();
updateVisualizerPanels();
updateHUD();

console.log('%c🤖 Autonomous Car AI Sim listo. Presiona SPACE para iniciar.', 'color:hsl(195,100%,65%);font-weight:bold;');
