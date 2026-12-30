/* PVA Algebra 1 step-by-step tutor: shared engine (MAX, 2026-12-02).
   Each unit page loads engine.css and this file, defines its skills, then calls startTutor({...}).
   Scholars sign in with IXL number + two initials only. No names, no other data.
   Mastery (Colin, 2026-12-30): 3 levels per skill; a level is mastered when all BAR_MAX bars are full. A right answer with no help fills one on every line.
   A wrong answer takes away one bar, never the last one. Asking for help takes away nothing. The old "3 in a row" is no longer needed (still recorded in the Sheet). */
"use strict";
// 2026-12-30 (HUB): "Find the Unknown" look, to match the new Algebra notes and videos. Look and drawing only: skills, ids, mastery, saved progress and the class Sheet link are unchanged.
const BAR_MAX = 5, LEVELS = 3;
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
const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "ᵗʰ" : ["ᵗʰ", "ˢᵗ", "ⁿᵈ", "ʳᵈ"][n % 10] || "ᵗʰ");
const esc = (s) => String(s).replace(/[&<>]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
function store(k, v){ try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
// "m = 90" and "90 miles" count as 90
function numIn(s){ if (s == null) return NaN; s = String(s).trim(); if (/hundred|thousand|million/i.test(s)) return NaN; s = s.replace(/[−–—]/g, "-").replace(/^[a-z]\s*=\s*/i, "").replace(/[a-z°][a-z°\s]*$/i, "").trim().replace(/^\((.*)\)$/, "$1"); if (/\d\s+\d/.test(s) || (s.includes(",") && !/^[-+$\s]*\d{1,3}(,\d{3})+(\.\d*)?\s*%?$/.test(s))) return NaN; s = s.replace(/[$,%\s]/g, "").replace(/^\+/, "").replace(/\.$/, ""); if (!/^-?\d*\.?\d+$/.test(s)) return NaN; return parseFloat(s); }
const near = (a, b) => Math.abs(a - b) < 1e-6;

// tiny expression reader for answers like "7n - 3", "0.50n+15", "15 + 0.5·n", "3(n) + 2"
// the side of an equation that holds the expression: "t = 0.4m + 20" and "0.4m + 20 = t" both give "0.4m+20"
function exprSide(src){ let s = String(src).toLowerCase().replace(/\s+/g, "").replace(/[•⋅∙]/g, "·").replace(/(\d|\))[x×](?=[\d(a-wyz.])/g, "$1·").replace(/[–—]/g, "−");
  if (!s.includes("=")) return s; const e = s.split("="); return e.length === 2 && /^[a-z]$/.test(e[1]) && !/^[a-z]$/.test(e[0]) ? e[0] : e[e.length - 1]; }
function evalExpr(src, nval){
  let s = exprSide(src);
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
function sameLinear(src, m, b){ if (!/[a-z]/.test(exprSide(src))) return false; return [0, 1, 2, 5, 10].every(n => near(evalExpr(src, n), m * n + b)); }
function linText(m, b, v){ v = v || "n"; const mm = m === 1 ? "" : fmt(m); if (b === 0) return mm + v; return mm + v + (b > 0 ? " + " : " − ") + fmt(Math.abs(b)); }

// short math stays on one line
const nb = (h) => String(h).replace(/[(\d.$−a-z][^\s<>"]*(?: [+−·÷=] [^\s<>"]+)+/g, m => m.length < 26 ? m.replace(/ /g, "\u00a0") : m.replace(/ ([+−·÷]) /g, "\u00a0$1 "));
// a first hint for plain arithmetic
function nudge(s){ const t = String(s.p).replace(/<[^>]+>/g, ""); let m;
  if ((m = t.match(/([\d.]+)([²³⁴])/)) && !/[+·÷]/.test(t)) return `The small ${SUP_INV[m[2]]} tells how many ${m[1]}s to multiply.`;
  if ((m = t.match(/([\d.]+)\s*·\s*([\d.]+)\s*=\s*\?/))) return `Think of ${m[1]} groups of ${m[2]}.`;
  if ((m = t.match(/([\d.]+)\s*\+\s*([\d.]+)\s*=\s*\?/))) return `Start at ${m[1]} and go up ${m[2]}.`;
  if ((m = t.match(/([\d.]+)\s*[−-]\s*([\d.]+)\s*=\s*\?/))) return `Start at ${m[1]} and take away ${m[2]}.`;
  if ((m = t.match(/([\d.]+)\s*÷\s*([\d.]+)\s*=\s*\?/))) return `How many groups of ${m[2]} are in ${m[1]}?`;
  return ""; }
// a smaller question for a hard division: how many groups of r make t?
function groups(t, r){ const q = Math.round(t / r), mag = Math.pow(10, Math.floor(Math.log10(q))), k = Math.floor(q / mag) * mag; if (q < 10) return `Count by ${fmt(r)}: ${fmt(r)}, ${fmt(2 * r)}, and so on. How many counts reach ${fmt(t)}?`;
  return `${mag} groups of ${fmt(r)} make ${fmt(mag * r)}${k > mag && k < q ? `, so ${k} groups make ${fmt(k * r)}` : ""}. How many ${k < q ? "more groups reach" : "groups make"} ${fmt(t)}?${k < q ? ` Then add ${k}.` : ""}`; }
// 2nd guiding question (Colin, 2026-11-28): a smaller question, asked after the hint and before the answer is shown
function guide2(st){
  if (st.g2) return st.g2;
  const t = String(st.p).replace(/<[^>]+>/g, "");
  let m;
  const N = (x) => parseFloat(String(x).replace("−", "-"));
  if ((m = t.match(/\(([−-]?[\d.]+)\s*[−-]\s*([−-]?[\d.]+)\)/))) { const a = N(m[1].replace("−", "-")), b = N(m[2].replace("−", "-")); return `Start at ${fmt(b)} and count up to ${fmt(a)}. How many steps is that? (${fmt(b)} + ? = ${fmt(a)})`; }
  if ((m = t.match(/([\d.]+)([²³⁴])\s*(?:=\s*)?\?/))) { const c = N(m[1]), k = SUP_INV[m[2]];
    return k === 2 ? `${c}² means ${c} · ${c}. What is ${c} · ${c}?` : `First find ${c} · ${c} = ${c * c}. Then multiply that by ${c}${k > 3 ? " again, " + (k - 2) + " more times" : ""}. What do you get?`; }
  if ((m = t.match(/([\d.]+)\s*·\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]), big = Math.max(a, b), sm = Math.min(a, b);
    if (big >= 10 && Number.isInteger(big)) { const tens = Math.floor(big / 10) * 10, ones = big - tens; if (!ones && sm > 12 && Number.isInteger(sm) && sm % 10) { const t2 = Math.floor(sm / 10) * 10, o2 = sm - t2; return `Break ${sm} into ${t2} and ${o2}. ${big} · ${t2} = ${big * t2} and ${big} · ${o2} = ${big * o2}. Now add those two: ${big * t2} + ${big * o2} = ?`; }
      return ones ? `Break ${big} into ${tens} and ${ones}. ${tens} · ${sm} = ${tens * sm} and ${ones} · ${sm} = ${ones * sm}. Now add those two: ${tens * sm} + ${ones * sm} = ?` : `${tens} is ${tens / 10} ${tens === 10 ? "ten" : "tens"}. ${tens / 10} ${tens === 10 ? "ten" : "tens"} · ${sm} = how many tens? What number is that many tens?`; }
    return a < 3 ? `Count by ${fmt(b)}. Start at ${fmt(b)}. What comes next?` : a === 3 ? `Count by ${fmt(b)}: ${fmt(b)}, ${fmt(2 * b)}. What comes next?` : `Count by ${fmt(b)}: ${fmt(b)}, ${fmt(2 * b)}, ${fmt(3 * b)}. Keep going. What is number ${a} in the count?`; }
  if ((m = t.match(/([\d.]+)\s*\+\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]);
    if (b >= 10 && b % 10 === 0) return b >= 100 && b % 100 ? `Add it in two pieces. ${fmt(a)} + ${Math.floor(b / 100) * 100} = ${fmt(a + Math.floor(b / 100) * 100)}. Now add the other ${b % 100}.` : b >= 100 ? `How many hundreds are in ${b}? Add that many hundreds to ${fmt(a)}.` : b === 10 ? `What is ten more than ${fmt(a)}?` : `Start at ${fmt(a)} and count up by tens, ${b / 10} times. Where do you land?`;
    if (b >= 10 && Number.isInteger(b)) { const tens = Math.floor(b / 10) * 10, ones = b - tens; return `Add the tens first: ${a} + ${tens} = ${a + tens}. Now add the ones: ${a + tens} + ${ones} = ?`; }
    return `Start at ${a} and count up ${b} more. Where do you land?`; }
  if ((m = t.match(/([\d.]+)\s*[−-]\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]); 
    if (![a, b].every(Number.isInteger)) return `What number plus ${b} makes ${a}?`; if (a - b <= 12) return `What number plus ${b} makes ${a}? Count up from ${b} to ${a}.`;
    if (b <= 10) return `Start at ${a} and count back ${b}. Where do you land?`; const tens = Math.floor(b / 10) * 10, ones = b - tens; return ones ? `Take away the tens first: ${a} − ${tens} = ${a - tens}. Now take away ${ones} more.` : `Start at ${a} and count back by tens, ${tens / 10} times. Where do you land?`; }
  if ((m = t.match(/([\d.]+)\s*÷\s*([\d.]+)\s*=\s*\?/))) { const a = N(m[1]), b = N(m[2]); return `${b} times what number makes ${a}? (${b} · ? = ${a})`; }
  return "Read the step again slowly. Which numbers from the problem does it use? Try once more.";
}

// Colin's Dorito method, drawn like the math cards in the PVA videos (same layout, colors and order of events as
// pva-science/lib/pva-dorito.js): one operation per line, centered, and a colored V under the part being worked
// that points down to its result. The V lines and the circle around the final answer look drawn by hand (Colin, 2026-12-26). dorito([line, line, ...]) returns a holder; mountDoritos(el) draws it. The steps
// the scholar has already done are shown at once, and only the newest one moves, right after they answer it.
function dorito(lines){ return `<div class="dorito" data-lines="${esc(JSON.stringify(lines.map(String))).replace(/"/g, "&quot;")}"></div>`; }
const OPC = {mul:"#C93526", add:"#1E63C4", pow:"#4A2F8F", ring:"#D9971A"};   // the notes' colors: red = multiply/divide, blue = add/subtract, purple = a power
const DOR = {ink:"#2B2622", font:'"Shantell Sans","Segoe UI",Inter,Roboto,Arial,sans-serif', size:24, lh:50, top:28, speed:1.5,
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
    A.a = p; A.b = A.length - 1 - q; B.ra = p; B.rb = B.length - 1 - q;
    const work = A.slice(A.a, A.b + 1).map(o => o.t), wt = work.join(" ");   // color by the operation being done
    A.c = /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(wt) ? OPC.pow : /[·×÷\/]/.test(wt) ? OPC.mul : OPC.add;
    const f = A[A.a], z = A[A.b], m0 = f.x + f.w / 2, m1 = z.x + z.w / 2, whole = /^\(/.test(f.t) && /\)$/.test(z.t) && A.b > A.a;
    A.v0 = whole || m1 - m0 < 18 ? f.x - 2 : m0; A.v1 = whole || m1 - m0 < 18 ? z.x + z.w + 2 : m1; }   // Colin, 2026-12-29: the V runs from the middle of one number to the middle of the other, unless a whole ( ) is being solved
  const ramp = (t, r) => 1 - Math.pow(1 - Math.max(0, Math.min(1, (t - r[0]) / (r[1] - r[0]))), 3);
  const rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const A = rgb(a), B = rgb(b); return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * p)).join(",") + ")"; };
  const words = all.join(", then "), done = n > 0 && L[n].length === 1;   // underline only a finished answer
  const paint = (t) => { let g = ""; const at = (i) => i < n - 1 ? DOR.end : t;   // only the newest step moves
    L.forEach((l, i) => { const shown = i === 0 ? 1 : ramp(at(i - 1), DOR.next); if (shown <= 0) return;
      const me = i < n ? at(i) : 0, lit = i < n ? ramp(me, DOR.lit) : 0, dim = i < n ? ramp(me, DOR.dim) : 0;
      l.forEach((o, j) => { const inW = i < n && j >= l.a && j <= l.b; let col = DOR.ink;
        if (i > 0 && j >= l.ra && j <= l.rb) col = mix(L[i - 1].c, DOR.ink, lit);
        if (inW && lit > 0) col = mix(DOR.ink, l.c, lit);
        g += `<text x="${o.x.toFixed(1)}" y="${(l.y + (1 - shown) * 10).toFixed(1)}" font-size="${DOR.size}" font-weight="600" fill="${col}" opacity="${(shown * (inW ? 1 : 1 - .3 * dim)).toFixed(2)}">${esc(o.t)}</text>`; });
      if (i < n) { const d = ramp(me, DOR.v); if (d > 0) { const B = L[i + 1], x0 = l.v0, x1 = l.v1, tx = (B[B.ra].x + B[B.rb].x + B[B.rb].w) / 2, y0 = l.y + 8, y1 = B.y - (done && i === n - 1 ? 34 : 22), j = (k) => jit(i * 7 + k);
        // drawn by hand: each side of the V bows and wobbles a little, and the two sides do not quite meet
        const arm = (xa, k) => `<path class="v" d="M${(xa + j(k)).toFixed(1)} ${(y0 + j(k + 1)).toFixed(1)}C${(xa + (tx - xa) * .3 + 3 * j(k + 2)).toFixed(1)} ${(y0 + (y1 - y0) * .38 + 3 * j(k + 3)).toFixed(1)} ${(xa + (tx - xa) * .7 + 3 * j(k + 4)).toFixed(1)} ${(y0 + (y1 - y0) * .6 + 3 * j(k + 5)).toFixed(1)} ${(tx + 1.5 * j(k + 6)).toFixed(1)} ${(y1 + 1.5 * j(k)).toFixed(1)}" pathLength="1" stroke-dasharray="${d.toFixed(3)} 1" fill="none" stroke="${l.c}" stroke-width="3" stroke-linecap="round"/>`;
        g += arm(x0, 0) + arm(x1, 10); } }
      else if (done) { const u = ramp(t, DOR.line); if (u > 0) { const rx = l.tot / 2 + 15, ry = 18, cy = l.y - 8; let d = "";   // a hand-drawn circle around the answer: it starts wide, overlaps itself and ends a little inside
        for (let k = 0; k <= 40; k++) { const a = -2 + k / 40 * 6.9, rr = 1.05 - .09 * k / 40 + .012 * jit(k + 50); d += (k ? "L" : "M") + (W / 2 + rx * rr * Math.cos(a)).toFixed(1) + " " + (cy + ry * rr * Math.sin(a) + .8 * jit(k + 90)).toFixed(1); }
        g += `<path class="o" d="${d}" pathLength="1" stroke-dasharray="${u.toFixed(3)} 1" fill="none" stroke="${OPC.ring}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`; } } });
    pic.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" font-family='${DOR.font}' aria-label="${esc(words)}">${g}</svg>`; };
  el.innerHTML = `<div class="dpic"></div>`; const pic = el.firstChild;
  if (n < 1 || calmMotion()) { paint(DOR.end); return false; }
  let raf = 0;
  const play = () => { cancelAnimationFrame(raf); let t0 = 0; paint(0);
    const tick = (now) => { if (!el.isConnected) return; if (!t0) t0 = now; const t = (now - t0) / 1000 * DOR.speed; paint(Math.min(t, DOR.end)); if (t < DOR.end) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); };
  el.insertAdjacentHTML("beforeend", `<button type="button" class="dagain">Show it again</button>`); el.lastChild.onclick = play;
  play(); return true; }

// The wall (Colin's notes and videos): each equation sits on a brick wall under its equal sign, and each step is written under both sides,
// lined up under its own number. Subtract/add = blue with a line; divide = a red bar with the divisor below. rows: [equation, what was done to get here]
const splitTerms = (t) => { const out = []; let d = 0, c = ""; t.trim().split(/\s+/).forEach(w => { if (d === 0 && c && (w === "+" || w === "−")) { out.push(c); c = w; } else c += (c ? " " : "") + w; d += (w.match(/\(/g) || []).length - (w.match(/\)/g) || []).length; }); out.push(c); return out; };
function wall(rows){
  const fr = String(rows[0][0]).split(" = "), right = !/^[a-zA-Z]$/.test(fr[0].trim());   // right: the letter starts on the right side, so it stays there
  let g = "", opR = 0, R = 1, vcol = 0, last = null, cols = 1, ops = 0; const cell = (r, c, k, h) => { cols = Math.max(cols, c - 2); g += `<div class="${k}" style="grid-row:${r};grid-column:${c}">${h}</div>`; };
  const say = [];
  rows.forEach(([t, w], i) => { const e = String(t).split(" = "); let lhs = e[0], rhs = e.slice(1).join(" = ");
    if (right && i && /^[a-zA-Z]$/.test(lhs.trim())) { rhs = lhs; lhs = e[e.length - 1]; }
    const m = w && String(w).match(/^(subtract|add|divide by) (.+)$/), T = splitTerms(rhs);
    if (m) { const bare = (x) => x.replace(/^[+−] /, ""), div = m[1] === "divide by", txt = div ? m[2] : (m[1] === "add" ? "+ " : "− ") + m[2];
      const at = div ? vcol : Math.max(0, last.findIndex(x => bare(x.t) === m[2] && !/[a-z]/i.test(x.t)));
      cell(R, 1, "l " + (div ? "di" : "ad"), `<span>${esc(txt)}</span>`); const mate = !div && last[at] && last[at].mate;   // "+ 1" sits under "− 1", after its letter
      cell(R, div ? 3 + vcol : 3 + (last[at] ? last[at].c : 0), div ? "r1 di" : mate ? "r1 ad" : "r2 ad", (mate ? `<span style="visibility:hidden;padding:0">${esc(mate)} </span>` : "") + `<span>${esc(txt)}</span>`); R++; ops++; opR = R; say.push(w);
      if (!div) { const keep = last.filter((x, k) => k !== at); if (keep.length) vcol = keep[0].c; } }
    const end = i && i === rows.length - 1 && T.length === 1 && (/^[a-zA-Z]$/.test(T[0].trim()) || !right) ? " fin" : "";
    cell(R, 1, "l" + end, `<span class="q">${/^[a-zA-Z]$/.test(lhs.trim()) ? `<i class="var">${esc(lhs)}</i>` : esc(lhs)}</span>`); cell(R, 2, "eqs" + end, "<b>=</b>");
    const pair = i && T.length > 1; last = T.map((x, k) => ({t:x, c:pair || end ? (end ? 0 : vcol) : (i ? vcol : 0) + k, mate:pair && k ? T[0] : ""})); if (!i) vcol = Math.max(0, T.findIndex(x => /[a-z]/i.test(x)));
    const vr = (t) => esc(t).replace(/[a-zA-Z]/g, v => `<i class="var">${v}</i>`);
    if (pair) cell(R, 3 + vcol, "r1", `<span class="q">${vr(rhs)}</span>`); else last.forEach((x, k) => cell(R, 3 + x.c, (k ? "r2" : "r1") + end, `<span class="q">${vr(x.t)}</span>`)); say.push(lhs + " = " + rhs); R++; });
  const done = last.length === 1 && rows.length > 1 && (/^[a-zA-Z]$/.test(last[0].t.trim()) || !right);
  return `<div class="wallcard" role="img" aria-label="${esc(say.join("; ")).replace(/"/g, "&quot;")}"${done ? ' data-done="1"' : ""}>${ops ? `<span class="bricks${done && opR === R - 1 ? " low" : ""}" style="grid-column:2;grid-row:1/${opR + 1}"></span>` : ""}${g}</div>`; }
function mountWalls(root){
  root.querySelectorAll('.wallcard .r1.di').forEach(d => { const t = [...d.parentNode.children].find(c => c.style.gridColumnStart === d.style.gridColumnStart && +c.style.gridRowStart === d.style.gridRowStart - 1); if (t && t.firstChild) d.firstChild.style.minWidth = t.firstChild.offsetWidth + "px"; });   // the red bar runs under the whole term
  root.querySelectorAll('.wallcard[data-done]').forEach(el => { const k = [...el.children].filter(c => c.matches(".l:not(.ad):not(.di), .r1:not(.di)")).slice(-2); if (k.length < 2) return;   // the gold ring around the answer line
    const a = k[0].getBoundingClientRect(), b = k[1].getBoundingClientRect(), o = el.getBoundingClientRect(), rng = document.createRange(); rng.selectNodeContents(k[0]); const x0 = rng.getBoundingClientRect().left; rng.selectNodeContents(k[1]); const x1 = rng.getBoundingClientRect().right;
    const w0 = x1 - x0 + 30, W = w0 + Math.max(24, w0 * .16), H = a.height + 8; el.insertAdjacentHTML("beforeend", `<svg class="ring" style="left:${x0 - o.left - 17 - (W - w0) * .65}px;top:${a.top - o.top - 6}px" width="${W}" height="${H}" viewBox="0 0 104 28" preserveAspectRatio="none"><path d="M8 13C10 3 60 0 86 5c18 5 14 17-8 20-28 3-70 2-73-9C4 9 10 5 20 3" fill="none" stroke="${OPC.ring}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`); el.removeAttribute("data-done"); }); }

// long division, written the way the book and the notes write it. a ÷ b (it must end); k = how many digits of the answer to show (all if left out)
function longDivWork(a, b){ const A = String(a), dot = A.length, out = []; let rem = 0;
  for (let i = 0; i < dot + 6; i++) { const cur = rem * 10 + (i < dot ? +A[i] : 0), q = Math.floor(cur / b); if (q || out.length || i >= dot - 1) out.push({i, cur, q, prod:q * b, rem:cur - q * b}); rem = cur - q * b; if (i >= dot - 1 && !rem) break; }
  return {A, dot, w:out, places:Math.max(0, out[out.length - 1].i - dot + 1)}; }
function longDiv(a, b, k){ const {A, dot, w, places} = longDivWork(a, b); k = k == null ? w.length : k;
  const U = 21, x0 = 20 + String(b).length * 14, X = (i) => x0 + 16 + i * U + (i >= dot ? 9 : 0), D = A + "0".repeat(places), rows = [];
  const T = (x, y, t, c, an) => `<text x="${x}" y="${y}" text-anchor="${an || "middle"}" font-size="22" font-weight="700" fill="${c || DOR.ink}">${t}</text>`;
  const num = (n, end, y, c) => String(n).split("").reverse().map((ch, j) => T(X(end - j), y, ch, c)).join("");
  let g = T(x0 - 8, 58, b, DOR.ink, "end") + `<path d="M${x0 - 2} 64q9-14 0-30H${X(D.length - 1) + 14}" fill="none" stroke="${DOR.ink}" stroke-width="2.2"/>`, y = 58;
  D.split("").forEach((ch, i) => g += T(X(i), 58, ch)); if (places) g += T(X(dot - 1) + 15, 58, ".") + (k && w[k - 1].i >= dot - 1 ? T(X(dot - 1) + 15, 26, ".", OPC.mul) : "");
  for (let j = 0; j < k; j++) { const s = w[j]; g += T(X(s.i), 26, s.q, OPC.mul); if (!s.q) continue;
    y += 27; const n = String(s.prod).length; g += num(s.prod, s.i, y, OPC.add) + T(X(s.i - n) + (n > s.i + 1 ? 4 : 0), y, "−", OPC.add) + `<path d="M${X(s.i - n) - 4} ${y + 6}H${X(s.i) + 11}" stroke="${OPC.add}" stroke-width="2"/>`;
    y += 27; let e = j + 1, end = s.i, cur = s.rem; while (e < w.length && e <= k) { end = w[e].i; cur = w[e].cur; if (w[e].q) break; e++; }   // bring down the next digit
    g += num(cur, end, y); }
  const W = X(D.length - 1) + 24, H = y + 14; return `<div class="ldiv"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" font-family='${DOR.font}' aria-label="long division: ${a} divided by ${b}">${g}</svg></div>`; }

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
  for (let k = -R; k <= R; k++) { const c = o + k * u; g += `<line x1="${c}" y1="${o - R * u}" x2="${c}" y2="${o + R * u}" stroke="#D9D2EA"/><line x1="${o - R * u}" y1="${c}" x2="${o + R * u}" y2="${c}" stroke="#D9D2EA"/>`;
  }
  g += `<line x1="${o - R * u - 8}" y1="${o}" x2="${o + R * u + 8}" y2="${o}" stroke="#2B2622" stroke-width="1.8"/><line x1="${o}" y1="${o - R * u - 8}" x2="${o}" y2="${o + R * u + 8}" stroke="#2B2622" stroke-width="1.8"/>`;
  g += `<text x="${o + R * u + 10}" y="${o + 4}" font-size="13" font-weight="700" fill="#2B2622">x</text><text x="${o + 5}" y="${o - R * u - 8}" font-size="13" font-weight="700" fill="#2B2622">y</text>`;
  ((opts && opts.arrows) || []).forEach(a => { g += `<line x1="${o + a[0] * u}" y1="${o - a[1] * u}" x2="${o + a[2] * u}" y2="${o - a[3] * u}" stroke="${OPC.add}" stroke-width="2.5" stroke-dasharray="5 4"/>`; });
  for (let k = -R; k <= R; k++) if (k) { const c = o + k * u, flip = pts.some(p => p.x === -1 && p.y === k); g += `<text x="${c}" y="${o + 18}" font-size="12" text-anchor="middle" fill="#3F3856" paint-order="stroke" stroke="#fff" stroke-width="7">${fmt(k)}</text><text x="${flip ? o + 8 : o - 9}" y="${o - k * u + 4}" font-size="12" text-anchor="${flip ? "start" : "end"}" fill="#3F3856" paint-order="stroke" stroke="#fff" stroke-width="7">${fmt(k)}</text>`; }
  pts.forEach(p => { const cx = o + p.x * u, cy = o - p.y * u, col = p.color || (p.mine ? "#4A2F8F" : "#1E63C4");
    g += `<circle cx="${cx}" cy="${cy}" r="6" fill="${col}" stroke="#fff" stroke-width="2"/>`; if (p.label) { const w = p.label.length * 8 + 2, hit = (x0, y0, a, b, c, d) => x0 < c && x0 + w > a && y0 < d && y0 + 14 > b;   // the clearest of six spots
      const spots = [[9, -9], [-9, -9], [9, 20], [-9, 20], [11, 5], [-11, 5]].map(([dx, dy], z) => { const x0 = dx > 0 ? cx + dx : cx + dx - w, y0 = cy + dy - 12; let bad = z * .1; if (hit(x0, y0, 0, o + 6, W, o + 22)) bad += 3; if (hit(x0, y0, o - 30, 0, o + 3, W)) bad += 3; if (x0 < 2 || x0 + w > W - 2 || y0 < 2 || y0 > W - 16) bad += 9;
        pts.forEach(q => { if (q !== p && hit(x0, y0, o + q.x * u - 8, o - q.y * u - 8, o + q.x * u + 8, o - q.y * u + 8)) bad += 6; }); ((opts && opts.arrows) || []).forEach(a => { if (hit(x0, y0, o + Math.min(a[0], a[2]) * u - 2, o - Math.max(a[1], a[3]) * u - 2, o + Math.max(a[0], a[2]) * u + 2, o - Math.min(a[1], a[3]) * u + 2)) bad += 2; }); return [bad, dx, dy]; }).sort((a, b) => a[0] - b[0])[0];
      g += `<text x="${cx + spots[1]}" y="${cy + spots[2]}" text-anchor="${spots[1] < 0 ? "end" : "start"}" paint-order="stroke" stroke="#fff" stroke-width="4" font-size="14" font-weight="700" fill="${col}">${esc(p.label)}</text>`; } });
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
  if (flush.busy) { flush.again = true; return; } flush.busy = true; let ok = false;
  try { await fetch(CFG.sheetUrl, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({key:CFG.sheetKey, app:CFG.appId, events:q})});
    const sent = new Set(q.map(e => JSON.stringify(e))), left = queue().filter(e => !sent.has(JSON.stringify(e))); store(CFG.queueKey, left); ok = true; if (!left.length) setSync("All work is saved to the class sheet."); }
  catch (e) { setSync(`Offline: ${q.length} result${q.length > 1 ? "s" : ""} will send when you're back online.`); }
  flush.busy = false; const again = flush.again; flush.again = false; if (ok && (again || queue().length)) flush();
}
window.addEventListener("online", flush);
function setSync(t){ const el = $("#sync"); if (el) el.textContent = t; }

// ---------- screens ----------
let app = null;
function showWho(){ $("#who").innerHTML = user ? `Signed in: <b>${esc(user.ixl)} · ${esc(user.ini)}</b> &nbsp;<button class="btn ghost small" id="out">Not you?</button>` : ""; const o = $("#out"); if (o) o.onclick = () => { settle(); cur = null; user = null; store("alg1tutor_user", null); signIn(); }; }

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
  $("#go").onclick = go; $("#ini").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); go(); } }); $("#ixl").focus();
}

function barsHtml(s, L){ const P = prog[s.id], p = P.lv[L || P.level];
  return `<div class="bars">${s.subs.map((name, i) => `<div class="bar"><span>${name}</span><span class="segs">${[...Array(BAR_MAX).keys()].map(k => `<i class="${p.bars[i] > k ? "on" : ""}"></i>`).join("")}</span></div>`).join("")}</div>`; }
function levelTag(s){ const P = prog[s.id];
  return `<span class="lvl">${[1, 2, 3].map(L => `<i class="${P.lv[L].mastered ? "on" : ""}" title="Level ${L}${P.lv[L].mastered ? " mastered" : ""}"></i>`).join("")} Level ${P.level}</span>`; }

function menu(){
  settle();
  showWho(); let html = `<div class="panel"><h2>Pick a skill</h2><div class="note" style="margin-top:0">Each skill has 3 levels, and each level is a little harder. Fill all ${BAR_MAX} bars to master a level, and the next level opens. Each right answer fills one. If you miss a problem, you lose only one bar, never your last one, and the tutor walks you through it.</div>`;
  let last = "";
  SKILLS.forEach(s => { if (s.lesson !== last) { if (last) html += `</div>`; html += `<div class="lesson">${CFG.art && CFG.art[s.lesson.split(" ")[0]] ? `<img src="${CFG.art[s.lesson.split(" ")[0]]}" alt="">` : ""}${s.lesson}</div><div class="grid">`; last = s.lesson; }
    html += `<button class="skill" data-id="${s.id}"><span class="t">${s.title} ${allDone(prog[s.id]) ? '<span class="badge">Mastered</span>' : ""}</span><span class="d">${s.desc}</span>${levelTag(s)}${barsHtml(s)}</button>`; });
  html += `</div><div class="sync" id="sync"></div></div>`;
  app.innerHTML = html; app.querySelectorAll(".skill").forEach(b => b.onclick = () => practice(SKILLS.find(s => s.id === b.dataset.id)));
  flush();
}

const recent = {};   // the last five problems of each skill and level
let cur = null;   // {skill, level, prob, walked, missed:Set}
function practice(skill, level){
  settle();
  const P = prog[skill.id]; const L = level || P.level;
  const past = recent[skill.id + L] = recent[skill.id + L] || []; let prob = skill.make(L); for (let k = 0; k < 25 && past.includes(prob.html); k++) prob = skill.make(L);
  past.push(prob.html); if (past.length > 5) past.shift(); cur = {skill, level:L, prob, walked:false, missed:new Set(), step:0, t0:Date.now()};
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
  app.querySelectorAll("#inrow input").forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); check(); } }));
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
  const vals = readInputs(); if (vals.some((v, i) => emptyVal(v, cur.prob.inputs[i]))) { fb("no", cur.prob.inputs.some(x => x.type === "point") ? "Click the grid to place your point first." : cur.prob.inputs.some(x => x.type === "pair") ? "Type the ordered pair like (3, −2)." : cur.prob.inputs.some(x => x.type === "choice") ? "Pick an answer first." : cur.prob.inputs.some((x, i) => x.type === "num" && $("#in" + i).value.trim() && isNaN(vals[i])) ? ([...app.querySelectorAll("#inrow input")].some(b => b.value.includes("/")) ? "Type it without a slash, like 5 or 0.5." : "Type just the number, like 90, −5 or 0.5.") : "Type an answer in every box first."); return; }
  const soft = cur.prob.soft && !cur.prob.check(vals) && cur.prob.soft(vals); if (soft) { fb("no", soft); return; }   // almost there: say what is left, no penalty
  lockInputs();
  if (cur.prob.check(vals)) {
    const p = prog[cur.skill.id].lv[cur.level]; p.streak++; p.bars = p.bars.map(b => Math.min(BAR_MAX, b + 1)); p.done++;
    fb("ok", pick(["Correct!", "Yes, that's right!", "Nice work!", "Exactly right!"]) + (p.streak >= 2 ? ` That's ${p.streak} in a row.` : ""));
    finish(true);
  } else {
    cur.wrong = true; const msg = cur.prob.diag(vals); fb("no", `Not quite. ${msg ? msg + " " : ""}Let's work through it one step at a time.`); startWalk(vals);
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
    : `<div class="row"><input class="ans${s.type === "expr" ? " wide" : ""}" id="${id}in" autocomplete="off" ${s.type === "num" ? 'inputmode="decimal"' : ""}><button class="btn small" id="${id}ok">Check</button></div>`;
  box.insertAdjacentHTML("beforeend", `<div class="step" id="${id}"><div class="p">${nb(s.p)}</div>${input}<div class="hint" id="${id}h"></div></div>`);
  const el = $("#" + id);
  const right = (revealed) => { el.classList.add("done"); el.querySelectorAll("input,button").forEach(b => b.disabled = true); if (s.type === "choice") el.querySelectorAll(".choices button").forEach(b => { if (b.dataset.c === String(s.ans)) b.classList.add("right"); });
    const shown = ansText(s); $("#" + id + "h").innerHTML = `<span class="r">✓ ${esc(shown)}</span>` + (revealed && s.hint ? `<div class="why">Why: ${esc(s.hint)}</div>` : "") + (s.show || "");
    const moving = mountDoritos($("#" + id + "h")), card = $("#" + id + "h .dorito"), wcard = $("#" + id + "h .wallcard");
    { const L = box.querySelectorAll(".ldiv"); L.forEach((d, i) => { if (i < L.length - 1) d.remove(); }); }   // so does long division
    if (wcard) { box.querySelectorAll(".wallcard").forEach(d => { if (d !== wcard) d.remove(); }); mountWalls($("#" + id + "h")); }   // the wall grows: the newest card holds every line so far
    // one card that grows: an earlier card goes away when the new one already holds all of its lines
    if (card) box.querySelectorAll(".dorito").forEach(d => { if (d !== card && d.said && d.said.every((t, i) => t === card.said[i])) d.remove(); });
    if (card) el.scrollIntoView({block:"nearest", behavior:moving ? "smooth" : "auto"}); cur.step++; mine.hold = moving ? DOR_WAIT : 1800;
    // let the scholar see the new Dorito step before the next question; the last step is saved right away
    setTimeout(() => { if (cur === mine && el.isConnected) renderStep(); }, moving && cur.step < steps.length ? DOR_WAIT : 250); };
  const wrong = (btn) => { tries++; if (tries === 1) { cur.missed.add(s.sub); }
    if (btn) { btn.classList.add("wrong"); btn.disabled = true; }
    if (tries === 1) $("#" + id + "h").textContent = "Try again. " + nb(s.hint || nudge(s));
    else if (tries === 2) { $("#" + id + "h").innerHTML = `<div class="g2"><b>Let's make it smaller:</b> ${nb(guide2(s))}</div>`; const inp2 = $("#" + id + "in"); if (inp2) { inp2.value = ""; inp2.focus(); } }
    else { $("#" + id + "h").innerHTML = `The answer is: <b>${esc(ansText(s))}</b>. ${esc(s.hint || "")}`; el.querySelectorAll("input,button").forEach(b => { b.disabled = true; if (b.tagName === "INPUT") b.value = ""; }); $("#" + id + "h").insertAdjacentHTML("beforeend", ` <button type="button" class="btn small" id="${id}got">Got it</button>`); const g = $("#" + id + "got"); g.onclick = () => { if (cur === mine) right(true); }; g.focus({preventScroll:true}); }
    el.scrollIntoView({block:"nearest", behavior:calmMotion() ? "auto" : "smooth"}); };
  if (s.type === "choice") el.querySelectorAll(".choices button").forEach(b => b.onclick = () => b.dataset.c === String(s.ans) ? right() : wrong(b));
  else { const inp = $("#" + id + "in"), go = () => { const v = s.type === "num" ? numIn(inp.value) : inp.value; const say = (t) => { $("#" + id + "h").textContent = t; };
      if (!String(inp.value).trim()) return say(s.type === "expr" ? "Type an equation first." : "Type a number first.");
      if (s.type === "num" && isNaN(v)) return say("Type just the number, like 90, −5 or 0.5.");
      if (s.type === "num" && s.soft && !near(v, s.ans)) { const t = s.soft(v); if (t) { say(t); inp.value = ""; el.scrollIntoView({block:"nearest"}); return; } }   // partly right: say what is left
      if (s.type === "expr" && s.ansText && s.ansText.includes("=")) { const want = (exprSide(s.ansText).match(/[a-z]/) || [])[0], used = exprSide(inp.value).match(/[a-z]/g) || []; if (want && used.some(c => c !== want)) return say(`Look at your letters. Use ${s.ansText.match(new RegExp(want, "i"))[0]} on that side, the way the problem does.`);
        const name = s.ansText.split("=")[0].trim(), sides = String(inp.value).toLowerCase().replace(/\s+/g, "").split("="); if (sides.length > 1 && (sides.length > 2 || !sides.includes(name.toLowerCase()))) return say(`Keep ${name} by itself on one side, like ${name} = …`); } (s.type === "num" ? near(v, s.ans) : sameLinear(v, s.ans.m, s.ans.b)) ? right() : wrong(); };
    $("#" + id + "ok").onclick = go; inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); go(); } }); inp.focus(); }
  el.scrollIntoView({block:"nearest", behavior:"smooth"});
}

// a wrong answer takes one bar: from the part they missed in the walk-through, or else from the fullest line. The last bar always stays.
// It also runs when a scholar leaves the problem early, so clicking away doesn't skip it.
function settle(){ if (!cur || !cur.wrong || cur.settled) return; cur.settled = true; const p = prog[cur.skill.id].lv[cur.level];
  let from = [...cur.missed].filter(i => p.bars[i] > 1); if (!from.length) from = p.bars.map((_, i) => i);
  const k = from.reduce((a, b) => p.bars[b] > p.bars[a] ? b : a, from[0]); if (p.bars[k] > 1) p.bars[k]--; saveProg(); }
window.addEventListener("pagehide", settle);
function finish(firstTry){
  const P = prog[cur.skill.id], L = cur.level, p = P.lv[L];
  settle();
  const was = p.mastered; if (!p.mastered && firstTry && p.bars.every(b => b >= BAR_MAX)) p.mastered = true;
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
  drawWell();
  const go = () => { if (user && user.ixl) { loadProg(); menu(); } else signIn(); };
  // wait for the lettering (the Dorito measures it), but never more than 1.5 seconds
  let went = false; const once = () => { if (!went) { went = true; go(); } };
  if (document.fonts && document.fonts.load) { Promise.all([document.fonts.load('500 16px "Shantell Sans"'), document.fonts.load('700 24px "Shantell Sans"')]).then(once, once); setTimeout(once, 1500); } else once();
}
// the unknown: a gold particle resting in a dip in the grid, as at the top of the notes
function drawWell(){ const h = $("header"); if (!h || $(".well", h)) return; let g = ""; const dip = (x, y) => 26 * Math.exp(-((x - 130) ** 2) / 5200) * (y / 90 + .25);
  for (let r = 0; r <= 6; r++) { let d = ""; const y0 = 30 + r * r * 2.1; for (let x = 0; x <= 560; x += 8) d += (x ? "L" : "M") + x + " " + (y0 + dip(x, y0)).toFixed(1); g += `<path d="${d}"/>`; }
  for (let c = -5; c <= 17; c++) { let d = ""; for (let r = 0; r <= 12; r++) { const q = r / 2, y0 = 30 + q * q * 2.1, x = 130 + c * (22 + q * 9); d += (r ? "L" : "M") + x.toFixed(1) + " " + (y0 + dip(x, y0)).toFixed(1); } g += `<path d="${d}"/>`; }
  h.insertAdjacentHTML("afterbegin", `<svg class="well" viewBox="0 14 560 66" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="wf" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff"/></linearGradient><mask id="wm"><rect width="560" height="120" fill="url(#wf)"/></mask><radialGradient id="wb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF6D0"/><stop offset=".5" stop-color="#FFD866"/><stop offset="1" stop-color="#D9971A"/></radialGradient></defs><g fill="none" stroke="#7A5CC4" stroke-width="1.1" mask="url(#wm)">${g}</g><circle cx="130" cy="38" r="19" fill="url(#wb)" stroke="#2B2622" stroke-width="2"/><text x="130" y="46" text-anchor="middle" font-size="24" font-weight="700" fill="#4A2F8F" font-family='${DOR.font}'>?</text></svg>`); }
