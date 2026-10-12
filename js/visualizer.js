/**
 * visualizer.js — Visualizador de Red Neuronal y Gráfico de Fitness
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 */

class Visualizer {
  constructor(nnCanvas, chartCanvas) {
    this.nnCtx    = nnCanvas.getContext('2d');
    this.chartCtx = chartCanvas.getContext('2d');
    this.nnW      = nnCanvas.width;
    this.nnH      = nnCanvas.height;
    this.chartW   = chartCanvas.width;
    this.chartH   = chartCanvas.height;
  }

  drawNetwork(network, inputs) {
    const ctx = this.nnCtx;
    const W = this.nnW, H = this.nnH;
    ctx.fillStyle = 'hsl(220, 22%, 10%)';
    ctx.fillRect(0, 0, W, H);
    if (!network || !inputs || !inputs.length) return;

    const acts     = this._computeActivations(network, inputs);
    const topology = network.topology;
    const L        = topology.length;
    const padX = 24, padY = 18;

    const layerX = [];
    for (let l = 0; l < L; l++) layerX.push(padX + (l / (L - 1)) * (W - padX * 2));

    const nodePos = [];
    for (let l = 0; l < L; l++) {
      const n = topology[l], positions = [];
      for (let i = 0; i < n; i++) {
        positions.push({ x: layerX[l], y: padY + (i / Math.max(n - 1, 1)) * (H - padY * 2) });
      }
      nodePos.push(positions);
    }

    // Conexiones
    for (let l = 0; l < network.layers.length; l++) {
      const layer = network.layers[l];
      const from  = nodePos[l], to = nodePos[l + 1];
      for (let j = 0; j < to.length; j++) {
        for (let i = 0; i < from.length; i++) {
          const w    = layer.weights[j * from.length + i];
          const absW = Math.min(Math.abs(w), 2) / 2;
          const a    = 0.08 + absW * 0.6;
          ctx.beginPath();
          ctx.strokeStyle = w > 0 ? `hsla(195,80%,60%,${a})` : `hsla(0,70%,55%,${a})`;
          ctx.lineWidth   = 0.4 + absW * 1.4;
          ctx.moveTo(from[i].x, from[i].y);
          ctx.lineTo(to[j].x,   to[j].y);
          ctx.stroke();
        }
      }
    }

    // Nodos
    const maxN = Math.max(...topology);
    const nr   = Math.min(9, (H - padY * 2) / (maxN * 2 + 2));
    const inputLabels  = ['↖','↑','↗','→','↘','↓','↙'];
    const outputLabels = ['▲','▼','◀','▶'];

    for (let l = 0; l < L; l++) {
      const nodes = nodePos[l], layerActs = acts[l];
      for (let i = 0; i < nodes.length; i++) {
        const { x, y } = nodes[i];
        const act = layerActs ? (layerActs[i] || 0) : 0;
        let nodeColor;
        if      (act >  0.1) nodeColor = `hsl(195,${60 + Math.min(act,1)*40}%,${30 + Math.min(act,1)*38}%)`;
        else if (act < -0.1) nodeColor = `hsl(0,${60 + Math.min(Math.abs(act),1)*40}%,${30 + Math.min(Math.abs(act),1)*38}%)`;
        else                 nodeColor = 'hsl(220,15%,20%)';

        ctx.shadowBlur  = Math.abs(act) > 0.7 ? 7 : 0;
        ctx.shadowColor = act > 0 ? 'hsl(195,100%,65%)' : 'hsl(0,80%,55%)';
        ctx.beginPath();
        ctx.arc(x, y, nr, 0, Math.PI * 2);
        ctx.fillStyle   = nodeColor;
        ctx.fill();
        ctx.strokeStyle = 'hsl(220,15%,35%)';
        ctx.lineWidth   = 0.7;
        ctx.stroke();
        ctx.shadowBlur  = 0;

        ctx.fillStyle = 'hsl(220,10%,65%)';
        ctx.font      = `bold ${nr + 1}px Roboto Mono,monospace`;
        if (l === 0 && i < inputLabels.length) {
          ctx.textAlign = 'right';
          ctx.fillText(inputLabels[i], x - nr - 2, y + 4);
        }
        if (l === L - 1 && i < outputLabels.length) {
          ctx.textAlign = 'left';
          ctx.fillText(outputLabels[i], x + nr + 2, y + 4);
        }
      }
    }
    ctx.textAlign = 'left';
  }

  _computeActivations(network, inputs) {
    const acts = [inputs.slice()];
    let current = inputs.slice();
    const lastIdx = network.layers.length - 1;
    for (let i = 0; i < network.layers.length; i++) {
      const layer = network.layers[i];
      const isLast = i === lastIdx;
      const next = [];
      for (let j = 0; j < layer.outputSize; j++) {
        let sum = layer.biases[j];
        for (let k = 0; k < layer.inputSize; k++) sum += current[k] * layer.weights[j * layer.inputSize + k];
        next.push(isLast ? nnSigmoid(sum) : nnTanh(sum));
      }
      acts.push(next);
      current = next;
    }
    return acts;
  }

  drawFitnessChart(history) {
    const ctx = this.chartCtx;
    const W = this.chartW, H = this.chartH;
    const padX = 28, padY = 10;
    const cW = W - padX - 8, cH = H - padY - 16;

    ctx.fillStyle = 'hsl(220, 22%, 10%)';
    ctx.fillRect(0, 0, W, H);

    if (!history || history.length < 2) {
      ctx.fillStyle = 'hsl(220,10%,40%)';
      ctx.font      = '10px Inter,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Esperando datos...', W / 2, H / 2);
      ctx.textAlign = 'left';
      return;
    }

    const minGen   = history[0].generation;
    const maxGen   = history[history.length - 1].generation;
    const allVals  = history.flatMap(h => [h.best, h.avg]);
    const maxVal   = Math.max(...allVals, 1);

    const mx = (gen) => padX + ((gen - minGen) / Math.max(maxGen - minGen, 1)) * cW;
    const my = (val) => padY + ((maxVal - val) / Math.max(maxVal, 0.001)) * cH;

    // Cuadrícula
    ctx.strokeStyle = 'hsl(220,15%,16%)';
    ctx.lineWidth   = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = padY + (i / 4) * cH;
      ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(padX + cW, y); ctx.stroke();
      const v = maxVal * (1 - i / 4);
      ctx.fillStyle = 'hsl(220,10%,40%)';
      ctx.font      = '8px Roboto Mono,monospace';
      ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(1), padX - 2, y + 3);
    }

    // Área bajo el mejor
    ctx.beginPath();
    ctx.moveTo(mx(history[0].generation), my(0));
    history.forEach(h => ctx.lineTo(mx(h.generation), my(h.best)));
    ctx.lineTo(mx(history[history.length - 1].generation), my(0));
    ctx.closePath();
    ctx.fillStyle = 'hsla(160,80%,45%,0.12)';
    ctx.fill();

    // Línea mejor
    ctx.beginPath();
    ctx.strokeStyle = 'hsl(160,80%,55%)';
    ctx.lineWidth   = 1.5;
    history.forEach((h, idx) => idx === 0 ? ctx.moveTo(mx(h.generation), my(h.best)) : ctx.lineTo(mx(h.generation), my(h.best)));
    ctx.stroke();

    // Línea promedio
    ctx.beginPath();
    ctx.strokeStyle = 'hsl(195,80%,55%)';
    ctx.lineWidth   = 1;
    ctx.setLineDash([3, 3]);
    history.forEach((h, idx) => idx === 0 ? ctx.moveTo(mx(h.generation), my(h.avg)) : ctx.lineTo(mx(h.generation), my(h.avg)));
    ctx.stroke();
    ctx.setLineDash([]);

    // Etiquetas generación
    ctx.fillStyle = 'hsl(220,10%,45%)';
    ctx.font      = '8px Roboto Mono,monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Gen ${minGen}`, padX, H - 2);
    ctx.fillText(`Gen ${maxGen}`, padX + cW, H - 2);
    ctx.textAlign = 'left';
  }
}
