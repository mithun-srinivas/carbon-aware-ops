import React, { useMemo } from 'react';
import { runScenario, REFERENCE_CONTROLS } from './model.js';

const cases = [
  { name: 'Best case', flexShare: .75, signal: 1.8, pue: 1.2, grid: '180%', meaning: 'Many jobs can move and some hours are much cleaner than others.' },
  { name: 'Medium case', ...REFERENCE_CONTROLS, grid: 'Reference', meaning: 'The dashboard starts here. This is the middle example.' },
  { name: 'Worst case', flexShare: .10, signal: 0, pue: 1.9, grid: 'Flat', meaning: 'Few jobs can move, and every hour has the same carbon intensity.' }
];

const format = value => Math.round(value).toLocaleString('en-IN');

export default function Reference({ onApply }) {
  const results = useMemo(() => cases.map(scenario => runScenario(scenario)), []);
  return <>
    <section className="page-heading demo-heading"><div>
      <div className="eyebrow"><span className="eyebrow-line" /> MODEL REFERENCE</div>
      <h1>Where the numbers<br /><em>come from.</em></h1>
      <p className="intro">Use these notes to explain the data, the formulas, and the three cases during your demo.</p>
    </div></section>
    <div className="reference-grid">
      <section className="panel demo-panel">
        <div className="section-kicker">DATA SOURCES</div><h2>Example inputs</h2>
        <p>The supplied WILP project report describes an illustrative 5 MW facility and the idea of balancing cost, delay, and emissions. The app generates its own inputs for a 24-hour demonstration.</p>
        <dl className="reference-list">
          <div><dt>Workloads</dt><dd>Overview generates 64 jobs with example arrival times, energy needs, and scheduling windows. Its constant IT base load is 2.55 MW.</dd></div>
          <div><dt>Electricity price and grid carbon</dt><dd>Both are generated hourly curves. Price is in rupees per kWh and grid intensity is in grams of CO₂e per kWh. A flat grid is 575 g CO₂e/kWh at every hour.</dd></div>
          <div><dt>Simulator demand</dt><dd>Three separate hourly load profiles peak at 4.6, 3.4, and 2.1 MW. They share the same tariff, grid profile, and PUE, so you can see the effect of demand.</dd></div>
        </dl>
      </section>
      <section className="panel demo-panel">
        <div className="section-kicker">CALCULATIONS</div><h2>From electricity to cost and carbon</h2>
        <dl className="reference-list">
          <div><dt>Facility electricity (kWh)</dt><dd>IT electricity (kWh) × PUE. For example, 1,000 kWh of IT electricity at PUE 1.45 gives 1,450 kWh for the whole facility.</dd></div>
          <div><dt>Electricity cost (₹)</dt><dd>Facility electricity × that hour’s price. At ₹8 per kWh, 1,450 kWh costs ₹11,600.</dd></div>
          <div><dt>Modeled emissions (kg CO₂e)</dt><dd>Facility electricity × that hour’s carbon intensity ÷ 1,000. At 500 g per kWh, 1,450 kWh produces 725 kg CO₂e.</dd></div>
          <div><dt>Average job delay (hours)</dt><dd>Add up how long each job waits after arrival, then divide by all 64 jobs. The scheduling rules keep jobs inside their allowed windows.</dd></div>
        </dl>
        <p>The app adds the hourly costs and emissions to get the daily totals.</p>
      </section>
    </div>
    <section className="panel demo-panel reference-cases"><div className="section-kicker">OVERVIEW SCENARIOS</div><h2>Best, medium, and worst cases</h2>
      <p>These cases compare the opportunity to lower emissions by moving jobs. Use the performance-first baseline within each case to see the effect of scheduling. The Simulator’s demand days change the amount of work instead.</p>
      <div className="reference-case-grid">
        {cases.map((scenario, index) => {
          const { selected, baseline } = results[index];
          const reduction = (1 - selected.emissionsKg / baseline.emissionsKg) * 100;
          return <article key={scenario.name} className="reference-case">
            <h3>{scenario.name}</h3><p>{scenario.meaning}</p>
            <dl className="reference-list">
              <div><dt>Flexible workload slider</dt><dd>{Math.round(scenario.flexShare * 100)}%</dd></div>
              <div><dt>Grid variation</dt><dd>{scenario.grid}</dd></div>
              <div><dt>PUE</dt><dd>{scenario.pue.toFixed(2)}</dd></div>
              <div><dt>Balanced daily cost</dt><dd>₹{format(selected.cost)}</dd></div>
              <div><dt>Balanced daily emissions</dt><dd>{format(selected.emissionsKg)} kg CO₂e</dd></div>
              <div><dt>Average delay</dt><dd>{selected.avgDelay.toFixed(2)} h</dd></div>
              <div><dt>Emissions reduction vs. baseline</dt><dd>{Math.max(0, reduction).toFixed(1)}%</dd></div>
            </dl>
            <button type="button" className="demo-day-button" onClick={() => onApply({ flexShare: scenario.flexShare, signal: scenario.signal, pue: scenario.pue })}>Open in Overview ↗</button>
          </article>;
        })}
      </div>
    </section>
    <section className="panel demo-panel reference-cases"><h2>How the dashboard picks a schedule</h2>
      <p>The model tries different priorities for cost, carbon, and delay. It keeps schedules that meet the job windows and hourly IT capacity. The chart shows the schedules that cannot improve one measure without giving up something on another among the options tried. Balanced gives each measure equal importance after putting them on the same scale.</p>
    </section>
  </>;
}
