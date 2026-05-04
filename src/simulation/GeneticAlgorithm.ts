import p5 from 'p5';
import { Car } from './Car';
import { CONFIG } from './constants';
import { Track } from './Track';

export class GeneticAlgorithm {
  population: Car[];
  generation: number;
  bestFitness: number;
  avgFitness: number;
  totalBestFitness: number;
  
  constructor(p: p5) {
    this.population = [];
    this.generation = 1;
    this.bestFitness = 0;
    this.avgFitness = 0;
    this.totalBestFitness = 0;
    
    for (let i = 0; i < CONFIG.POPULATION_SIZE; i++) {
      this.population.push(new Car(p));
    }
  }

  evolve(p: p5, track: Track) {
    // Sort by fitness
    this.population.sort((a, b) => b.fitness - a.fitness);
    
    this.bestFitness = this.population[0].fitness;
    if (this.bestFitness > this.totalBestFitness) {
      this.totalBestFitness = this.bestFitness;
    }
    this.avgFitness = this.population.reduce((acc, car) => acc + car.fitness, 0) / this.population.length;

    const newPopulation: Car[] = [];
    
    // Selection: Elites
    for (let i = 0; i < CONFIG.ELITE_COUNT; i++) {
      const elite = this.population[i].copy(p);
      // Reset position/stats but keep brain
      elite.pos = track.getStartPos();
      elite.angle = track.getStartAngle();
      elite.isDead = false;
      elite.isElite = true;
      elite.fitness = 0;
      newPopulation.push(elite);
    }

    // Fill the rest with mutated elites or crossover
    while (newPopulation.length < CONFIG.POPULATION_SIZE) {
      const parent = this.pickOne();
      const child = parent.copy(p);
      child.mutate(CONFIG.MUTATION_RATE);
      child.pos = track.getStartPos();
      child.angle = track.getStartAngle();
      child.isDead = false;
      child.isElite = false;
      child.fitness = 0;
      newPopulation.push(child);
    }

    // Dispose old brains
    this.population.forEach(car => car.dispose());
    this.population = newPopulation;
    this.generation++;
  }

  private pickOne(): Car {
    // Fitness proportionate selection (roulette wheel)
    let index = 0;
    let r = Math.random();
    
    // We need normalized fitness
    const totalFitness = this.population.reduce((acc, car) => acc + car.fitness, 0);
    
    while (r > 0) {
      r -= (this.population[index].fitness / totalFitness);
      index++;
    }
    index--;
    return this.population[index];
  }

  getLeader(): Car {
    return this.population.reduce((prev, curr) => (prev.fitness > curr.fitness) ? prev : curr);
  }
}
