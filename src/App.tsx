import React, { useEffect, useRef, useState } from 'react';
import p5 from 'p5';
import { CONFIG, MAP_CONFIGS } from './simulation/constants';
import { Track } from './simulation/Track';
import { GeneticAlgorithm } from './simulation/GeneticAlgorithm';
import { BrainVisualizer } from './simulation/BrainVisualizer';
import { Car } from './simulation/Car';
import { Zap, Play, Pause, MousePointer2, Eraser } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [generation, setGeneration] = useState(1);
  const [bestFitness, setBestFitness] = useState(0);
  const [totalBestFitness, setTotalBestFitness] = useState(0);
  const [leader, setLeader] = useState<Car | null>(null);
  const [timeWarp, setTimeWarp] = useState(1);
  const [showSensors, setShowSensors] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [mutationRate, setMutationRate] = useState(CONFIG.MUTATION_RATE);
  const [selectedMapId, setSelectedMapId] = useState(MAP_CONFIGS[0].id);
  const [hasStarted, setHasStarted] = useState(false);
  const selectedMap = MAP_CONFIGS.find((m) => m.id === selectedMapId) || MAP_CONFIGS[0];
  
  // Refs to bridge React state to p5 closure
  const isEditModeRef = useRef(isEditMode);
  useEffect(() => { isEditModeRef.current = isEditMode; }, [isEditMode]);

  const simRef = useRef<{
    ga: GeneticAlgorithm | null;
    track: Track | null;
    dragStart: p5.Vector | null;
  }>({ ga: null, track: null, dragStart: null });

  const restartSimulation = () => {
    setHasStarted(false);
    setGeneration(1);
    setBestFitness(0);
    setTotalBestFitness(0);
    setLeader(null);
    setTimeWarp(1);
    setIsPaused(false);
    setIsEditMode(false);
  };

  useEffect(() => {
    if (!canvasRef.current || !hasStarted) return;

    const sketch = (p: p5) => {
      let walls: {a: p5.Vector, b: p5.Vector}[] = [];
      
      p.setup = () => {
        const canvas = p.createCanvas(canvasRef.current!.clientWidth, canvasRef.current!.clientHeight);
        canvas.parent(canvasRef.current!);
        
        simRef.current.track = new Track(p, p.width, p.height, selectedMap);
        simRef.current.ga = new GeneticAlgorithm(p);
        
        walls = [
          ...simRef.current.track.innerWalls, 
          ...simRef.current.track.outerWalls, 
          ...simRef.current.track.userWalls
        ];
        
        const startPos = simRef.current.track.getStartPos();
        const startAngle = simRef.current.track.getStartAngle();
        simRef.current.ga.population.forEach(car => {
          car.pos = startPos.copy();
          car.angle = startAngle;
        });
      };

      p.mousePressed = () => {
        if (isEditModeRef.current && simRef.current.track) {
          const m = p.createVector(p.mouseX, p.mouseY);
          if (simRef.current.track.isInsideTrack(m)) {
            simRef.current.dragStart = m;
          }
        }
      };

      p.mouseReleased = () => {
        if (isEditModeRef.current && simRef.current.dragStart && simRef.current.track) {
          const end = p.createVector(p.mouseX, p.mouseY);
          // Only add if both ends are on track and line is long enough
          if (simRef.current.track.isInsideTrack(end) && p.dist(p.mouseX, p.mouseY, simRef.current.dragStart.x, simRef.current.dragStart.y) > 10) {
            simRef.current.track.addUserWall(simRef.current.dragStart, end);
            walls = [
              ...simRef.current.track.innerWalls, 
              ...simRef.current.track.outerWalls, 
              ...simRef.current.track.userWalls
            ];
          }
        }
        simRef.current.dragStart = null;
      };

      p.draw = () => {
        if (isPaused) return;

        const leaderCar = simRef.current.ga?.getLeader() || null;
        if (leaderCar) setLeader(leaderCar);

        for (let n = 0; n < timeWarp; n++) {
          let allDead = true;
          
          simRef.current.ga?.population.forEach(car => {
            if (!car.isDead) {
              allDead = false;
              car.castSensors(p, walls);
              car.think(leaderCar);
              car.update(p, simRef.current.track?.frictionZones || []);
              car.checkCollision(walls);
            }
          });

          if (allDead) {
            CONFIG.MUTATION_RATE = mutationRate;
            simRef.current.ga?.evolve(p, simRef.current.track!);
            setGeneration(simRef.current.ga?.generation || 1);
            setBestFitness(simRef.current.ga?.bestFitness || 0);
            setTotalBestFitness(simRef.current.ga?.totalBestFitness || 0);
          }
        }

        p.background(CONFIG.COLORS.BG);
        simRef.current.track?.draw(p);
        
        simRef.current.ga?.population.forEach(car => {
          car.draw(p, car === leaderCar, showSensors);
        });

        // Drawing temp user wall
        if (isEditModeRef.current && simRef.current.dragStart && p.mouseIsPressed) {
          const currentMouse = p.createVector(p.mouseX, p.mouseY);
          const isValid = simRef.current.track?.isInsideTrack(currentMouse);
          
          p.stroke(isValid ? '#FF0055' : '#555555');
          p.strokeWeight(isValid ? 4 : 1);
          p.line(simRef.current.dragStart.x, simRef.current.dragStart.y, p.mouseX, p.mouseY);
          
          if (!isValid) {
            p.noStroke();
            p.fill(255, 100);
            p.textSize(10);
            p.text("OUTSIDE TRACK", p.mouseX + 10, p.mouseY);
          }
        }
      };

      p.windowResized = () => {
        if (canvasRef.current) {
          p.resizeCanvas(canvasRef.current.clientWidth, canvasRef.current.clientHeight);
        }
      };
    };

    const myp5 = new p5(sketch);
    return () => myp5.remove();
  }, [timeWarp, showSensors, isPaused, isEditMode, mutationRate, hasStarted, selectedMapId]);

  return (
    <div className="flex h-screen w-full bg-[#0f1218] text-[#e6ebf2] overflow-hidden">
      <aside className="w-[320px] h-full bg-[#131a22] border-r border-[#4ac8ff]/20 flex flex-col p-5 z-10 overflow-y-auto">
        <div className="mb-8">
          <h1 className="text-[10px] tracking-[0.3em] uppercase opacity-50 mb-1 font-mono">System Status</h1>
          <div className="text-xl font-semibold border-b border-[#4ac8ff]/30 pb-2 tracking-tight text-[#9edfff]">
            NEURAL_DRIVE
          </div>
        </div>

        <div className="space-y-6 flex-1 flex flex-col">
          <section>
            <h2 className="text-[10px] uppercase tracking-widest text-[#9edfff]/70 mb-3 font-bold font-mono">System Performance</h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#1b2430] p-3 border border-[#4ac8ff]/10 rounded-sm">
                <div className="text-[10px] opacity-60 uppercase mb-1 font-mono">Epoch</div>
                <div className="text-xl font-semibold text-[#9edfff]">{generation}</div>
              </div>
              <div className="bg-[#1b2430] p-3 border border-[#4ac8ff]/10 rounded-sm">
                <div className="text-[10px] opacity-60 uppercase mb-1 font-mono">Top Score</div>
                <div className="text-xl font-semibold text-[#7ce7a5]">{Math.round(totalBestFitness)}</div>
              </div>
            </div>
            <div className="mt-4 p-3 bg-[#17212e] border border-[#4ac8ff]/15 rounded-sm">
              <div className="text-[9px] text-[#9edfff] font-bold uppercase mb-1 font-mono">Learning Status:</div>
              <p className="text-[10px] text-[#d2dce9]/80 leading-tight">
                {generation < 5 ? "Initial exploration phase. AI is learning basic track boundaries." : 
                 generation < 15 ? "Optimizing speed. Neural weighted paths favoring high-velocity exits." : 
                 "Refined racing lines detected. Counter-steering through friction zones active."}
              </p>
            </div>
            <div className="mt-2 text-[10px] text-[#d2dce9]/70 font-mono">
              Map: <span className="text-[#9edfff]">{selectedMap.name}</span>
            </div>
          </section>

          <section className="flex-1 flex flex-col min-h-0 pt-6">
             <div className="flex justify-between items-center mb-3">
               <h2 className="text-[10px] uppercase tracking-widest text-[#9edfff]/70 font-bold font-mono">Leader Neural State</h2>
               <div className="group relative">
                  <div className="cursor-help w-3 h-3 rounded-full border border-white/20 flex items-center justify-center text-[8px] text-white/40 font-mono">?</div>
                  <div className="absolute right-0 bottom-full mb-2 w-56 bg-[#1a2533] p-3 border border-[#4ac8ff]/30 text-[9px] leading-relaxed text-white/70 hidden group-hover:block z-50 shadow-xl backdrop-blur-md">
                    <strong>Sensory Integration:</strong><br/>
                    • S1-S5: LiDAR proximity data.<br/>
                    • VEL/STR: Self-awareness of motion.<br/>
                    • TGT: Proximity to lead vehicle.<br/>
                    <em>Updates 60x/sec for real-time reflex mapping.</em>
                  </div>
               </div>
             </div>
             <div className="flex-1 bg-[#1b2430] border border-[#4ac8ff]/10 rounded-sm overflow-hidden flex flex-col min-h-[300px]">
               {leader && <BrainVisualizer leader={leader} />}
             </div>
          </section>

          <section className="mt-auto pt-6 border-t border-[#4ac8ff]/20">
            <h2 className="text-[10px] uppercase tracking-widest text-[#9edfff]/70 mb-3 font-bold font-mono">Environment Editor</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-[10px] opacity-60">
                   <span>Mutation Rate</span>
                   <span className="text-[#9edfff] font-mono">{(mutationRate * 100).toFixed(0)}%</span>
                </div>
                <input 
                  type="range" min="0" max="0.5" step="0.01" value={mutationRate}
                  onChange={(e) => setMutationRate(parseFloat(e.target.value))}
                  className="w-full accent-[#4ac8ff] h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => setIsEditMode(!isEditMode)}
                  className={`w-full flex items-center justify-between px-3 py-2 bg-[#1b2430] border transition-all ${
                    isEditMode ? 'border-red-500 text-red-400' : 'border-[#4ac8ff]/20 text-[#9edfff]'
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-wider font-mono">{isEditMode ? 'EXIT_EDITOR' : 'DRAW_WALLS'}</span>
                  <MousePointer2 size={12} />
                </button>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => setTimeWarp(timeWarp === 5 ? 1 : 5)}
                    className="flex-1 flex items-center justify-between px-3 py-2 bg-[#1b2430] border border-[#4ac8ff]/20 text-[#9edfff]"
                  >
                    <span className="text-[10px] font-mono">WARP</span>
                    <Zap size={12} fill={timeWarp > 1 ? "currentColor" : "none"} />
                  </button>
                  <button 
                    onClick={restartSimulation}
                    className="flex-1 flex items-center justify-between px-3 py-2 bg-red-500/10 border border-red-500/40 text-red-300"
                  >
                    <span className="text-[10px] font-mono">RESET</span>
                    <Eraser size={12} />
                  </button>
                </div>

                <button 
                  onClick={() => setIsPaused(!isPaused)}
                  className={`w-full flex items-center justify-between px-3 py-2 bg-[#1b2430] border ${isPaused ? 'border-yellow-500 text-yellow-300' : 'border-[#4ac8ff]/20 text-[#9edfff]'}`}
                >
                  <span className="text-[10px] tracking-wider uppercase font-mono">{isPaused ? 'RESUME_SYSTEM' : 'PAUSE_ENGINE'}</span>
                  {isPaused ? <Play size={12} /> : <Pause size={12} />}
                </button>
              </div>
            </div>
          </section>

          <div className="pt-4 border-t border-[#4ac8ff]/10 text-[10px] leading-relaxed text-white/60 font-mono">
            <div>
              Built By{' '}
              <a
                href="https://harishkotra.me"
                target="_blank"
                rel="noreferrer"
                className="text-[#9edfff] hover:text-white transition-colors"
              >
                Harish Kotra
              </a>
            </div>
            <div>
              <a
                href="https://dailybuild.xyz"
                target="_blank"
                rel="noreferrer"
                className="text-[#9edfff] hover:text-white transition-colors"
              >
                Checkout my other builds
              </a>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative bg-[radial-gradient(circle_at_center,_#182231_0%,_#0f1218_100%)]">
        <div className="absolute inset-0 pointer-events-none opacity-15" style={{ backgroundImage: 'radial-gradient(#91b9d8 1px, transparent 0)', backgroundSize: '36px 36px' }}></div>
        <div ref={canvasRef} className="w-full h-full" />

        {!hasStarted && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0f1218]/80 backdrop-blur-sm">
            <div className="w-full max-w-4xl mx-8 p-7 border border-[#4ac8ff]/25 bg-[#161f2b] rounded-md shadow-2xl">
              <h2 className="text-2xl font-semibold text-[#e9f3ff]">Configure Experiment</h2>
              <p className="mt-1 text-sm text-[#c0cee1]">Select a map before starting the simulation. All maps are unlocked.</p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {MAP_CONFIGS.map((map) => {
                  const active = selectedMapId === map.id;
                  return (
                    <button
                      key={map.id}
                      onClick={() => setSelectedMapId(map.id)}
                      className={`text-left p-4 border rounded-sm transition-colors ${
                        active ? 'border-[#7fcfff] bg-[#223245]' : 'border-[#4ac8ff]/20 bg-[#1a2432] hover:bg-[#202d3d]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#ecf4ff]">{map.name}</div>
                      <div className="mt-1 text-xs text-[#b9c8dc]">{map.description}</div>
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div className="text-xs text-[#b9c8dc] font-mono">Population: {CONFIG.POPULATION_SIZE} agents</div>
                <button
                  onClick={() => setHasStarted(true)}
                  className="px-5 py-2 bg-[#7fcfff] text-[#0e1520] font-semibold rounded-sm hover:bg-[#9cdcff] transition-colors"
                >
                  Start Simulation
                </button>
              </div>
            </div>
          </div>
        )}
        
        {isEditMode && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 px-6 py-3 bg-red-500/10 border border-red-500/30 text-red-300 font-bold uppercase text-xs tracking-widest backdrop-blur-md font-mono">
            Interactive Editor Mode: Click & Drag to Add Walls
          </div>
        )}

        <div className="absolute bottom-10 left-10 flex gap-8 pointer-events-none bg-[#111823]/70 backdrop-blur-md px-6 py-4 border border-[#4ac8ff]/20 rounded-sm">
          <div className="flex flex-col">
            <span className="text-[9px] uppercase opacity-60 tracking-widest text-[#9edfff] font-mono">Proprioception</span>
            <span className="text-lg font-semibold text-white">ACTIVE <span className="text-[9px] opacity-50 font-mono">V_IN</span></span>
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] uppercase opacity-60 tracking-widest text-[#9edfff] font-mono">Social Data</span>
            <span className="text-lg font-semibold text-white">{leader ? "SYNC" : "LOST"} <span className="text-[9px] opacity-50 font-mono">L_PROX</span></span>
          </div>
        </div>

        <div className="absolute top-10 right-10 flex items-center gap-3 px-5 py-3 bg-[#7fcfff]/10 border border-[#7fcfff]/30 backdrop-blur-sm">
           <div className={`w-2 h-2 rounded-full ${isPaused ? 'bg-yellow-400' : 'bg-[#9edfff] animate-pulse shadow-[0_0_8px_#9edfff]'}`} />
           <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#9edfff] font-mono">
             {isPaused ? 'System Standby' : `Evolution Gen_${generation.toString().padStart(4, '0')}`}
           </span>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string | number, color: string }) {
  return (
    <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col gap-2 relative overflow-hidden group hover:border-white/10 transition-colors">
       <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-40 transition-opacity">
         {icon}
       </div>
       <span className="text-[9px] uppercase tracking-widest text-white/40 font-mono font-bold leading-none">{label}</span>
       <span className={`text-xl font-bold tracking-tight ${color}`}>{value}</span>
    </div>
  );
}
