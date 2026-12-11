// 高互动聚会与社交推理模块（v19：接入共享联机引擎，支持公开大厅、直达链接、表情互动与实时聊天）
import { createModeShell } from './online-shell.js?v=19';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* ==================== 1. 谁是卧底 ==================== */
const UC_WORDS = [
  ['奶茶','果茶'],['可乐','雪碧'],['火锅','麻辣烫'],['饺子','馄饨'],['西瓜','哈密瓜'],
  ['耳机','音箱'],['键盘','鼠标'],['微信','QQ'],['电影','电视剧'],['高铁','飞机'],
  ['猫','老虎'],['海豚','鲸鱼'],['眼镜','墨镜'],['枕头','抱枕'],['雨伞','雨衣'],
  ['吉他','尤克里里'],['足球','篮球'],['咖啡','红茶'],['面包','蛋糕'],['医生','护士'],
  ['太阳','月亮'],['秋天','冬天'],['图书馆','书店'],['冰淇淋','雪糕'],['汉堡','三明治'],
];

export function mountUndercover(root, ctx) {
  return createModeShell(root, 'undercover', '谁是卧底', ctx, container => {
    let count = 4, players = [], phase = 'setup', peekIdx = 0, pair = null;
    function render() {
      container.replaceChildren();
      if (phase === 'setup') {
        const card = el('div', 'mg-center-card');
        card.append(el('h3', 'mg-title', '线下传手机 · 谁是卧底'), el('p', 'mg-note', '轮流递手机长按查看自己的底牌，松手立即隐藏防偷看！'));
        const row = el('div', 'mg-tools');
        for (const n of [3, 4, 5, 6, 8]) {
          const b = el('button', 'lvl-pill' + (count === n ? ' is-hot' : ''), n + ' 人局');
          b.onclick = () => { count = n; render(); };
          row.append(b);
        }
        const go = el('button', 'btn btn-seal btn-shine', '发牌开始');
        go.onclick = () => {
          pair = UC_WORDS[Math.floor(Math.random() * UC_WORDS.length)];
          const flip = Math.random() < 0.5;
          const civ = flip ? pair[0] : pair[1], spy = flip ? pair[1] : pair[0];
          const spyIdx = Math.floor(Math.random() * count);
          players = Array.from({ length: count }, (_, i) => ({
            id: i + 1, name: `${i + 1}号玩家`, word: i === spyIdx ? spy : civ, isSpy: i === spyIdx, alive: true,
          }));
          peekIdx = 0; phase = 'peek'; ctx.sfx('drop'); render();
        };
        card.append(row, go); container.append(card); return;
      }
      if (phase === 'peek') {
        const p = players[peekIdx];
        const card = el('div', 'mg-center-card');
        card.append(el('span', 'mg-badge', `第 ${peekIdx + 1} / ${players.length} 位`), el('h3', 'mg-title', `请把手机交给【${p.name}】`));
        const secretBox = el('div', 'mg-secret-card', '按住下方按钮查看你的词语');
        const peekBtn = el('button', 'btn btn-ivory', '👁 按住查看底牌（松手隐藏）');
        const reveal = () => { secretBox.textContent = p.word; secretBox.classList.add('is-shown'); };
        const hide = () => { secretBox.textContent = '已隐藏，可交给下一位'; secretBox.classList.remove('is-shown'); };
        peekBtn.onpointerdown = reveal; peekBtn.onpointerup = hide; peekBtn.onpointerleave = hide; peekBtn.onpointercancel = hide;
        const nextBtn = el('button', 'btn btn-seal', peekIdx + 1 < players.length ? '看好了，下一位 →' : '全员看毕，开始投票！');
        nextBtn.onclick = () => {
          ctx.sfx('drop');
          if (peekIdx + 1 < players.length) { peekIdx++; render(); } else { phase = 'vote'; render(); }
        };
        card.append(secretBox, peekBtn, nextBtn); container.append(card); return;
      }
      const alive = players.filter(p => p.alive);
      const spyAlive = alive.some(p => p.isSpy);
      const done = !spyAlive || alive.length <= 2;
      const head = el('div', 'mg-head');
      head.append(el('h3', 'mg-title', done ? (spyAlive ? '🕵️ 卧底逆袭获胜！' : '🎉 平民阵营获胜！') : '轮流描述 · 点击淘汰疑似卧底'),
        el('span', 'mg-badge', `存活 ${alive.length}/${players.length}`));
      const grid = el('div', 'mg-vote-grid');
      players.forEach(p => {
        const tile = el('button', 'mg-vote-tile' + (!p.alive ? ' is-out' : '') + (done && p.isSpy ? ' is-spy' : ''));
        tile.type = 'button';
        tile.append(el('strong', '', p.name), el('small', '', !p.alive ? (p.isSpy ? '已出局 · 卧底' : '已出局 · 平民') : (done ? `${p.isSpy ? '卧底' : '平民'}：${p.word}` : '点击投票淘汰')));
        if (p.alive && !done) {
          tile.onclick = () => {
            p.alive = false; ctx.sfx('drop');
            const left = players.filter(x => x.alive);
            if (!p.isSpy && left.length <= 2) { ctx.sfx('win'); ctx.toast('仅剩 2 人，卧底获胜！'); }
            else if (p.isSpy) { ctx.sfx('win'); ctx.toast(`抓出卧底 ${p.name}！平民胜利！`); }
            else ctx.toast(`${p.name} 是平民，游戏继续！`);
            render();
          };
        }
        grid.append(tile);
      });
      const tools = el('div', 'mg-tools');
      const againBtn = el('button', 'btn btn-seal sm', '再来一局');
      againBtn.onclick = () => { phase = 'setup'; render(); };
      tools.append(againBtn);
      container.append(head, grid, tools);
    }
    render();
    return () => {};
  }, (stage, state, push) => {
    // 线上联机谁是卧底：房主发暗牌 + 全员投票淘汰
    stage.replaceChildren();
    const seated = state.players.filter(p => p.role !== 'spectator');
    const out = new Set(state.payload?.eliminated || []);
    if (state.phase === 'lobby') {
      const p = el('p', 'mg-note', `当前已入座 ${seated.length} 人（满 3 人即可开局）。房主点击发牌后，每人手机仅显示自己的底牌！`);
      stage.append(p);
      if (state.isHost) {
        const startBtn = el('button', 'btn btn-seal sm', '房主发牌开局');
        startBtn.disabled = seated.length < 3;
        startBtn.onclick = () => {
          const pair = UC_WORDS[Math.floor(Math.random() * UC_WORDS.length)];
          const flip = Math.random() < 0.5;
          const civ = flip ? pair[0] : pair[1], spy = flip ? pair[1] : pair[0];
          const spyP = seated[Math.floor(Math.random() * seated.length)];
          const secrets = {};
          seated.forEach(pl => { secrets[pl.id] = { word: pl.id === spyP.id ? spy : civ, isSpy: pl.id === spyP.id }; });
          push({ phase: 'playing', secrets, payload: { spyId: spyP.id, eliminated: [], round: (state.payload?.round || 0) + 1 } });
        };
        stage.append(startBtn);
      }
      return;
    }
    const sec = state.secret;
    const card = el('div', 'mg-secret-card is-shown', sec ? `你的底牌：${sec.word}` : '观战席 · 吃瓜看戏中');
    stage.append(card);
    const grid = el('div', 'mg-vote-grid');
    seated.forEach(p => {
      const dead = out.has(p.id);
      const tile = el('button', 'mg-vote-tile' + (dead ? ' is-out' : ''));
      tile.append(el('strong', '', p.name), el('small', '', dead ? (p.id === state.payload.spyId ? '出局 · 卧底' : '出局 · 平民') : (state.isHost ? '房主点击淘汰' : '存活中')));
      if (state.isHost && !dead) {
        tile.onclick = () => push({ payload: { ...state.payload, eliminated: [...out, p.id] } });
      }
      grid.append(tile);
    });
    stage.append(grid);
    if (state.isHost) {
      const reset = el('button', 'sub-btn', '重新发牌');
      reset.onclick = () => push({ phase: 'lobby', payload: {} });
      stage.append(reset);
    }
  });
}

/* ==================== 2. 吹牛骰子 · 大话骰 ==================== */
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function mountLiarDice(root, ctx) {
  return createModeShell(root, 'liar-dice', '吹牛骰子', ctx, container => {
    let dice = [1, 2, 3, 4, 5], covered = false, shaking = false;
    const card = el('div', 'mg-center-card');
    const title = el('h3', 'mg-title', '电子防偷窥骰盅');
    const tray = el('div', 'mg-dice-tray');
    const summary = el('p', 'mg-note', '点击「摇一摇」随机 5 颗骰子，扣上盖子后按住可悄悄偷看！');
    const tools = el('div', 'mg-tools');
    const shakeBtn = el('button', 'btn btn-seal btn-shine', '🎲 摇一摇');
    const coverBtn = el('button', 'btn btn-ivory', '扣上骰盅');
    const peekBtn = el('button', 'sub-btn', '👁 按住偷看');
    tools.append(shakeBtn, coverBtn, peekBtn);
    card.append(title, tray, summary, tools);
    container.append(card);

    function draw(peeking = false) {
      tray.replaceChildren();
      tray.classList.toggle('is-shaking', shaking);
      tray.classList.toggle('is-covered', covered && !peeking);
      dice.forEach(d => {
        const die = el('span', 'mg-die', (covered && !peeking) ? '?' : FACES[d]);
        tray.append(die);
      });
      coverBtn.textContent = covered ? '掀开骰盅' : '扣上骰盅';
      peekBtn.disabled = !covered;
      if (!covered || peeking) {
        const counts = [0,0,0,0,0,0,0]; dice.forEach(d => counts[d]++);
        summary.textContent = '当前点数：' + [1,2,3,4,5,6].filter(v => counts[v]).map(v => `${counts[v]}个${v}`).join(' · ');
      } else {
        summary.textContent = '骰盅已扣紧（按住「偷看」可私密查看）';
      }
    }
    shakeBtn.onclick = () => {
      shaking = true; covered = true; ctx.sfx('drop'); draw();
      setTimeout(() => {
        dice = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
        shaking = false; ctx.sfx('drop'); draw();
      }, 360);
    };
    coverBtn.onclick = () => { covered = !covered; ctx.sfx('drop'); draw(); };
    peekBtn.onpointerdown = () => draw(true); peekBtn.onpointerup = () => draw(false); peekBtn.onpointerleave = () => draw(false);
    draw();
    return () => {};
  }, (stage, state, push) => {
    // 线上联机吹牛骰子：房主全员发暗骰 + 喊注 + 全场开蛊亮牌
    stage.replaceChildren();
    const seated = state.players.filter(p => p.role !== 'spectator');
    const bid = state.payload?.bid || '暂无喊点';
    stage.append(el('div', 'mg-badge', `当前喊点：${bid}`));
    if (Array.isArray(state.secret)) {
      const tray = el('div', 'mg-dice-tray');
      state.secret.forEach(d => tray.append(el('span', 'mg-die', FACES[d])));
      stage.append(el('p', 'mg-note', '你的暗骰（仅你可见）：'), tray);
    }
    if (state.payload?.revealed) {
      const rev = el('div', 'mg-vote-grid');
      for (const [name, arr] of Object.entries(state.payload.revealed)) {
        const t = el('div', 'mg-vote-tile');
        t.append(el('strong', '', name), el('small', '', arr.map(d => FACES[d]).join(' ')));
        rev.append(t);
      }
      stage.append(el('h3', 'mg-title', '🎉 全场开蛊亮牌！'), rev);
    }
    const tools = el('div', 'mg-tools');
    if (state.isHost) {
      const dealBtn = el('button', 'btn btn-seal sm', '🎲 全员摇新骰');
      dealBtn.onclick = () => {
        const secrets = {}, all = {};
        seated.forEach(p => {
          const d = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
          secrets[p.id] = d; all[p.name] = d;
        });
        push({ phase: 'playing', secrets, payload: { bid: '等待首家喊点', allDice: all, revealed: null } });
      };
      const openBtn = el('button', 'btn btn-ivory sm', '💥 全场开蛊验牌');
      openBtn.disabled = !state.payload?.allDice;
      openBtn.onclick = () => push({ payload: { ...state.payload, revealed: state.payload.allDice } });
      tools.append(dealBtn, openBtn);
    }
    const bidInp = el('input', 'mg-input'); bidInp.placeholder = '喊点如 4个6'; bidInp.maxLength = 10;
    const bidBtn = el('button', 'sub-btn', '喊点');
    bidBtn.onclick = () => { if (bidInp.value.trim()) push({ payload: { ...state.payload, bid: `${state.me?.name || '玩家'}：${bidInp.value.trim()}` } }); };
    tools.append(bidInp, bidBtn);
    stage.append(tools);
  });
}

/* ==================== 3. 限时炸弹接龙 ==================== */
const BOMB_PROMPTS = [
  '说出一种带“水”字的成语','说出一个奶茶品牌','说出一种红色水果','说出一个中国城市',
  '说出一种四条腿的动物','说出一个动漫/电影角色','说出一种夜宵美食','说出一种运动项目',
  '说出一种手机/数码品牌','说出一个历史名人','说出一种火锅必点菜','说出一种交通工具',
  '说出一个英文单词(水果/食物)','说出一种乐器','说出一种鲜花名称','说出一个明星名字',
];
const PENALTIES = [
  '大冒险：模仿一种动物叫声 5 秒','真心话：手机相册最近一张自拍给全场看',
  '大冒险：用方言念一句“玛卡巴卡，该你落子啦！”','请客警告：本场奶茶基金 +1 票！',
  '大冒险：摆一个超帅/搞怪 Pose 坚持 5 秒','真心话：说出你最近最社死的一件事',
];

export function mountBombPass(root, ctx) {
  return createModeShell(root, 'bomb-pass', '限时炸弹接龙', ctx, container => {
    let running = false, timer = 0, leftMs = 0, passes = 0, range = [15, 32];
    const card = el('div', 'mg-center-card');
    const badge = el('span', 'mg-badge', '暗雷未启动');
    const promptEl = el('h3', 'mg-title', '选好引爆时长，点下方开始互传！');
    const rangeBar = el('div', 'mg-tools');
    for (const [lbl, r] of [['⚡ 8~15秒', [8, 15]], ['💣 15~32秒', [15, 32]], ['⏳ 30~60秒', [30, 60]], ['🎲 盲盒 5~45秒', [5, 45]]]) {
      const b = el('button', 'lvl-pill' + (r[0] === 15 ? ' is-hot' : ''), lbl);
      b.onclick = () => {
        if (running) return;
        range = r;
        rangeBar.querySelectorAll('.lvl-pill').forEach(x => x.classList.toggle('is-hot', x === b));
        ctx.toast('已设定暗雷时长：' + lbl);
      };
      rangeBar.append(b);
    }
    const bombEl = el('div', 'mg-bomb', '💣');
    const subEl = el('p', 'mg-note', '暗雷倒计时隐藏！说出答案后立刻点「传给下家」并把手机递给朋友！');
    const actBtn = el('button', 'btn btn-seal btn-shine', '🔥 点燃炸弹开始');
    card.append(badge, promptEl, rangeBar, bombEl, subEl, actBtn);
    container.append(card);

    function start() {
      clearInterval(timer);
      running = true; passes = 0;
      const [lo, hi] = range;
      leftMs = (lo + Math.floor(Math.random() * (hi - lo + 1))) * 1000;
      promptEl.textContent = BOMB_PROMPTS[Math.floor(Math.random() * BOMB_PROMPTS.length)];
      badge.textContent = `引爆范围 ${lo}~${hi}s · 已传 0 次`;
      actBtn.textContent = '⚡ 说完了！传给下家';
      bombEl.textContent = '💣'; bombEl.className = 'mg-bomb is-ticking';
      ctx.sfx('drop');
      timer = setInterval(() => {
        leftMs -= 200;
        if (leftMs <= 5000) bombEl.classList.add('is-danger');
        if (leftMs % 1000 === 0 || (leftMs <= 5000 && leftMs % 400 === 0)) ctx.sfx('drop');
        if (leftMs <= 0) {
          clearInterval(timer); running = false;
          bombEl.textContent = '💥'; bombEl.className = 'mg-bomb is-boom';
          promptEl.textContent = 'BOOM！在你手里爆炸啦！';
          subEl.textContent = '🎯 惩罚转盘：' + PENALTIES[Math.floor(Math.random() * PENALTIES.length)];
          actBtn.textContent = '🔥 再来一轮炸弹';
          ctx.sfx('win');
        }
      }, 200);
    }
    actBtn.onclick = () => {
      if (!running) { start(); return; }
      passes++; badge.textContent = `引爆范围 ${range[0]}~${range[1]}s · 已传 ${passes} 次`; ctx.sfx('drop');
      bombEl.classList.remove('is-pass'); void bombEl.offsetWidth; bombEl.classList.add('is-pass');
    };
    return () => clearInterval(timer);
  }, (stage, state, push) => {
    stage.replaceChildren();
    const seated = state.players.filter(p => p.role !== 'spectator');
    const p = state.payload || {};
    const exploded = p.bombEnd && Date.now() >= p.bombEnd;
    stage.append(
      el('h3', 'mg-title', exploded ? `💥 炸弹在【${p.holderName}】手中爆炸！` : (p.prompt || '等待房主点燃暗雷')),
      el('div', 'mg-bomb' + (exploded ? ' is-boom' : p.bombEnd ? ' is-ticking' : ''), exploded ? '💥' : '💣')
    );
    if (p.holderName && !exploded) stage.append(el('span', 'mg-badge', `当前持雷：${p.holderName} · 已传 ${p.passes || 0} 次`));
    const tools = el('div', 'mg-tools');
    if (state.isHost && (!p.bombEnd || exploded)) {
      const ign = el('button', 'btn btn-seal sm', '🔥 点燃新暗雷');
      ign.onclick = () => {
        const first = seated[0] || { id: '', name: '房主' };
        push({ phase: 'playing', payload: { prompt: BOMB_PROMPTS[Math.floor(Math.random() * BOMB_PROMPTS.length)], holderId: first.id, holderName: first.name, passes: 0, bombEnd: Date.now() + (16 + Math.floor(Math.random() * 18)) * 1000 } });
      };
      tools.append(ign);
    }
    if (p.bombEnd && !exploded && state.me?.id === p.holderId) {
      const passBtn = el('button', 'btn btn-ivory sm', '⚡ 传给下家！');
      passBtn.onclick = () => {
        const idx = seated.findIndex(x => x.id === p.holderId);
        const next = seated[(idx + 1) % Math.max(1, seated.length)] || seated[0];
        push({ payload: { ...p, holderId: next.id, holderName: next.name, passes: (p.passes || 0) + 1 } });
      };
      tools.append(passBtn);
    }
    stage.append(tools);
  });
}

/* ==================== 4. 词海特工（简化版代号） ==================== */
const CN_WORDS = [
  '月亮','长城','火锅','代码','火箭','樱花','熊猫','吉他','沙漠','咖啡',
  '海盗','冰川','闪电','武士','珍珠','雨伞','蝴蝶','金字塔','机器人','彩虹',
  '翡翠','城堡','风筝','流星','锦鲤','森林','灯塔','潜艇','皇冠','谜语',
  '云朵','竹林','钢琴','书信','烟花','火山','雪人','指南针','魔方','时钟',
];

function makeCodenamesDeck() {
  const pool = [...CN_WORDS].sort(() => Math.random() - 0.5).slice(0, 25);
  const roles = [...Array(9).fill('red'), ...Array(8).fill('blue'), ...Array(7).fill('neutral'), 'bomb'].sort(() => Math.random() - 0.5);
  return pool.map((w, i) => ({ word: w, role: roles[i], open: false }));
}

export function mountCodenames(root, ctx) {
  return createModeShell(root, 'codenames', '词海特工', ctx, container => {
    let cards = [], masterView = false, turn = 'red', over = false;
    const head = el('div', 'mg-head');
    const scoreEl = el('div', 'mg-othello-score');
    const statusEl = el('span', 'mg-badge');
    head.append(scoreEl, statusEl);
    const grid = el('div', 'mg-cn-grid');
    const tools = el('div', 'mg-tools');
    const masterBtn = el('button', 'sub-btn', '👁 队长透视色卡');
    const passBtn = el('button', 'sub-btn', '结束本队回合');
    const newBtn = el('button', 'btn btn-seal sm', '换新词盘');
    tools.append(masterBtn, passBtn, newBtn);
    container.append(head, grid, tools);

    function start() { cards = makeCodenamesDeck(); masterView = false; turn = 'red'; over = false; draw(); }
    function draw() {
      const rLeft = cards.filter(c => c.role === 'red' && !c.open).length;
      const bLeft = cards.filter(c => c.role === 'blue' && !c.open).length;
      scoreEl.innerHTML = `<span class="ot-tag cn-r">红队剩 ${rLeft}</span><span class="ot-tag cn-b">蓝队剩 ${bLeft}</span>`;
      if (!over && rLeft === 0) { over = true; statusEl.textContent = '🎉 红队获胜！'; ctx.sfx('win'); }
      else if (!over && bLeft === 0) { over = true; statusEl.textContent = '🎉 蓝队获胜！'; ctx.sfx('win'); }
      else if (!over) statusEl.textContent = turn === 'red' ? '红队猜词中' : '蓝队猜词中';
      masterBtn.textContent = masterView ? '🙈 切回队员视角' : '👁 队长透视色卡';
      grid.replaceChildren();
      cards.forEach(c => {
        const btn = el('button', 'mg-cn-card', c.word);
        btn.type = 'button';
        if (c.open) btn.classList.add('is-open', 'r-' + c.role);
        else if (masterView) btn.classList.add('is-master', 'r-' + c.role);
        btn.onclick = () => {
          if (over || c.open || masterView) return;
          c.open = true; ctx.sfx('drop');
          if (c.role === 'bomb') { over = true; statusEl.textContent = `💥 踩中炸弹！${turn === 'red' ? '蓝队' : '红队'}胜！`; ctx.sfx('win'); }
          else if (c.role !== turn) turn = turn === 'red' ? 'blue' : 'red';
          draw();
        };
        grid.append(btn);
      });
    }
    masterBtn.onclick = () => { masterView = !masterView; draw(); };
    passBtn.onclick = () => { if (!over) { turn = turn === 'red' ? 'blue' : 'red'; draw(); } };
    newBtn.onclick = start;
    start();
    return () => {};
  }, (stage, state, push) => {
    stage.replaceChildren();
    const cards = state.payload?.cards || [];
    const tools = el('div', 'mg-tools');
    if (state.isHost) {
      const gen = el('button', 'btn btn-seal sm', cards.length ? '换新词盘' : '生成 5×5 词盘');
      gen.onclick = () => push({ phase: 'playing', payload: { cards: makeCodenamesDeck(), turn: 'red' } });
      tools.append(gen);
    }
    const toggleKey = 'cn.master.' + state.code;
    const isMaster = sessionStorage.getItem(toggleKey) === '1';
    const mBtn = el('button', 'sub-btn', isMaster ? '🙈 切回队员视角' : '👁 我是队长（透视）');
    mBtn.onclick = () => { sessionStorage.setItem(toggleKey, isMaster ? '0' : '1'); push({ payload: state.payload }); };
    tools.append(mBtn);
    stage.append(tools);
    if (!cards.length) return;
    const grid = el('div', 'mg-cn-grid');
    cards.forEach((c, idx) => {
      const btn = el('button', 'mg-cn-card', c.word);
      if (c.open) btn.classList.add('is-open', 'r-' + c.role);
      else if (isMaster) btn.classList.add('is-master', 'r-' + c.role);
      btn.onclick = () => {
        if (c.open || isMaster) return;
        const next = cards.map((x, i) => i === idx ? { ...x, open: true } : x);
        push({ payload: { ...state.payload, cards: next } });
      };
      grid.append(btn);
    });
    stage.append(grid);
  });
}

/* ==================== 5. 灵魂画手 · 你画我猜 ==================== */
const DRAW_WORDS = [
  '大熊猫','太阳','西瓜','小火箭','珍珠奶茶','眼镜','雨伞','蝴蝶','圣诞树','冰激凌',
  '热气球','章鱼','自行车','城堡','披萨','吉他','雪人','火山','招财猫','闪电',
  '金鱼','蛋糕','皇冠','机器人','草莓','风筝','月亮','汉堡','帆船','仙人掌',
];

export function mountDrawGuess(root, ctx) {
  return createModeShell(root, 'draw-guess', '灵魂画手', ctx, container => {
    let color = '#f6f0e4', size = 5, drawing = false, word = '', score = 0, sec = 60, timer = 0, paths = [], curPath = null;
    const head = el('div', 'mg-head');
    const wordEl = el('h3', 'mg-title', '点击「抽题开画」开始');
    const statEl = el('span', 'mg-badge', '得分 0 · 60s');
    head.append(wordEl, statEl);

    const canvas = el('canvas', 'mg-draw-canvas');
    canvas.width = 680; canvas.height = 400;
    const g = canvas.getContext('2d');

    const palette = el('div', 'mg-palette');
    const colors = ['#f6f0e4','#ef4022','#f5a623','#3eb881','#38bdf8','#a855f7','#14120f'];
    colors.forEach((c, idx) => {
      const sw = el('button', 'mg-col-btn' + (c === color ? ' is-on' : ''), idx === colors.length - 1 ? '橡' : '');
      sw.type = 'button'; sw.style.background = c;
      if (idx === colors.length - 1) sw.title = '橡皮擦';
      sw.onclick = () => {
        color = c;
        palette.querySelectorAll('.mg-col-btn').forEach(b => b.classList.toggle('is-on', b === sw));
      };
      palette.append(sw);
    });
    for (const [lbl, sz] of [['细', 3], ['中', 6], ['粗', 12]]) {
      const sb = el('button', 'lvl-pill' + (sz === 6 ? ' is-hot' : ''), lbl);
      sb.onclick = () => {
        size = sz;
        palette.querySelectorAll('.lvl-pill').forEach(b => b.classList.toggle('is-hot', b === sb));
      };
      palette.append(sb);
    }
    const undoBtn = el('button', 'sub-btn', '撤销');
    const clearBtn = el('button', 'sub-btn', '清空');
    const nextBtn = el('button', 'btn btn-seal sm', '抽题开画');
    const hitBtn = el('button', 'btn btn-ivory sm', '🎉 猜中 +1');
    hitBtn.disabled = true;
    palette.append(undoBtn, clearBtn, nextBtn, hitBtn);
    container.append(head, canvas, palette);

    function redraw() {
      g.fillStyle = '#14120f'; g.fillRect(0, 0, canvas.width, canvas.height);
      for (const p of paths) {
        if (p.pts.length < 2) continue;
        g.strokeStyle = p.c; g.lineWidth = p.s; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(p.pts[0][0], p.pts[0][1]);
        for (let i = 1; i < p.pts.length; i++) g.lineTo(p.pts[i][0], p.pts[i][1]);
        g.stroke();
      }
    }
    function pt(e) {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
    }
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId); drawing = true;
      curPath = { c: color, s: size, pts: [pt(e)] }; paths.push(curPath);
    };
    canvas.onpointermove = e => { if (!drawing || !curPath) return; curPath.pts.push(pt(e)); redraw(); };
    canvas.onpointerup = () => { drawing = false; curPath = null; };
    canvas.onpointercancel = () => { drawing = false; curPath = null; };

    function nextWord() {
      word = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
      wordEl.textContent = `本题：${word}`;
      paths = []; redraw(); hitBtn.disabled = false; nextBtn.textContent = '换一题';
      if (!timer) {
        sec = 60;
        timer = setInterval(() => {
          sec--; statEl.textContent = `得分 ${score} · ${sec}s`;
          if (sec <= 0) { clearInterval(timer); timer = 0; hitBtn.disabled = true; wordEl.textContent = `时间到！本轮猜中 ${score} 题`; ctx.sfx('win'); }
        }, 1000);
      }
      statEl.textContent = `得分 ${score} · ${sec}s`;
    }
    undoBtn.onclick = () => { paths.pop(); redraw(); };
    clearBtn.onclick = () => { paths = []; redraw(); };
    nextBtn.onclick = () => { ctx.sfx('drop'); nextWord(); };
    hitBtn.onclick = () => { score++; ctx.sfx('win'); ctx.toast(`猜中【${word}】！+1 分`); nextWord(); };
    redraw();
    return () => clearInterval(timer);
  }, (stage, state, push) => {
    // 线上同步画板（房主作画并同步笔迹，其他人实时看画并在聊天框猜词）
    stage.replaceChildren();
    const canvas = el('canvas', 'mg-draw-canvas');
    canvas.width = 680; canvas.height = 400;
    const g = canvas.getContext('2d');
    const paths = Array.isArray(state.payload?.paths) ? state.payload.paths : [];
    const paint = list => {
      g.fillStyle = '#14120f'; g.fillRect(0, 0, canvas.width, canvas.height);
      for (const p of list) {
        if (!p.pts || p.pts.length < 2) continue;
        g.strokeStyle = p.c || '#f6f0e4'; g.lineWidth = p.s || 5; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(p.pts[0][0], p.pts[0][1]);
        for (let i = 1; i < p.pts.length; i++) g.lineTo(p.pts[i][0], p.pts[i][1]);
        g.stroke();
      }
    };
    paint(paths);
    if (state.isHost) {
      stage.append(el('p', 'mg-note', state.secret ? `房主作画题目：【${state.secret}】（松手自动同步给全房间）` : '点击「抽新题」开始线上作画'));
      const tools = el('div', 'mg-tools');
      const drawWordBtn = el('button', 'btn btn-seal sm', '抽新题并清屏');
      drawWordBtn.onclick = () => {
        const w = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
        push({ phase: 'playing', secrets: { [state.me.id]: w }, payload: { paths: [], hint: `${w.length} 个字` } });
      };
      tools.append(drawWordBtn);
      stage.append(tools);
      let drawing = false, cur = null, local = [...paths];
      canvas.onpointerdown = e => {
        canvas.setPointerCapture(e.pointerId); drawing = true;
        const r = canvas.getBoundingClientRect();
        cur = { c: '#f6f0e4', s: 5, pts: [[Math.round((e.clientX - r.left) * (680 / r.width)), Math.round((e.clientY - r.top) * (400 / r.height))]] };
        local.push(cur);
      };
      canvas.onpointermove = e => {
        if (!drawing || !cur) return;
        const r = canvas.getBoundingClientRect();
        cur.pts.push([Math.round((e.clientX - r.left) * (680 / r.width)), Math.round((e.clientY - r.top) * (400 / r.height))]);
        paint(local);
      };
      canvas.onpointerup = () => {
        if (!drawing) return;
        drawing = false; cur = null;
        push({ payload: { ...state.payload, paths: local.slice(-28) } });
      };
    } else {
      stage.append(el('p', 'mg-note', state.payload?.hint ? `提示：${state.payload.hint} · 在下方聊天框发答案猜词！` : '等待房主抽题作画…'));
    }
    stage.append(canvas);
  });
}
