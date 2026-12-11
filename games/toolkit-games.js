// 聚会整活与桌面互动工具游戏（v19）：幸运大转盘（支持联机）、多人摇骰比大小（支持联机）、天选抽签点名、3D真心话大冒险（支持联机）、幸运转酒瓶
import { createModeShell } from './online-shell.js?v=19';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* ==================== 1. 幸运大转盘（物理惯性 + 自定义选项 + 预设主题） ==================== */
const WHEEL_PRESETS = {
  '聚会惩罚': ['喝一杯水/饮料','模仿动物叫5秒','夸右边的人3句','做5个深蹲','唱两句歌','免罚·指定别人','真心话1题','再转一次'],
  '谁请奶茶': ['1号请客','2号请客','3号请客','4号请客','AA平摊','老板免单','猜拳决胜','全员加料'],
  '今晚吃啥': ['海底捞火锅','烧烤烤串','日料寿司','川菜小炒','炸鸡汉堡','麻辣烫','广式茶点','轻食沙拉'],
  '随机奖惩': ['大吉·免单','指定一人表演','表演才艺','发个小红包','换座位','干杯🍻','幸运加倍','社死挑战'],
};
const WHEEL_COLS = ['#c83b26','#2353d6','#d4a052','#2e8b57','#7c3aed','#b45309','#0f766e','#be185d'];

function drawWheelCanvas(canvas, items, angle) {
  const g = canvas.getContext('2d');
  const W = canvas.width, cx = W / 2, cy = W / 2, r = W / 2 - 14;
  g.clearRect(0, 0, W, W);
  g.beginPath(); g.arc(cx, cy, r + 8, 0, 6.283);
  g.fillStyle = '#241e17'; g.fill();
  g.lineWidth = 4; g.strokeStyle = '#d4ad64'; g.stroke();

  const n = items.length, step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a0 = angle + i * step - Math.PI / 2, a1 = a0 + step;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath();
    g.fillStyle = WHEEL_COLS[i % WHEEL_COLS.length]; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(246,240,228,0.42)'; g.stroke();
    g.save();
    g.translate(cx, cy); g.rotate(a0 + step / 2);
    g.fillStyle = '#fffaf2'; g.font = `700 ${n > 8 ? 13 : 15}px sans-serif`;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillText(items[i].slice(0, 8), r - 18, 0);
    g.restore();
  }
  for (let i = 0; i < n; i++) {
    const a = angle + i * step - Math.PI / 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3), 3.2, 0, 6.283);
    g.fillStyle = '#f0cf8b'; g.fill();
  }
}

export function mountSpinWheel(root, ctx) {
  let onlineLastSpin = 0;
  return createModeShell(root, 'spin-wheel', '幸运大转盘', ctx, (host) => {
    let items = JSON.parse(localStorage.getItem('wzq.wheel.items') || 'null') || [...WHEEL_PRESETS['聚会惩罚']];
    let angle = 0, vel = 0, spinning = false, raf = 0, lastSlice = -1;

    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    const title = el('h3', 'mg-title', '幸运大转盘');
    const resultEl = el('span', 'mg-badge', '点击中心或按钮开始旋转');
    head.append(title, resultEl);

    const presetBar = el('div', 'mg-tools');
    for (const [name, list] of Object.entries(WHEEL_PRESETS)) {
      const b = el('button', 'lvl-pill', name);
      b.onclick = () => {
        if (spinning) return;
        items = [...list]; saveItems(); draw(); syncInput();
        ctx.toast('已切换预设：' + name);
      };
      presetBar.append(b);
    }

    const stage = el('div', 'mg-wheel-stage');
    const pointer = el('div', 'mg-wheel-ptr', '▼');
    const canvas = el('canvas', 'mg-wheel-canvas');
    canvas.width = 440; canvas.height = 440;
    const spinCenter = el('button', 'mg-wheel-go', '开转');
    spinCenter.type = 'button';
    stage.append(pointer, canvas, spinCenter);

    const editForm = el('form', 'command-line mg-wordle-form');
    const editInp = el('input', '');
    editInp.placeholder = '自定义选项（用空格或逗号分隔）';
    const applyBtn = el('button', 'sub-btn', '更新转盘'); applyBtn.type = 'submit';
    editForm.append(editInp, applyBtn);

    wrap.append(head, presetBar, stage, editForm);
    host.replaceChildren(wrap);

    function saveItems() { localStorage.setItem('wzq.wheel.items', JSON.stringify(items)); }
    function syncInput() { editInp.value = items.join(' '); }
    function draw() { drawWheelCanvas(canvas, items, angle); }

    function currentWinner() {
      const n = items.length, step = (Math.PI * 2) / n;
      const norm = (((-angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(norm / step) % n;
    }

    function tick() {
      if (!spinning) return;
      raf = requestAnimationFrame(tick);
      angle += vel;
      vel *= 0.985;
      const cur = currentWinner();
      if (cur !== lastSlice) { lastSlice = cur; ctx.sfx('drop'); }
      draw();
      if (vel < 0.0025) {
        spinning = false; vel = 0;
        const win = items[currentWinner()];
        resultEl.textContent = `🎉 抽中：${win}`;
        ctx.sfx('win');
        ctx.toast(`大转盘结果：【${win}】`);
      }
    }

    function startSpin() {
      if (spinning || items.length < 2) return;
      spinning = true;
      vel = 0.34 + Math.random() * 0.24;
      resultEl.textContent = '旋转中…';
      tick();
    }

    spinCenter.onclick = startSpin;
    canvas.onclick = startSpin;
    editForm.onsubmit = e => {
      e.preventDefault();
      if (spinning) return;
      const list = editInp.value.split(/[\s,，、/]+/).map(s => s.trim()).filter(Boolean).slice(0, 12);
      if (list.length < 2) { ctx.toast('请至少输入 2 个选项'); return; }
      items = list; saveItems(); draw();
      ctx.toast(`已更新 ${items.length} 个转盘选项`);
    };

    syncInput(); draw();
    return () => cancelAnimationFrame(raf);
  }, (stageEl, state, push) => {
    stageEl.replaceChildren();
    const p = state.payload || {};
    const items = Array.isArray(p.items) && p.items.length >= 2 ? p.items : [...WHEEL_PRESETS['聚会惩罚']];
    const spinNo = p.spinNo || 0;
    const targetAngle = Number(p.angle || 0);

    const head = el('div', 'mg-head');
    const resBadge = el('span', 'mg-badge', p.winner ? `🎉 第 ${spinNo} 转结果：${p.winner}（${p.by || '房主'}触发）` : '等待开启全房同步旋转');
    head.append(el('h3', 'mg-title', '全房同步大转盘'), resBadge);

    const stage = el('div', 'mg-wheel-stage');
    const pointer = el('div', 'mg-wheel-ptr', '▼');
    const canvas = el('canvas', 'mg-wheel-canvas');
    canvas.width = 440; canvas.height = 440;
    const spinCenter = el('button', 'mg-wheel-go', '开转');
    spinCenter.type = 'button';
    stage.append(pointer, canvas, spinCenter);

    const triggerSpin = () => {
      if (state.me?.role === 'spectator') { ctx.toast('观战模式仅可观看'); return; }
      const winIdx = Math.floor(Math.random() * items.length);
      const step = (Math.PI * 2) / items.length;
      const finalAngle = -(winIdx + 0.25 + Math.random() * 0.5) * step;
      push({
        phase: 'playing',
        payload: { items, spinNo: spinNo + 1, angle: finalAngle, winner: items[winIdx], by: state.me?.name || ctx.name() },
      });
    };
    spinCenter.onclick = triggerSpin;

    stageEl.append(head, stage);

    if (spinNo > onlineLastSpin) {
      onlineLastSpin = spinNo;
      const startA = targetAngle - Math.PI * 10;
      const t0 = performance.now(), dur = 2200;
      const anim = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - k, 3);
        drawWheelCanvas(canvas, items, startA + (targetAngle - startA) * ease);
        if (k < 1) requestAnimationFrame(anim);
        else { ctx.sfx('win'); ctx.toast(`全房转盘结果：【${p.winner}】`); }
      };
      requestAnimationFrame(anim);
    } else {
      drawWheelCanvas(canvas, items, targetAngle);
    }

    if (state.isHost) {
      const presetBar = el('div', 'mg-tools');
      for (const [name, list] of Object.entries(WHEEL_PRESETS)) {
        const b = el('button', 'lvl-pill', name);
        b.onclick = () => push({ phase: 'lobby', payload: { items: [...list], spinNo, angle: 0, winner: '' } });
        presetBar.append(b);
      }
      const editForm = el('form', 'command-line mg-wordle-form');
      const editInp = el('input', ''); editInp.value = items.join(' '); editInp.placeholder = '房主自定义选项（空格分隔）';
      const applyBtn = el('button', 'sub-btn', '同步选项'); applyBtn.type = 'submit';
      editForm.append(editInp, applyBtn);
      editForm.onsubmit = e => {
        e.preventDefault();
        const list = editInp.value.split(/[\s,，、/]+/).map(s => s.trim()).filter(Boolean).slice(0, 12);
        if (list.length < 2) { ctx.toast('至少 2 个选项'); return; }
        push({ phase: 'lobby', payload: { items: list, spinNo, angle: 0, winner: '' } });
      };
      stageEl.append(presetBar, editForm);
    }
  }, { offlineLabel: '🎉 本地单机转盘' });
}

/* ==================== 2. 多人摇骰子比大小（1~6 颗 + 豹子/顺子判定 + 联机排行榜） ==================== */
const DICE_FACE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
function evalDice(arr) {
  const sum = arr.reduce((a, b) => a + b, 0);
  const sorted = [...arr].sort((a, b) => a - b);
  let special = '', bonus = 0;
  if (arr.length >= 2 && arr.every(v => v === arr[0])) { special = ' · 🔥 豹子通杀！'; bonus = 100; }
  else if (arr.length >= 3 && sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1)) { special = ' · ✨ 顺子！'; bonus = 50; }
  return { sum, special, rankScore: sum + bonus };
}

export function mountDiceRoller(root, ctx) {
  return createModeShell(root, 'dice-roller', '欢乐摇骰比大小', ctx, (host) => {
    let numDice = 3, dice = [6, 6, 6], shaking = false, records = [];

    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    const title = el('h3', 'mg-title', '欢乐摇骰比大小');
    const badge = el('span', 'mg-badge', '总点数 18 · 🔥 豹子！');
    head.append(title, badge);

    const countBar = el('div', 'mg-tools');
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const b = el('button', 'lvl-pill' + (n === numDice ? ' is-hot' : ''), `${n} 颗骰子`);
      b.onclick = () => {
        numDice = n;
        countBar.querySelectorAll('.lvl-pill').forEach(x => x.classList.toggle('is-hot', x === b));
        roll();
      };
      countBar.append(b);
    }

    const tray = el('div', 'mg-dice-tray');
    const rollBtn = el('button', 'btn btn-seal btn-shine', '🎲 猛摇一下！');
    const logBox = el('div', 'mg-roll-log');
    wrap.append(head, countBar, tray, rollBtn, logBox);
    host.replaceChildren(wrap);

    function paint() {
      tray.replaceChildren();
      tray.classList.toggle('is-shaking', shaking);
      dice.forEach(d => tray.append(el('span', 'mg-die', DICE_FACE[d])));
      const { sum, special } = evalDice(dice);
      badge.textContent = `总点数 ${sum}${special}`;
      logBox.replaceChildren();
      records.slice(0, 6).forEach(r => {
        logBox.append(el('div', 'mg-roll-row', `第 ${r.no} 轮：${r.dice.map(d => DICE_FACE[d]).join(' ')} → ${r.sum} 点${r.special}`));
      });
    }

    function roll() {
      if (shaking) return;
      shaking = true; ctx.sfx('drop'); paint();
      setTimeout(() => {
        dice = Array.from({ length: numDice }, () => 1 + Math.floor(Math.random() * 6));
        shaking = false;
        const res = evalDice(dice);
        records.unshift({ no: records.length + 1, dice: [...dice], ...res });
        ctx.sfx(res.special ? 'win' : 'drop');
        if (res.special) ctx.toast('哇塞！摇出' + res.special.replace(' · ', ''));
        paint();
      }, 360);
    }

    rollBtn.onclick = roll;
    tray.onclick = roll;
    paint();
    return () => {};
  }, (stageEl, state, push) => {
    stageEl.replaceChildren();
    const p = state.payload || {};
    const numDice = p.numDice || 3;
    const round = p.round || 1;
    const rolls = p.rolls || {};
    const myId = state.me?.id || '';
    const myRoll = rolls[myId];

    const card = el('div', 'mg-center-card');
    card.append(el('span', 'mg-badge', `第 ${round} 轮 · 每人 ${numDice} 颗骰子比大小`));

    if (myRoll) {
      const tray = el('div', 'mg-dice-tray');
      myRoll.dice.forEach(d => tray.append(el('span', 'mg-die', DICE_FACE[d])));
      card.append(tray, el('p', 'mg-note', `你本轮摇出：${myRoll.sum} 点${myRoll.special}`));
    } else if (state.me?.role !== 'spectator') {
      const goBtn = el('button', 'btn btn-seal btn-shine', `🎲 摇出我的 ${numDice} 颗骰子`);
      goBtn.onclick = () => {
        const arr = Array.from({ length: numDice }, () => 1 + Math.floor(Math.random() * 6));
        const res = evalDice(arr);
        ctx.sfx(res.special ? 'win' : 'drop');
        push({
          phase: 'playing',
          payload: {
            numDice, round,
            rolls: { ...rolls, [myId]: { name: state.me?.name || ctx.name(), dice: arr, sum: res.sum, special: res.special, rankScore: res.rankScore } },
          },
        });
      };
      card.append(goBtn);
    }

    const entries = Object.values(rolls).sort((a, b) => b.rankScore - a.rankScore);
    const board = el('div', 'mg-roll-log');
    if (!entries.length) {
      board.append(el('div', 'mg-roll-row', '暂无玩家投掷，快抢先摇骰！'));
    } else {
      entries.forEach((r, i) => {
        const medal = i === 0 ? '🏆 ' : (i === entries.length - 1 && entries.length > 1 ? '💀 ' : `#${i + 1} `);
        board.append(el('div', 'mg-roll-row', `${medal}${r.name}：${r.dice.map(d => DICE_FACE[d]).join(' ')} → ${r.sum} 点${r.special}`));
      });
    }
    card.append(board);

    if (state.isHost) {
      const hostBar = el('div', 'mg-tools');
      for (const n of [1, 2, 3, 5]) {
        const b = el('button', 'lvl-pill' + (n === numDice ? ' is-hot' : ''), `${n} 颗`);
        b.onclick = () => push({ phase: 'playing', payload: { numDice: n, round: round + 1, rolls: {} } });
        hostBar.append(b);
      }
      const nextBtn = el('button', 'btn btn-ivory sm', '开启下一轮');
      nextBtn.onclick = () => push({ phase: 'playing', payload: { numDice, round: round + 1, rolls: {} } });
      hostBar.append(nextBtn);
      card.append(hostBar);
    }
    stageEl.append(card);
  }, { offlineLabel: '🎲 本地摇骰' });
}

/* ==================== 3. 天选抽签点名（聚会随机挑人） ==================== */
export function mountFingerPicker(root, ctx) {
  let names = JSON.parse(localStorage.getItem('wzq.picker.names') || 'null') || ['糕手','玛卡巴卡','小明','小红','老王','阿珍'];
  let running = false, timer = 0, curIdx = -1;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const title = el('h3', 'mg-title', '聚会天选点名器');
  const badge = el('span', 'mg-badge', '谁去拿外卖 / 谁先开始？');
  head.append(title, badge);

  const grid = el('div', 'mg-vote-grid');
  const goBtn = el('button', 'btn btn-seal btn-shine', '🎯 开始随机点名');
  const form = el('form', 'command-line mg-wordle-form');
  const inp = el('input', ''); inp.value = names.join(' '); inp.placeholder = '输入参与名单（空格分隔）';
  const saveBtn = el('button', 'sub-btn', '更新名单'); saveBtn.type = 'submit';
  form.append(inp, saveBtn);
  wrap.append(head, grid, goBtn, form);
  root.replaceChildren(wrap);

  function draw(winnerIdx = -1) {
    grid.replaceChildren();
    names.forEach((n, i) => {
      const tile = el('div', 'mg-vote-tile' + (i === curIdx ? ' is-hl' : '') + (i === winnerIdx ? ' is-spy' : ''));
      tile.append(el('strong', '', n), el('small', '', i === winnerIdx ? '🏆 天选之人！' : `#${i + 1}`));
      grid.append(tile);
    });
  }

  goBtn.onclick = () => {
    if (running || names.length < 2) return;
    running = true;
    let steps = 18 + Math.floor(Math.random() * 12), delay = 55;
    const step = () => {
      curIdx = (curIdx + 1) % names.length;
      ctx.sfx('drop'); draw();
      steps--;
      if (steps <= 0) {
        running = false;
        draw(curIdx);
        badge.textContent = `🎉 选中：${names[curIdx]}`;
        ctx.sfx('win');
        ctx.toast(`天选之人就是【${names[curIdx]}】！`);
      } else {
        delay = Math.min(260, delay * 1.09);
        timer = setTimeout(step, delay);
      }
    };
    step();
  };

  form.onsubmit = e => {
    e.preventDefault();
    if (running) return;
    const list = inp.value.split(/[\s,，、]+/).map(s => s.trim()).filter(Boolean).slice(0, 16);
    if (list.length < 2) { ctx.toast('至少输入 2 个名字'); return; }
    names = list; curIdx = -1;
    localStorage.setItem('wzq.picker.names', JSON.stringify(names));
    draw(); ctx.toast(`已更新 ${names.length} 人名单`);
  };

  draw();
  return () => clearTimeout(timer);
}

/* ==================== 4. 3D 真心话大冒险翻牌 ==================== */
const TRUTHS = [
  '说出你最近一次撒谎是什么时候、因为什么？','手机里最近删除的一张照片是什么？',
  '在场所有人里，你觉得谁最有可能成为亿万富翁？','说出你做过最社死的一件事！',
  '如果明天不用上班/上学，你最想立刻去干嘛？','你买过最冲动、最后悔的一样东西是什么？',
  '微信置顶的人是谁？','说出你隐藏最深的一个小癖好！',
  '如果必须删掉手机里除 3 个以外的所有 App，你留哪 3 个？','第一次心动是什么时候？',
];
const DARES = [
  '用深情朗诵腔念出：“玛卡巴卡，这一手棋等你好久了！”','学一种小动物叫声并保持动作 5 秒！',
  '把手机倒过来打字发一句“我是全场最靓的仔”','让右边的人帮你挑一个表情包发给最近联系人',
  '闭眼单脚站立坚持 10 秒，倒了重来！','用方言夸奖在场的每一个人！',
  '现场即兴哼唱 5 秒你脑海里第一首歌','模仿一个表情包（如 😠 或 😎）让大家拍照！',
  '用左手（非惯用手）写下自己的名字','站起来走一段 T 台猫步！',
];

export function mountTruthDare(root, ctx) {
  return createModeShell(root, 'truth-dare', '真心话 · 大冒险', ctx, (host) => {
    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    head.append(el('h3', 'mg-title', '真心话 · 大冒险'), el('span', 'mg-badge', '点击下方按钮抽取卡牌'));

    const cardWrap = el('div', 'mg-td-card');
    const cardType = el('span', 'mg-badge', '聚会盲盒卡牌');
    const cardText = el('p', 'mg-td-text', '选择「真心话」或「大冒险」翻开你的命运卡牌！');
    cardWrap.append(cardType, cardText);

    const tools = el('div', 'mg-tools');
    const tBtn = el('button', 'btn btn-ivory sm', '💎 抽真心话');
    const dBtn = el('button', 'btn btn-seal sm', '🔥 抽大冒险');
    const rBtn = el('button', 'sub-btn', '🎲 随机盲盒');
    tools.append(tBtn, dBtn, rBtn);
    wrap.append(head, cardWrap, tools);
    host.replaceChildren(wrap);

    function pick(kind) {
      const isTruth = kind === 'truth' || (kind === 'rand' && Math.random() < 0.5);
      const pool = isTruth ? TRUTHS : DARES;
      const text = pool[Math.floor(Math.random() * pool.length)];
      cardWrap.classList.remove('is-flip-card'); void cardWrap.offsetWidth; cardWrap.classList.add('is-flip-card');
      cardWrap.classList.toggle('is-dare', !isTruth);
      cardType.textContent = isTruth ? '💎 真心话' : '🔥 大冒险';
      cardText.textContent = text;
      ctx.sfx('win');
    }

    tBtn.onclick = () => pick('truth');
    dBtn.onclick = () => pick('dare');
    rBtn.onclick = () => pick('rand');
    return () => {};
  }, (stageEl, state, push) => {
    stageEl.replaceChildren();
    const p = state.payload || {};
    const seated = state.players.filter(x => x.role !== 'spectator');
    const cardWrap = el('div', 'mg-td-card' + (p.isDare ? ' is-dare' : '') + (p.text ? ' is-flip-card' : ''));
    cardWrap.append(
      el('span', 'mg-badge', p.target ? `🎯 天选对象：${p.target} · ${p.kindLabel}` : '全房同步盲盒卡牌'),
      el('p', 'mg-td-text', p.text || '点击下方按钮随机点名一位房内玩家，并翻开真心话或大冒险！')
    );

    const tools = el('div', 'mg-tools');
    if (state.me?.role !== 'spectator') {
      const drawOnline = (mode) => {
        const isTruth = mode === 'truth' || (mode === 'rand' && Math.random() < 0.5);
        const pool = isTruth ? TRUTHS : DARES;
        const target = seated.length ? seated[Math.floor(Math.random() * seated.length)].name : (state.me?.name || '玩家');
        ctx.sfx('win');
        push({
          phase: 'playing',
          payload: {
            target, isDare: !isTruth,
            kindLabel: isTruth ? '💎 真心话' : '🔥 大冒险',
            text: pool[Math.floor(Math.random() * pool.length)],
          },
        });
      };
      const tBtn = el('button', 'btn btn-ivory sm', '💎 点名抽真心话');
      const dBtn = el('button', 'btn btn-seal sm', '🔥 点名抽大冒险');
      const rBtn = el('button', 'sub-btn', '🎲 随机盲盒');
      tBtn.onclick = () => drawOnline('truth');
      dBtn.onclick = () => drawOnline('dare');
      rBtn.onclick = () => drawOnline('rand');
      tools.append(tBtn, dBtn, rBtn);
    }
    stageEl.append(cardWrap, tools);
  }, { offlineLabel: '🃏 线下翻牌' });
}

/* ==================== 5. 幸运转酒瓶（桌面围坐神器） ==================== */
export function mountSpinBottle(root, ctx) {
  let angle = 0, vel = 0, spinning = false, raf = 0;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const badge = el('span', 'mg-badge', '把手机平放桌中央，点击旋转');
  head.append(el('h3', 'mg-title', '幸运转酒瓶'), badge);

  const ring = el('div', 'mg-bottle-ring');
  const bottle = el('div', 'mg-bottle', '🍾');
  ring.append(bottle);
  const spinBtn = el('button', 'btn btn-seal btn-shine', '🍾 用力转一圈！');
  wrap.append(head, ring, spinBtn);
  root.replaceChildren(wrap);

  function tick() {
    if (!spinning) return;
    raf = requestAnimationFrame(tick);
    angle += vel;
    vel *= 0.984;
    bottle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    if (vel < 0.12) {
      spinning = false; vel = 0;
      const deg = ((angle % 360) + 360) % 360;
      const dir = ['正上方','右上方','正右方','右下方','正下方','左下方','正左方','左上方'][Math.round(deg / 45) % 8];
      badge.textContent = `🎯 瓶口指向：${dir}！`;
      ctx.sfx('win');
      ctx.toast(`瓶口停在了【${dir}】！`);
    }
  }

  function go() {
    if (spinning) return;
    spinning = true;
    vel = 18 + Math.random() * 16;
    badge.textContent = '酒瓶飞旋中…';
    ctx.sfx('drop');
    tick();
  }

  ring.onclick = go;
  spinBtn.onclick = go;
  return () => cancelAnimationFrame(raf);
}
