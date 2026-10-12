/**
 * genetic-algorithm.js — Algoritmo Genético
 * Autonomous Car AI Sim — Variables globales (sin ES Modules)
 */

const ELITE_FRACTION       = 0.2;
const PRESERVATION_FRACTION = 0.05;

class GeneticAlgorithm {
  constructor(populationSize, networkTopology) {
    this.populationSize  = populationSize  || 100;
    this.networkTopology = networkTopology || [7, 6, 4];
    this.generation      = 1;
    this.mutationRate    = 0.1;
    this.population      = [];
    this.sensors         = [];
    this.fitnessHistory  = [];
    this._initPopulation(0, 0, 0);
  }

  _initPopulation(startX, startY, startAngle) {
    this.population = [];
    this.sensors    = [];
    for (let i = 0; i < this.populationSize; i++) {
      const brain = new NeuralNetwork(this.networkTopology);
      this.population.push(new Car(startX, startY, startAngle, brain));
      this.sensors.push(new Sensor());
    }
  }

  placeAtStart(startX, startY, startAngle) {
    for (const car of this.population) {
      car.x = startX; car.y = startY; car.angle = startAngle;
      car.speed = 0; car.velX = 0; car.velY = 0;
      car.alive = true; car.fitness = 0;
      car.checkpointsPassed = 0; car.lastCheckpointTime = 0;
      car.framesAlive = 0; car.color = 'hsl(160, 70%, 50%)'; car.isBest = false;
    }
    if (this.population.length > 0) {
      this.population[0].isBest = true;
      this.population[0].color  = 'hsl(195, 100%, 65%)';
    }
  }

  update(walls, checkpoints, frame) {
    let bestFitness = -Infinity, bestIdx = 0;
    for (let i = 0; i < this.population.length; i++) {
      const car = this.population[i];
      if (!car.alive) continue;
      this.sensors[i].update(car.x, car.y, car.angle, walls);
      const inputs   = this.sensors[i].getInputs();
      const controls = car.brain.predict(inputs);
      car.update(controls, walls, checkpoints, frame);
      if (car.fitness > bestFitness) { bestFitness = car.fitness; bestIdx = i; }
    }
    for (let i = 0; i < this.population.length; i++) {
      const car = this.population[i];
      car.isBest = (i === bestIdx) && car.alive;
      if (car.isBest) {
        car.color = 'hsl(195, 100%, 65%)';
      } else if (car.alive) {
        car.color = 'hsl(160, 70%, 50%)';
      }
    }
    return bestIdx;
  }

  countAlive() { return this.population.filter(c => c.alive).length; }

  getBest() {
    return this.population.reduce((best, c) => c.fitness > best.fitness ? c : best, this.population[0]);
  }

  getAverageFitness() {
    if (!this.population.length) return 0;
    return this.population.reduce((s, c) => s + c.fitness, 0) / this.population.length;
  }

  evolve(startX, startY, startAngle, mutationRate) {
    mutationRate = mutationRate !== undefined ? mutationRate : this.mutationRate;
    const best = this.getBest();
    const avg  = this.getAverageFitness();
    this.fitnessHistory.push({ generation: this.generation, best: best.fitness, avg });

    const sorted     = this.population.slice().sort((a, b) => b.fitness - a.fitness);
    const eliteCount = Math.max(2, Math.round(sorted.length * ELITE_FRACTION));
    const elite      = sorted.slice(0, eliteCount);

    const newBrains = [];
    const preserveCount = Math.max(1, Math.round(this.populationSize * PRESERVATION_FRACTION));
    for (let i = 0; i < preserveCount && i < elite.length; i++) {
      newBrains.push(elite[i].brain.clone());
    }
    while (newBrains.length < this.populationSize) {
      const parentA = tournamentSelect(elite);
      const parentB = tournamentSelect(elite);
      const child   = nnCrossover(parentA.brain, parentB.brain);
      child.mutate(mutationRate, 0.25);
      newBrains.push(child);
    }

    this.population = newBrains.map(brain => new Car(startX, startY, startAngle, brain));
    this.sensors    = this.population.map(() => new Sensor());
    this.generation++;

    if (this.population.length > 0) {
      this.population[0].isBest = true;
      this.population[0].color  = 'hsl(195, 100%, 65%)';
    }
    return { bestFitness: best.fitness, avgFitness: avg };
  }

  saveBestBrain() {
    const json = this.getBest().brain.serialize();
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), { href: url, download: `best-brain-gen${this.generation}.json` });
    a.click(); URL.revokeObjectURL(url);
  }
}

function tournamentSelect(elite) {
  const k = Math.min(3, elite.length);
  let best = null;
  for (let i = 0; i < k; i++) {
    const c = elite[Math.floor(Math.random() * elite.length)];
    if (!best || c.fitness > best.fitness) best = c;
  }
  return best;
}
