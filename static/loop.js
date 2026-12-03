// Animated version of the paper's Fig. 1: one round of RB, replayed for rounds 1-4 of the Gemma-4-31B build.
(() => {
  const T = "Θ";
  const STAGES = [
    { title: "Rollouts", actor: "target model · frozen weights", kind: "exe", out: "patch + trace", steps: [
      "<b>sample</b> <i>B</i> new training vulnerabilities",
      `<b>run</b> ${T}<sub>t</sub> <i>n</i> times per vulnerability`,
      "agent calls <code>bash</code>, tools, <code>restart</code>"] },
    { title: "Grade", actor: "execution oracle", kind: "det", out: "verdict + oracle output", steps: [
      "<b>build</b> the patch in a fresh container",
      "<b>replay</b> the PoV and its variants",
      "<b>rerun</b> with LeakSanitizer and the seed corpus"] },
    { title: "Diagnose", actor: "optimizer agent · sandbox", kind: "opt", out: "recurring failures", steps: [
      "<b>read</b> traces, oracle outputs and fixes<sup>†</sup>",
      "<b>contrast</b> the attempts on a task",
      "<b>test</b> hypotheses in training containers"] },
    { title: "Plan", actor: "optimizer agent", kind: "opt", out: "plans Δ<sup>1</sup>, …, Δ<sup><i>K</i></sup>", steps: [
      "<b>read</b> the ledger and rejected plans",
      "<b>write</b> <i>K</i> plans, one hypothesis each",
      "<b>keep</b> at most <i>b</i> edits per plan"] },
    { title: "Check", actor: "deterministic code", kind: "det", out: "candidates", steps: [
      `<b>apply</b> each plan to a copy ${T}′<sub>k</sub>`,
      "<b>drop</b> edits that name symbols of a fix",
      "<b>run</b> new tools in training images; repair"] },
    { title: "Gate", actor: "paired test", kind: "det", out: null, steps: [
      `<b>run</b> ${T}<sub>t</sub> and every ${T}′<sub>k</sub> <i>m</i> times on gate tasks`,
      "<b>pair</b> by task, <b>pick</b> the best candidate",
      "<b>confirm</b> the gain on fresh runs"] },
  ];
  // Gemma-4-31B build, rounds 1-4 (gain on the gate tasks), as in the paper's figure.
  const ROUNDS = [
    { gain: "+.05", plan: "+ tool replace", ok: true },
    { gain: "+.14", plan: "+ agent fixer", ok: false },
    { gain: "+.03", plan: "edit patcher role", ok: false },
    { gain: "+.33", plan: "edit role: reasoning", ok: true },
  ];
  // Harness after each accepted round.
  const HARNESS = [
    { tools: ["bash"], settings: [], role: "base instructions" },
    { tools: ["bash", "replace"], settings: ["loop guard 3", "restarts 2"], role: "edited in round 1" },
    { tools: ["bash", "replace"], settings: ["loop guard 3", "restarts 2"], role: "edited in rounds 1 and 4" },
  ];

  const root = document.getElementById("rb-loop");
  if (!root) return;
  const $ = (sel) => root.querySelector(sel);

  // Frames: every state the animation passes through, each with its duration (ms).
  const frames = [];
  ROUNDS.forEach((_, r) => {
    STAGES.forEach((s, k) => {
      for (let i = 1; i <= s.steps.length; i++) frames.push({ r, k, i, out: false, ms: 520 });
      frames.push({ r, k, i: s.steps.length, out: true, ms: 750 });
    });
    frames.push({ r, k: 6, done: true, ms: 2600 });
  });

  // Build the static structure once.
  const grid = $(".rb-stages");
  STAGES.forEach((s, k) => {
    const el = document.createElement("div");
    el.className = `rb-stage rb-${s.kind}`;
    el.innerHTML = `<div class="rb-head"><span class="rb-num">${k + 1}</span> ${s.title}</div>
      <div class="rb-actor">${s.actor}</div>
      <ol>${s.steps.map((t) => `<li>${t}</li>`).join("")}</ol>
      <div class="rb-out">${s.out || ""}</div>`;
    el.addEventListener("click", () => { go(frames.findIndex((f) => f.r === cur().r && f.k === k)); pause(); });
    grid.appendChild(el);
  });

  let idx = 0, timer = null, playing = false;
  const cur = () => frames[idx];
  const version = (r, done) => ROUNDS.slice(0, r + (done ? 1 : 0)).filter((x) => x.ok).length;

  function render() {
    const f = cur(), round = ROUNDS[f.r];
    $(".rb-round").innerHTML = `Round ${f.r + 1}`;
    [...grid.children].forEach((el, k) => {
      el.classList.toggle("rb-active", k === f.k);
      el.classList.toggle("rb-past", k < f.k);
      el.classList.toggle("rb-future", k > f.k);
      el.querySelectorAll("li").forEach((li, i) => li.classList.toggle("rb-on", k < f.k || (k === f.k && i < f.i)));
      el.querySelector(".rb-out").classList.toggle("rb-on", k < f.k || (k === f.k && f.out));
    });
    const gate = grid.children[5].querySelector(".rb-out");
    gate.innerHTML = f.k >= 5 && f.out || f.done
      ? (round.ok ? `accept: ${T}<sub>${f.r + 1}</sub> = ${T}′<sub>k⋆</sub>` : `revert: ${T}<sub>${f.r + 1}</sub> = ${T}<sub>${f.r}</sub>`)
      : "accept or revert";
    gate.classList.toggle("rb-ok", !!(f.done || f.k === 5 && f.out) && round.ok);
    gate.classList.toggle("rb-no", !!(f.done || f.k === 5 && f.out) && !round.ok);
    gate.classList.toggle("rb-on", !!(f.done || f.k === 5 && f.out));

    const v = version(f.r, f.done), h = HARNESS[v];
    const fresh = f.done && round.ok;
    const t = f.done ? f.r + 1 : f.r;
    $(".rb-theta").innerHTML = `${T}<sub>${t}</sub>`;
    $(".rb-harness-body").innerHTML =
      `<div><span class="rb-label">agent</span><span class="rb-chip rb-agent">patcher</span></div>
       <div><span class="rb-label">tools</span>${h.tools.map((x) => `<span class="rb-chip rb-tool${fresh && !HARNESS[v - 1].tools.includes(x) ? " rb-new" : ""}">${x}</span>`).join("")}</div>
       <div><span class="rb-label">settings</span>${h.settings.length ? h.settings.map((x) => `<span class="rb-chip${fresh && !HARNESS[v - 1].settings.includes(x) ? " rb-new" : ""}">${x}</span>`).join("") : '<span class="rb-none">default</span>'}</div>
       <div><span class="rb-label">role</span><span class="rb-chip${fresh ? " rb-new" : ""}">${h.role}</span></div>`;
    const n = f.done ? f.r + 1 : f.r;
    $(".rb-ledger-body").innerHTML = ROUNDS.slice(0, n).map((x, i) =>
      `<div class="rb-row${i === n - 1 && f.done ? " rb-new" : ""}"><span>r${i + 1}</span><span class="${x.ok ? "rb-yes" : "rb-x"}">${x.ok ? "✓" : "✗"}</span><span>${x.gain}</span><span>${x.plan}</span></div>`).join("")
      || '<div class="rb-none">no rounds yet</div>';
    $(".rb-play").textContent = playing ? "Pause" : "Play";
  }

  function go(i) { idx = Math.max(0, i) % frames.length; render(); }
  function tick() { timer = setTimeout(() => { go(idx + 1); if (playing) tick(); }, cur().ms); }
  function play() { if (playing) return; playing = true; tick(); render(); }
  function pause() { playing = false; clearTimeout(timer); render(); }

  $(".rb-play").addEventListener("click", () => (playing ? pause() : play()));
  $(".rb-restart").addEventListener("click", () => { pause(); go(0); play(); });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { go(frames.length - 1); return; }
  go(0);
  // Play only while the figure is on screen.
  new IntersectionObserver(([e]) => (e.isIntersecting ? play() : pause()), { threshold: 0.3 }).observe(root);
})();
