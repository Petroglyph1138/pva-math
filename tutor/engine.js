/* PVA Algebra 1 step-by-step tutor: shared engine (MAX, 2026-12-02).
   Each unit page loads engine.css and this file, defines its skills, then calls startTutor({...}).
   Scholars sign in with IXL number + two initials only. No names, no other data.
   Mastery (Colin): 3 levels per skill; a level is mastered when every bar is full and STREAK_NEED in a row with no help. */
"use strict";
const STREAK_NEED = 3, BAR_MAX = 3, LEVELS = 3;
let CFG = null, SKILLS = [];

// ---------- helpers ----------
const $ = (s, el) => (el || document).querySelector(s);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = (x) => { const r = Math.round(x * 10000) / 10000; return String(r).replace("-", "−"); };   // up to 4 decimals (rates like 0.015)
const money = (x) => "$" + (Number.isInteger(x) ? x.toString() : x.toFixed(2));
const SUP = {"0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹"};
const sup = (k) => String(k).split("").map(c => SUP[c]).join("");
const nth = (n) => n + "ᵗʰ";
const esc = (s) => String(s).replace(/[&<>]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
function store(k, v){ try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
function numIn(s){ if (s == null) return NaN; s = String(s).trim().replace(/[$,%\s]/g, "").replace(/^\+/, "").replace("−", "-"); if (!/^-?\d*\.?\d+$/.test(s)) return NaN; return parseFloat(s); }
const near = (a, b) => Math.abs(a - b) < 1e-6;

// tiny expression reader for answers like "7n - 3", "0.50n+15", "15 + 0.5·n", "3(n) + 2"
function evalExpr(src, nval){
  let s = String(src).toLowerCase().replace(/\s+/g, "");
  if (s.includes("=")) s = s.slice(s.lastIndexOf("=") + 1);
  s = s.replace(/[·×*]/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\$/g, "");
  s = s.replace(/[a-z]/g, "n");
  const t = []; let i = 0;
  while (i < s.length) { const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({k:"num", v:parseFloat(s.slice(i, j))}); i = j; continue; }
    if (c === "n") { t.push({k:"n"}); i++; continue; }
    if ("+-*/()^".includes(c)) { t.push({k:c}); i++; continue; }
    if (SUP_INV[c] !== undefined) { t.push({k:"^"}); t.push({k:"num", v:SUP_INV[c]}); i++; continue; }
    return NaN; }
  // implicit multiplication: number n, number (, ) n, ) (, n (
  const u = []; for (let k = 0; k < t.length; k++) { const a = t[k - 1], b = t[k];
    if (a && (a.k === "num" || a.k === "n" || a.k === ")") && (b.k === "n" || b.k === "(" || (b.k === "num" && a.k !== "num"))) u.push({k:"*"});
    u.push(b); }
  let p = 0; const peek = () => u[p], eat = () => u[p++];
  function expr(){ let v = term(); while (peek() && (peek().k === "+" || peek().k === "-")) { const o = eat().k; const w = term(); v = o === "+" ? v + w : v - w; } return v; }
  function term(){ let v = pow(); while (peek() && (peek().k === "*" || peek().k === "/")) { const o = eat().k; const w = pow(); v = o === "*" ? v * w : v / w; } return v; }
  function pow(){ let v = unary(); if (peek() && peek().k === "^") { eat(); v = Math.pow(v, unary()); } return v; }
  function unary(){ if (peek() && peek().k === "-") { eat(); return -unary(); } if (peek() && peek().k === "+") { eat(); return unary(); } return atom(); }
  function atom(){ const x = eat(); if (!x) throw 0; if (x.k === "num") return x.v; if (x.k === "n") return nval; if (x.k === "(") { const v = expr(); if (!peek() || eat().k !== ")") throw 0; return v; } throw 0; }
  try { const v = expr(); if (p !== u.length) return NaN; return v; } catch (e) { return NaN; }
}
const SUP_INV = {"²":2,"³":3,"⁴":4};
// is the scholar's expression the same as f(n) = m·n + b?  (checks several n, needs a variable)
function sameLinear(src, m, b){ if (!/[a-z]/i.test(String(src).replace(/^.*=/, ""))) return false; return [0, 1, 2, 5, 10].every(n => near(evalExpr(src, n), m * n + b)); }
function linText(m, b, v){ v = v || "n"; const mm = m === 1 ? "" : fmt(m); if (b === 0) return mm + v; return mm + v + (b > 0 ? " + " : " − ") + fmt(Math.abs(b)); }

// 2nd guiding question (Colin, 2026-11-28): a smaller question, asked after the hint and before the answer is shown
function guide2(st){
  if (st.g2) return st.g2;
  const t = String(st.p).replace(/<[^>]+>/g, "");
  let m;
  const N = (x) => parseFloat(String(x).replace("−", "-"));
  if ((m = t.match(/\(([−-]?[\d.]+)\s*[−-]\s*([−-]?[\d.]+)\)/))) { const a = N(m[1].replace("−", "-")), b = N(m[2].replace("−", "-")); return `Start at ${fmt(b)} and count up to ${fmt(a)}. How many steps is that? (${fmt(b)} + ? = ${fmt(a)})`; }
  if ((m = t.match(/([\d.]+)([²³⁴])\s*=\s*\?/))) { const c = N(m[1]), k = SUP_INV[m[2]];
    return k === 2 ? `${c}² means ${c} · ${c}. What is ${c} · ${c}?` : `First find ${c} · ${c} = ${c * c}. Then multiply that by ${c}${k > 3 ? " again, " + (k - 2) + " more times" : ""}. What do you get?`; }
  if ((m = t.match(/([\d.]+)\s*·\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]), big = Math.max(a, b), sm = Math.min(a, b);
    if (big >= 10 && Number.isInteger(big)) { const tens = Math.floor(big / 10) * 10, ones = big - tens; if (!ones && sm > 12 && Number.isInteger(sm) && sm % 10) { const t2 = Math.floor(sm / 10) * 10, o2 = sm - t2; return `Break ${sm} into ${t2} and ${o2}. ${big} · ${t2} = ${big * t2} and ${big} · ${o2} = ${big * o2}. Now add those two: ${big * t2} + ${big * o2} = ?`; }
      return ones ? `Break ${big} into ${tens} and ${ones}. ${tens} · ${sm} = ${tens * sm} and ${ones} · ${sm} = ${ones * sm}. Now add those two: ${tens * sm} + ${ones * sm} = ?` : `${tens} is ${tens / 10} ${tens === 10 ? "ten" : "tens"}. ${tens / 10} ${tens === 10 ? "ten" : "tens"} · ${sm} = how many tens? What number is that many tens?`; }
    return `Count by ${b}, ${a} times: ${b}, ${2 * b}, ${a > 2 ? 3 * b + ", … " : ""}What is number ${a} in the count?`; }
  if ((m = t.match(/([\d.]+)\s*\+\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]);
    if (b >= 10 && Number.isInteger(b)) { const tens = Math.floor(b / 10) * 10, ones = b - tens; return `Add the tens first: ${a} + ${tens} = ${a + tens}. Now add the ones: ${a + tens} + ${ones} = ?`; }
    return `Start at ${a} and count up ${b} more. Where do you land?`; }
  if ((m = t.match(/([\d.]+)\s*[−-]\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]); return `What number plus ${b} makes ${a}? Count up from ${b} to ${a}.`; }
  if ((m = t.match(/([\d.]+)\s*÷\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]); return `${b} times what number makes ${a}? (${b} · ? = ${a})`; }
  return "Read the step again slowly. Which numbers from the problem does it use? Try once more.";
}

// Colin's Dorito method, drawn like the math cards in the PVA videos (same layout, colors and order of events as
// pva-science/lib/pva-dorito.js): one operation per line, centered, and a colored V under the part being worked
// that points down to its result. The V lines and the circle around the final answer look drawn by hand (Colin, 2026-12-26). dorito([line, line, ...]) returns a holder; mountDoritos(el) draws it. The steps
// the scholar has already done are shown at once, and only the newest one moves, right after they answer it.
function dorito(lines){ return `<div class="dorito" data-lines="${esc(JSON.stringify(lines.map(String))).replace(/"/g, "&quot;")}"></div>`; }
const DOR = {color:["#C2540A", "#0D7C8A", "#7A3EA8", "#1C6FB8"], ink:"#14213D", font:'"Segoe UI",Inter,Roboto,Arial,sans-serif', size:24, lh:50, top:28, speed:1.5,
  lit:[0, .45], v:[.5, 1.25], next:[1.3, 1.8], dim:[1.5, 2.1], line:[2.0, 2.6], end:2.6};   // seconds, as in the videos; the tutor plays them a little faster
const DOR_WAIT = Math.round(DOR.end / DOR.speed * 1000) + 100;
const calmMotion = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function mountDoritos(root){ let moving = false; root.querySelectorAll(".dorito[data-lines]").forEach(el => { if (drawDorito(el)) moving = true; }); return moving; }
function drawDorito(el){
  const g2 = document.createElement("canvas").getContext("2d"); g2.font = `600 ${DOR.size}px ${DOR.font}`;
  const wide = (t) => g2.measureText(t).width, sp = wide("0 0") - 2 * wide("0");
  const all = JSON.parse(el.dataset.lines); el.said = all;   // an exponent is its own piece, so the V can sit under the parentheses alone
  const L = all.map(l => { const k = []; l.trim().split(/\s+/).forEach((t, j) => { const m = t.match(/^(.+?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/); (m ? [m[1], m[2]] : [t]).forEach((q, z) => k.push({t:q, w:wide(q), gap:z || !j ? 0 : sp})); }); k.tot = k.reduce((a, o) => a + o.w + o.gap, 0); return k; }), n = L.length - 1;
  el.removeAttribute("data-lines");
  const jit = (k) => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const W = Math.max(200, Math.ceil(Math.max(...L.map(l => l.tot)) + 28), Math.ceil(L[n].tot + 48)), fin = n > 0 && L[n].length === 1 ? 10 : 0, H = DOR.top + DOR.lh * n + 20 + fin;   // room for the circle
  L.forEach((l, i) => { let x = (W - l.tot) / 2; l.forEach(o => { o.x = x + o.gap; x = o.x + o.w; }); l.y = DOR.top + DOR.lh * i + (i === n ? fin : 0); });
  for (let i = 0; i < n; i++) { const A = L[i], B = L[i + 1]; let p = 0, q = 0;   // the part being worked = what differs from the next line
    while (p < A.length - 1 && p < B.length - 1 && A[p].t === B[p].t) p++;
    while (q < A.length - p - 1 && q < B.length - p - 1 && A[A.length - 1 - q].t === B[B.length - 1 - q].t) q++;
    A.a = p; A.b = A.length - 1 - q; B.ra = p; B.rb = B.length - 1 - q; }
  const ramp = (t, r) => 1 - Math.pow(1 - Math.max(0, Math.min(1, (t - r[0]) / (r[1] - r[0]))), 3);
  const rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const A = rgb(a), B = rgb(b); return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * p)).join(",") + ")"; };
  const words = all.join(", then "), done = n > 0 && L[n].length === 1;   // underline only a finished answer
  const paint = (t) => { let g = ""; const at = (i) => i < n - 1 ? DOR.end : t;   // only the newest step moves
    L.forEach((l, i) => { const shown = i === 0 ? 1 : ramp(at(i - 1), DOR.next); if (shown <= 0) return;
      const me = i < n ? at(i) : 0, lit = i < n ? ramp(me, DOR.lit) : 0, dim = i < n ? ramp(me, DOR.dim) : 0;
      l.forEach((o, j) => { const inW = i < n && j >= l.a && j <= l.b; let col = DOR.ink;
        if (i > 0 && j >= l.ra && j <= l.rb) col = mix(DOR.color[(i - 1) % 4], DOR.ink, lit);
        if (inW && lit > 0) col = mix(DOR.ink, DOR.color[i % 4], lit);
        g += `<text x="${o.x.toFixed(1)}" y="${(l.y + (1 - shown) * 10).toFixed(1)}" font-size="${DOR.size}" font-weight="600" fill="${col}" opacity="${(shown * (inW ? 1 : 1 - .3 * dim)).toFixed(2)}">${esc(o.t)}</text>`; });
      if (i < n) { const d = ramp(me, DOR.v); if (d > 0) { const B = L[i + 1], x0 = l[l.a].x - 2, x1 = l[l.b].x + l[l.b].w + 2, tx = (B[B.ra].x + B[B.rb].x + B[B.rb].w) / 2, y0 = l.y + 8, y1 = B.y - (done && i === n - 1 ? 34 : 22), j = (k) => jit(i * 7 + k);
        // drawn by hand: each side of the V bows and wobbles a little, and the two sides do not quite meet
        const arm = (xa, k) => `<path class="v" d="M${(xa + j(k)).toFixed(1)} ${(y0 + j(k + 1)).toFixed(1)}C${(xa + (tx - xa) * .3 + 3 * j(k + 2)).toFixed(1)} ${(y0 + (y1 - y0) * .38 + 3 * j(k + 3)).toFixed(1)} ${(xa + (tx - xa) * .7 + 3 * j(k + 4)).toFixed(1)} ${(y0 + (y1 - y0) * .6 + 3 * j(k + 5)).toFixed(1)} ${(tx + 1.5 * j(k + 6)).toFixed(1)} ${(y1 + 1.5 * j(k)).toFixed(1)}" pathLength="1" stroke-dasharray="${d.toFixed(3)} 1" fill="none" stroke="${DOR.color[i % 4]}" stroke-width="3" stroke-linecap="round"/>`;
        g += arm(x0, 0) + arm(x1, 10); } }
      else if (done) { const u = ramp(t, DOR.line); if (u > 0) { const rx = l.tot / 2 + 15, ry = 18, cy = l.y - 8; let d = "";   // a hand-drawn circle around the answer: it starts wide, overlaps itself and ends a little inside
        for (let k = 0; k <= 40; k++) { const a = -2 + k / 40 * 6.9, rr = 1.05 - .09 * k / 40 + .012 * jit(k + 50); d += (k ? "L" : "M") + (W / 2 + rx * rr * Math.cos(a)).toFixed(1) + " " + (cy + ry * rr * Math.sin(a) + .8 * jit(k + 90)).toFixed(1); }
        g += `<path class="o" d="${d}" pathLength="1" stroke-dasharray="${u.toFixed(3)} 1" fill="none" stroke="${DOR.color[(n - 1) % 4]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`; } } });
    pic.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" font-family='${DOR.font}' aria-label="${esc(words)}">${g}</svg>`; };
  el.innerHTML = `<div class="dpic"></div>`; const pic = el.firstChild;
  if (n < 1 || calmMotion()) { paint(DOR.end); return false; }
  let raf = 0;
  const play = () => { cancelAnimationFrame(raf); let t0 = 0; paint(0);
    const tick = (now) => { if (!el.isConnected) return; if (!t0) t0 = now; const t = (now - t0) / 1000 * DOR.speed; paint(Math.min(t, DOR.end)); if (t < DOR.end) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); };
  el.insertAdjacentHTML("beforeend", `<button type="button" class="dagain">Show it again</button>`); el.lastChild.onclick = play;
  play(); return true; }

function boxes(...b){ return `<div class="boxes">${b.map(([k, v]) => `<div><b>${k}</b><small>${esc(v)}</small></div>`).join("")}</div>`; }

function wrapEval(text, v, val, ans, steps, diag){
  return {html:`<div class="qtext">Evaluate when <b>${v} = ${val}</b>.</div><div class="expr">${text}</div>`, inputs:[{type:"num"}], check:x => near(x[0], ans), answer:fmt(ans), diag:x => diag(x[0]), steps};
}


// ---------- extra answer types (added for Unit 6) ----------
// main inputs: {type:"num"|"expr"|"choice"(choices)|"pair" (typed (x, y))|"point" (click a grid; range, pts = points already shown)}
function pairIn(s){ const m = String(s || "").replace(/−/g, "-").match(/^\s*\(?\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*\)?\s*$/); return m ? [parseFloat(m[1]), parseFloat(m[2])] : null; }
function inputHtml(inp, i, n){
  if (inp.type === "choice") return `<div class="choices" id="in${i}">${inp.choices.map(c => `<button type="button" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  if (inp.type === "point") return `<div class="cgrid" id="in${i}">${gridSvg(inp.range || 6, inp.pts || [])}</div>`;
  if (inp.type === "pair") return `<input class="ans" id="in${i}" autocomplete="off" placeholder="(x, y)">`;
  return `<input class="ans ${inp.w || ""}" id="in${i}" autocomplete="off" ${inp.type === "num" ? 'inputmode="decimal"' : ""} placeholder="${inp.ph || (n > 1 ? (i ? "second" : "first") : "")}">`; }
function wireInputs(prob){
  prob.inputs.forEach((inp, i) => { const el = $("#in" + i);
    if (inp.type === "choice") el.querySelectorAll("button").forEach(b => b.onclick = () => { el.querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b)); el.dataset.v = b.dataset.c; });
    if (inp.type === "point") { const R = inp.range || 6;
      el.addEventListener("click", e => { if (el.dataset.locked) return; const r = el.querySelector("svg").getBoundingClientRect(), G = gridGeom(R);
        const x = Math.round(((e.clientX - r.left) / r.width * G.W - G.o) / G.u), y = Math.round((G.o - (e.clientY - r.top) / r.height * G.W) / G.u);
        if (Math.abs(x) > R || Math.abs(y) > R) return; el.dataset.x = x; el.dataset.y = y; el.innerHTML = gridSvg(R, (inp.pts || []).concat([{x, y, mine:true}])); }); } }); }
const gridGeom = (R) => { const u = 26, W = u * (2 * R + 2); return {u, W, o:W / 2}; };
// a coordinate grid; pts: [{x, y, label, mine, color}]
function gridSvg(R, pts, opts){ const {u, W, o} = gridGeom(R); let g = "";
  for (let k = -R; k <= R; k++) { const c = o + k * u; g += `<line x1="${c}" y1="${o - R * u}" x2="${c}" y2="${o + R * u}" stroke="#E6DFE2"/><line x1="${o - R * u}" y1="${c}" x2="${o + R * u}" y2="${c}" stroke="#E6DFE2"/>`;
    if (k) g += `<text x="${c}" y="${o + 15}" font-size="10" text-anchor="middle" fill="#6B5F64">${fmt(k)}</text><text x="${o - 5}" y="${o - k * u + 3.5}" font-size="10" text-anchor="end" fill="#6B5F64">${fmt(k)}</text>`; }
  g += `<line x1="${o - R * u - 8}" y1="${o}" x2="${o + R * u + 8}" y2="${o}" stroke="#1F1A1C" stroke-width="1.8"/><line x1="${o}" y1="${o - R * u - 8}" x2="${o}" y2="${o + R * u + 8}" stroke="#1F1A1C" stroke-width="1.8"/>`;
  g += `<text x="${o + R * u + 10}" y="${o + 4}" font-size="13" font-weight="700" fill="#1F1A1C">x</text><text x="${o + 5}" y="${o - R * u - 8}" font-size="13" font-weight="700" fill="#1F1A1C">y</text>`;
  ((opts && opts.arrows) || []).forEach(a => { g += `<line x1="${o + a[0] * u}" y1="${o - a[1] * u}" x2="${o + a[2] * u}" y2="${o - a[3] * u}" stroke="#C2540E" stroke-width="2.5" stroke-dasharray="5 4"/>`; });
  pts.forEach(p => { const cx = o + p.x * u, cy = o - p.y * u, col = p.color || (p.mine ? "#9C1C47" : "#1C7ED6");
    g += `<circle cx="${cx}" cy="${cy}" r="6" fill="${col}" stroke="#fff" stroke-width="2"/>`; if (p.label) g += `<text x="${cx + 9}" y="${cy - 8}" font-size="14" font-weight="700" fill="${col}">${esc(p.label)}</text>`; });
  return `<svg viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" role="img" aria-label="coordinate grid">${g}</svg>`; }

// ---------- state, records ----------
let user = store("alg1tutor_user");   // one sign-in for every unit
const KEYS = () => CFG.progPrefix + user.ixl + "_" + user.ini;
let prog = {};   // {skillId: {level, lv:{1:{bars, streak, mastered, done}, 2:{…}, 3:{…}}}}
const blank = (s) => ({bars:s.subs.map(() => 0), streak:0, mastered:false, done:0});
function loadProg(){ prog = store(KEYS()) || {};
  SKILLS.forEach(s => { let p = prog[s.id];
    if (p && !p.lv) { const old = {bars:p.bars || s.subs.map(() => 0), streak:p.streak || 0, mastered:!!p.mastered, done:p.done || 0};   // before levels (2026-12-02): old progress becomes Level 1
      p = {level:old.mastered ? 2 : 1, lv:{1:old}}; }
    if (!p) p = {level:1, lv:{}};
    for (let L = 1; L <= LEVELS; L++) if (!p.lv[L]) p.lv[L] = blank(s);
    prog[s.id] = p; }); }
function saveProg(){ store(KEYS(), prog); }
const unlocked = (p, L) => L === 1 || p.lv[L - 1].mastered;
const allDone = (p) => p.lv[LEVELS].mastered;
function queue(){ return store(CFG.queueKey) || []; }
function send(evt){
  const q = queue(); q.push(evt); store(CFG.queueKey, q.slice(-500)); flush();
}
async function flush(){
  if (!CFG.sheetUrl) return setSync("Records are saved on this laptop only (no class sheet set up yet).");
  const q = queue(); if (!q.length) return setSync("All work is saved to the class sheet.");
  try { await fetch(CFG.sheetUrl, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({key:CFG.sheetKey, app:CFG.appId, events:q})});
    store(CFG.queueKey, []); setSync("All work is saved to the class sheet."); }
  catch (e) { setSync(`Offline: ${q.length} result${q.length > 1 ? "s" : ""} will send when you're back online.`); }
}
window.addEventListener("online", flush);
function setSync(t){ const el = $("#sync"); if (el) el.textContent = t; }

// ---------- screens ----------
let app = null;
function showWho(){ $("#who").innerHTML = user ? `Signed in: <b>${esc(user.ixl)} · ${esc(user.ini)}</b> &nbsp;<button class="btn ghost small" id="out">Not you?</button>` : ""; const o = $("#out"); if (o) o.onclick = () => { user = null; store("alg1tutor_user", null); signIn(); }; }

function signIn(){
  showWho();
  app.innerHTML = `<div class="panel signin"><h2>Sign in</h2>
   <label for="ixl">Your IXL number</label><input class="ans" id="ixl" autocomplete="off" maxlength="12" style="text-transform:uppercase">
   <label for="ini">Your two initials</label><input class="ans" id="ini" autocomplete="off" maxlength="2" style="width:100px;text-transform:lowercase">
   <div class="row" style="margin-top:16px"><button class="btn" id="go">Start</button></div>
   <div class="fb" id="err"></div>
   <div class="note">Use only your IXL number and your two initials. Do not type your name.</div></div>`;
  const go = () => { const ixl = $("#ixl").value.replace(/\s+/g, "").toUpperCase(), ini = $("#ini").value.trim().toLowerCase();
    if (!/^[A-Z0-9]{1,12}$/.test(ixl) || !/^[a-z]{2}$/.test(ini)) { const e = $("#err"); e.textContent = "Type your IXL number (letters and numbers only, like 7A) and exactly two initials."; e.className = "fb no"; return; }
    user = {ixl, ini}; store("alg1tutor_user", user); loadProg(); menu(); };
  $("#go").onclick = go; $("#ini").addEventListener("keydown", e => { if (e.key === "Enter") go(); }); $("#ixl").focus();
}

function barsHtml(s, L){ const P = prog[s.id], p = P.lv[L || P.level];
  return `<div class="bars">${s.subs.map((name, i) => `<div class="bar"><span>${name}</span><span class="segs">${[0, 1, 2].map(k => `<i class="${p.bars[i] > k ? "on" : ""}"></i>`).join("")}</span></div>`).join("")}
   <div class="streak">In a row, no help: ${[0, 1, 2].map(k => `<i class="${Math.min(p.streak, 3) > k ? "on" : ""}"></i>`).join("")}</div></div>`; }
function levelTag(s){ const P = prog[s.id];
  return `<span class="lvl">${[1, 2, 3].map(L => `<i class="${P.lv[L].mastered ? "on" : ""}" title="Level ${L}${P.lv[L].mastered ? " mastered" : ""}"></i>`).join("")} Level ${P.level}</span>`; }

function menu(){
  showWho(); let html = `<div class="panel"><h2>Pick a skill</h2><div class="note" style="margin-top:0">Each skill has 3 levels, and each level is a little harder. A level is mastered when every bar is full and you get ${STREAK_NEED} in a row with no help; then the next level opens. If you miss one, the tutor walks you through it with questions.</div>`;
  let last = "";
  SKILLS.forEach(s => { if (s.lesson !== last) { if (last) html += `</div>`; html += `<div class="lesson">${s.lesson}</div><div class="grid">`; last = s.lesson; }
    html += `<button class="skill" data-id="${s.id}"><span class="t">${s.title} ${allDone(prog[s.id]) ? '<span class="badge">Mastered</span>' : ""}</span><span class="d">${s.desc}</span>${levelTag(s)}${barsHtml(s)}</button>`; });
  html += `</div><div class="sync" id="sync"></div></div>`;
  app.innerHTML = html; app.querySelectorAll(".skill").forEach(b => b.onclick = () => practice(SKILLS.find(s => s.id === b.dataset.id)));
  flush();
}

let cur = null;   // {skill, level, prob, walked, missed:Set}
function practice(skill, level){
  const P = prog[skill.id]; const L = level || P.level;
  const prob = skill.make(L); cur = {skill, level:L, prob, walked:false, missed:new Set(), step:0, t0:Date.now()};
  const p = P.lv[L];
  app.innerHTML = `<div class="practice">
   <div class="panel">
    <div class="row" style="justify-content:space-between"><div class="lesson" style="margin:0">${skill.lesson} · ${skill.title} · Level ${L}</div><button class="btn ghost small" id="back">All skills</button></div>
    <div id="q">${prob.html}</div>
    <div class="row" id="inrow">${prob.inputs.map((inp, i) => inputHtml(inp, i, prob.inputs.length)).join("")}
     <button class="btn" id="check">Check</button><button class="btn ghost" id="help">Walk me through it</button></div>
    <div class="fb" id="fb"></div>
    <div class="walk" id="walk"><h3>Let's work through it together</h3><div id="steps"></div></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="next" style="display:none">Next problem</button></div>
   </div>
   <div class="panel side"><h2>${skill.title}</h2>
    <div class="levels" id="levels">${[1, 2, 3].map(k => `<button data-l="${k}" class="${k === L ? "cur" : ""}" ${unlocked(P, k) ? "" : "disabled"}>Level ${k}${P.lv[k].mastered ? " ✓" : unlocked(P, k) ? "" : " 🔒"}</button>`).join("")}</div>
    <div id="bars">${barsHtml(skill, L)}</div>
    <div class="mastered" id="mast"></div>
    <div class="help">${CFG.help || "Type numbers only (no units). For expressions, use n, like 3n + 5. Use · or * for times."}</div>
    <div class="sync" id="sync"></div></div></div>`;
  $("#back").onclick = menu; $("#check").onclick = check; $("#help").onclick = () => startWalk(null);
  $("#next").onclick = () => practice(skill);
  app.querySelectorAll("#levels button").forEach(b => b.onclick = () => { const k = +b.dataset.l; if (!unlocked(P, k)) return; P.level = k; saveProg(); practice(skill, k); });
  app.querySelectorAll("#inrow input").forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter") check(); }));
  wireInputs(prob);
  $("#in0").focus(); showMast(); flush();
}
function showMast(){ const P = prog[cur.skill.id], p = P.lv[cur.level], el = $("#mast");
  if (!p.mastered) { el.style.display = "none"; return; }
  el.textContent = cur.level < LEVELS ? `Level ${cur.level} mastered! Level ${cur.level + 1} is open.` : (allDone(P) ? "All 3 levels mastered! Keep practicing or pick another skill." : "");
  el.style.display = "block"; }

function readInputs(){ return cur.prob.inputs.map((inp, i) => { const el = $("#in" + i);
  if (inp.type === "choice") return el.dataset.v == null ? "" : el.dataset.v;
  if (inp.type === "point") return el.dataset.x == null ? null : [+el.dataset.x, +el.dataset.y];
  if (inp.type === "pair") return pairIn(el.value);
  return inp.type === "num" ? numIn(el.value) : el.value; }); }
const emptyVal = (v, inp) => inp.type === "num" ? isNaN(v) : inp.type === "point" || inp.type === "pair" ? !v : !String(v).trim();
function check(){
  const vals = readInputs(); if (vals.some((v, i) => emptyVal(v, cur.prob.inputs[i]))) { fb("no", cur.prob.inputs.some(x => x.type === "point") ? "Click the grid to place your point first." : cur.prob.inputs.some(x => x.type === "pair") ? "Type the ordered pair like (3, −2)." : cur.prob.inputs.some(x => x.type === "choice") ? "Pick an answer first." : "Type an answer in every box first."); return; }
  lockInputs();
  if (cur.prob.check(vals)) {
    const p = prog[cur.skill.id].lv[cur.level]; p.streak++; p.bars = p.bars.map(b => Math.min(BAR_MAX, b + 1)); p.done++;
    fb("ok", pick(["Correct!", "Yes, that's right!", "Nice work!", "Exactly right!"]) + (p.streak >= 2 ? ` That's ${p.streak} in a row.` : ""));
    finish(true);
  } else {
    const msg = cur.prob.diag(vals); fb("no", `Not quite. ${msg ? msg + " " : ""}Let's work through it one step at a time.`); startWalk(vals);
  }
}
function lockInputs(){ app.querySelectorAll("#inrow input, #inrow .choices button, #check, #help").forEach(el => el.disabled = true); app.querySelectorAll("#inrow .cgrid").forEach(g => g.dataset.locked = "1"); }
function fb(kind, msg){ const el = $("#fb"); el.className = "fb " + kind; el.textContent = msg; }

function startWalk(vals){
  lockInputs(); if (!vals) fb("no", "Okay! Let's work through it one step at a time.");
  cur.walked = true; prog[cur.skill.id].lv[cur.level].streak = 0; $("#walk").style.display = "block"; cur.step = 0; renderStep();
}
const ansText = (s) => s.type === "choice" ? s.ans : s.type === "expr" ? (s.ansText || linText(s.ans.m, s.ans.b)) : fmt(s.ans);
function renderStep(){
  const mine = cur, steps = cur.prob.steps, box = $("#steps"); if (!box) return;
  if (cur.step >= steps.length) { // walkthrough finished
    box.insertAdjacentHTML("beforeend", `<div class="fb ok" style="display:block">You worked it out: the answer is <b>${esc(cur.prob.answer)}</b>. Now try a new one on your own.</div>`);
    prog[cur.skill.id].lv[cur.level].done++; finish(false); return; }
  const s = steps[cur.step], id = "st" + cur.step; let tries = 0;
  const input = s.type === "choice" ? `<div class="choices">${s.choices.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>`
    : `<div class="row"><input class="ans" id="${id}in" autocomplete="off" ${s.type === "num" ? 'inputmode="decimal"' : ""}><button class="btn small" id="${id}ok">Check</button></div>`;
  box.insertAdjacentHTML("beforeend", `<div class="step" id="${id}"><div class="p">${s.p}</div>${input}<div class="hint" id="${id}h"></div></div>`);
  const el = $("#" + id);
  const right = (revealed) => { el.classList.add("done"); el.querySelectorAll("input,button").forEach(b => b.disabled = true);
    const shown = ansText(s); $("#" + id + "h").innerHTML = `<span class="r">✓ ${esc(shown)}</span>` + (revealed && s.hint ? `<div class="why">Why: ${esc(s.hint)}</div>` : "") + (s.show || "");
    const moving = mountDoritos($("#" + id + "h")), card = $("#" + id + "h .dorito");
    // one card that grows: an earlier card goes away when the new one already holds all of its lines
    if (card) box.querySelectorAll(".dorito").forEach(d => { if (d !== card && d.said && d.said.every((t, i) => t === card.said[i])) d.remove(); });
    if (card) el.scrollIntoView({block:"nearest", behavior:moving ? "smooth" : "auto"}); cur.step++; mine.hold = moving ? DOR_WAIT : 1800;
    // let the scholar see the new Dorito step before the next question; the last step is saved right away
    setTimeout(() => { if (cur === mine && el.isConnected) renderStep(); }, moving && cur.step < steps.length ? DOR_WAIT : 250); };
  const wrong = (btn) => { tries++; if (tries === 1) { cur.missed.add(s.sub); }
    if (btn) btn.classList.add("wrong");
    if (tries === 1) $("#" + id + "h").textContent = "Try again. " + (s.hint || "");
    else if (tries === 2) { $("#" + id + "h").innerHTML = `<div class="g2"><b>Let's make it smaller:</b> ${guide2(s)}</div>`; const inp2 = $("#" + id + "in"); if (inp2) { inp2.value = ""; inp2.focus(); } }
    else { $("#" + id + "h").innerHTML = `The answer is: <b>${esc(ansText(s))}</b>. ${esc(s.hint || "")}`; setTimeout(() => { if (cur === mine && el.isConnected) right(true); }, 1800); el.querySelectorAll("input,button").forEach(b => { b.disabled = true; if (b.tagName === "INPUT") b.value = ""; }); } };
  if (s.type === "choice") el.querySelectorAll(".choices button").forEach(b => b.onclick = () => b.dataset.c === String(s.ans) ? right() : wrong(b));
  else { const inp = $("#" + id + "in"), go = () => { const v = s.type === "num" ? numIn(inp.value) : inp.value; if (s.type === "num" && isNaN(v)) { $("#" + id + "h").textContent = "Type a number."; return; } (s.type === "num" ? near(v, s.ans) : sameLinear(v, s.ans.m, s.ans.b)) ? right() : wrong(); };
    $("#" + id + "ok").onclick = go; inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); }); inp.focus(); }
  el.scrollIntoView({block:"nearest", behavior:"smooth"});
}

function finish(firstTry){
  const P = prog[cur.skill.id], L = cur.level, p = P.lv[L];
  cur.missed.forEach(i => p.bars[i] = Math.max(0, p.bars[i] - 1));
  const was = p.mastered; if (!p.mastered && p.streak >= STREAK_NEED && p.bars.every(b => b >= BAR_MAX)) p.mastered = true;
  const newly = p.mastered && !was;
  if (newly && L < LEVELS && P.level === L) P.level = L + 1;
  saveProg(); $("#bars").innerHTML = barsHtml(cur.skill, L); showMast();
  if (newly) { fb("ok", L < LEVELS ? `Correct! You mastered Level ${L}! Level ${L + 1} is open: the problems get a little harder.` : "Correct! You mastered all 3 levels of this skill! Keep practicing or pick another skill.");
    app.querySelectorAll("#levels button").forEach(b => { const k = +b.dataset.l; b.disabled = !unlocked(P, k); b.textContent = `Level ${k}${P.lv[k].mastered ? " ✓" : unlocked(P, k) ? "" : " 🔒"}`; }); }
  $("#next").textContent = newly && L < LEVELS ? `Start Level ${L + 1}` : "Next problem";
  $("#next").style.display = "inline-block"; { const mine = cur, go = () => { const b = $("#next"); if (cur !== mine || !b) return; b.focus({preventScroll:true}); if (mine.walked) b.scrollIntoView({block:"nearest", behavior:calmMotion() ? "auto" : "smooth"}); };   // after a walk-through, wait for the card, then show the answer and this button
    if (mine.hold) setTimeout(go, mine.hold - 250); else go(); }
  send({ts:new Date().toISOString(), ixl:user.ixl, ini:user.ini, lesson:cur.skill.lesson.split(" ")[0], skill:cur.skill.title + " · L" + L, firstTry, walked:cur.walked,
    missed:[...cur.missed].map(i => cur.skill.subs[i]).join("; "), streak:p.streak, bars:p.bars.join("/"), mastered:p.mastered, seconds:Math.round((Date.now() - cur.t0) / 1000)});
}

// ---------- start ----------
// cfg: {appId, skills, sheetUrl, sheetKey, progPrefix, queueKey}
function startTutor(cfg){
  CFG = Object.assign({sheetUrl:"", sheetKey:"pva-alg1", progPrefix:"alg1tutor_" + cfg.appId + "_", queueKey:"alg1tutor_" + cfg.appId + "_queue"}, cfg);
  SKILLS = CFG.skills; app = $("#app");
  if (user && user.ixl) { loadProg(); menu(); } else signIn();
}
