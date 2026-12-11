import { mountGomokuPuzzle, mountOthello, mountInfiniteTTT, mountTrapMaka } from './board-games.js?v=19';
import { mountUndercover, mountLiarDice, mountBombPass, mountCodenames, mountDrawGuess } from './party-games.js?v=21';
import { mountPartyDuel, mountAirHockey, mountMergeFruit, mountStackTower, mountIdiomWordle } from './action-games.js?v=20';
import { mountSpinWheel, mountDiceRoller, mountFingerPicker, mountTruthDare, mountSpinBottle } from './toolkit-games.js?v=21';

function recordBadge(id) {
  try {
    if (id === 'gomoku-puzzle') {
      const n = JSON.parse(localStorage.getItem('wzq.puzzle.cleared') || '[]').length;
      return n ? `已破 ${n}/8 关` : '';
    }
    if (id === 'trap-maka') { const b = Number(localStorage.getItem('wzq.maka.best') || 0); return b ? `最佳 ${b} 步` : ''; }
    if (id === 'merge-fruit') { const b = Number(localStorage.getItem('wzq.merge.best') || 0); return b ? `最高 ${b} 分` : ''; }
    if (id === 'stack-tower') { const b = Number(localStorage.getItem('wzq.stack.best') || 0); return b ? `最高 ${b} 层` : ''; }
  } catch {}
  return '';
}

export const CATEGORIES = [
  { id: 'all', label: '全部游戏' },
  { id: 'toolkit', label: '🎉 聚会整活' },
  { id: 'online', label: '🌐 线上联机' },
  { id: 'offline', label: '🤝 线下聚会' },
  { id: 'board', label: '♟ 棋类策略' },
  { id: 'party', label: '🎲 社交推理' },
  { id: 'action', label: '⚡ 动作解压' },
];

export const CATALOG = [
  { id: 'spin-wheel', name: '幸运大转盘', icon: '🎡', desc: '物理惯性旋转 + 4套聚会预设 + 自定义选项；支持线上全房同步开转', cats: ['toolkit', 'online', 'offline'], tags: ['线上联机', '聚会神器'], mount: mountSpinWheel },
  { id: 'dice-roller', name: '欢乐摇骰比大小', icon: '🎲', desc: '1~6 颗骰子自由选，自动判定豹子/顺子；支持线上多人同房拼点排行榜', cats: ['toolkit', 'online', 'offline'], tags: ['线上联机', '比大小'], mount: mountDiceRoller },
  { id: 'bomb-pass', name: '定时炸弹互传', icon: '💣', desc: '可选 8~15s / 15~32s / 30~60s 隐藏暗雷，炸中触发惩罚转盘，支持线上联机', cats: ['toolkit', 'party', 'online', 'offline'], tags: ['自定义秒数', '线上/线下'], mount: mountBombPass },
  { id: 'finger-picker', name: '天选抽签点名', icon: '🎯', desc: '自定义参与名单，老虎机灯光滚动锁定天选之人，聚会分工不纠结', cats: ['toolkit', 'offline'], tags: ['随机点名', '聚会'], mount: mountFingerPicker },
  { id: 'truth-dare', name: '真心话 · 大冒险', icon: '🃏', desc: '精致翻牌盲盒，40+ 破冰题库；支持线上全房同步点名翻牌与弹幕互动', cats: ['toolkit', 'online', 'offline'], tags: ['线上联机', '破冰'], mount: mountTruthDare },
  { id: 'spin-bottle', name: '幸运转酒瓶', icon: '🍾', desc: '手机放桌中央用力一转，真实惯性减速指向天选方向', cats: ['toolkit', 'offline'], tags: ['围坐互动', '线下'], mount: mountSpinBottle },

  { id: 'undercover', name: '谁是卧底', icon: '🕵️', desc: '线下长按防偷看传手机；线上 3~10 人多房间发暗牌、投票与上帝观战', cats: ['party', 'online', 'offline'], tags: ['线上联机', '线下聚会'], mount: mountUndercover },
  { id: 'draw-guess', name: '灵魂画手 · 你画我猜', icon: '🎨', desc: '多色粗细画板 + 橡皮擦 + 60 秒抽题；线上支持实时同步笔迹与弹幕猜词', cats: ['party', 'online', 'offline'], tags: ['线上联机', '线下聚会'], mount: mountDrawGuess },
  { id: 'liar-dice', name: '吹牛骰子 · 大话骰', icon: '🍻', desc: '线下防偷窥电子骰盅摇晃偷看；线上 2~6 人多房间暗骰开蛊', cats: ['party', 'toolkit', 'online', 'offline'], tags: ['线上联机', '酒桌神器'], mount: mountLiarDice },
  { id: 'codenames', name: '词海特工（代号）', icon: '🗂️', desc: '5×5 中文词盘红蓝团队对抗，一键切换队长透视色卡', cats: ['party', 'online', 'offline'], tags: ['线上联机', '线下团队'], mount: mountCodenames },

  { id: 'gomoku-puzzle', name: '五子棋 · 残局闯关', icon: '🧩', desc: '8 道经典杀法残局，限定步数一步成五或四三绝杀，支持选关', cats: ['board'], tags: ['单人闯关', '棋类'], mount: mountGomokuPuzzle },
  { id: 'othello', name: '经典黑白棋', icon: '⚫', desc: '8×8 经典反转棋，3D 连环翻子动画；支持 AI、同屏双人与线上跨网对战', cats: ['board', 'online', 'offline'], tags: ['线上联机', '棋类'], mount: mountOthello },
  { id: 'inf-ttt', name: '无限三子棋', icon: '⭕', desc: '最多保留 3 颗子、落第 4 颗旧子消失，支持 AI、同屏与线上双人极速对战', cats: ['board', 'online', 'offline'], tags: ['线上联机', '快节奏'], mount: mountInfiniteTTT },
  { id: 'trap-maka', name: '围住玛卡巴卡', icon: '😠', desc: '蜂窝棋盘极速围堵，支持普通/地狱难度与撤回，30 秒一局', cats: ['board', 'action'], tags: ['单人冲榜', 'IP联动'], mount: mountTrapMaka },

  { id: 'party-duel', name: '双人 10 秒大乱斗', icon: '⚔️', desc: '面对面上下分屏同时触控：极速拔河 / 闪电抢点 / 盲猜 5.00s', cats: ['action', 'offline', 'toolkit'], tags: ['线下分屏', '双人互坑'], mount: mountPartyDuel },
  { id: 'air-hockey', name: '霓虹冰球对战', icon: '🏒', desc: '60fps 真实物理反弹与火花粒子，先得 7 分制，支持大师 AI 与双人', cats: ['action', 'offline'], tags: ['物理对战', '双人/AI'], mount: mountAirHockey },
  { id: 'merge-fruit', name: '物理合成大球', icon: '🔮', desc: '真实 2D 重力碰撞滚动合并 + 溢出红线警戒 + 粒子爆裂冲高分', cats: ['action'], tags: ['单人解压', '高分榜'], mount: mountMergeFruit },
  { id: 'stack-tower', name: '精准叠高楼 3D', icon: '🏗️', desc: '滑动方块精准叠加，错位切片物理坠落；支持线上全房实时高度竞速天梯榜', cats: ['action', 'online'], tags: ['线上联机', '极速手感'], mount: mountStackTower },
  { id: 'idiom-wordle', name: '成语密码破译', icon: '📜', desc: '6 次机会破译隐藏四字成语，支持提示一字与 Emoji 战绩分享', cats: ['action', 'board'], tags: ['益智推理', '单人'], mount: mountIdiomWordle },
];

export function initGameHub(ctx) {
  const tabsEl = document.getElementById('hub-tabs');
  const gridEl = document.getElementById('hub-grid');
  const recentEl = document.getElementById('hub-recent');
  const searchEl = document.getElementById('hub-search');
  const randomBtn = document.getElementById('hub-random');
  const stageEl = document.getElementById('arcade-stage');
  const mountEl = document.getElementById('arcade-mount');
  const titleEl = document.getElementById('arcade-title');
  const tagsEl = document.getElementById('arcade-tags');
  const backBtn = document.getElementById('arcade-back');
  if (!tabsEl || !gridEl || !stageEl) return { close: () => {}, isOpen: () => false };

  let activeCat = 'all', query = '';
  let activeCleanup = null;

  function loadRecent() {
    try { const arr = JSON.parse(localStorage.getItem('wzq.hub.recent') || '[]'); return Array.isArray(arr) ? arr : []; }
    catch { return []; }
  }
  function pushRecent(id) {
    const next = [id, ...loadRecent().filter(x => x !== id)].slice(0, 5);
    try { localStorage.setItem('wzq.hub.recent', JSON.stringify(next)); } catch {}
  }
  function renderRecent() {
    if (!recentEl) return;
    const ids = loadRecent();
    const list = ids.map(id => CATALOG.find(g => g.id === id)).filter(Boolean);
    recentEl.hidden = !list.length;
    if (!list.length) return;
    recentEl.replaceChildren();
    const lbl = document.createElement('span'); lbl.className = 'recent-label'; lbl.textContent = '最近常玩';
    recentEl.append(lbl);
    for (const item of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'recent-pill';
      b.textContent = `${item.icon} ${item.name}`;
      b.onclick = () => openGame(item);
      recentEl.append(b);
    }
  }

  function closeArcade() {
    if (activeCleanup) { try { activeCleanup(); } catch {} activeCleanup = null; }
    mountEl.replaceChildren();
    stageEl.hidden = true;
    document.body.classList.remove('in-arcade');
  }

  function openGame(item) {
    closeArcade();
    pushRecent(item.id);
    renderRecent();
    document.getElementById('lobby').hidden = true;
    document.getElementById('table').hidden = true;
    document.body.classList.remove('in-game');
    document.body.classList.add('in-arcade');
    stageEl.hidden = false;
    titleEl.textContent = `${item.icon} ${item.name}`;
    tagsEl.replaceChildren(...item.tags.map(t => {
      const sp = document.createElement('span');
      sp.className = 'arcade-tag'; sp.textContent = t;
      return sp;
    }));
    activeCleanup = item.mount(mountEl, ctx) || null;
    window.scrollTo(0, 0);
  }

  function renderTabs() {
    tabsEl.replaceChildren();
    for (const c of CATEGORIES) {
      const count = c.id === 'all' ? CATALOG.length : CATALOG.filter(g => g.cats.includes(c.id)).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hub-tab' + (activeCat === c.id ? ' is-active' : '');
      btn.setAttribute('aria-selected', String(activeCat === c.id));
      btn.innerHTML = `${c.label}<small>${count}</small>`;
      btn.onclick = () => { activeCat = c.id; renderTabs(); renderGrid(); };
      tabsEl.append(btn);
    }
  }

  function renderGrid() {
    const q = query.trim().toLowerCase();
    const items = CATALOG.filter(g => {
      if (activeCat !== 'all' && !g.cats.includes(activeCat)) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q) || g.tags.some(t => t.toLowerCase().includes(q));
    });
    gridEl.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'rooms-empty';
      empty.innerHTML = '<p>没有找到匹配的互动游戏</p><small>试试清空搜索词或切换到「全部游戏」</small>';
      gridEl.append(empty);
      return;
    }
    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hub-card';
      const rec = recordBadge(item.id);
      card.innerHTML = `
        <div class="hub-card-top">
          <span class="hub-icon">${item.icon}</span>
          <div class="hub-tags">${item.tags.map(t => `<span>${t}</span>`).join('')}</div>
        </div>
        <strong class="hub-name">${item.name}</strong>
        <p class="hub-desc">${item.desc}</p>
        <div class="hub-card-foot">
          <span class="hub-play">立即开玩 →</span>
          ${rec ? `<span class="hub-record">🏆 ${rec}</span>` : ''}
        </div>
      `;
      card.onclick = () => openGame(item);
      gridEl.append(card);
    }
  }

  if (searchEl) searchEl.oninput = () => { query = searchEl.value; renderGrid(); };
  if (randomBtn) randomBtn.onclick = () => {
    const pick = CATALOG[Math.floor(Math.random() * CATALOG.length)];
    ctx.toast(`🎲 为你抽中：${pick.name}`);
    openGame(pick);
  };
  if (backBtn) backBtn.onclick = () => { closeArcade(); renderGrid(); renderRecent(); ctx.backToLobby(); };
  renderTabs();
  renderRecent();
  renderGrid();

  // 支持分享直达链接：?game=othello&room=123456
  try {
    const sp = new URLSearchParams(location.search);
    const gId = sp.get('game');
    const rCode = sp.get('room') || '';
    if (gId) {
      const target = CATALOG.find(g => g.id === gId);
      if (target) {
        if (/^\d{6}$/.test(rCode)) ctx.pendingRoom = { game: gId, code: rCode };
        setTimeout(() => openGame(target), 60);
      }
    }
  } catch {}

  return { close: closeArcade, refresh: () => { renderGrid(); renderRecent(); }, isOpen: () => !stageEl.hidden };
}
