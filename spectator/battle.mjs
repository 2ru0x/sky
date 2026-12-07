import {simulateBattle, sampleBattle, shotPosition, aimState} from '../engine/battle.mjs';
import {drawEffects, fxWreck} from './effects.mjs';
import {parseNation} from '../sdk/validate.mjs';
import {expandedSpectatorRoster} from './roster.mjs';
import {drawVisual, canvasFit} from './render.mjs';
const $ = id => document.getElementById(id);
const COLORS = ['#8fc1dd', '#e6ad83'];
const FORWARD_YAW = {"+x": 0, "-x": Math.PI, "+y": -Math.PI / 2, "-y": Math.PI / 2};

async function main() {
  const pair = (typeof EMBEDDED !== 'undefined' ? EMBEDDED : await Promise.all(['arken', 'fronsen'].map(async id => parseNation(await (await fetch('../nations/' + id + '/nation.json')).text())))).map(expandedSpectatorRoster);
  let match, T = 0, playing = false, last = performance.now(), cam = {az: -0.55, el: 0.62, zoom: 1}, drag = null;
  const hullOf = u => pair.find(n => n.id === u.team).hulls.find(h => h.id === u.id);
  const teamIdx = id => pair.findIndex(n => n.id === id);
  const mmss = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  function run() {
    $('status').textContent = '시뮬레이션 중…';
    const t0 = performance.now();
    match = simulateBattle(pair, {seed: Number($('seed').value) >>> 0, swap: $('swap').checked, arcadeMotion:new URLSearchParams(location.search).get('motion')!=='legacy'});
    $('status').textContent = `${match.shots.length.toLocaleString()}발 · ${Math.round(performance.now() - t0)} ms`;
    $('time').max = match.frames.at(-1).t; T = 0;
    $('follow').replaceChildren(new Option('전장 전체', 'fit'), ...match.units.map(u => new Option(u.name + ' 추적', String(u.index))));
    const v = match.verdict, w = v.winner ? pair.find(n => n.id === v.winner).name : '무승부';
    $('verdict').textContent = `${w} · ${v.reason} · ${mmss(v.t)}`;
    $('stats').innerHTML = '<tr><th></th>' + match.stats.map(s => `<th style="color:${COLORS[teamIdx(s.id)]}">${pair.find(n => n.id === s.id).name}</th>`).join('') + '</tr>' +
      [['발사', 'roundsFired'], ['명중', 'hits'], ['명중률', 'accuracy'], ['준 피해', 'damageDealt'], ['받은 피해', 'damageTaken'], ['손실', 'losses'], ['파손 무장', 'weaponsDisabled'], ['충돌', 'collisions']].map(([l, k]) => `<tr><td>${l}</td>${match.stats.map(s => `<td>${k === 'accuracy' ? Math.round(s[k] * 100) + '%' : s[k].toLocaleString()}</td>`).join('')}</tr>`).join('');
    $('log').textContent = match.events.filter(e => e.type !== 'engage' && !e.type.startsWith('contact')).map(e => `${mmss(e.t)}  ${e.hull ? match.units.find(u => u.id === e.hull && u.team === e.team).name : '심판'} · ${e.type}${e.weapon ? ' · ' + e.weapon : ''}${e.by ? ' ← ' + e.by : ''}${e.winner !== undefined ? ' · 승자 ' + (e.winner ?? '없음') : ''}`).join('\n');
  }

  function project(p, k, cx, cy) {
    const c = Math.cos(cam.az), s = Math.sin(cam.az), sp = Math.sin(cam.el), cp = Math.cos(cam.el);
    const X = p[0] * c - p[1] * s, Y = p[0] * s + p[1] * c;
    return [cx + X * k, cy + (Y * sp - p[2] * cp) * k, Y * cp + p[2] * sp];
  }
  function draw() {
    const [ctx, w, h] = canvasFit($('view')), f = sampleBattle(match, T);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4c6a7c'); g.addColorStop(0.55, '#8fa3a8'); g.addColorStop(1, '#2e3f46');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // camera framing
    const sel = $('follow').value, alive = f.hulls.filter(x => x.alive);
    let centre, span;
    if (sel === 'fit' || !f.hulls[Number(sel)]) {
      const pts = (alive.length ? alive : f.hulls).map(x => x.p);
      const mn = [0, 1, 2].map(i => Math.min(...pts.map(p => p[i]))), mx = [0, 1, 2].map(i => Math.max(...pts.map(p => p[i])));
      centre = mn.map((x, i) => (x + mx[i]) / 2); span = Math.max(2500, Math.hypot(mx[0] - mn[0], mx[1] - mn[1]) * 1.15);
    } else { centre = f.hulls[Number(sel)].p; span = 2200; }
    const k = Math.min(w, h * 1.6) / span * cam.zoom;
    const rel = p => [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
    const cx = w / 2, cy = h / 2;
    // ground reference grid (z = 0) for spatial reading
    ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1;
    const step = span > 8000 ? 2000 : 1000, gx = Math.floor(centre[0] / step) * step, gy = Math.floor(centre[1] / step) * step;
    for (let i = -8; i <= 8; i++) for (const axis of [0, 1]) {
      const a = axis ? [gx - 8 * step, gy + i * step, 0] : [gx + i * step, gy - 8 * step, 0], b = axis ? [gx + 8 * step, gy + i * step, 0] : [gx + i * step, gy + 8 * step, 0];
      const pa = project(rel(a), k, cx, cy), pb = project(rel(b), k, cx, cy); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    }
    // hulls (depth-sorted), drop-lines to the ground, names and integrity
    const order = f.hulls.map((x0, i) => { const x = fxWreck(match, i, T, x0); return {x, u: match.units[i], q: project(rel(x.p), k, cx, cy)}; }).sort((a, b) => a.q[2] - b.q[2]);
    for (const {x, u, q} of order) {
      const gp = project(rel([x.p[0], x.p[1], 0]), k, cx, cy);
      ctx.strokeStyle = '#00000030'; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(gp[0], gp[1]); ctx.stroke();
      ctx.fillStyle = '#00000038'; ctx.beginPath(); ctx.ellipse(gp[0], gp[1], Math.max(3, u.hit.semi[0] * k), Math.max(2, u.hit.semi[1] * k * Math.sin(cam.el)), 0, 0, 7); ctx.fill();
      const hull = hullOf(u);
      // fog of war: an enemy hull that the *other* side currently has no contact on is drawn as a ghost
      const spotted = f.contacts ? f.contacts[1 - teamIdx(u.team)]?.includes(u.index) ?? true : true;
      ctx.globalAlpha = !x.alive ? (x.p[2] > 1 ? 0.75 : 0.25) : spotted ? 1 : 0.45;   // sinking wrecks stay visible until they reach the ground
      const px = Math.max(u.role === 'flagship' ? 0.9 : 0.35, (hull.scale ?? 1) * k);   // keep tiny escorts visible when zoomed out
      drawVisual(ctx, hull.visual, aimState(u, x), q[0], q[1], px, cam.az + x.psi + (FORWARD_YAW[hull.forward ?? '+x'] ?? 0), cam.el, {weather: 0, veil: 0.06});
      ctx.globalAlpha = 1;
      const col = COLORS[teamIdx(u.team)];
      ctx.fillStyle = col; ctx.font = '12px system-ui'; ctx.fillText(u.name + (x.alive ? (spotted ? '' : ' · 미탐지') : ' · 격추'), q[0] + 10, q[1] - 14);
      ctx.fillStyle = '#00000060'; ctx.fillRect(q[0] + 10, q[1] - 10, 60, 4); ctx.fillStyle = col; ctx.fillRect(q[0] + 10, q[1] - 10, 60 * x.hp / u.hpMax, 4);
    }
    // cloud layer reference: band at its base altitude across the view
    if (match.clouds) { const ca = project(rel([centre[0] - span, centre[1], match.clouds.base]), k, cx, cy), cb = project(rel([centre[0] + span, centre[1], match.clouds.base]), k, cx, cy), cc = project(rel([centre[0] + span, centre[1], match.clouds.top]), k, cx, cy), cd = project(rel([centre[0] - span, centre[1], match.clouds.top]), k, cx, cy);
      ctx.fillStyle = `rgba(235,238,240,${0.05 + 0.12 * (f.cover ?? 0.5)})`; ctx.beginPath(); ctx.moveTo(ca[0], ca[1]); ctx.lineTo(cb[0], cb[1]); ctx.lineTo(cc[0], cc[1]); ctx.lineTo(cd[0], cd[1]); ctx.closePath(); ctx.fill(); }
    // tracers + impacts reconstructed from the shot table
    for (const s of match.shots) {
      if (s.t > T || T > s.end + 0.5) continue;
      const u = match.units[s.u], heavy = u.weapons[s.w].class === 'battery';
      if (T <= s.end) {
        const p1 = shotPosition(s, T), p0 = shotPosition(s, Math.max(s.t, T - (heavy ? 0.5 : 0.15)));
        if (!p1 || !p0) continue;
        const a = project(rel(p0), k, cx, cy), b = project(rel(p1), k, cx, cy);
        ctx.strokeStyle = heavy ? '#ffe2a8' : '#fff3c4cc'; ctx.lineWidth = heavy ? 2.2 : 1.2;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    ctx.lineWidth = 1;
    // smoke, fire, muzzle flash, impact bursts, blasts and destruction (presentation only, derived from the replay)
    if ($('fx')?.checked !== false) drawEffects(ctx, match, T, {project: p => project(rel(p), k, cx, cy), k});
    $('clock').textContent = mmss(T) + ' / ' + mmss(match.frames.at(-1).t);
    $('fleet').innerHTML = `<small>구름층 ${match.clouds.base}–${match.clouds.top} m · 운량 ${Math.round((f.cover ?? 0) * 100)}%</small>` + f.hulls.map((x, i) => { const u = match.units[i]; return `<div style="color:${COLORS[teamIdx(u.team)]}">${u.name} <small>${u.role} · ${u.doctrine} · ${x.alive ? x.mode : '격추'} · 추진 ${Math.round((x.prop ?? 1) * 100)}% · 함교 ${Math.round((x.bridge ?? 1) * 100)}%</small><div class="bar"><i style="width:${100 * x.hp / u.hpMax}%;background:${COLORS[teamIdx(u.team)]}"></i></div><small>${u.weapons.map((wp, j) => `${wp.id} ${x.w[j][3] ? '파손' : x.w[j][2]}`).join(' · ')}</small></div>`; }).join('');
  }
  function loop(now) {
    const dt = (now - last) / 1000; last = now;
    if (playing) { T = Math.min(Number($('time').max), T + dt * Number($('rate').value)); $('time').value = T; if (T >= Number($('time').max)) { playing = false; $('play').textContent = '재생'; } }
    draw(); requestAnimationFrame(loop);
  }
  $('play').onclick = () => { playing = !playing; $('play').textContent = playing ? '정지' : '재생'; };
  $('time').oninput = e => { T = Number(e.target.value); };
  $('rerun').onclick = () => { run(); };
  const view = $('view');
  view.onpointerdown = e => { drag = [e.clientX, e.clientY, cam.az, cam.el]; view.setPointerCapture(e.pointerId); };
  view.onpointermove = e => { if (!drag) return; cam.az = drag[2] + (e.clientX - drag[0]) * 0.006; cam.el = Math.max(0.1, Math.min(1.45, drag[3] + (e.clientY - drag[1]) * 0.004)); };
  view.onpointerup = () => { drag = null; };
  view.onwheel = e => { e.preventDefault(); cam.zoom = Math.max(0.2, Math.min(40, cam.zoom * Math.exp(-e.deltaY * 0.0015))); };
  run(); requestAnimationFrame(loop);
  window.__battleReady = true;
}
main().catch(e => { document.getElementById('status').textContent = '오류: ' + e.message; throw e; });
