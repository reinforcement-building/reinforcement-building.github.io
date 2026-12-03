// Result charts, from the paper's main table and its RB-vs-RLVR curve (Gemma-4-31B, SEC-bench).
// Each chart is drawn at the width of its container, so its text keeps its size on small screens.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const RB = "#2F6FED", RLVR = "#C8641F", GREY = "#CBD5E1", INK = "#111418", GRID = "#EEF2F6";
  const BENCH = ["SEC-bench", "CyberGym-E2E", "PatchBench"];
  const METHODS = ["Base harness", "EvoRepair", "ContraFix", "RLVR", "WSP", "RB"];
  const MAIN = {
    "Gemma-4-31B": [[45.5, 40.2, 5.3], [50.5, 53.7, 15.1], [64.3, 41.5, 20.8], [57.5, 53.7, 17.0], [59.8, 48.8, 17.9], [77.7, 70.7, 18.5]],
    "Gemma-4-E4B": [[4.8, 4.9, 0.0], [6.0, 12.2, 3.8], [33.5, 24.4, 5.7], [4.5, 2.4, 1.9], [11.8, 12.2, 4.7], [40.8, 17.1, 10.4]],
  };
  const GAINS = { // [base, RB, paired gain in pp]; every gain significant
    "Gemma-4-31B": [[45.5, 77.7, 32.2], [40.2, 70.7, 30.5], [5.3, 18.5, 13.0]],
    "Gemma-4-E4B": [[4.8, 40.8, 36.1], [4.9, 17.1, 12.2], [0.0, 10.4, 10.6]],
    "GPT-OSS-120B": [[59.5, 91.8, 32.2], [58.7, 73.9, 15.2], [16.0, 28.3, 12.3]],
  };
  const CURVE = { // training episodes -> SEC-bench success rate (%)
    RB: [[0, 45.5], [48, 50.7], [190, 77.7]],
    RLVR: [[0, 41.0], [384, 57.5], [640, 64.0], [1408, 78.0], [1536, 74.5]],
  };

  const tip = document.createElement("div");
  tip.className = "ch-tip";
  document.body.appendChild(tip);
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const text = (parent, x, y, s, attrs = {}) => { const t = el("text", { x, y, ...attrs }, parent); t.textContent = s; return t; };
  const hover = (node, html) => {
    node.addEventListener("mousemove", (e) => {
      tip.innerHTML = html; tip.style.opacity = 1;
      tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = e.clientY + 14 + "px";
    });
    node.addEventListener("mouseleave", () => (tip.style.opacity = 0));
  };
  const svgOf = (W, H, label) => el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": label });

  // 1. Success rate of every method, one panel per model, one benchmark at a time.
  let bench = 0;
  function methods(body, width) {
    const tabs = body.parentNode.querySelector(".ch-tabs");
    if (!tabs.children.length) BENCH.forEach((name, i) => {
      const t = document.createElement("button");
      t.type = "button"; t.textContent = name;
      t.addEventListener("click", () => { bench = i; draw(); });
      tabs.appendChild(t);
    });
    [...tabs.children].forEach((t, i) => t.classList.toggle("ch-on", i === bench));
    const cols = width > 640 ? 2 : 1, W = (width - (cols - 1) * 28) / cols;
    for (const [model, rows] of Object.entries(MAIN)) {
      const rowH = 30, L = 100, R = 44, H = METHODS.length * rowH + 30;
      const max = Math.max(80, ...rows.map((r) => r[bench]));
      const x = (v) => L + (W - L - R) * v / max;
      const svg = svgOf(W, H, `${model}, ${BENCH[bench]} success rate by method`);
      text(svg, 0, 14, model, { class: "ch-title" });
      for (let v = 0; v <= max; v += 20) el("line", { x1: x(v), x2: x(v), y1: 24, y2: H - 2, stroke: GRID }, svg);
      const best = Math.max(...rows.map((r) => r[bench]));
      rows.forEach((r, i) => {
        const y = 26 + i * rowH, v = r[bench], isRB = METHODS[i] === "RB";
        text(svg, L - 10, y + 17, METHODS[i], { "text-anchor": "end", class: isRB ? "ch-lab ch-strong" : "ch-lab" });
        el("rect", { x: L, y: y + 5, width: Math.max(2, x(v) - L), height: 18, rx: 4, fill: isRB ? RB : GREY,
          class: "ch-bar", style: `transition-delay:${i * 60}ms` }, svg);
        text(svg, x(v) + 6, y + 18, v.toFixed(1), { class: isRB || v === best ? "ch-val ch-strong" : "ch-val" });
        hover(el("rect", { x: 0, y, width: W, height: rowH, fill: "transparent" }, svg),
          `<b>${METHODS[i]}</b> · ${model}<br>${BENCH[bench]}: <b>${v.toFixed(1)}%</b>`);
      });
      body.appendChild(svg);
    }
  }

  // 2. Base harness -> RB for each model and benchmark.
  function gains(body, W) {
    const L = 104, R = 78, rowH = 28, head = 24, gap = 14;
    const H = 26 + Object.keys(GAINS).length * (head + 3 * rowH + gap);
    const x = (v) => L + (W - L - R) * v / 100;
    const svg = svgOf(W, H, "Success rate of the base harness and of RB");
    for (let v = 0; v <= 100; v += W > 520 ? 20 : 25) {
      el("line", { x1: x(v), x2: x(v), y1: 22, y2: H - 6, stroke: GRID }, svg);
      text(svg, x(v), 14, v + "%", { "text-anchor": "middle", class: "ch-axis" });
    }
    let y = 30, k = 0;
    for (const [model, rows] of Object.entries(GAINS)) {
      text(svg, 0, y + 14, model, { class: "ch-title" });
      rows.forEach(([a, c, d], i) => {
        const cy = y + head + 10 + i * rowH;
        text(svg, L - 12, cy + 4, BENCH[i], { "text-anchor": "end", class: "ch-lab" });
        el("line", { x1: x(a), x2: x(c), y1: cy, y2: cy, stroke: RB, "stroke-width": 3, "stroke-linecap": "round", opacity: 0.35,
          class: "ch-grow", style: `transition-delay:${k * 70}ms` }, svg);
        el("circle", { cx: x(a), cy, r: 6, fill: "#fff", stroke: "#94A3B8", "stroke-width": 2 }, svg);
        el("circle", { cx: x(c), cy, r: 7, fill: RB, stroke: "#fff", "stroke-width": 2, class: "ch-pop", style: `transition-delay:${k * 70 + 300}ms` }, svg);
        text(svg, x(c) + 13, cy + 4, `+${d.toFixed(1)} pp`, { class: "ch-val ch-strong" });
        hover(el("rect", { x: 0, y: cy - rowH / 2, width: W, height: rowH, fill: "transparent" }, svg),
          `<b>${model}</b> · ${BENCH[i]}<br>base harness ${a.toFixed(1)}% → <b>RB ${c.toFixed(1)}%</b><br>gain +${d.toFixed(1)} pp`);
        k++;
      });
      y += head + 3 * rowH + gap;
    }
    body.appendChild(svg);
  }

  // 3. SEC-bench success rate against training episodes (log scale), Gemma-4-31B.
  function curve(body, W) {
    const H = W > 520 ? 360 : 300, L = 44, R = 48, T = 24, B = 44;
    const lx = (e) => Math.log10(e + 10);
    const x = (e) => L + (W - L - R) * (lx(e) - lx(0)) / (lx(2000) - lx(0));
    const y = (v) => T + (H - T - B) * (1 - (v - 30) / 60);
    const svg = svgOf(W, H, "SEC-bench success rate against training episodes, RB and RLVR on Gemma-4-31B");
    for (let v = 30; v <= 90; v += 10) {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: GRID }, svg);
      text(svg, L - 8, y(v) + 4, v + "%", { "text-anchor": "end", class: "ch-axis" });
    }
    for (const e of [0, 100, 1000]) text(svg, x(e), H - B + 20, e.toLocaleString("en"), { "text-anchor": "middle", class: "ch-axis" });
    text(svg, (L + W - R) / 2, H - 6, "training episodes (log scale)", { "text-anchor": "middle", class: "ch-axis" });
    for (const [name, v, dash] of [["ContraFix", 64.3, ""], ["EvoRepair", 50.5, "5 4"]]) {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "#94A3B8", "stroke-dasharray": dash, "stroke-width": 1.5 }, svg);
      text(svg, W - R, y(v) - 6, `${name} ${v}%`, { "text-anchor": "end", class: "ch-lab ch-muted" });
    }
    const defs = el("defs", {}, svg);
    const m = el("marker", { id: "ch-arr", viewBox: "0 0 10 10", refX: 5, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0 0L10 5L0 10z", fill: INK }, m);
    const ay = y(77.7) - 16;
    el("line", { x1: x(190) + 6, x2: x(1408) - 6, y1: ay, y2: ay, stroke: INK, "stroke-width": 1.2, "marker-end": "url(#ch-arr)", "marker-start": "url(#ch-arr)", class: "ch-fade" }, svg);
    text(svg, (x(190) + x(1408)) / 2, ay - 8, W > 520 ? "7.4× fewer episodes" : "7.4× fewer", { "text-anchor": "middle", class: "ch-val ch-strong ch-fade" });
    for (const [name, pts, color] of [["RLVR", CURVE.RLVR, RLVR], ["RB", CURVE.RB, RB]]) {
      const d = pts.map(([e, v], i) => `${i ? "L" : "M"}${x(e).toFixed(1)} ${y(v).toFixed(1)}`).join("");
      el("path", { d, fill: "none", stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round", pathLength: 1, class: "ch-line" }, svg);
      pts.forEach(([e, v]) => {
        el("circle", { cx: x(e), cy: y(v), r: 5, fill: color, stroke: "#fff", "stroke-width": 2, class: "ch-pop" }, svg);
        hover(el("circle", { cx: x(e), cy: y(v), r: 14, fill: "transparent" }, svg),
          `<b>${name}</b>, ${e ? e.toLocaleString("en") + " training episodes" : "base harness"}<br>SEC-bench: <b>${v}%</b>`);
      });
      const [le, lv] = pts[pts.length - 1];
      text(svg, x(le) + 9, y(lv) + 18, name, { class: "ch-lab ch-strong" });
    }
    body.appendChild(svg);
  }

  const charts = [["ch-methods", methods], ["ch-gains", gains], ["ch-curve", curve]]
    .map(([id, fn]) => [document.getElementById(id), fn]).filter(([root]) => root);
  function draw() {
    for (const [root, fn] of charts) {
      const body = root.querySelector(".ch-body");
      body.innerHTML = "";
      fn(body, Math.max(300, body.clientWidth));
    }
  }
  draw();
  let last = innerWidth;
  addEventListener("resize", () => { if (Math.abs(innerWidth - last) > 30) { last = innerWidth; draw(); } });
  for (const [root] of charts) {
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { root.classList.add("ch-in"); o.disconnect(); } },
      { threshold: 0.2 }).observe(root);
  }
})();
