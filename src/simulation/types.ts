export interface Vector {
  x: number;
  y: number;
}

export interface Sensor {
  angle: number;
  length: number;
  reading: number; // 0 to 1, where 1 is nothing hit and 0 is hit immediately
  hitPoint: Vector | null;
}

export interface GenerationStats {
  generation: number;
  bestFitness: number;
  avgFitness: number;
  totalBestFitness: number;
  mutationRate: number;
}
