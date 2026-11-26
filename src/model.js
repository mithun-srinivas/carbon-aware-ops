/* Transparent illustrative scheduling model. All generated inputs are synthetic. */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const REFERENCE_CONTROLS = { flexShare: 0.42, signal: 1, pue: 1.45 };

export function calculateHour(itKwh, pue, price, carbonIntensity) {
  const facilityKwh = itKwh * pue;
  return {
    facilityKwh,
    cost: facilityKwh * price,
    emissionsKg: facilityKwh * carbonIntensity / 1000
  };
}

export function makeInputs(options) {
  const flexShare = clamp(options.flexShare, 0.1, 0.75);
  const signal = clamp(options.signal, 0, 1.8);
  const pue = clamp(options.pue, 1.2, 1.9);
  const prices = [];
  const carbon = [];

  for (let hour = 0; hour < 24; hour += 1) {
    const evening = Math.max(0, Math.cos((hour - 19) * Math.PI / 8));
    const midday = Math.max(0, Math.cos((hour - 13) * Math.PI / 7));
    const overnight = Math.max(0, Math.cos((hour - 3) * Math.PI / 6));
    prices.push(9.2 + 3.2 * evening - 2.1 * overnight + 0.8 * midday);
    const rawCarbon = 575 - 100 * midday + 66 * evening + 25 * overnight;
    carbon.push(clamp(575 + (rawCarbon - 575) * signal, 260, 850));
  }

  const jobs = Array.from({ length: 64 }, (_, index) => {
    const arrival = (index * 7 + Math.floor(index / 5)) % 15;
    const window = 2 + ((index * 3) % 5);
    const deadline = Math.min(23, arrival + window);
    const movable = ((index * 17) % 100) < flexShare * 100;
    const energy = 92 + ((index * 47) % 128);
    return { id: `J${String(index + 1).padStart(2, '0')}`, arrival, deadline, energy, movable };
  });

  return { jobs, prices, carbon, pue, flexShare, signal, baseKw: 2550, capacityKw: 5000 };
}

function normalize(values) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (high - low < 1e-9) return values.map(() => 0);
  return values.map(value => (value - low) / (high - low));
}

function createPolicy(input, weights, name, kind) {
  const { jobs, prices, carbon, pue, baseKw, capacityKw } = input;
  const used = Array(24).fill(0);
  const flexibleUsed = Array(24).fill(0);
  const assignments = {};
  const sortedJobs = [...jobs].sort((a, b) => a.arrival - b.arrival || a.deadline - b.deadline || b.energy - a.energy);

  for (const job of sortedJobs) {
    const firstHour = job.arrival;
    const lastHour = job.movable ? job.deadline : job.arrival;
    const availableHours = [];
    for (let hour = firstHour; hour <= lastHour; hour += 1) {
      if (used[hour] + job.energy <= capacityKw - baseKw) availableHours.push(hour);
    }
    if (!availableHours.length) return null;

    const normalizedCost = normalize(availableHours.map(hour => prices[hour]));
    const normalizedCarbon = normalize(availableHours.map(hour => carbon[hour]));
    const normalizedDelay = normalize(availableHours.map(hour => hour - job.arrival));
    const scores = availableHours.map((_, index) =>
      weights.cost * normalizedCost[index] +
      weights.carbon * normalizedCarbon[index] +
      weights.delay * normalizedDelay[index]
    );

    let best = 0;
    for (let index = 1; index < availableHours.length; index += 1) {
      if (scores[index] < scores[best] - 1e-9 ||
        (Math.abs(scores[index] - scores[best]) < 1e-9 && availableHours[index] < availableHours[best])) best = index;
    }

    const selectedHour = availableHours[best];
    used[selectedHour] += job.energy;
    if (job.movable) flexibleUsed[selectedHour] += job.energy;
    assignments[job.id] = selectedHour;
  }

  const itByHour = used.map(jobEnergy => baseKw + jobEnergy);
  const hourly = itByHour.map((energy, hour) => calculateHour(energy, pue, prices[hour], carbon[hour]));
  const facilityByHour = hourly.map(hour => hour.facilityKwh);
  const cost = hourly.reduce((sum, hour) => sum + hour.cost, 0);
  const emissionsKg = hourly.reduce((sum, hour) => sum + hour.emissionsKg, 0);
  const totalDelay = jobs.reduce((sum, job) => sum + assignments[job.id] - job.arrival, 0);
  const movableJobs = jobs.filter(job => job.movable);
  const shiftedJobs = movableJobs.filter(job => assignments[job.id] > job.arrival).length;
  const shiftedEnergy = movableJobs.reduce((sum, job) => sum + (assignments[job.id] > job.arrival ? job.energy : 0), 0);

  return {
    id: `${kind}-${Math.round(weights.cost * 100)}-${Math.round(weights.carbon * 100)}-${Math.round(weights.delay * 100)}`,
    name,
    kind,
    weights,
    cost,
    emissionsKg,
    avgDelay: totalDelay / jobs.length,
    shiftedJobs,
    movableJobs: movableJobs.length,
    shiftedEnergy,
    assignments,
    itByHour,
    flexibleByHour: flexibleUsed,
    facilityByHour,
    feasible: true
  };
}

function dominates(first, second) {
  const noWorse = first.cost <= second.cost + 1e-6 &&
    first.emissionsKg <= second.emissionsKg + 1e-6 &&
    first.avgDelay <= second.avgDelay + 1e-6;
  const strictlyBetter = first.cost < second.cost - 1e-6 ||
    first.emissionsKg < second.emissionsKg - 1e-6 ||
    first.avgDelay < second.avgDelay - 1e-6;
  return noWorse && strictlyBetter;
}

function pareto(candidates) {
  return candidates.filter((candidate, index) =>
    !candidates.some((other, otherIndex) => otherIndex !== index && dominates(other, candidate))
  );
}

function chooseBalanced(frontier) {
  const costs = normalize(frontier.map(policy => policy.cost));
  const emissions = normalize(frontier.map(policy => policy.emissionsKg));
  const delays = normalize(frontier.map(policy => policy.avgDelay));
  let bestIndex = 0;
  let bestScore = Infinity;
  for (let index = 0; index < frontier.length; index += 1) {
    const score = Math.sqrt(costs[index] ** 2 + emissions[index] ** 2 + delays[index] ** 2);
    if (score < bestScore) { bestIndex = index; bestScore = score; }
  }
  return frontier[bestIndex];
}

export function runScenario(options) {
  const input = makeInputs(options);
  const candidates = [];
  const grid = 10;
  for (let costWeight = 0; costWeight <= grid; costWeight += 1) {
    for (let carbonWeight = 0; carbonWeight <= grid - costWeight; carbonWeight += 1) {
      const delayWeight = grid - costWeight - carbonWeight;
      const policy = createPolicy(input, {
        cost: costWeight / grid,
        carbon: carbonWeight / grid,
        delay: delayWeight / grid
      }, 'Candidate', 'candidate');
      if (policy) candidates.push(policy);
    }
  }

  const uniqueCandidates = new Map();
  candidates.forEach(policy => {
    const signature = Object.values(policy.assignments).join(',');
    if (!uniqueCandidates.has(signature)) uniqueCandidates.set(signature, policy);
  });
  const frontier = pareto([...uniqueCandidates.values()])
    .sort((first, second) => first.cost - second.cost || first.emissionsKg - second.emissionsKg);
  const performanceFirst = createPolicy(input, { cost: 0, carbon: 0, delay: 1 }, 'Performance-first', 'baseline');
  const costFirst = createPolicy(input, { cost: 1, carbon: 0, delay: 0 }, 'Cost-first', 'baseline');
  const carbonPriority = createPolicy(input, { cost: 0, carbon: 1, delay: 0 }, 'Carbon-priority', 'baseline');
  const balanced = { ...chooseBalanced(frontier), name: 'Balanced', kind: 'selected' };

  return {
    input,
    frontier,
    selected: balanced,
    baseline: performanceFirst,
    policies: [performanceFirst, costFirst, carbonPriority, balanced].filter(Boolean)
  };
}
