import React, { useEffect, useState } from 'react';
import { calculateHour, makeInputs, REFERENCE_CONTROLS } from './model.js';

const days = [
  { name: 'High usage day', racks: 12, load: 4600, description: 'Peak demand keeps all 12 racks and all three cooling units running.' },
  { name: 'Medium usage day', racks: 8, load: 3400, description: 'As demand drops, four racks and one cooling unit go on standby.' },
  { name: 'Low usage day', racks: 4, load: 2100, description: 'A lighter workload runs on four racks with one cooling unit.' }
];

const hoursPerDay = 24;
const { prices, carbon, pue } = makeInputs(REFERENCE_CONTROLS);
const format = value => Math.round(value).toLocaleString('en-IN');

function RackRoom({ activeRacks, coolers }) {
  return <div className="rack-scene" role="img" aria-label={`3D data center with ${activeRacks} of 12 racks and ${coolers} of 3 cooling units on`}>
    <div className="rack-room" aria-hidden="true">
      <div className="room-floor" />
      {Array.from({ length: 12 }, (_, index) => {
        const row = Math.floor(index / 4);
        const column = index % 4;
        return <div key={index} className={`room-unit rack-unit ${index < activeRacks ? 'unit-on' : ''}`}
          style={{ left: 120 + column * 69 - row * 34, top: 58 + column * 13 + row * 53, zIndex: 10 + column + row * 5 }}>
          <div className="unit-front"><span>R{String(index + 1).padStart(2, '0')}</span><i /><i /><i /><i /></div>
          <div className="unit-side" /><div className="unit-top" />
        </div>;
      })}
      {Array.from({ length: 3 }, (_, index) => <div key={index} className={`room-unit cooler-unit ${index < coolers ? 'unit-on' : ''}`}
        style={{ left: 396 - index * 34, top: 110 + index * 53, zIndex: 14 + index * 5 }}>
        <div className="unit-front"><div className="cooler-fan" /><span>C{index + 1}</span></div>
        <div className="unit-side" /><div className="unit-top" />
      </div>)}
    </div>
    <div className="room-legend"><span><i className="rack-status" /> Rack on</span><span><i className="cooler-status" /> Cooling on</span><span><i /> Standby</span></div>
  </div>;
}

function dayReadings(day) {
  return prices.map((price, hour) => {
    const loadFactor = 0.85 + 0.15 * (1 + Math.cos((hour - 15) * Math.PI / 12)) / 2;
    return calculateHour(day.load * loadFactor, pue, price, carbon[hour]);
  });
}

const readings = days.map(dayReadings);

export default function Simulator() {
  const [frame, setFrame] = useState({ dayIndex: 0, completedHours: 0 });
  const [playUntil, setPlayUntil] = useState(null);
  const { dayIndex, completedHours } = frame;

  useEffect(() => {
    if (playUntil === null) return undefined;
    const timer = setTimeout(() => {
      if (completedHours === hoursPerDay) {
        setFrame({ dayIndex: dayIndex + 1, completedHours: 0 });
      } else {
        setFrame({ dayIndex, completedHours: completedHours + 1 });
        if (dayIndex === playUntil && completedHours + 1 === hoursPerDay) setPlayUntil(null);
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [dayIndex, completedHours, playUntil]);

  const playing = playUntil !== null;
  const finished = dayIndex === days.length - 1 && completedHours === hoursPerDay;
  const day = days[dayIndex];
  const coolers = Math.ceil(day.racks / 4);
  const totals = readings[dayIndex].slice(0, completedHours).reduce((sum, sample) => ({
    cost: sum.cost + sample.cost,
    emissionsKg: sum.emissionsKg + sample.emissionsKg,
    facilityKwh: sum.facilityKwh + sample.facilityKwh
  }), { cost: 0, emissionsKg: 0, facilityKwh: 0 });

  function playDay(index) {
    setFrame({ dayIndex: index, completedHours: 0 });
    setPlayUntil(index);
  }

  function playSequence() {
    if (playing) {
      setPlayUntil(null);
      return;
    }
    if (finished) setFrame({ dayIndex: 0, completedHours: 0 });
    setPlayUntil(days.length - 1);
  }

  return <>
    <section className="page-heading demo-heading"><div>
      <div className="eyebrow"><span className="eyebrow-line" /> DEMAND SIMULATOR</div>
      <h1>Watch the data center<br /><em>as demand falls.</em></h1>
      <p className="intro">Play three example days to see how fewer active racks and cooling units affect the electricity bill and emissions.</p>
    </div></section>
    <section className="panel demo-controls" aria-label="Playback">
      <button type="button" className="demo-primary" onClick={playSequence}>{playing ? 'Pause' : finished ? 'Replay all days' : dayIndex > 0 || completedHours > 0 ? 'Continue playback' : 'Play all days'}</button>
      <div className="demo-day-buttons">
        {days.map((item, index) => <button key={item.name} type="button" className="demo-day-button"
          aria-current={index === dayIndex ? 'true' : undefined} onClick={() => playDay(index)}>▶ {item.name}</button>)}
      </div>
      <button type="button" className="demo-reset" onClick={() => { setFrame({ dayIndex: 0, completedHours: 0 }); setPlayUntil(null); }}>Reset</button>
    </section>
    <section className="demo-grid">
      <article className="panel demo-panel">
        <div className="section-kicker">EQUIPMENT STATUS</div>
        <h2>{day.name}</h2>
        <p>{day.description}</p>
        <RackRoom activeRacks={day.racks} coolers={coolers} />
        <div className="demo-progress"><label htmlFor="day-progress">Day {dayIndex + 1} of 3</label><span>{String(completedHours).padStart(2, '0')}:00 / 24:00</span>
          <progress id="day-progress" value={completedHours} max={hoursPerDay} />
        </div>
      </article>
      <aside className="panel demo-panel demo-readings" aria-label="Running totals for the current day">
        <div className="section-kicker">CURRENT DAY</div>
        <h2>Running totals</h2>
        <p>Totals build each hour and reset when the next day starts.</p>
        <dl>
          <div><dt>Electricity bill</dt><dd>₹{format(totals.cost)}</dd></div>
          <div><dt>Modeled emissions</dt><dd>{format(totals.emissionsKg)} <small>kg CO₂e</small></dd></div>
          <div><dt>Facility electricity</dt><dd>{format(totals.facilityKwh)} <small>kWh</small></dd></div>
        </dl>
        <div className="demo-equipment"><span><strong>{day.racks}/12</strong> racks on</span><span><strong>{coolers}/3</strong> cooling units on</span></div>
      </aside>
    </section>
    <section className="panel demo-panel day-summary">
      <div className="section-kicker">FULL DAY COMPARISON</div>
      <h2>What lower demand changes</h2>
      <div className="comparison-table-wrap"><table><thead><tr><th>Day</th><th>Peak IT load</th><th>Electricity bill</th><th>Modeled emissions</th></tr></thead><tbody>
        {days.map((item, index) => <tr key={item.name} className={dayIndex === index ? 'selected-row' : ''}>
          <td>{item.name}</td><td>{(item.load / 1000).toFixed(1)} MW</td>
          <td>₹{format(readings[index].reduce((sum, hour) => sum + hour.cost, 0))}</td>
          <td>{format(readings[index].reduce((sum, hour) => sum + hour.emissionsKg, 0))} kg CO₂e</td>
        </tr>)}
      </tbody></table></div>
      <p>All three days use the same illustrative hourly prices, grid carbon intensity, and PUE of {pue.toFixed(2)}. Equipment lights show the example operating state. Facility overhead is included through PUE.</p>
    </section>
  </>;
}
