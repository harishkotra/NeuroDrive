import { Vector } from './types';

export const CONFIG = {
  POPULATION_SIZE: 50,
  MUTATION_RATE: 0.1,
  SENSOR_COUNT: 5, // 5 Lidar
  INPUT_COUNT: 8,  // 5 Lidar + Velocity + Steering + LeaderDist
  SENSOR_MAX_DIST: 250,
  HIDDEN_NODES: 12,
  ELITE_COUNT: 5,
  MAX_STEPS: 2000,
  TIME_WARP_OPTIONS: [1, 2, 5, 10],
  TRACK_POINTS: 100,
  TRACK_WIDTH: 120,
  COLORS: {
    BG: '#050505',
    TRACK: '#111111',
    WALL: '#00F0FF',
    CAR: '#FFFFFF',
    LEADER: '#FFFF00',
    DEAD: '#FF2244',
    ICE: '#AADDFF',
    SENSOR_CLEAR: '#00FF00',
    SENSOR_HIT: '#FF0000',
    BRAIN_NODE: '#00F0FF',
    BRAIN_LINK: '#FFFFFF',
  }
};

export interface MapConfig {
  id: string;
  name: string;
  description: string;
  noiseScale: number;
  radiusJitter: number;
  pointCount: number;
  trackWidth: number;
  frictionChance: number;
  seed: number;
}

export const MAP_CONFIGS: MapConfig[] = [
  {
    id: 'serpentine',
    name: 'Serpentine',
    description: 'Balanced curvature with medium rhythm.',
    noiseScale: 0.55,
    radiusJitter: 170,
    pointCount: 100,
    trackWidth: 120,
    frictionChance: 0.05,
    seed: 11,
  },
  {
    id: 'hairpin-canyon',
    name: 'Hairpin Canyon',
    description: 'Tighter turns and harsher directional shifts.',
    noiseScale: 0.9,
    radiusJitter: 210,
    pointCount: 115,
    trackWidth: 110,
    frictionChance: 0.07,
    seed: 29,
  },
  {
    id: 'sweep-circuit',
    name: 'Sweep Circuit',
    description: 'Long, flowing bends that reward stability.',
    noiseScale: 0.35,
    radiusJitter: 130,
    pointCount: 90,
    trackWidth: 130,
    frictionChance: 0.03,
    seed: 47,
  },
  {
    id: 'chicane-grid',
    name: 'Chicane Grid',
    description: 'Technical alternation and rapid correction zones.',
    noiseScale: 0.75,
    radiusJitter: 185,
    pointCount: 108,
    trackWidth: 115,
    frictionChance: 0.06,
    seed: 73,
  },
];

export interface FrictionZone {
  pos: Vector;
  radius: number;
  type: 'ice';
}
