import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { REFERENCE_CONTROLS, runScenario } from './model.js';
import Simulator from './Simulator.jsx';
import Reference from './Reference.jsx';
import './styles.css';
import './demo.css';

const number = value => Math.round(value).toLocaleString('en-IN');
const money = value => `₹${number(value)}`;
const percent = value => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
const delay = value => `${value.toFixed(2)} h`;

function Sidebar({ page }) {
  return <aside className="sidebar">
    <a className="brand" href="#overview" aria-label="Northstar home">
      <span className="brand-mark"><i /><i /><i /></span>
      <span>NORTHSTAR<span className="brand-sub">OPERATIONS STUDIO</span></span>
    </a>
    <div className="side-label">WORKSPACE</div>
    <nav aria-label="Main navigation">
      <a className={`nav-item ${page === 'overview' ? 'active' : ''}`} aria-current={page === 'overview' ? 'page' : undefined} href="#overview"><span className="nav-icon grid-icon">▦</span>Overview</a>
      <a className={`nav-item ${page === 'simulator' ? 'active' : ''}`} aria-current={page === 'simulator' ? 'page' : undefined} href="#simulator"><span className="nav-icon">▷</span>Simulator</a>
      <a className={`nav-item ${page === 'reference' ? 'active' : ''}`} aria-current={page === 'reference' ? 'page' : undefined} href="#reference"><span className="nav-icon">▤</span>Reference</a>
      {page === 'overview' && <>
        <a className="nav-item" href="#tradeoffs"><span className="nav-icon">◌</span>Trade-offs</a>
        <a className="nav-item" href="#schedule"><span className="nav-icon">◷</span>Hourly profile</a>
      </>}
    </nav>
    <div className="sidebar-bottom">
      <div className="site-chip"><span className="pulse-dot" /><div><strong>Illustrative site</strong><small>5 MW · Financial services</small></div><span className="chevron">⌄</span></div>
      <div className="user-chip"><span className="avatar">MH</span><div><strong>Project workspace</strong><small>Local prototype</small></div><span className="more">•••</span></div>
    </div>
  </aside>;
}

function Header({ page }) {
  const labels = { overview: 'Operations overview', simulator: 'Simulator', reference: 'Reference' };
  return <header className="topbar">
    <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{labels[page]}</strong></div>
    <div className="topbar-right"><span className="demo-pill"><span /> DEMONSTRATION MODEL</span><a className="icon-button" aria-label="Model reference" href="#reference">?</a><span className="avatar top-avatar">MH</span></div>
  </header>;
}

function Notice() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return <div className="notice" role="note"><span className="notice-icon">i</span>
    <p><strong>Illustrative analysis.</strong> This prototype uses synthetic workload, tariff, and grid-intensity inputs. Results are scenario calculations, not customer measurements or verified savings.</p>
    <button aria-label="Dismiss notice" className="notice-close" type="button" onClick={() => setVisible(false)}>×</button>
  </div>;
}

function KpiCards({ selected, baseline }) {
  const costChange = (selected.cost / baseline.cost - 1) * 100;
  const carbonChange = (selected.emissionsKg / baseline.emissionsKg - 1) * 100;
  return <section className="kpi-grid" aria-label="Selected policy metrics" aria-live="polite">
    <article className="kpi-card hero-kpi">
      <div className="kpi-top"><span>SELECTED POLICY</span><span className="live-tag"><i /> FRONTIER PICK</span></div>
      <div className="kpi-policy">{selected.name}</div>
      <p className="kpi-context">{selected.name === 'Balanced' ? 'A considered middle ground across the feasible frontier' : 'Selected from the feasible policy frontier'}</p>
      <div className="kpi-bottom"><span>vs. performance-first baseline</span><span className="arrow-up">↗</span></div>
    </article>
    <article className="kpi-card">
      <div className="kpi-top"><span>OPERATING COST</span><span className="unit">INR / DAY</span></div>
      <div className="kpi-value tabular-nums">{money(selected.cost)}</div>
      <div className="kpi-foot"><span className="delta-label">vs. baseline</span><strong className={costChange <= 0 ? 'positive' : ''}>{percent(costChange)} cost</strong></div>
      <div className="micro-bars" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
    </article>
    <article className="kpi-card">
      <div className="kpi-top"><span>MODELED EMISSIONS</span><span className="unit">KG CO₂e / DAY</span></div>
      <div className="kpi-value tabular-nums">{number(selected.emissionsKg)}</div>
      <div className="kpi-foot"><span className="delta-label">vs. baseline</span><strong className={carbonChange <= 0 ? 'positive' : ''}>{percent(carbonChange)} carbon</strong></div>
      <div className="mini-spark" aria-hidden="true"><svg viewBox="0 0 160 34"><path d="M0 25 C14 22 12 8 27 13 S45 27 57 19 S75 8 85 15 S104 27 114 17 S134 12 142 15 S151 22 160 5" /></svg></div>
    </article>
    <article className="kpi-card">
      <div className="kpi-top"><span>SERVICE IMPACT</span><span className="unit">AVG. DELAY</span></div>
      <div className="kpi-value tabular-nums">{delay(selected.avgDelay)}</div>
      <div className="kpi-foot"><span className="delta-label">Flexible work shifted</span><strong>{selected.shiftedJobs} / {selected.movableJobs} jobs</strong></div>
      <div className="delay-track"><span style={{ width: `${Math.min(100, selected.avgDelay / 2.5 * 100)}%` }} /></div>
    </article>
  </section>;
}

function SvgText({ x, y, children, className, anchor = 'start' }) {
  return <text x={x} y={y} className={className} textAnchor={anchor}>{children}</text>;
}

function FrontierChart({ frontier, selected, onSelect }) {
  const width = 680, height = 310, left = 47, right = 17, top = 19, bottom = 39;
  const xs = frontier.map(p => p.cost), ys = frontier.map(p => p.emissionsKg);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const x0 = minX - (maxX - minX || 1) * .08, x1 = maxX + (maxX - minX || 1) * .08;
  const y0 = minY - (maxY - minY || 1) * .12, y1 = maxY + (maxY - minY || 1) * .14;
  const X = value => left + (value - x0) / (x1 - x0) * (width - left - right);
  const Y = value => top + (y1 - value) / (y1 - y0) * (height - top - bottom);
  const sorted = [...frontier].sort((a, b) => a.cost - b.cost);
  const path = sorted.map((point, i) => `${i ? 'L' : 'M'}${X(point.cost)},${Y(point.emissionsKg)}`).join(' ');
  const area = `${path} L${X(sorted[sorted.length - 1].cost)},${height - bottom} L${X(sorted[0].cost)},${height - bottom} Z`;
  return <svg className="frontier-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="frontier-title frontier-desc">
    <title id="frontier-title">Cost and emissions trade-off</title>
    <desc id="frontier-desc">Each dot is a feasible schedule. Cost increases from left to right; emissions are shown on the vertical axis. Select a dot to inspect its estimates.</desc>
    <defs><linearGradient id="frontierFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#98c9b8" stopOpacity=".22" /><stop offset="1" stopColor="#98c9b8" stopOpacity="0" /></linearGradient></defs>
    {Array.from({ length: 5 }, (_, i) => {
      const y = top + i * (height - top - bottom) / 4;
      const value = y1 - (y - top) / (height - top - bottom) * (y1 - y0);
      return <g key={`y-${i}`}><line x1={left} y1={y} x2={width - right} y2={y} className="grid-line" /><SvgText x={left - 8} y={y + 3} className="axis-text" anchor="end">{Math.round(value).toLocaleString('en-IN')}</SvgText></g>;
    })}
    {Array.from({ length: 5 }, (_, i) => {
      const x = left + i * (width - left - right) / 4;
      const value = x0 + i / 4 * (x1 - x0);
      return <g key={`x-${i}`}><line x1={x} y1={top} x2={x} y2={height - bottom} className="grid-line vertical" /><SvgText x={x} y={height - 17} className="axis-text" anchor="middle">{(value / 1000).toFixed(1)}k</SvgText></g>;
    })}
    <path d={area} fill="url(#frontierFill)" pointerEvents="none" />
    <path d={path} className="frontier-line" pointerEvents="none" />
    {frontier.map(point => {
      const active = point.id === selected.id;
      return <g key={point.id} className={`frontier-point ${active ? 'is-selected' : ''}`} role="button" tabIndex={0}
        aria-label={`Select schedule: ${money(point.cost)}, ${number(point.emissionsKg)} kilograms carbon, ${delay(point.avgDelay)} average delay`}
        data-tooltip={`Cost ${money(point.cost)} · Emissions ${number(point.emissionsKg)} kg · Delay ${delay(point.avgDelay)}`}
        onClick={() => onSelect(point.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(point.id); } }}>
        <circle className="point-halo" cx={X(point.cost)} cy={Y(point.emissionsKg)} r={active ? 8 : 4.6} />
        <circle className="point-core" cx={X(point.cost)} cy={Y(point.emissionsKg)} r={active ? 4.1 : 2.8} />
      </g>;
    })}
    <line x1={X(selected.cost)} y1={Y(selected.emissionsKg) - 8} x2={X(selected.cost)} y2={Math.max(top, Y(selected.emissionsKg) - 23)} className="selected-stem" pointerEvents="none" />
    <SvgText x={X(selected.cost)} y={Math.max(top + 8, Y(selected.emissionsKg) - 27)} className="selected-label" anchor="middle">SELECTED</SvgText>
    <SvgText x={left} y={11} className="chart-title">EMISSIONS · KG CO₂e / DAY</SvgText>
  </svg>;
}

function FrontierPanel({ result, selected, selectPolicy, reset }) {
  return <article className="panel frontier-panel" id="tradeoffs">
    <div className="panel-heading"><div><div className="section-kicker">DECISION SPACE</div><h2>Every choice has a shape.</h2><p className="panel-sub">Feasible schedules across cost, delay, and carbon priorities.</p></div>
      <button className="text-button" type="button" onClick={reset}>Reset view <span>↗</span></button></div>
    <div className="chart-legend"><span><i className="legend-dot frontier-dot" /> Feasible policies</span><span><i className="legend-dot selected-dot" /> Selected policy</span><span><i className="legend-line" /> Dominated options hidden</span></div>
    <div className="chart-wrap"><FrontierChart frontier={result.frontier} selected={selected} onSelect={selectPolicy} /></div>
    <div className="chart-axis"><span>LOWER COST</span><span>COST / DAY</span><span>HIGHER COST</span></div>
    <div className="frontier-footer"><div><span className="footer-number">{result.frontier.length}</span><span>non-dominated policies</span></div>
      <div className="frontier-callout"><span className="callout-mark">↗</span><span>{money(selected.cost)} · {number(selected.emissionsKg)} kg CO₂e · {delay(selected.avgDelay)} average delay</span></div></div>
  </article>;
}

function RangeControl({ id, label, description, value, min, max, step, display, minLabel, maxLabel, onChange }) {
  const fill = (Number(value) - min) / (max - min) * 100;
  return <div className="control-group">
    <div className="control-title"><label htmlFor={id}>{label}</label><span className="control-value">{display}</span></div>
    <p>{description}</p>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-label={label}
      style={{ background: `linear-gradient(to right,#4f9a8b 0%,#4f9a8b ${fill}%,#e5ebe8 ${fill}%,#e5ebe8 100%)` }}
      onChange={event => onChange(Number(event.target.value))} />
    <div className="range-labels"><span>{minLabel}</span><span>{maxLabel}</span></div>
  </div>;
}

function ControlsPanel({ controls, onChange }) {
  return <aside className="panel controls-panel">
    <div className="section-kicker">SCENARIO CONTROLS</div><h2>Change the conditions.</h2><p className="panel-sub">See how assumptions reshape the available choices.</p>
    <RangeControl id="flexControl" label="Flexible workload share" description="Eligible jobs with a movable execution window."
      value={Math.round(controls.flexShare * 100)} min={10} max={75} step={1} display={`${Math.round(controls.flexShare * 100)}%`}
      minLabel="LOW" maxLabel="HIGH" onChange={value => onChange({ ...controls, flexShare: value / 100 })} />
    <RangeControl id="signalControl" label="Grid signal variation" description="How much hourly carbon intensity changes."
      value={Math.round(controls.signal * 100)} min={0} max={180} step={10}
      display={controls.signal === 0 ? 'Flat' : controls.signal === 1 ? 'Reference' : `${Math.round(controls.signal * 100)}%`}
      minLabel="FLAT" maxLabel="HIGH" onChange={value => onChange({ ...controls, signal: value / 100 })} />
    <RangeControl id="pueControl" label="Facility efficiency (PUE)" description="Facility energy relative to IT energy."
      value={Math.round(controls.pue * 100)} min={120} max={190} step={1} display={controls.pue.toFixed(2)}
      minLabel="1.20 EFFICIENT" maxLabel="1.90" onChange={value => onChange({ ...controls, pue: value / 100 })} />
    <div className="capacity-note"><span className="shield-icon">◇</span><p><strong>Service guardrails stay on</strong><br />Hard deadlines and hourly capacity are enforced in every scenario.</p></div>
    <div className="updated-note"><span className="pulse-dot" /> Updates as you move · runs locally</div>
  </aside>;
}

function HourlyChart({ selected, input, view }) {
  const width = 1000, height = 260, left = 44, right = 14, top = 18, bottom = 35;
  const xFor = hour => left + hour / 23 * (width - left - right);
  if (view === 'load') {
    const yFor = value => top + (5 - value) / 5 * (height - top - bottom);
    const path = selected.itByHour.map((energy, hour) => `${hour ? 'L' : 'M'}${xFor(hour)},${yFor(energy / 1000)}`).join(' ');
    return <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Hourly IT load in megawatts">
      {Array.from({ length: 6 }, (_, i) => <g key={i}><line x1={left} y1={yFor(i)} x2={width - right} y2={yFor(i)} className="grid-line" /><SvgText x={left - 9} y={yFor(i) + 3} className="axis-text" anchor="end">{i}</SvgText></g>)}
      {selected.itByHour.map((_, hour) => {
        const baseY = yFor(input.baseKw / 1000);
        const flexibleY = yFor(input.baseKw / 1000 + selected.flexibleByHour[hour] / 1000);
        return <rect key={hour} x={xFor(hour) - 10} y={flexibleY} width="20" height={Math.max(1, baseY - flexibleY)} rx="2" className="load-bar" />;
      })}
      <path d={path} className="load-line" />
      <line x1={left} y1={yFor(5)} x2={width - right} y2={yFor(5)} className="capacity-line-svg" />
      {Array.from({ length: 12 }, (_, i) => <SvgText key={i} x={xFor(i * 2)} y={height - 13} className="axis-text" anchor="middle">{String(i * 2).padStart(2, '0')}:00</SvgText>)}
      <SvgText x={5} y={top + 2} className="chart-title">MW</SvgText>
    </svg>;
  }

  const values = input.carbon;
  const min = Math.floor(Math.min(...values) / 100) * 100 - 50;
  const max = Math.ceil(Math.max(...values) / 100) * 100 + 50;
  const yFor = value => top + (max - value) / (max - min) * (height - top - bottom);
  const path = values.map((value, hour) => `${hour ? 'L' : 'M'}${xFor(hour)},${yFor(value)}`).join(' ');
  return <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Hourly electricity carbon intensity in grams of carbon dioxide equivalent per kilowatt-hour">
    {Array.from({ length: 5 }, (_, i) => {
      const y = top + i * (height - top - bottom) / 4;
      const value = max - i * (max - min) / 4;
      return <g key={i}><line x1={left} y1={y} x2={width - right} y2={y} className="grid-line" /><SvgText x={left - 9} y={y + 3} className="axis-text" anchor="end">{Math.round(value)}</SvgText></g>;
    })}
    <path d={path} className="carbon-line" />
    {values.map((value, hour) => selected.flexibleByHour[hour] > 0 && <circle key={hour} cx={xFor(hour)} cy={yFor(value)} r="4" className="carbon-marker" />)}
    {Array.from({ length: 12 }, (_, i) => <SvgText key={i} x={xFor(i * 2)} y={height - 13} className="axis-text" anchor="middle">{String(i * 2).padStart(2, '0')}:00</SvgText>)}
    <SvgText x={5} y={top + 2} className="chart-title">gCO₂e / kWh</SvgText>
  </svg>;
}

function SchedulePanel({ selected, input }) {
  const [view, setView] = useState('load');
  return <section className="panel schedule-panel" id="schedule">
    <div className="panel-heading schedule-heading"><div><div className="section-kicker">OPERATING PROFILE</div><h2>Follow the energy through the day.</h2><p className="panel-sub">Illustrative hourly demand and grid intensity for the selected policy.</p></div>
      <div className="segmented" role="group" aria-label="Hourly chart measure"><button className={`seg-button ${view === 'load' ? 'active' : ''}`} type="button" aria-pressed={view === 'load'} onClick={() => setView('load')}>IT load</button><button className={`seg-button ${view === 'carbon' ? 'active' : ''}`} type="button" aria-pressed={view === 'carbon'} onClick={() => setView('carbon')}>Grid carbon</button></div>
    </div>
    <div className="hourly-legend" aria-live="polite">{view === 'load' ? <><span><i className="legend-line teal-line" /> IT load (MW)</span><span><i className="legend-bar" /> Flexible workload</span></> : <><span><i className="legend-line carbon-legend" /> Grid intensity (gCO₂e / kWh)</span><span><i className="carbon-legend-dot" /> Hours with scheduled flexible work</span></>}</div>
    <div className="hourly-chart-wrap"><HourlyChart selected={selected} input={input} view={view} /></div>
    <div className="hourly-summary"><div><span className="summary-dot" /><strong>{view === 'load' ? `${number(selected.itByHour.reduce((a, b) => a + b, 0))} kWh` : `${Math.round(Math.min(...input.carbon))}–${Math.round(Math.max(...input.carbon))} gCO₂e / kWh`}</strong><span>{view === 'load' ? 'estimated IT energy over 24 hours' : 'illustrative intensity range over 24 hours'}</span></div><span className="summary-right">CAPACITY <strong>5.0 MW</strong><span className="capacity-line" /></span></div>
  </section>;
}

function PolicyComparison({ policies, selected }) {
  const rows = [...policies.slice(0, 3), selected];
  return <article className="panel comparison-panel">
    <div className="panel-heading compact-heading"><div><div className="section-kicker">POLICY COMPARISON</div><h2>Same scenario. Different priorities.</h2></div><span className="small-badge">MODELLED</span></div>
    <div className="comparison-table-wrap"><table><thead><tr><th>POLICY</th><th>COST <small>INR / DAY</small></th><th>EMISSIONS <small>KG CO₂e</small></th><th>AVG. DELAY <small>HOURS</small></th></tr></thead><tbody>
      {rows.map((policy, index) => <tr className={policy.id === selected.id ? 'selected-row' : ''} key={`${policy.id}-${index}`}><td><span className="policy-bullet" />{policy.name}</td><td>{money(policy.cost)}</td><td>{number(policy.emissionsKg)}</td><td>{delay(policy.avgDelay)}</td></tr>)}
    </tbody></table></div>
    <div className="table-note"><span>ⓘ</span> Results are scenario-specific; no single policy is best on every measure.</div>
  </article>;
}

function InsightPanel({ selected, controls }) {
  const limited = controls.flexShare < .2 || controls.signal < .3;
  const title = limited ? 'The opportunity is naturally bounded.' : 'Flexibility creates room to choose.';
  const text = controls.flexShare < .2
    ? 'With few flexible jobs, only a small part of the workload can move. Try increasing the share to explore what changes.'
    : controls.signal < .3
      ? 'When grid carbon levels are nearly flat, moving jobs between hours has little effect on modeled emissions.'
      : `${selected.shiftedJobs} of ${selected.movableJobs} eligible jobs move in the selected schedule. Compare cost, delay, and emissions with the performance-first option.`;
  return <article className="panel insights-panel">
    <div className="section-kicker">WHAT THE MODEL SUGGESTS</div><h2>{title}</h2><p>{text}</p>
    <div className="insight-rule" /><div className="insight-meta"><span className="insight-icon">✳</span><p><strong>Read the boundary, too.</strong><br />Deadlines and capacity define which schedules are allowed. Lower modeled emissions do not remove those limits.</p></div>
    <a href="#method" className="method-link">How to read this result <span>↗</span></a>
  </article>;
}

function MethodStrip() {
  return <section className="method-strip" id="method"><div className="method-heading"><span className="method-icon">⌘</span><div><span className="section-kicker">MODEL NOTES</span><strong>A transparent decision aid, with clear limits.</strong></div></div>
    <div className="method-items"><div><b>01</b><span>Three objectives<br />cost · delay · carbon</span></div><div><b>02</b><span>Hard constraints<br />deadlines · capacity</span></div><div><b>03</b><span>Scenario inputs<br />synthetic · editable</span></div><div><b>04</b><span>Human choice<br />advisory only</span></div></div>
    <a href="#reference" className="method-link">Model and assumptions <span>↗</span></a>
  </section>;
}

function App() {
  const [location, setLocation] = useState(() => window.location.hash.slice(1));
  const page = ['simulator', 'reference'].includes(location) ? location : 'overview';
  const [controls, setControls] = useState(REFERENCE_CONTROLS);
  const [selectedId, setSelectedId] = useState(null);
  const isReferenceCase = Object.keys(REFERENCE_CONTROLS).every(key => controls[key] === REFERENCE_CONTROLS[key]);
  const result = useMemo(() => runScenario(controls), [controls]);
  const activePolicy = result.frontier.find(policy => policy.id === selectedId) || result.selected;
  const selected = activePolicy.id === result.selected.id
    ? { ...activePolicy, name: 'Balanced' }
    : { ...activePolicy, name: 'Frontier selection' };

  const updateControls = next => { setControls(next); setSelectedId(null); };
  const selectPolicy = id => setSelectedId(id);
  const resetSelection = () => setSelectedId(null);

  useEffect(() => {
    const syncLocation = () => setLocation(window.location.hash.slice(1));
    window.addEventListener('hashchange', syncLocation);
    return () => window.removeEventListener('hashchange', syncLocation);
  }, []);

  useEffect(() => {
    if (['tradeoffs', 'schedule', 'method'].includes(location)) {
      document.getElementById(location)?.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [location]);

  return <div className="app-shell">
    <Sidebar page={page} />
    <main id="top" className="main-content">
      <Header page={page} />
      {page === 'simulator' && <Simulator />}
      {page === 'reference' && <Reference onApply={scenario => {
        updateControls(scenario);
        window.location.hash = 'overview';
      }} />}
      {page === 'overview' && <>
      <section className="page-heading" id="overview"><div>
        <div className="eyebrow"><span className="eyebrow-line" /> CARBON-AWARE OPERATIONS</div>
        <h1>Make the trade-off<br /><em>visible.</em></h1>
        <p className="intro">Explore how workload timing changes operating cost, service impact, and electricity-related emissions across a representative 5 MW facility.</p>
      </div><div className="heading-meta"><span className="meta-label">SCENARIO</span><strong>{isReferenceCase ? 'Reference case' : 'Custom case'}</strong><span className="meta-sub">Synthetic 24-hour profile <b>·</b> Version 1.0</span></div></section>
      <Notice />
      <KpiCards selected={selected} baseline={result.baseline} />
      <section className="content-grid"><FrontierPanel result={result} selected={selected} selectPolicy={selectPolicy} reset={resetSelection} /><ControlsPanel controls={controls} onChange={updateControls} /></section>
      <SchedulePanel selected={selected} input={result.input} />
      <section className="lower-grid"><PolicyComparison policies={result.policies} selected={selected} /><InsightPanel selected={selected} controls={controls} /></section>
      <MethodStrip />
      </>}
      <footer><span>Northstar Operations Studio</span><span>Academic prototype <b>·</b> November 2026</span><span>Illustrative outputs only</span></footer>
    </main>
  </div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
