// 60fps 动作、物理与解压冲榜游戏模块（v20）：双人10秒大乱斗、霓虹冰球、物理合成大球、精准叠高楼（支持联机竞速）、成语破译
import { createModeShell } from './online-shell.js?v=19';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* ==================== 1. 双人 10 秒大乱斗合集（面对面上下分屏） ==================== */
export function mountPartyDuel(root, ctx) {
  let mode = 'tug', s1 = 0, s2 = 0, active = false, timer = 0;
  let rope = 50, flashReady = false, flashTimer = 0, swStart = 0, p1Stop = null, p2Stop = null;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const scoreEl = el('div', 'mg-othello-score');
  const modeBar = el('div', 'mg-tools');
  const mTug = el('button', 'lvl-pill is-hot', '⚡ 极速拔河');
  const mFlash = el('button', 'lvl-pill', '🎯 闪电抢点');
  const mWatch = el('button', 'lvl-pill', '⏱ 盲猜 5.00s');
  modeBar.append(mTug, mFlash, mWatch);
  head.append(scoreEl, modeBar);

  const arena = el('div', 'mg-duel-arena');
  const padTop = el('button', 'mg-duel-pad is-top'); padTop.type = 'button';
  const mid = el('div', 'mg-duel-mid');
  const padBot = el('button', 'mg-duel-pad is-bot'); padBot.type = 'button';
  arena.append(padTop, mid, padBot);
  wrap.append(head, arena);
  root.replaceChildren(wrap);

  function updateScore() {
    scoreEl.innerHTML = `<span class="ot-tag cn-r">红方(上/W) ${s1}</span><span class="ot-tag cn-b">蓝方(下/↑) ${s2}</span>`;
  }

  function clearTimers() { clearInterval(timer); clearTimeout(flashTimer); }

  function startRound() {
    clearTimers();
    active = true;
    if (mode === 'tug') {
      rope = 50;
      padTop.innerHTML = '<strong>红方狂点！</strong><small>键盘 W 键</small>';
      padBot.innerHTML = '<strong>蓝方狂点！</strong><small>键盘 ↑ 键</small>';
      paintTug();
    } else if (mode === 'flash') {
      flashReady = false;
      mid.innerHTML = '<strong class="duel-big">等待变金… 别抢跑！</strong>';
      padTop.innerHTML = '<strong>红方准备</strong><small>变金立刻点</small>';
      padBot.innerHTML = '<strong>蓝方准备</strong><small>变金立刻点</small>';
      flashTimer = setTimeout(() => {
        flashReady = true; ctx.sfx('drop');
        mid.innerHTML = '<strong class="duel-big is-go">⚡ 立刻抢点！</strong>';
      }, 1400 + Math.random() * 2400);
    } else {
      p1Stop = null; p2Stop = null; swStart = performance.now();
      padTop.innerHTML = '<strong>红方停表</strong><small>默数 5.00 秒</small>';
      padBot.innerHTML = '<strong>蓝方停表</strong><small>默数 5.00 秒</small>';
      mid.innerHTML = '<strong class="duel-big">⏱ 计时中…（2秒后隐身）</strong>';
      timer = setInterval(() => {
        const t = (performance.now() - swStart) / 1000;
        if (t < 2) mid.innerHTML = `<strong class="duel-big">${t.toFixed(2)}s</strong>`;
        else mid.innerHTML = '<strong class="duel-big">?.??s（靠感觉停！）</strong>';
      }, 60);
    }
  }

  function paintTug() {
    mid.innerHTML = `<div class="tug-bar"><i style="width:${rope}%"></i></div><small>拉到 100% 或 0% 即胜！</small>`;
  }

  function finish(winner, msg) {
    clearTimers(); active = false;
    if (winner === 1) s1++; else if (winner === 2) s2++;
    updateScore(); ctx.sfx('win');
    mid.innerHTML = `<strong class="duel-big">${msg}</strong>`;
    const again = el('button', 'btn btn-seal sm', '下一回合');
    again.onclick = startRound;
    mid.append(again);
  }

  function press(who) {
    if (!active) return;
    if (mode === 'tug') {
      rope += who === 1 ? 6 : -6;
      ctx.sfx('drop'); paintTug();
      if (rope >= 100) finish(1, '🏆 红方拔河获胜！');
      else if (rope <= 0) finish(2, '🏆 蓝方拔河获胜！');
    } else if (mode === 'flash') {
      if (!flashReady) finish(who === 1 ? 2 : 1, `🚨 ${who === 1 ? '红方' : '蓝方'}抢跑犯规！对手得分`);
      else finish(who, `⚡ ${who === 1 ? '红方' : '蓝方'}闪电抢点胜！`);
    } else {
      const t = (performance.now() - swStart) / 1000;
      if (who === 1 && p1Stop == null) { p1Stop = t; padTop.innerHTML = `<strong>红方已停</strong><small>等待对手</small>`; ctx.sfx('drop'); }
      if (who === 2 && p2Stop == null) { p2Stop = t; padBot.innerHTML = `<strong>蓝方已停</strong><small>等待对手</small>`; ctx.sfx('drop'); }
      if (p1Stop != null && p2Stop != null) {
        const d1 = Math.abs(p1Stop - 5), d2 = Math.abs(p2Stop - 5);
        const w = d1 < d2 ? 1 : d2 < d1 ? 2 : 0;
        finish(w, `红 ${p1Stop.toFixed(2)}s vs 蓝 ${p2Stop.toFixed(2)}s · ${w === 1 ? '红方胜' : w === 2 ? '蓝方胜' : '平局'}`);
      }
    }
  }

  padTop.onpointerdown = e => { e.preventDefault(); press(1); };
  padBot.onpointerdown = e => { e.preventDefault(); press(2); };
  const onKey = e => {
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'w') press(1);
    else if (e.key === 'ArrowUp') { e.preventDefault(); press(2); }
  };
  window.addEventListener('keydown', onKey);

  function setMode(m, btn) {
    mode = m;
    [mTug, mFlash, mWatch].forEach(b => b.classList.toggle('is-hot', b === btn));
    startRound();
  }
  mTug.onclick = () => setMode('tug', mTug);
  mFlash.onclick = () => setMode('flash', mFlash);
  mWatch.onclick = () => setMode('watch', mWatch);

  updateScore(); startRound();
  return () => { clearTimers(); window.removeEventListener('keydown', onKey); };
}

/* ==================== 2. 霓虹冰球对战（60fps 物理碰撞） ==================== */
export function mountAirHockey(root, ctx) {
  let vsAI = true, aiHard = false, s1 = 0, s2 = 0, winner = 0, raf = 0;
  const W = 420, H = 620, GOAL = 140, WIN_SCORE = 7;
  const p1 = { x: W / 2, y: H - 80, r: 28, tx: W / 2, ty: H - 80 };
  const p2 = { x: W / 2, y: 80, r: 28, tx: W / 2, ty: 80 };
  const puck = { x: W / 2, y: H / 2, vx: 0, vy: 4.5, r: 16 };
  const sparks = [];

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const scoreEl = el('div', 'mg-othello-score');
  const ctrlRow = el('div', 'mg-tools');
  const modeBtn = el('button', 'sub-btn', '模式：人机');
  const diffBtn = el('button', 'sub-btn', 'AI：标准');
  const resetBtn = el('button', 'sub-btn', '重开');
  ctrlRow.append(modeBtn, diffBtn, resetBtn);
  head.append(scoreEl, ctrlRow);

  const canvas = el('canvas', 'mg-hockey-canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const note = el('p', 'mg-note', '率先攻入 7 球获胜！鼠标/手指拖动下方金色击球器撞击冰球');
  wrap.append(head, canvas, note);
  root.replaceChildren(wrap);

  function updateScore() { scoreEl.innerHTML = `<span class="ot-tag cn-r">上方 ${s2}</span><span class="ot-tag cn-b">下方 ${s1}</span>`; }
  function resetPuck(dir) { puck.x = W / 2; puck.y = H / 2; puck.vx = (Math.random() - 0.5) * 4; puck.vy = dir * 5; }
  function restart() { s1 = 0; s2 = 0; winner = 0; updateScore(); resetPuck(1); }
  function burst(x, y, col) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.28, sp = 2 + Math.random() * 4.8;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, col });
    }
  }

  function collide(mallet, col) {
    const dx = puck.x - mallet.x, dy = puck.y - mallet.y, dist = Math.hypot(dx, dy), min = puck.r + mallet.r;
    if (dist < min && dist > 0.001) {
      const nx = dx / dist, ny = dy / dist;
      puck.x = mallet.x + nx * min; puck.y = mallet.y + ny * min;
      const speed = Math.min(14, Math.max(7.4, Math.hypot(puck.vx, puck.vy) * 1.08));
      puck.vx = nx * speed + (mallet.tx - mallet.x) * 0.22;
      puck.vy = ny * speed + (mallet.ty - mallet.y) * 0.22;
      ctx.sfx('drop'); burst(puck.x, puck.y, col);
    }
  }

  function pointerToCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  }
  canvas.onpointermove = e => {
    if (winner) return;
    const [x, y] = pointerToCanvas(e);
    if (y >= H / 2 || vsAI) { p1.tx = Math.max(p1.r, Math.min(W - p1.r, x)); p1.ty = Math.max(H / 2 + p1.r, Math.min(H - p1.r, y)); }
    else { p2.tx = Math.max(p2.r, Math.min(W - p2.r, x)); p2.ty = Math.max(p2.r, Math.min(H / 2 - p2.r, y)); }
  };
  canvas.onpointerdown = e => { if (winner) { restart(); return; } canvas.onpointermove(e); };

  function tick() {
    raf = requestAnimationFrame(tick);
    if (!winner) {
      p1.x += (p1.tx - p1.x) * 0.42; p1.y += (p1.ty - p1.y) * 0.42;
      if (vsAI) {
        const cap = aiHard ? 9.2 : 6.2;
        const targetX = puck.y < H * 0.68 ? puck.x : W / 2;
        const targetY = puck.y < H * 0.5 ? Math.max(46, puck.y - 24) : 82;
        p2.x += Math.max(-cap, Math.min(cap, (targetX - p2.x) * (aiHard ? 0.22 : 0.14)));
        p2.y += Math.max(-cap, Math.min(cap, (targetY - p2.y) * (aiHard ? 0.2 : 0.14)));
        p2.tx = p2.x; p2.ty = p2.y;
      } else {
        p2.x += (p2.tx - p2.x) * 0.42; p2.y += (p2.ty - p2.y) * 0.42;
      }

      puck.x += puck.vx; puck.y += puck.vy;
      puck.vx *= 0.994; puck.vy *= 0.994;
      if (puck.x < puck.r) { puck.x = puck.r; puck.vx = Math.abs(puck.vx); ctx.sfx('drop'); }
      if (puck.x > W - puck.r) { puck.x = W - puck.r; puck.vx = -Math.abs(puck.vx); ctx.sfx('drop'); }

      const inGoal = Math.abs(puck.x - W / 2) < GOAL / 2;
      if (puck.y < puck.r) {
        if (inGoal) { s1++; updateScore(); ctx.sfx('win'); burst(puck.x, 12, '#f0cf8b'); if (s1 >= WIN_SCORE) winner = 1; else resetPuck(-1); }
        else { puck.y = puck.r; puck.vy = Math.abs(puck.vy); ctx.sfx('drop'); }
      }
      if (puck.y > H - puck.r) {
        if (inGoal) { s2++; updateScore(); ctx.sfx('win'); burst(puck.x, H - 12, '#e84e35'); if (s2 >= WIN_SCORE) winner = 2; else resetPuck(1); }
        else { puck.y = H - puck.r; puck.vy = -Math.abs(puck.vy); ctx.sfx('drop'); }
      }
      collide(p1, '#f0cf8b'); collide(p2, '#e84e35');
    }

    g.fillStyle = '#110f0c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(212,173,100,0.22)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 58, 0, 6.283); g.stroke();
    g.fillStyle = 'rgba(232,78,53,0.38)'; g.fillRect((W - GOAL) / 2, 0, GOAL, 8);
    g.fillStyle = 'rgba(240,207,139,0.38)'; g.fillRect((W - GOAL) / 2, H - 8, GOAL, 8);

    const drawDisc = (x, y, r, fill, stroke) => {
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = fill; g.fill();
      g.lineWidth = 3; g.strokeStyle = stroke; g.stroke();
    };
    drawDisc(p2.x, p2.y, p2.r, '#2a1614', '#e84e35');
    drawDisc(p1.x, p1.y, p1.r, '#2a2216', '#f0cf8b');
    drawDisc(puck.x, puck.y, puck.r, '#f6f0e4', '#d4ad64');

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]; sp.x += sp.vx; sp.y += sp.vy; sp.life -= 0.04;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      g.globalAlpha = sp.life; g.fillStyle = sp.col; g.beginPath(); g.arc(sp.x, sp.y, 2.5, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
    if (winner) {
      g.fillStyle = 'rgba(11,9,7,0.68)'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f0cf8b'; g.font = '700 28px serif'; g.textAlign = 'center';
      g.fillText(winner === 1 ? '🏆 下方获胜！' : '🏆 上方获胜！', W / 2, H / 2 - 12);
      g.fillStyle = '#b8ae9c'; g.font = '14px sans-serif';
      g.fillText('点击球台立即再战一局', W / 2, H / 2 + 24);
    }
  }

  modeBtn.onclick = () => { vsAI = !vsAI; modeBtn.textContent = vsAI ? '模式：人机' : '模式：双人'; diffBtn.hidden = !vsAI; restart(); };
  diffBtn.onclick = () => { aiHard = !aiHard; diffBtn.textContent = aiHard ? 'AI：大师' : 'AI：标准'; restart(); };
  resetBtn.onclick = restart;
  updateScore(); tick();
  return () => cancelAnimationFrame(raf);
}

/* ==================== 3. 物理合成大球 · 玛卡巴卡版 ==================== */
const BALLS = [
  { r: 16, col: '#94a3b8', lbl: '珠' }, { r: 21, col: '#38bdf8', lbl: '蓝' },
  { r: 26, col: '#3eb881', lbl: '玉' }, { r: 32, col: '#f5a623', lbl: '金' },
  { r: 38, col: '#fb7185', lbl: '桃' }, { r: 45, col: '#a855f7', lbl: '紫' },
  { r: 53, col: '#ef4022', lbl: '炎' }, { r: 62, col: '#f6f0e4', lbl: '白' },
  { r: 72, col: '#f0cf8b', lbl: '王' },
];

export function mountMergeFruit(root, ctx) {
  const W = 400, H = 540, DANGER_Y = 92;
  let bodies = [], pops = [], score = 0, best = Number(localStorage.getItem('wzq.merge.best') || 0);
  let nextTier = 0, dropX = W / 2, cool = 0, dangerFrames = 0, over = false, raf = 0;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const scoreEl = el('span', 'mg-badge', `得分 0 · 最高 ${best}`);
  const resetBtn = el('button', 'sub-btn', '重新开始');
  head.append(el('h3', 'mg-title', '物理合成大球'), scoreEl, resetBtn);

  const canvas = el('canvas', 'mg-merge-canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const note = el('p', 'mg-note', '左右移动选定落点，点击落下！别让球堆超过顶部红线 3 秒！');
  wrap.append(head, canvas, note);
  root.replaceChildren(wrap);

  function reset() {
    bodies = []; pops = []; score = 0; dangerFrames = 0; over = false;
    scoreEl.textContent = `得分 0 · 最高 ${best}`;
  }
  function spawn(x) {
    if (over) { reset(); return; }
    if (cool > 0) return;
    const t = nextTier, r = BALLS[t].r;
    bodies.push({ x: Math.max(r, Math.min(W - r, x)), y: 54, vx: (Math.random() - 0.5) * 0.6, vy: 0, t, r, age: 0 });
    nextTier = Math.floor(Math.random() * 4);
    cool = 18; ctx.sfx('drop');
  }

  canvas.onpointermove = e => {
    const rect = canvas.getBoundingClientRect();
    dropX = (e.clientX - rect.left) * (W / rect.width);
  };
  canvas.onpointerdown = e => {
    const rect = canvas.getBoundingClientRect();
    dropX = (e.clientX - rect.left) * (W / rect.width);
    spawn(dropX);
  };

  function tick() {
    raf = requestAnimationFrame(tick);
    if (cool > 0) cool--;

    if (!over) {
      let overflow = false;
      for (const b of bodies) {
        b.age++; b.vy += 0.36; b.x += b.vx; b.y += b.vy;
        b.vx *= 0.992; b.vy *= 0.996;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.45; }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.45; }
        if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.22; b.vx *= 0.9; }
        if (b.age > 55 && b.y - b.r < DANGER_Y) overflow = true;
      }
      if (overflow) { dangerFrames++; if (dangerFrames > 160) { over = true; ctx.toast(`堆满溢出了！最终得分 ${score}`); } }
      else dangerFrames = Math.max(0, dangerFrames - 3);

      const removed = new Set(), added = [];
      for (let i = 0; i < bodies.length; i++) {
        if (removed.has(i)) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          if (removed.has(j)) continue;
          const a = bodies[i], b = bodies[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
          if (d < min && d > 0.001) {
            if (a.t === b.t && a.t < BALLS.length - 1) {
              removed.add(i); removed.add(j);
              const nt = a.t + 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
              added.push({ x: mx, y: my, vx: 0, vy: -2.2, t: nt, r: BALLS[nt].r, age: 40 });
              for (let k = 0; k < 14; k++) {
                const ang = (6.283 * k) / 14, sp = 1.6 + Math.random() * 3.2;
                pops.push({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1, col: BALLS[nt].col });
              }
              score += (nt + 1) * 10;
              if (score > best) { best = score; localStorage.setItem('wzq.merge.best', String(best)); }
              scoreEl.textContent = `得分 ${score} · 最高 ${best}`;
              ctx.sfx('win');
              break;
            }
            const nx = dx / d, ny = dy / d, ov = (min - d) * 0.52;
            a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
            const rvx = b.vx - a.vx, rvy = b.vy - a.vy, sep = rvx * nx + rvy * ny;
            if (sep < 0) {
              const imp = -sep * 0.56;
              a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
            }
          }
        }
      }
      if (removed.size) bodies = bodies.filter((_, idx) => !removed.has(idx)).concat(added);
    }

    g.fillStyle = '#12100d'; g.fillRect(0, 0, W, H);
    g.strokeStyle = dangerFrames > 15 ? 'rgba(232,78,53,0.85)' : 'rgba(212,173,100,0.24)';
    g.lineWidth = dangerFrames > 15 ? 2.5 : 1.2;
    g.setLineDash([6, 6]); g.beginPath(); g.moveTo(0, DANGER_Y); g.lineTo(W, DANGER_Y); g.stroke(); g.setLineDash([]);
    if (!over) {
      const nxt = BALLS[nextTier];
      const px = Math.max(nxt.r, Math.min(W - nxt.r, dropX));
      g.strokeStyle = 'rgba(240,207,139,0.22)'; g.beginPath(); g.moveTo(px, 54); g.lineTo(px, H); g.stroke();
      g.beginPath(); g.arc(px, 42, nxt.r, 0, 6.283); g.fillStyle = nxt.col; g.globalAlpha = 0.78; g.fill(); g.globalAlpha = 1;
    }
    for (const b of bodies) {
      const spec = BALLS[b.t];
      const grad = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.28, spec.col); grad.addColorStop(1, '#1a1510');
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fillStyle = grad; g.fill();
      g.fillStyle = '#14110e'; g.font = `700 ${Math.max(12, Math.round(b.r * 0.52))}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(spec.lbl, b.x, b.y + 1);
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.045;
      if (p.life <= 0) { pops.splice(i, 1); continue; }
      g.globalAlpha = p.life; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 3, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
    if (over) {
      g.fillStyle = 'rgba(11,9,7,0.7)'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f0cf8b'; g.font = '700 28px serif'; g.textAlign = 'center';
      g.fillText(`本局得分：${score}`, W / 2, H / 2 - 12);
      g.fillStyle = '#b8ae9c'; g.font = '14px sans-serif';
      g.fillText('点击画面立即重新挑战', W / 2, H / 2 + 24);
    }
  }

  resetBtn.onclick = reset;
  tick();
  return () => cancelAnimationFrame(raf);
}

/* ==================== 4. 精准叠高楼（Stack 3D · 切片物理 + 联机高度竞速） ==================== */
function createStackEngine(canvas, ctx, onProgress) {
  const W = 400, H = 520, BH = 26;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  let stack = [], debris = [], cur = null, over = false, streak = 0, maxStreak = 0, raf = 0;

  const colorFor = i => `hsl(${(36 + i * 16) % 360}, 68%, 56%)`;

  function spawnNext() {
    const top = stack[stack.length - 1];
    const dir = stack.length % 2 === 0 ? 1 : -1;
    const speed = Math.min(6.4, 2.7 + stack.length * 0.14);
    cur = { x: dir > 0 ? 10 : W - top.w - 10, w: top.w, vx: dir * speed, c: colorFor(stack.length) };
  }

  function start() {
    stack = [{ x: 110, w: 180, c: colorFor(0) }];
    debris = []; over = false; streak = 0; maxStreak = 0;
    spawnNext();
    onProgress({ level: 0, streak: 0, maxStreak: 0, over: false, fresh: true });
  }

  function drop() {
    if (over) { start(); return; }
    if (!cur) return;
    const top = stack[stack.length - 1];
    const left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w);
    const overlap = right - left;
    const camY = Math.max(0, (stack.length - 11) * BH);
    const curY = H - 50 - stack.length * BH + camY;
    if (overlap <= 4) {
      debris.push({ x: cur.x, y: curY, w: cur.w, vx: cur.vx * 0.4, vy: -1, c: cur.c, a: 1 });
      over = true; cur = null;
      const lv = stack.length - 1;
      ctx.toast(`倒塌啦！共叠了 ${lv} 层`);
      onProgress({ level: lv, streak, maxStreak, over: true, fresh: false });
      return;
    }
    const perfect = Math.abs(cur.x - top.x) < 6;
    if (!perfect) {
      streak = 0;
      const cutX = cur.x < top.x ? cur.x : top.x + top.w;
      const cutW = cur.w - overlap;
      debris.push({ x: cutX, y: curY, w: cutW, vx: cur.x < top.x ? -1.8 : 1.8, vy: -1.5, c: cur.c, a: 1 });
    } else {
      streak++;
      if (streak > maxStreak) maxStreak = streak;
    }
    stack.push({ x: perfect ? top.x : left, w: perfect ? top.w : overlap, c: cur.c, perfect });
    const lv = stack.length - 1;
    ctx.sfx(perfect ? 'win' : 'drop');
    if (perfect) ctx.toast(streak > 1 ? `✨ 完美连击 ×${streak}！` : '✨ 完美对齐！');
    onProgress({ level: lv, streak, maxStreak, over: false, fresh: false });
    spawnNext();
  }

  canvas.onpointerdown = e => { e.preventDefault(); drop(); };
  const onKey = e => {
    const tag = e.target;
    if (tag?.closest?.('input,textarea,select')) return;
    if (e.code === 'Space') { e.preventDefault(); drop(); }
  };
  window.addEventListener('keydown', onKey);

  function tick() {
    raf = requestAnimationFrame(tick);
    if (cur && !over) {
      cur.x += cur.vx;
      if (cur.x <= 6) { cur.x = 6; cur.vx = Math.abs(cur.vx); }
      if (cur.x + cur.w >= W - 6) { cur.x = W - 6 - cur.w; cur.vx = -Math.abs(cur.vx); }
    }
    g.fillStyle = '#110f0c'; g.fillRect(0, 0, W, H);
    const camY = Math.max(0, (stack.length - 11) * BH);
    const drawBlock = (b, idx) => {
      const y = H - 50 - idx * BH + camY;
      if (y > H + 30 || y < -30) return;
      g.fillStyle = b.c; g.fillRect(b.x, y, b.w, BH - 2);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(b.x, y, b.w, 4);
      if (b.perfect) { g.strokeStyle = '#f0cf8b'; g.lineWidth = 2; g.strokeRect(b.x, y, b.w, BH - 2); }
    };
    stack.forEach(drawBlock);
    if (cur) drawBlock(cur, stack.length);
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i]; d.vy += 0.35; d.x += d.vx; d.y += d.vy; d.a -= 0.025;
      if (d.a <= 0 || d.y > H + 40) { debris.splice(i, 1); continue; }
      g.globalAlpha = d.a; g.fillStyle = d.c; g.fillRect(d.x, d.y, d.w, BH - 2);
    }
    g.globalAlpha = 1;
    if (over) {
      g.fillStyle = 'rgba(11,9,7,0.62)'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f0cf8b'; g.font = '700 26px serif'; g.textAlign = 'center';
      g.fillText(`最终高度：${stack.length - 1} 层`, W / 2, H / 2 - 10);
      g.fillStyle = '#b8ae9c'; g.font = '14px sans-serif';
      g.fillText('点击画面立即再来一局', W / 2, H / 2 + 24);
    }
  }

  start(); tick();
  return {
    reset: start,
    destroy: () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); },
  };
}

export function mountStackTower(root, ctx) {
  let onlineEngine = null;
  let onlineRound = 0;

  const shellCleanup = createModeShell(root, 'stack-tower', '精准叠高楼 3D', ctx, (host) => {
    if (onlineEngine) { onlineEngine.destroy(); onlineEngine = null; }
    let best = Number(localStorage.getItem('wzq.stack.best') || 0);

    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    const stat = el('span', 'mg-badge', `第 0 层 · 最高 ${best}`);
    const resetBtn = el('button', 'sub-btn', '重新叠塔');
    head.append(el('h3', 'mg-title', '精准叠高楼'), stat, resetBtn);

    const canvas = el('canvas', 'mg-merge-canvas');
    const note = el('p', 'mg-note', '点击屏幕或按空格键精准放下滑动方块，完美对齐触发金光连击！');
    wrap.append(head, canvas, note);
    host.replaceChildren(wrap);

    const eng = createStackEngine(canvas, ctx, ({ level, streak }) => {
      if (level > best) { best = level; localStorage.setItem('wzq.stack.best', String(best)); }
      stat.textContent = `第 ${level} 层` + (streak > 1 ? ` · 连击×${streak}` : '') + ` · 最高 ${best}`;
    });
    resetBtn.onclick = eng.reset;
    return () => eng.destroy();
  }, (stageEl, state, push) => {
    const p = state.payload || {};
    const round = p.round || 1;
    const scores = p.scores || {};
    const isSpec = state.me?.role === 'spectator';

    if (!stageEl._raceRefs) {
      stageEl.replaceChildren();
      const head = el('div', 'mg-head');
      const roundBadge = el('span', 'mg-badge');
      const myStat = el('span', 'mg-badge');
      const hostBtn = el('button', 'btn btn-ivory sm', '🔄 开启新一轮竞速');
      head.append(el('h3', 'mg-title', '全房叠高楼实时竞速'), roundBadge, myStat, hostBtn);

      const raceWrap = el('div', 'mg-race-layout');
      const board = el('div', 'mg-race-board');
      raceWrap.append(board);

      let canvas = null;
      if (!isSpec) {
        const playCol = el('div', 'mg-race-play');
        canvas = el('canvas', 'mg-merge-canvas');
        playCol.append(canvas, el('p', 'mg-note', '点击画面或按空格落块，成绩实时同步至全房天梯榜！'));
        raceWrap.append(playCol);
      }

      stageEl.append(head, raceWrap);
      stageEl._raceRefs = { roundBadge, myStat, hostBtn, board, pushRef: push, roundRef: round };

      if (canvas) {
        let lastSent = 0, myBestInRound = 0;
        if (onlineEngine) onlineEngine.destroy();
        onlineEngine = createStackEngine(canvas, ctx, ({ level, streak, maxStreak, over, fresh }) => {
          if (fresh) { myStat.textContent = `本轮最高 ${myBestInRound} 层`; return; }
          if (level > myBestInRound) myBestInRound = level;
          myStat.textContent = `当前 ${level} 层 · 本轮最高 ${myBestInRound} 层` + (streak > 1 ? ` · 连击×${streak}` : '');
          const now = Date.now();
          if (over || level <= 2 || now - lastSent >= 900) {
            lastSent = now;
            stageEl._raceRefs.pushRef({
              phase: 'playing',
              scoreEntry: {
                name: state.me?.name || ctx.name(),
                cur: level,
                best: myBestInRound,
                streak: maxStreak,
                over,
              },
            });
          }
        });
        stageEl._raceRefs.resetBest = () => { myBestInRound = 0; onlineEngine?.reset(); };
      }
      onlineRound = round;
    }

    const refs = stageEl._raceRefs;
    refs.pushRef = push;
    refs.roundBadge.textContent = `第 ${round} 轮竞速`;
    refs.hostBtn.hidden = !state.isHost;
    refs.hostBtn.onclick = () => push({ phase: 'playing', payload: { round: round + 1, scores: {} } });

    if (round !== onlineRound) {
      onlineRound = round;
      refs.resetBest?.();
      ctx.toast(`第 ${round} 轮全房叠高楼竞速开始！`);
    }

    const entries = Object.values(scores).sort((a, b) => (b.best - a.best) || (b.cur - a.cur));
    const topMax = Math.max(10, ...entries.map(e => e.best || 0));
    refs.board.replaceChildren();
    const bTitle = el('div', 'mg-race-head', '🏆 实时高度天梯榜');
    refs.board.append(bTitle);
    if (!entries.length) {
      refs.board.append(el('p', 'mg-note', '等待玩家落块冲榜，快抢先叠出第一层！'));
    } else {
      entries.forEach((e, i) => {
        const row = el('div', 'mg-race-row');
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const topLine = el('div', 'mg-race-top');
        topLine.append(
          el('strong', '', `${medal} ${e.name}`),
          el('span', '', `${e.best} 层${e.over ? ' · 已封顶' : `（正叠 ${e.cur} 层）`}${e.streak > 1 ? ` · 🔥×${e.streak}` : ''}`)
        );
        const bar = el('div', 'mg-race-bar');
        const fill = el('i');
        fill.style.width = `${Math.max(6, Math.round(((e.best || 0) / topMax) * 100))}%`;
        bar.append(fill);
        row.append(topLine, bar);
        refs.board.append(row);
      });
    }
  }, { offlineLabel: '🏗️ 单人叠塔冲榜' });

  return () => {
    if (onlineEngine) { onlineEngine.destroy(); onlineEngine = null; }
    shellCleanup();
  };
}

/* ==================== 5. 每日破译 · 中文成语 Wordle ==================== */
const IDIOMS = [
  '一举两得','画蛇添足','守株待兔','掩耳盗铃','亡羊补牢','拔苗助长','刻舟求剑','狐假虎威',
  '对牛弹琴','井底之蛙','卧薪尝胆','破釜沉舟','纸上谈兵','指鹿为马','画龙点睛','胸有成竹',
  '水落石出','雪中送炭','锦上添花','半途而废','坚持不懈','专心致志','一丝不苟','精益求精',
  '马到成功','一帆风顺','万事如意','心想事成','风和日丽','春暖花开','鸟语花香','山清水秀',
  '海阔天空','自由自在','欢天喜地','兴高采烈','喜出望外','眉开眼笑','大吃一惊','目瞪口呆',
  '不可思议','理直气壮','义不容辞','全心全意','同心协力','齐心协力','众志成城','百战百胜',
];

export function mountIdiomWordle(root, ctx) {
  let target = '', rows = [], over = false;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const title = el('h3', 'mg-title', '成语密码破译');
  const badge = el('span', 'mg-badge', '6 次机会');
  head.append(title, badge);
  const note = el('p', 'mg-note', '输入四字成语破译谜底：绿色=字与位置都对 · 金色=有此字但位置不对');
  const grid = el('div', 'mg-wordle-grid');
  const form = el('form', 'command-line mg-wordle-form');
  const inp = el('input', ''); inp.maxLength = 4; inp.placeholder = '输入四字成语，如：马到成功';
  const submit = el('button', 'btn btn-seal sm', '提交'); submit.type = 'submit';
  const hintBtn = el('button', 'sub-btn', '提示一字'); hintBtn.type = 'button';
  const shareBtn = el('button', 'sub-btn', '分享战绩'); shareBtn.type = 'button';
  const newBtn = el('button', 'sub-btn', '换一题'); newBtn.type = 'button';
  form.append(inp, submit);
  const tools = el('div', 'mg-tools');
  tools.append(hintBtn, shareBtn, newBtn);
  wrap.append(head, note, grid, form, tools);
  root.replaceChildren(wrap);

  hintBtn.onclick = () => {
    const pos = Math.floor(Math.random() * 4);
    ctx.toast(`提示：第 ${pos + 1} 个字是「${target[pos]}」`);
  };
  shareBtn.onclick = () => {
    if (!rows.length) { ctx.toast('先猜一次再分享战绩吧'); return; }
    const map = { hit: '🟩', near: '🟨', miss: '⬛' };
    const text = `成语密码破译 (${rows.length}/6)\n` + rows.map(r => r.st.map(s => map[s]).join('')).join('\n');
    navigator.clipboard?.writeText(text);
    ctx.toast('战绩方块已复制，快发给朋友！');
  };

  function start() {
    target = IDIOMS[Math.floor(Math.random() * IDIOMS.length)];
    rows = []; over = false; inp.value = ''; inp.disabled = false;
    badge.textContent = '剩余 6 次';
    draw();
  }

  function judge(guess) {
    const res = ['miss','miss','miss','miss'], pool = target.split('');
    for (let i = 0; i < 4; i++) if (guess[i] === target[i]) { res[i] = 'hit'; pool[i] = ''; }
    for (let i = 0; i < 4; i++) if (res[i] === 'miss') {
      const k = pool.indexOf(guess[i]);
      if (k !== -1) { res[i] = 'near'; pool[k] = ''; }
    }
    return res;
  }

  function draw() {
    grid.replaceChildren();
    for (let r = 0; r < 6; r++) {
      const rowEl = el('div', 'mg-w-row');
      const item = rows[r];
      for (let c = 0; c < 4; c++) {
        const cell = el('span', 'mg-w-cell' + (item ? ' is-' + item.st[c] : ''), item ? item.g[c] : '');
        rowEl.append(cell);
      }
      grid.append(rowEl);
    }
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (over) return;
    const g = inp.value.trim();
    if (!/^[\u4e00-\u9fa5]{4}$/.test(g)) { ctx.toast('请输入 4 个汉字组成的成语'); return; }
    const st = judge(g);
    rows.push({ g, st }); inp.value = ''; ctx.sfx('drop');
    if (g === target) {
      over = true; inp.disabled = true; badge.textContent = `🎉 第 ${rows.length} 次破译成功！`;
      ctx.sfx('win'); ctx.toast(`破译成功！【${target}】`);
    } else if (rows.length >= 6) {
      over = true; inp.disabled = true; badge.textContent = `谜底：${target}`;
      ctx.toast(`次数用尽，谜底是【${target}】`);
    } else {
      badge.textContent = `剩余 ${6 - rows.length} 次`;
    }
    draw();
  };
  newBtn.onclick = start;
  start();
  return () => {};
}
