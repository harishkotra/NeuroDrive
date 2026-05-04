import * as tf from '@tensorflow/tfjs';
import p5 from 'p5';
import { CONFIG, FrictionZone } from './constants';
import { Sensor, Vector } from './types';

export class Car {
  pos: p5.Vector;
  vel: p5.Vector;
  angle: number;
  steering: number;
  acceleration: number;
  
  brain: tf.Sequential;
  sensors: Sensor[];
  
  fitness: number;
  checkpointsHit: number;
  isDead: boolean;
  isElite: boolean;
  score: number;
  
  constructor(p: p5, brain?: tf.Sequential) {
    this.pos = p.createVector(0, 0);
    this.vel = p.createVector(0, 0);
    this.angle = 0;
    this.steering = 0;
    this.acceleration = 0;
    this.fitness = 0;
    this.checkpointsHit = 0;
    this.isDead = false;
    this.isElite = false;
    this.score = 0;

    const sensorAngles = [-Math.PI/4, -Math.PI/8, 0, Math.PI/8, Math.PI/4];
    this.sensors = sensorAngles.map(angle => ({
      angle,
      length: CONFIG.SENSOR_MAX_DIST,
      reading: 1,
      hitPoint: null
    }));

    if (brain) {
      this.brain = brain;
    } else {
      this.brain = this.createBrain();
    }
  }

  private createBrain(): tf.Sequential {
    const model = tf.sequential();
    model.add(tf.layers.dense({
      inputShape: [CONFIG.INPUT_COUNT],
      units: CONFIG.HIDDEN_NODES,
      activation: 'tanh'
    }));
    model.add(tf.layers.dense({
      units: 2,
      activation: 'tanh'
    }));
    return model;
  }

  mutate(rate: number) {
    tf.tidy(() => {
      const weights = this.brain.getWeights();
      const mutatedWeights = weights.map(w => {
        const shape = w.shape;
        const values = w.dataSync().slice();
        for (let i = 0; i < values.length; i++) {
          if (Math.random() < rate) {
            values[i] += (Math.random() * 2 - 1) * 0.1;
          }
        }
        return tf.tensor(values, shape);
      });
      this.brain.setWeights(mutatedWeights);
    });
  }

  copy(p: p5): Car {
    const modelCopy = this.createBrain();
    tf.tidy(() => {
      const weights = this.brain.getWeights();
      const weightCopies = weights.map(w => tf.clone(w));
      modelCopy.setWeights(weightCopies);
    });
    return new Car(p, modelCopy);
  }

  dispose() {
    this.brain.dispose();
  }

  think(leader: Car | null) {
    const inputs = this.sensors.map(s => s.reading);
    
    // Advanced Inputs (Proprioception)
    inputs.push(this.vel.mag() / 10);
    inputs.push(this.steering);
    
    // Social awareness (Leader)
    if (leader && leader !== this) {
        inputs.push(p5.Vector.dist(this.pos, leader.pos) / 500);
    } else {
        inputs.push(1);
    }

    const output = tf.tidy(() => {
      const inputTensor = tf.tensor2d([inputs]);
      const prediction = this.brain.predict(inputTensor) as tf.Tensor;
      return prediction.dataSync();
    });

    this.steering = output[0];
    this.acceleration = (output[1] + 1) / 2;
  }

  update(p: p5, frictionZones: FrictionZone[]) {
    if (this.isDead) return;

    let friction = 0.95;
    let lateralGrip = 0.1;
    
    for (const zone of frictionZones) {
        const d = p5.Vector.dist(this.pos, p.createVector(zone.pos.x, zone.pos.y));
        if (d < zone.radius) {
            if (zone.type === 'ice') {
                friction = 0.99;
                lateralGrip = 0.02;
            }
        }
    }

    const moveVel = p5.Vector.fromAngle(this.angle);
    moveVel.mult(this.acceleration * 6);
    
    // Apply lateral grip (smoothing velocity towards desired direction)
    this.vel.lerp(moveVel, lateralGrip);
    
    this.pos.add(this.vel);
    
    // Proprioception influenced steering
    this.angle += (this.steering * 0.1) * (this.vel.mag() / 4);
    
    this.vel.mult(friction);
    
    this.fitness += this.vel.mag() * 0.1;
  }

  castSensors(p: p5, walls: {a: p5.Vector, b: p5.Vector}[]) {
    for (const sensor of this.sensors) {
      sensor.reading = 1;
      sensor.hitPoint = null;
      
      const sensorAngle = this.angle + sensor.angle;
      const sensorDir = p5.Vector.fromAngle(sensorAngle);
      sensorDir.mult(sensor.length);
      
      const p1 = this.pos;
      const p2 = p5.Vector.add(this.pos, sensorDir);
      
      let minDist = sensor.length;
      let closestPoint = null;
      
      for (const wall of walls) {
        const intersect = this.lineIntersect(p1, p2, wall.a, wall.b);
        if (intersect) {
          const d = p5.Vector.dist(p1, intersect);
          if (d < minDist) {
            minDist = d;
            closestPoint = intersect;
          }
        }
      }
      
      if (closestPoint) {
        sensor.reading = minDist / sensor.length;
        sensor.hitPoint = { x: closestPoint.x, y: closestPoint.y };
      }
    }
  }

  checkCollision(walls: {a: p5.Vector, b: p5.Vector}[]) {
    // Simple point/circle collision for car center vs walls
    // For hitboxes, check intersection of car edges
    const carSize = 10;
    const p1 = this.pos;
    
    for (const wall of walls) {
      if (this.linePointDist(wall.a, wall.b, p1) < carSize) {
        this.isDead = true;
        return;
      }
    }
  }

  private linePointDist(a: p5.Vector, b: p5.Vector, p: p5.Vector): number {
    const l2 = p5.Vector.dist(a, b) ** 2;
    if (l2 === 0) return p5.Vector.dist(p, a);
    let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return p5.Vector.dist(p, p5.Vector.add(a, p5.Vector.sub(b, a).mult(t)));
  }

  private lineIntersect(p1: p5.Vector, p2: p5.Vector, p3: p5.Vector, p4: p5.Vector): p5.Vector | null {
    const den = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
    if (den === 0) return null;
    
    const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / den;
    const u = -((p1.x - p2.x) * (p1.y - p3.y) - (p1.y - p2.y) * (p1.x - p3.x)) / den;
    
    if (t > 0 && t < 1 && u > 0 && u < 1) {
      return new p5.Vector(
        p1.x + t * (p2.x - p1.x),
        p1.y + t * (p2.y - p1.y)
      );
    }
    return null;
  }

  draw(p: p5, isLeader: boolean, showSensors: boolean) {
    p.push();
    p.translate(this.pos.x, this.pos.y);
    p.rotate(this.angle);
    
    // Draw Sensors
    if (showSensors && !this.isDead) {
      for (const sensor of this.sensors) {
        const color = p.lerpColor(
          p.color(CONFIG.COLORS.SENSOR_HIT),
          p.color(CONFIG.COLORS.SENSOR_CLEAR),
          sensor.reading
        );
        p.stroke(color);
        p.strokeWeight(1);
        p.line(0, 0, p.cos(sensor.angle) * sensor.length, p.sin(sensor.angle) * sensor.length);
      }
    }

    // Draw Car
    p.noStroke();
    if (this.isDead) {
      p.fill(CONFIG.COLORS.DEAD + '88');
    } else if (isLeader) {
      // Leader glow
      p.noFill();
      p.stroke(CONFIG.COLORS.LEADER + '44');
      p.strokeWeight(4);
      p.ellipse(0, 0, 30, 30);
      p.noStroke();
      p.fill(CONFIG.COLORS.LEADER);
    } else if (this.isElite) {
      // Elite highlight
      p.noFill();
      p.stroke(CONFIG.COLORS.WALL + '66');
      p.strokeWeight(2);
      p.ellipse(0, 0, 25, 25);
      p.noStroke();
      p.fill(CONFIG.COLORS.CAR);
    } else {
      p.fill(CONFIG.COLORS.CAR + 'CC');
    }
    
    p.rectMode(p.CENTER);
    p.rect(0, 0, 20, 10, 2);
    
    // Direction indicator
    p.fill(0);
    p.rect(5, 0, 5, 8);
    
    p.pop();
  }
}
