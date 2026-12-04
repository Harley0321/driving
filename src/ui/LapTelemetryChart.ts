import * as d3 from 'd3';
import {GEAR_LABELS} from '../constants';
import type {Gear, LapTelemetrySample, LapTelemetrySeries} from '../types';

const CHART_WIDTH = 760;
const CHART_HEIGHT = 232;
const MARGIN = {top: 22, right: 20, bottom: 24, left: 46};

const BAND1_TOP = MARGIN.top;
const BAND1_BOTTOM = 108;
const BAND2_TOP = 136;
const BAND2_BOTTOM = CHART_HEIGHT - MARGIN.bottom; // 208

const GEAR_DOMAIN: readonly Gear[] = [-1, 0, 1, 2, 3, 4, 5, 6];

function formatSec(sec: number): string {
  return `${sec.toFixed(1)}s`;
}

export function renderLapTelemetryCharts(
  container: HTMLElement,
  laps: LapTelemetrySeries[]
): void {
  container.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'cc-lap-charts';

  const has7thGear =
    Array.isArray(laps) &&
    laps.some((lap) => lap.samples.some((pt) => pt.gear >= 7));
  const topGear: Gear = has7thGear ? 7 : 6;
  const gearDomain: readonly Gear[] = has7thGear
    ? [-1, 0, 1, 2, 3, 4, 5, 6, 7]
    : GEAR_DOMAIN;
  const gearGridTicks = has7thGear ? [-1, 0, 2, 4, 6, 7] : [-1, 0, 2, 4, 6];

  const header = document.createElement('div');
  header.className = 'cc-lc-header';
  header.innerHTML = `
    <div>
      <h3>Lap Telemetry Curves · Throttle, Brake &amp; Gear</h3>
      <p class="cc-lc-sub">Inspect pedal modulation and gear-shift timing across each lap</p>
    </div>
    <div class="cc-lc-legend" aria-label="Chart legend">
      <span class="cc-lc-leg-item"><i style="background:#10b981"></i>Throttle %</span>
      <span class="cc-lc-leg-item"><i style="background:#ef4444"></i>Brake %</span>
      <span class="cc-lc-leg-item"><i style="background:#38bdf8"></i>Gear (R–${topGear})</span>
    </div>
  `;
  wrapper.appendChild(header);

  if (!laps || laps.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'cc-lc-empty';
    empty.textContent = 'Drive for at least half a second to capture throttle, brake, and gear telemetry.';
    wrapper.appendChild(empty);
    container.appendChild(wrapper);
    return;
  }

  let selectedLapIdx = 0;

  const tabsRow = document.createElement('div');
  tabsRow.className = 'cc-lc-tabs';
  tabsRow.setAttribute('role', 'tablist');
  tabsRow.setAttribute('aria-label', 'Select lap telemetry chart');

  const kpiRow = document.createElement('div');
  kpiRow.className = 'cc-lc-kpis';

  const hoverReadout = document.createElement('div');
  hoverReadout.className = 'cc-lc-hover';
  hoverReadout.textContent = 'Hover over the chart to inspect exact pedal % and gear at any timestamp.';

  const svgHost = document.createElement('div');
  svgHost.className = 'cc-lc-svg-wrap';

  wrapper.append(tabsRow, kpiRow, hoverReadout, svgHost);
  container.appendChild(wrapper);

  const tabButtons: HTMLButtonElement[] = [];

  const drawLap = (lapSeries: LapTelemetrySeries) => {
    kpiRow.innerHTML = `
      <div class="cc-lc-kpi"><span>Lap Duration</span><strong>${formatSec(lapSeries.durationSec)}</strong></div>
      <div class="cc-lc-kpi"><span>Peak Speed</span><strong>${lapSeries.maxSpeedKmh} km/h</strong></div>
      <div class="cc-lc-kpi"><span>Avg Throttle</span><strong>${lapSeries.avgThrottlePct}%</strong></div>
      <div class="cc-lc-kpi"><span>Avg Brake</span><strong>${lapSeries.avgBrakePct}%</strong></div>
      <div class="cc-lc-kpi"><span>Gear Shifts</span><strong>${lapSeries.shiftCount}</strong></div>
    `;

    const samples =
      lapSeries.samples.length === 1
        ? [lapSeries.samples[0], {...lapSeries.samples[0], tSec: Math.max(0.5, lapSeries.durationSec)}]
        : lapSeries.samples;

    const maxT = Math.max(0.5, lapSeries.durationSec, samples[samples.length - 1]?.tSec ?? 0.5);

    svgHost.innerHTML = '';
    const svg = d3
      .select(svgHost)
      .append('svg')
      .attr('class', 'cc-lc-svg')
      .attr('viewBox', `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .attr('role', 'img')
      .attr('aria-label', `Lap ${lapSeries.lap} throttle, brake, and gear telemetry chart`);

    const defs = svg.append('defs');

    const throttleGrad = defs
      .append('linearGradient')
      .attr('id', `cc-thr-grad-${lapSeries.lap}`)
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    throttleGrad.append('stop').attr('offset', '0%').attr('stop-color', '#10b981').attr('stop-opacity', 0.34);
    throttleGrad.append('stop').attr('offset', '100%').attr('stop-color', '#10b981').attr('stop-opacity', 0.02);

    const brakeGrad = defs
      .append('linearGradient')
      .attr('id', `cc-brk-grad-${lapSeries.lap}`)
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    brakeGrad.append('stop').attr('offset', '0%').attr('stop-color', '#ef4444').attr('stop-opacity', 0.32);
    brakeGrad.append('stop').attr('offset', '100%').attr('stop-color', '#ef4444').attr('stop-opacity', 0.02);

    const xScale = d3
      .scaleLinear()
      .domain([0, maxT])
      .range([MARGIN.left, CHART_WIDTH - MARGIN.right]);

    const yPedalScale = d3.scaleLinear().domain([0, 100]).range([BAND1_BOTTOM, BAND1_TOP]);

    const yGearScale = d3.scaleLinear().domain([-1, topGear]).range([BAND2_BOTTOM, BAND2_TOP]);

    // Band panel backdrops
    svg
      .append('rect')
      .attr('x', MARGIN.left)
      .attr('y', BAND1_TOP)
      .attr('width', CHART_WIDTH - MARGIN.left - MARGIN.right)
      .attr('height', BAND1_BOTTOM - BAND1_TOP)
      .attr('rx', 6)
      .attr('fill', 'rgba(15, 23, 42, 0.58)');

    svg
      .append('rect')
      .attr('x', MARGIN.left)
      .attr('y', BAND2_TOP)
      .attr('width', CHART_WIDTH - MARGIN.left - MARGIN.right)
      .attr('height', BAND2_BOTTOM - BAND2_TOP)
      .attr('rx', 6)
      .attr('fill', 'rgba(15, 23, 42, 0.58)');

    // Band 1 horizontal gridlines (0%, 50%, 100%)
    svg
      .append('g')
      .attr('class', 'cc-lc-grid')
      .selectAll('line')
      .data([0, 50, 100])
      .enter()
      .append('line')
      .attr('x1', MARGIN.left)
      .attr('x2', CHART_WIDTH - MARGIN.right)
      .attr('y1', (d) => yPedalScale(d))
      .attr('y2', (d) => yPedalScale(d))
      .attr('stroke', 'rgba(148, 163, 184, 0.16)')
      .attr('stroke-dasharray', '3 3');

    // Band 2 horizontal gridlines for gears R, N, 2, 4, 6 (, 7)
    svg
      .append('g')
      .selectAll('line')
      .data(gearGridTicks)
      .enter()
      .append('line')
      .attr('x1', MARGIN.left)
      .attr('x2', CHART_WIDTH - MARGIN.right)
      .attr('y1', (d) => yGearScale(d))
      .attr('y2', (d) => yGearScale(d))
      .attr('stroke', (d) => (d === 0 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(148, 163, 184, 0.11)'))
      .attr('stroke-dasharray', '3 3');

    // Band labels positioned cleanly above each band box
    svg
      .append('text')
      .attr('x', MARGIN.left)
      .attr('y', BAND1_TOP - 7)
      .attr('fill', '#94a3b8')
      .attr('font-size', 10)
      .attr('font-weight', 700)
      .text('PEDAL INPUT (%)');

    svg
      .append('text')
      .attr('x', MARGIN.left)
      .attr('y', BAND2_TOP - 7)
      .attr('fill', '#94a3b8')
      .attr('font-size', 10)
      .attr('font-weight', 700)
      .text('SELECTED GEAR');

    // Y-axis Pedal %
    const yPedalAxis = d3
      .axisLeft(yPedalScale)
      .tickValues([0, 50, 100])
      .tickFormat((d) => `${Number(d)}%`)
      .tickSize(0)
      .tickPadding(6);
    svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left}, 0)`)
      .call(yPedalAxis)
      .call((g) => g.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', 10);

    // Y-axis Gear R, N, 1..topGear
    const yGearAxis = d3
      .axisLeft(yGearScale)
      .tickValues(gearDomain as unknown as number[])
      .tickFormat((d) => GEAR_LABELS[Number(d) as Gear] ?? String(d))
      .tickSize(0)
      .tickPadding(6);
    svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left}, 0)`)
      .call(yGearAxis)
      .call((g) => g.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', 9.5);

    // Shared X-axis
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(6)
      .tickFormat((d) => `${Number(d).toFixed(maxT < 10 ? 1 : 0)}s`)
      .tickSize(4)
      .tickPadding(6);
    svg
      .append('g')
      .attr('transform', `translate(0, ${BAND2_BOTTOM})`)
      .call(xAxis)
      .call((g) => g.select('.domain').attr('stroke', 'rgba(148, 163, 184, 0.3)'))
      .call((g) => g.selectAll('.tick line').attr('stroke', 'rgba(148, 163, 184, 0.3)'))
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', 10);

    // Throttle & Brake areas + lines
    const throttleArea = d3
      .area<LapTelemetrySample>()
      .x((d) => xScale(d.tSec))
      .y0(BAND1_BOTTOM)
      .y1((d) => yPedalScale(d.throttle * 100))
      .curve(d3.curveMonotoneX);

    const brakeArea = d3
      .area<LapTelemetrySample>()
      .x((d) => xScale(d.tSec))
      .y0(BAND1_BOTTOM)
      .y1((d) => yPedalScale(d.brake * 100))
      .curve(d3.curveMonotoneX);

    const throttleLine = d3
      .line<LapTelemetrySample>()
      .x((d) => xScale(d.tSec))
      .y((d) => yPedalScale(d.throttle * 100))
      .curve(d3.curveMonotoneX);

    const brakeLine = d3
      .line<LapTelemetrySample>()
      .x((d) => xScale(d.tSec))
      .y((d) => yPedalScale(d.brake * 100))
      .curve(d3.curveMonotoneX);

    svg
      .append('path')
      .datum(samples)
      .attr('fill', `url(#cc-thr-grad-${lapSeries.lap})`)
      .attr('d', throttleArea);

    svg
      .append('path')
      .datum(samples)
      .attr('fill', `url(#cc-brk-grad-${lapSeries.lap})`)
      .attr('d', brakeArea);

    svg
      .append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', '#10b981')
      .attr('stroke-width', 2.2)
      .attr('d', throttleLine);

    svg
      .append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', '#ef4444')
      .attr('stroke-width', 2.2)
      .attr('d', brakeLine);

    // Gear step curve
    const gearLine = d3
      .line<LapTelemetrySample>()
      .x((d) => xScale(d.tSec))
      .y((d) => yGearScale(d.gear))
      .curve(d3.curveStepAfter);

    svg
      .append('path')
      .datum(samples)
      .attr('fill', 'none')
      .attr('stroke', '#38bdf8')
      .attr('stroke-width', 2.4)
      .attr('d', gearLine);

    // Highlight exact shift transition vertices
    const shiftPoints = samples.filter(
      (pt, idx) => idx > 0 && pt.gear !== samples[idx - 1].gear
    );
    svg
      .append('g')
      .selectAll('circle')
      .data(shiftPoints)
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.tSec))
      .attr('cy', (d) => yGearScale(d.gear))
      .attr('r', 3.4)
      .attr('fill', '#e0f2fe')
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 1.4);

    // Interactive hover crosshair & dots
    const crosshair = svg
      .append('line')
      .attr('y1', BAND1_TOP)
      .attr('y2', BAND2_BOTTOM)
      .attr('stroke', 'rgba(241, 245, 249, 0.55)')
      .attr('stroke-width', 1.2)
      .attr('stroke-dasharray', '4 3')
      .style('opacity', 0);

    const thrMarker = svg
      .append('circle')
      .attr('r', 4)
      .attr('fill', '#10b981')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5)
      .style('opacity', 0);

    const brkMarker = svg
      .append('circle')
      .attr('r', 4)
      .attr('fill', '#ef4444')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5)
      .style('opacity', 0);

    const gearMarker = svg
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#38bdf8')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5)
      .style('opacity', 0);

    const bisectTime = d3.bisector<LapTelemetrySample, number>((d) => d.tSec).left;

    svg
      .append('rect')
      .attr('x', MARGIN.left)
      .attr('y', BAND1_TOP)
      .attr('width', CHART_WIDTH - MARGIN.left - MARGIN.right)
      .attr('height', BAND2_BOTTOM - BAND1_TOP)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('pointermove', (event: PointerEvent) => {
        const [mx] = d3.pointer(event);
        const tTarget = xScale.invert(mx);
        const idx = Math.min(
          samples.length - 1,
          Math.max(0, bisectTime(samples, tTarget))
        );
        const prev = samples[Math.max(0, idx - 1)];
        const curr = samples[idx];
        const chosen =
          Math.abs(tTarget - prev.tSec) < Math.abs(curr.tSec - tTarget) ? prev : curr;

        const cx = xScale(chosen.tSec);
        crosshair.attr('x1', cx).attr('x2', cx).style('opacity', 1);
        thrMarker
          .attr('cx', cx)
          .attr('cy', yPedalScale(chosen.throttle * 100))
          .style('opacity', 1);
        brkMarker
          .attr('cx', cx)
          .attr('cy', yPedalScale(chosen.brake * 100))
          .style('opacity', 1);
        gearMarker
          .attr('cx', cx)
          .attr('cy', yGearScale(chosen.gear))
          .style('opacity', 1);

        hoverReadout.innerHTML = `
          <span><strong>t = ${chosen.tSec.toFixed(1)}s</strong></span>
          <span style="color:#34d399">Throttle: <strong>${Math.round(chosen.throttle * 100)}%</strong></span>
          <span style="color:#f87171">Brake: <strong>${Math.round(chosen.brake * 100)}%</strong></span>
          <span style="color:#38bdf8">Gear: <strong>${GEAR_LABELS[chosen.gear]}</strong></span>
          <span>Speed: <strong>${Math.round(chosen.speedKmh)} km/h</strong></span>
        `;
      })
      .on('pointerleave', () => {
        crosshair.style('opacity', 0);
        thrMarker.style('opacity', 0);
        brkMarker.style('opacity', 0);
        gearMarker.style('opacity', 0);
        hoverReadout.textContent =
          'Hover over the chart to inspect exact pedal % and gear at any timestamp.';
      });
  };

  laps.forEach((lapSeries, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cc-lc-tab';
    btn.setAttribute('role', 'tab');
    btn.dataset.lap = String(lapSeries.lap);
    btn.textContent = `Lap ${lapSeries.lap} · ${formatSec(lapSeries.durationSec)}`;
    btn.addEventListener('click', () => {
      selectedLapIdx = idx;
      tabButtons.forEach((b, bIdx) => {
        const active = bIdx === selectedLapIdx;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      drawLap(laps[selectedLapIdx]);
    });
    tabButtons.push(btn);
    tabsRow.appendChild(btn);
  });

  tabButtons[0]?.classList.add('is-active');
  tabButtons[0]?.setAttribute('aria-selected', 'true');
  drawLap(laps[0]);
}
