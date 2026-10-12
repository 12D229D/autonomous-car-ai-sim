/**
 * neural-network.js — Red Neuronal Feedforward ligera
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 *
 * Arquitectura: 7 inputs → 6 neuronas ocultas → 4 outputs
 * Implementación desde cero, sin librerías externas.
 */

/* ── Funciones de activación ── */
function nnTanh(x) {
  if (x > 20) return 1;
  if (x < -20) return -1;
  const e2x = Math.exp(2 * x);
  return (e2x - 1) / (e2x + 1);
}

function nnSigmoid(x) {
  if (x > 20) return 1;
  if (x < -20) return 0;
  return 1 / (1 + Math.exp(-x));
}

/** Genera ruido gaussiano con Box-Muller */
function gaussianRandom() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/* ── Capa densa ── */
class Layer {
  constructor(inputSize, outputSize) {
    this.inputSize  = inputSize;
    this.outputSize = outputSize;

    const limit = Math.sqrt(6 / (inputSize + outputSize));
    this.weights = new Float32Array(outputSize * inputSize);
    for (let i = 0; i < this.weights.length; i++) {
      this.weights[i] = (Math.random() * 2 - 1) * limit;
    }
    this.biases = new Float32Array(outputSize);
  }

  forward(inputs, activation) {
    const out = new Float32Array(this.outputSize);
    for (let j = 0; j < this.outputSize; j++) {
      let sum = this.biases[j];
      const offset = j * this.inputSize;
      for (let i = 0; i < this.inputSize; i++) {
        sum += inputs[i] * this.weights[offset + i];
      }
      out[j] = activation(sum);
    }
    return out;
  }

  clone() {
    const l = new Layer(this.inputSize, this.outputSize);
    l.weights = new Float32Array(this.weights);
    l.biases  = new Float32Array(this.biases);
    return l;
  }

  serialize() {
    return { in: this.inputSize, out: this.outputSize, w: Array.from(this.weights), b: Array.from(this.biases) };
  }

  static deserialize(data) {
    const l = new Layer(data.in, data.out);
    l.weights = new Float32Array(data.w);
    l.biases  = new Float32Array(data.b);
    return l;
  }
}

/* ── Red Neuronal ── */
class NeuralNetwork {
  constructor(topology) {
    this.topology = topology;
    this.layers = [];
    for (let i = 0; i < topology.length - 1; i++) {
      this.layers.push(new Layer(topology[i], topology[i + 1]));
    }
  }

  predict(inputs) {
    let current = inputs;
    const lastIdx = this.layers.length - 1;
    for (let i = 0; i < this.layers.length; i++) {
      const activation = i === lastIdx ? nnSigmoid : nnTanh;
      current = this.layers[i].forward(current, activation);
    }
    return Array.from(current);
  }

  clone() {
    const nn = new NeuralNetwork(this.topology);
    nn.layers = this.layers.map(l => l.clone());
    return nn;
  }

  mutate(rate, strength) {
    rate     = rate     !== undefined ? rate     : 0.1;
    strength = strength !== undefined ? strength : 0.3;
    for (const layer of this.layers) {
      for (let i = 0; i < layer.weights.length; i++) {
        if (Math.random() < rate) {
          layer.weights[i] = Math.max(-3, Math.min(3, layer.weights[i] + gaussianRandom() * strength));
        }
      }
      for (let i = 0; i < layer.biases.length; i++) {
        if (Math.random() < rate) {
          layer.biases[i] = Math.max(-3, Math.min(3, layer.biases[i] + gaussianRandom() * strength));
        }
      }
    }
  }

  serialize() {
    return JSON.stringify({ topology: this.topology, layers: this.layers.map(l => l.serialize()) });
  }

  static deserialize(json) {
    const data = JSON.parse(json);
    const nn = new NeuralNetwork(data.topology);
    nn.layers = data.layers.map(l => Layer.deserialize(l));
    return nn;
  }
}

/** Crossover genético entre dos redes */
function nnCrossover(parentA, parentB) {
  const child = parentA.clone();
  for (let l = 0; l < child.layers.length; l++) {
    const la = parentA.layers[l], lb = parentB.layers[l], lc = child.layers[l];
    for (let i = 0; i < lc.weights.length; i++) {
      lc.weights[i] = Math.random() < 0.5 ? la.weights[i] : lb.weights[i];
    }
    for (let i = 0; i < lc.biases.length; i++) {
      lc.biases[i] = Math.random() < 0.5 ? la.biases[i] : lb.biases[i];
    }
  }
  return child;
}
