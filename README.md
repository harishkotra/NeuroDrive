# NeuroDrive: Self-Driving Car Neuroevolution Simulator

NeuroDrive is a browser-native autonomous driving simulation where a population of cars learns to drive a procedurally generated track using **neuroevolution** (TensorFlow.js + genetic algorithms), not hard-coded driving rules.

It combines:
- Real-time rendering with `p5.js`
- In-browser neural networks with `@tensorflow/tfjs`
- Evolutionary selection + mutation loops
- A cyberpunk telemetry dashboard in React + Tailwind

## Demo Highlights
- 50 cars learn in parallel each generation
- 5 LiDAR rays per car for wall sensing
- Fitness-based evolution with elite retention
- Time warp controls for faster training
- Track perturbation tools (user-drawn walls + friction zones)
- Live neural architecture visualization for the current leader

### Screenshots

<img width="1890" height="1179" alt="neural-drive-1" src="https://github.com/user-attachments/assets/42931110-8b4e-4dfa-b76a-c1aeecb3b8d5" />
<img width="1890" height="1179" alt="neural-drive-2" src="https://github.com/user-attachments/assets/93e93c84-bd98-4599-8470-8cc0f463dd81" />
<img width="1890" height="1179" alt="neural-drive-3" src="https://github.com/user-attachments/assets/462279e6-b436-4c56-a0c4-b51086f1dd20" />
<img width="1890" height="1179" alt="neural-drive-4" src="https://github.com/user-attachments/assets/729ab232-4d2b-47cb-8cf5-569dfdd8d90e" />
<img width="1890" height="1179" alt="neural-drive-5" src="https://github.com/user-attachments/assets/4bf9e453-1a97-4ce9-b801-3e8dc99ff616" />

## Tech Stack
- `React 19` + `TypeScript`
- `Vite` (frontend build/dev server)
- `p5.js` (rendering + geometry)
- `TensorFlow.js` (car neural networks)
- `Tailwind CSS v4` (UI styling)
- `motion` (UI/neural panel animation)
- `lucide-react` (icons)

## System Architecture
```mermaid
flowchart LR
  UI["React Dashboard\n(App.tsx)"] --> Loop["p5 Simulation Loop"]
  Loop --> Track["Track Generator\n(Track.ts)"]
  Loop --> GA["Evolution Engine\n(GeneticAlgorithm.ts)"]
  GA --> Cars["Population: Car[]\n(Car.ts)"]
  Cars --> Brain["TensorFlow.js Models\nSequential NN"]
  Cars --> Sensors["5x LiDAR Rays\nCollision Distances"]
  Sensors --> Brain
  Brain --> Controls["Steering + Acceleration"]
  Controls --> Cars
  Cars --> Fitness["Fitness / Survival"]
  Fitness --> GA
  UI --> Viz["BrainVisualizer.tsx"]
  Viz --> Cars
```

## Neural Model
Each car owns its own `tf.Sequential` network:
- Input: `8` values
  - `5` LiDAR normalized distance readings
  - `1` velocity magnitude term
  - `1` steering state term
  - `1` leader-distance term
- Hidden: `12` units (`tanh`)
- Output: `2` units (`tanh`)
  - Output[0] => steering
  - Output[1] => acceleration/brake (remapped to `[0,1]`)

Snippet (from `Car.ts`):
```ts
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
```

## Evolution Loop
At generation end (all cars dead):
1. Sort cars by fitness
2. Preserve top elites (`CONFIG.ELITE_COUNT`)
3. Fill remaining population via roulette-wheel parent selection
4. Copy parent model + mutate weights
5. Dispose old models to avoid TF memory leaks

Snippet (core idea):
```ts
while (newPopulation.length < CONFIG.POPULATION_SIZE) {
  const parent = this.pickOne();
  const child = parent.copy(p);
  child.mutate(CONFIG.MUTATION_RATE);
  newPopulation.push(child);
}

this.population.forEach(car => car.dispose());
this.population = newPopulation;
this.generation++;
```

## Rendering + Runtime Loop
Simulation updates run inside the `p5.draw()` loop, and can be accelerated by time warp:
```ts
for (let n = 0; n < timeWarp; n++) {
  let allDead = true;
  ga.population.forEach(car => {
    if (!car.isDead) {
      allDead = false;
      car.castSensors(p, walls);
      car.think(leaderCar);
      car.update(p, track.frictionZones);
      car.checkCollision(walls);
    }
  });

  if (allDead) ga.evolve(p, track);
}
```

## Project Structure
```txt
src/
  App.tsx
  index.css
  simulation/
    Car.ts
    Track.ts
    GeneticAlgorithm.ts
    BrainVisualizer.tsx
    constants.ts
    types.ts
```

## Local Setup
### Prerequisites
- Node.js `18+` (recommended `20+`)
- npm

### Install + Run
```bash
npm install
npm run dev
```
Open: `http://localhost:3000`

### Build + Type Check
```bash
npm run lint
npm run build
```

## Controls
- `DRAW_WALLS`: add custom track obstacles (click + drag on track)
- `WARP`: speed simulation (`1x` / `5x`)
- `PAUSE_ENGINE`: pause/resume evolution
- `RESET`: restart run
- `Mutation Rate` slider: tune exploration pressure

## Performance + Memory Notes
- Inference and mutation are wrapped in `tf.tidy()` where appropriate
- Model copies use `tf.clone` + controlled disposal
- `car.dispose()` is called during generation rollover

If you extend the neural pipeline, keep adding explicit tensor lifecycle handling.

## Fork + Contribute
### 1. Fork and clone
```bash
git clone https://github.com/harishkotra/neural-drive.git
cd neural-drive
npm install
```

### 2. Create branch
```bash
git checkout -b codex/<feature-name>
```

### 3. Run locally
```bash
npm run dev
```

### 4. Commit and open PR
```bash
git add .
git commit -m "feat: <summary>"
git push origin codex/<feature-name>
```

### Contribution Guidelines
- Keep simulation logic in `src/simulation/*`
- Keep UI/panel changes in `App.tsx` and supporting components
- Preserve tensor cleanup discipline (`tf.tidy`, `dispose`)
- Include before/after behavior notes in PR description

## Feature Ideas (Great First PRs)
1. True crossover between two parents (current approach is mutation-heavy cloning)
2. Multi-track curriculum training with staged difficulty
3. Configurable sensor layouts (e.g., 7/9 LiDAR rays)
4. Replay system to inspect best car trajectory per generation
5. Persist best genomes in `localStorage` for resumed sessions
6. Headless training mode with charted convergence metrics
7. Neural heatmap overlays on track (decision intensity map)
8. Deterministic seeded runs for reproducible benchmarking

## What "AI" Means Here
This app does **not** call external LLM APIs in runtime. Training is fully local in the browser:
- Neural inference: local TensorFlow.js
- Learning: genetic algorithm + mutation over generations
- Token/API cost during runtime: effectively zero
