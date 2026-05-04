import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { CONFIG } from './constants';
import { Car } from './Car';

interface BrainVisualizerProps {
  leader: Car;
}

export const BrainVisualizer: React.FC<BrainVisualizerProps> = ({ leader }) => {
  const nodes = useMemo(() => {
    const inputCount = CONFIG.INPUT_COUNT;
    const hiddenCount = CONFIG.HIDDEN_NODES;
    const outputCount = 2;

    const layout = {
      inputs: Array.from({ length: inputCount }).map((_, i) => ({
        x: 60,
        y: 40 + i * 32,
        type: 'input',
        label: i < 5 ? `S${i+1}` : i === 5 ? 'VEL' : i === 6 ? 'STR' : 'TGT'
      })),
      hidden: Array.from({ length: hiddenCount }).map((_, i) => ({
        x: 180,
        y: 35 + i * 30,
        type: 'hidden'
      })),
      outputs: Array.from({ length: outputCount }).map((_, i) => ({
        x: 300,
        y: 110 + i * 80,
        type: 'output',
        label: i === 0 ? 'STR_OUT' : 'GAS_IN'
      }))
    };

    return layout;
  }, []);

  return (
    <div className="relative w-full h-full min-h-[350px] p-4 overflow-hidden font-mono">
      <div className="flex justify-between items-start mb-4">
        <div className="text-[9px] uppercase tracking-[0.2em] text-[#00f2ff]/60">Neural Architecture Analysis</div>
        <div className="text-[8px] text-white/30 uppercase">Active Units: {CONFIG.INPUT_COUNT + CONFIG.HIDDEN_NODES + 2}</div>
      </div>
      <svg className="w-full h-full" viewBox="0 0 360 320" preserveAspectRatio="xMidYMid meet">
        {/* Connections */}
        {nodes.inputs.map((input, i) => 
          nodes.hidden.map((hidden, j) => (
            <line
              key={`ih-${i}-${j}`}
              x1={input.x}
              y1={input.y}
              x2={hidden.x}
              y2={hidden.y}
              stroke="#00f2ff"
              strokeWidth="0.5"
              strokeOpacity="0.05"
            />
          ))
        )}
        {/* ... (rest of connections) */}
        {nodes.hidden.map((hidden, i) => 
          nodes.outputs.map((output, j) => (
            <line
              key={`ho-${i}-${j}`}
              x1={hidden.x}
              y1={hidden.y}
              x2={output.x}
              y2={output.y}
              stroke="#00f2ff"
              strokeWidth="0.5"
              strokeOpacity="0.05"
            />
          ))
        )}

        {/* Nodes and Labels */}
        {[...nodes.inputs, ...nodes.hidden, ...nodes.outputs].map((node, i) => (
          <g key={i}>
            <motion.circle
              cx={node.x}
              cy={node.y}
              r={node.type === 'hidden' ? 2 : 4}
              fill={node.type === 'output' ? "#fbbf24" : "#00f2ff"}
              initial={{ opacity: 0.3 }}
              animate={{ 
                opacity: [0.3, 0.8, 0.3],
                scale: [1, 1.1, 1]
              }}
              transition={{ 
                repeat: Infinity, 
                duration: 2 + Math.random() * 2,
                delay: Math.random() * 2 
              }}
              className={node.type === 'output' ? "drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" : "drop-shadow-[0_0_8px_rgba(0,242,255,0.5)]"}
            />
            {'label' in node && (
              <text 
                x={node.type === 'output' ? node.x + 8 : node.x - 8} 
                y={node.y + 3} 
                fill={node.type === 'output' ? "#fbbf24" : "#00f2ff"} 
                fontSize="6" 
                textAnchor={node.type === 'output' ? "start" : "end"}
                opacity="0.6"
                className="font-bold tracking-tighter"
              >
                {node.label}
              </text>
            )}
          </g>
        ))}

        {/* Column Headers */}
        <text x="60" y="20" fill="#00f2ff" fontSize="8" textAnchor="middle" opacity="0.4" className="font-bold tracking-widest uppercase">Input</text>
        <text x="180" y="20" fill="#00f2ff" fontSize="8" textAnchor="middle" opacity="0.4" className="font-bold tracking-widest uppercase">Layer</text>
        <text x="300" y="20" fill="#fbbf24" fontSize="8" textAnchor="middle" opacity="0.4" className="font-bold tracking-widest uppercase">Output</text>
      </svg>
      
      <div className="mt-2 grid grid-cols-2 gap-2 text-[7px] text-white/20 uppercase">
        <div>S1-5: Lidar L→R</div>
        <div>VEL: Velocity</div>
        <div>STR: Steer Angle</div>
        <div>TGT: Leader Dist</div>
      </div>
    </div>
  );
};
