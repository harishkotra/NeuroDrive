import p5 from 'p5';
import { CONFIG, FrictionZone, MapConfig } from './constants';

export class Track {
  points: p5.Vector[];
  innerWalls: {a: p5.Vector, b: p5.Vector}[];
  outerWalls: {a: p5.Vector, b: p5.Vector}[];
  checkpoints: {a: p5.Vector, b: p5.Vector}[];
  frictionZones: FrictionZone[];
  userWalls: {a: p5.Vector, b: p5.Vector}[];
  
  constructor(p: p5, width: number, height: number, mapConfig: MapConfig) {
    this.points = [];
    this.innerWalls = [];
    this.outerWalls = [];
    this.checkpoints = [];
    this.frictionZones = [];
    this.userWalls = [];
    this.generateTrack(p, width, height, mapConfig);
  }

  generateTrack(p: p5, width: number, height: number, mapConfig: MapConfig) {
    const centerX = width / 2;
    const centerY = height / 2;
    const baseRadius = Math.min(width, height) * 0.35;
    const numPoints = mapConfig.pointCount || CONFIG.TRACK_POINTS;
    const trackWidth = mapConfig.trackWidth || CONFIG.TRACK_WIDTH;

    p.noiseSeed(mapConfig.seed);
    p.randomSeed(mapConfig.seed);

    for (let i = 0; i < numPoints; i++) {
        const angle = (i / numPoints) * Math.PI * 2;
        const xoff = Math.cos(angle) + 1;
        const yoff = Math.sin(angle) + 1;
        const r = baseRadius + p.noise(xoff * mapConfig.noiseScale, yoff * mapConfig.noiseScale) * mapConfig.radiusJitter;
        
        const x = centerX + Math.cos(angle) * r;
        const y = centerY + Math.sin(angle) * r;
        this.points.push(p.createVector(x, y));
    }

    for (let i = 0; i < numPoints; i++) {
      const p1 = this.points[i];
      const p2 = this.points[(i + 1) % numPoints];
      
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const perpAngle = angle + Math.PI / 2;
      
      const innerA = p.createVector(
        p1.x + Math.cos(perpAngle) * (trackWidth / 2),
        p1.y + Math.sin(perpAngle) * (trackWidth / 2)
      );
      const outerA = p.createVector(
        p1.x - Math.cos(perpAngle) * (trackWidth / 2),
        p1.y - Math.sin(perpAngle) * (trackWidth / 2)
      );
      
      const p3 = this.points[(i + 1) % numPoints];
      const p4 = this.points[(i + 2) % numPoints];
      const angle2 = Math.atan2(p4.y - p3.y, p4.x - p3.x);
      const perpAngle2 = angle2 + Math.PI / 2;

      const innerB = p.createVector(
        p3.x + Math.cos(perpAngle2) * (trackWidth / 2),
        p3.y + Math.sin(perpAngle2) * (trackWidth / 2)
      );
      const outerB = p.createVector(
        p3.x - Math.cos(perpAngle2) * (trackWidth / 2),
        p3.y - Math.sin(perpAngle2) * (trackWidth / 2)
      );

      this.innerWalls.push({ a: innerA, b: innerB });
      this.outerWalls.push({ a: outerA, b: outerB });
      this.checkpoints.push({ a: innerA, b: outerA });

      // Add friction zones randomly
      if (p.random() < mapConfig.frictionChance) {
        this.frictionZones.push({
          pos: { x: p1.x, y: p1.y },
          radius: p.random(40, 80),
          type: 'ice'
        });
      }
    }
  }

  addUserWall(p1: p5.Vector, p2: p5.Vector) {
    this.userWalls.push({ a: p1, b: p2 });
  }

  private linePointDist(a: p5.Vector, b: p5.Vector, p: p5.Vector): number {
    const l2 = p5.Vector.dist(a, b) ** 2;
    if (l2 === 0) return p5.Vector.dist(p, a);
    let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return p5.Vector.dist(p, p5.Vector.add(a, p5.Vector.sub(b, a).mult(t)));
  }

  isInsideTrack(pos: p5.Vector): boolean {
    let minDist = Infinity;
    for (let i = 0; i < this.points.length; i++) {
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % this.points.length];
        const d = this.linePointDist(p1, p2, pos);
        if (d < minDist) minDist = d;
    }
    return minDist < (CONFIG.TRACK_WIDTH / 2);
  }

  getStartPos(): p5.Vector {
    return this.points[0].copy();
  }

  getStartAngle(): number {
    const p1 = this.points[0];
    const p2 = this.points[1];
    return Math.atan2(p2.y - p1.y, p2.x - p1.x);
  }

  draw(p: p5) {
    // Fill track
    p.noStroke();
    p.fill(CONFIG.COLORS.TRACK);
    p.beginShape();
    for (const wall of this.innerWalls) p.vertex(wall.a.x, wall.a.y);
    p.beginContour();
    for (let i = this.outerWalls.length - 1; i >= 0; i--) p.vertex(this.outerWalls[i].a.x, this.outerWalls[i].a.y);
    p.endContour();
    p.endShape(p.CLOSE);

    // Friction zones
    p.noStroke();
    for (const zone of this.frictionZones) {
      const grad = p.color(CONFIG.COLORS.ICE);
      grad.setAlpha(100);
      p.fill(grad);
      p.ellipse(zone.pos.x, zone.pos.y, zone.radius * 2);
    }

    // Lane markings
    p.stroke(255, 30);
    p.strokeWeight(1);
    p.noFill();
    for (let j = 1; j < 3; j++) {
      const offset = (j / 3) - 0.5;
      p.beginShape();
      for (let i = 0; i < this.points.length; i++) {
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % this.points.length];
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const perp = angle + Math.PI / 2;
        p.vertex(p1.x + Math.cos(perp) * (CONFIG.TRACK_WIDTH * offset), p1.y + Math.sin(perp) * (CONFIG.TRACK_WIDTH * offset));
      }
      p.endShape(p.CLOSE);
    }
    
    // Draw walls
    p.strokeWeight(3);
    p.stroke(CONFIG.COLORS.WALL);
    for (const wall of this.innerWalls) p.line(wall.a.x, wall.a.y, wall.b.x, wall.b.y);
    for (const wall of this.outerWalls) p.line(wall.a.x, wall.a.y, wall.b.x, wall.b.y);
    
    // User walls (Neon red)
    p.stroke('#FF0055');
    p.strokeWeight(4);
    for (const wall of this.userWalls) {
        p.line(wall.a.x, wall.a.y, wall.b.x, wall.b.y);
        // Glow effect
        p.stroke('#FF005533');
        p.strokeWeight(8);
        p.line(wall.a.x, wall.a.y, wall.b.x, wall.b.y);
    }
  }
}
