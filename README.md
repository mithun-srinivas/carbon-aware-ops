# Northstar Operations Studio

A React dashboard for exploring trade-offs between electricity cost, service impact, and electricity-related emissions in an illustrative 5 MW data-center scenario.

## Run locally

1. Install Node.js (20.19 or newer).
2. From this folder, run `npm install` once.
3. Run `npm run dev` and open the local address printed by Vite.

The three sliders update the policy frontier, KPI values, comparison table, hourly chart, and insight text immediately. No recalculate button is needed. The app runs in the browser; it sends no scenario data to a service.

## What is implemented

- A deterministic 24-hour synthetic tariff and grid-carbon profile.
- A representative workload of 64 generated jobs, divided between fixed-start jobs and jobs with scheduling windows.
- A 5 MW IT capacity ceiling, with a constant 2.55 MW illustrative base load.
- Three modeled measures: electricity cost, average job delay, and facility electricity emissions.
- A sweep across weighted objective preferences and Pareto filtering to show non-dominated schedules.
- Reference policies for performance-first, cost-first, carbon-priority, and balanced selection.
- Interactive controls for flexible-workload share, grid-signal variation, and PUE.
- Hourly IT-load and grid-carbon views, with a policy comparison table.

## How the model works

The model creates 24 hourly prices and carbon-intensity values from fixed equations. It then generates 64 repeatable job records. Flexible jobs can be assigned to any hour from arrival through their deadline; other jobs stay at their arrival hour. Every job must fit within the hourly headroom under the 5 MW capacity ceiling.

For each objective-weight combination, the scheduler assigns jobs in arrival and deadline order. It compares normalized hourly price, carbon intensity, and delay across each job's allowed window, then assigns the job to the lowest-scoring feasible hour. Each resulting schedule is scored using facility energy (`IT energy × PUE`), the hourly tariff, hourly carbon intensity, and average job delay. The non-dominated schedules form the plotted frontier. The balanced point is the frontier schedule closest to the ideal after normalizing the three outcomes.

This is a transparent heuristic prototype. It is not an exact optimizer and does not implement NSGA-II. A candidate frontier from a heuristic is useful for interaction and demonstration, but its quality is bounded by its greedy schedule construction.

## Assumptions and limits

All profiles and workloads are generated illustrative data. They are not sourced from Dell telemetry, customer operations, actual tariffs, or a measured grid-intensity feed. A 5 MW scenario label and PUE setting do not make the outputs site estimates. The currency is shown in INR to match the project context; the tariff curve is synthetic.

The current prototype simplifies the project report's broader design. It does not model server placement, server power-state transitions, cooling controls, redundancy topology, demand charges, uncertainty distributions, or actual SLA penalties. Deadlines are hard assignment windows; no late schedule is accepted. Performance is shown as average scheduling delay, not a complete SLA metric. Cost is estimated electricity cost only. Since there are no external run logs, the dashboard does not claim final validated savings.

Use the outputs only to explore how assumptions affect a small decision model. A site assessment would need approved telemetry, workload classes and deadlines, facility measurements, tariff details, carbon data with a documented method, and review from operations, finance, sustainability, security, and risk owners.
