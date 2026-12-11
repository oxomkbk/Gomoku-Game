// 棋类策略矩阵：残局闯关、经典黑白棋（支持联机）、无限三子棋（支持联机）、围住玛卡巴卡
import { createModeShell } from './online-shell.js?v=19';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* ==================== 1. 五子棋 · 残局闯关 ==================== */
const PUZZLES = [
  { name: '第一关 · 一剑封喉', hint: '黑先一步成五，补齐横线空缺', limit: 1, b: [[7,5],[7,6],[7,8],[7,9]], w: [[6,6],[6,7],[6,8],[8,7]], sol: [[7,7]] },
  { name: '第二关 · 斜线绝杀', hint: '注意主对角线上的四连缺口', limit: 1, b: [[5,5],[6,6],[8,8],[9,9]], w: [[5,6],[6,7],[7,8],[8,6]], sol: [[7,7]] },
  { name: '第三关 · 冲四先手', hint: '白棋已活三威胁，必须先手成五或双杀', limit: 1, b: [[4,7],[5,7],[6,7],[8,7]], w: [[7,4],[7,5],[7,6],[6,8]], sol: [[7,7]] },
  { name: '第四关 · 梅花四三', hint: '落在纵横交汇处同时形成冲四与活三', limit: 2, b: [[7,5],[7,6],[7,8],[5,7],[6,7]], w: [[7,4],[7,9],[4,7],[8,6],[8,8]], sol: [[7,7]] },
  { name: '第五关 · 双活三阵', hint: '寻找能让两条线同时变活三的交叉点', limit: 2, b: [[6,6],[6,8],[8,6],[5,7]], w: [[5,5],[9,9],[6,9],[8,5]], sol: [[7,7],[6,7]] },
  { name: '第六关 · 天元反杀', hint: '白棋逼近成五，黑棋从斜线直接绝杀', limit: 1, b: [[9,5],[8,6],[6,8],[5,9]], w: [[7,4],[7,5],[7,6],[7,8]], sol: [[7,7]] },
  { name: '第七关 · 十字绝境', hint: '一子落中宫，横竖皆成势', limit: 2, b: [[7,5],[7,6],[5,7],[6,7],[8,7]], w: [[4,7],[7,4],[7,8],[6,6],[8,8]], sol: [[7,7],[9,7]] },
  { name: '第八关 · 宗师收官', hint: '斜向跳四必杀，果断落子', limit: 1, b: [[4,4],[5,5],[7,7],[8,8]], w: [[4,5],[5,6],[6,7],[7,8]], sol: [[6,6]] },
];

export function mountGomokuPuzzle(root, ctx) {
  let idx = Number(localStorage.getItem('wzq.puzzle.idx') || 0) % PUZZLES.length;
  let cleared = new Set(JSON.parse(localStorage.getItem('wzq.puzzle.cleared') || '[]'));
  let grid, stepsLeft, done;

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const titleEl = el('h3', 'mg-title');
  const subEl = el('span', 'mg-badge');
  const tools = el('div', 'mg-tools');
  const prevBtn = el('button', 'sub-btn', '上一关');
  const nextBtn = el('button', 'sub-btn', '下一关');
  const hintBtn = el('button', 'sub-btn', '看提示');
  const resetBtn = el('button', 'sub-btn', '重来');
  tools.append(prevBtn, nextBtn, hintBtn, resetBtn);
  head.append(titleEl, subEl);

  const info = el('p', 'mg-note');
  const lvlBar = el('div', 'mg-tools');
  const board = el('div', 'mg-puzzle-board');
  wrap.append(head, lvlBar, info, board, tools);
  root.replaceChildren(wrap);

  function renderLevels() {
    lvlBar.replaceChildren();
    PUZZLES.forEach((_, i) => {
      const b = el('button', 'lvl-pill' + (i === idx ? ' is-hot' : ''), (i + 1) + (cleared.has(i) ? '★' : ''));
      b.style.flex = '0 0 auto'; b.style.minWidth = '38px';
      b.onclick = () => load(i);
      lvlBar.append(b);
    });
  }

  function load(i) {
    idx = (i + PUZZLES.length) % PUZZLES.length;
    localStorage.setItem('wzq.puzzle.idx', String(idx));
    const pz = PUZZLES[idx];
    grid = Array.from({ length: 11 }, () => Array(11).fill(0));
    pz.b.forEach(([r, c]) => { if (r >= 2 && r < 13 && c >= 2 && c < 13) grid[r - 2][c - 2] = 1; });
    pz.w.forEach(([r, c]) => { if (r >= 2 && r < 13 && c >= 2 && c < 13) grid[r - 2][c - 2] = 2; });
    stepsLeft = pz.limit;
    done = false;
    titleEl.textContent = pz.name + (cleared.has(idx) ? ' ★' : '');
    subEl.textContent = `已破 ${cleared.size}/${PUZZLES.length} 关`;
    info.textContent = `黑先 · 剩余 ${stepsLeft} 步破局`;
    renderLevels();
    draw();
  }

  function hasFive(r, c, side) {
    for (const [dr, dc] of [[1,0],[0,1],[1,1],[1,-1]]) {
      let n = 1;
      for (const s of [-1, 1]) {
        let nr = r + dr * s, nc = c + dc * s;
        while (nr >= 0 && nr < 11 && nc >= 0 && nc < 11 && grid[nr][nc] === side) { n++; nr += dr * s; nc += dc * s; }
      }
      if (n >= 5) return true;
    }
    return false;
  }

  function draw() {
    board.replaceChildren();
    for (let r = 0; r < 11; r++) {
      for (let c = 0; c < 11; c++) {
        const cell = el('button', 'mg-pcell');
        cell.type = 'button';
        const v = grid[r][c];
        if (v) cell.append(el('span', 'mg-stone ' + (v === 1 ? 'b' : 'w')));
        cell.onclick = () => {
          if (done || grid[r][c]) return;
          grid[r][c] = 1;
          stepsLeft--;
          ctx.sfx('drop');
          const pz = PUZZLES[idx];
          const hitSol = pz.sol.some(([sr, sc]) => sr - 2 === r && sc - 2 === c);
          if (hasFive(r, c, 1) || (pz.limit === 2 && hitSol)) {
            done = true;
            cleared.add(idx);
            localStorage.setItem('wzq.puzzle.cleared', JSON.stringify([...cleared]));
            info.textContent = '🎉 破局成功！精妙绝杀！';
            titleEl.textContent = pz.name + ' ★';
            subEl.textContent = `已破 ${cleared.size}/${PUZZLES.length} 关`;
            ctx.sfx('win');
            ctx.toast('破局成功！可挑战下一关');
          } else if (stepsLeft <= 0) {
            done = true;
            info.textContent = '步数用尽，白棋守住了！点击「重来」再试一次';
            ctx.toast('差一点点，点击重来再试');
          } else {
            info.textContent = `黑先 · 剩余 ${stepsLeft} 步破局`;
          }
          draw();
        };
        board.append(cell);
      }
    }
  }

  prevBtn.onclick = () => load(idx - 1);
  nextBtn.onclick = () => load(idx + 1);
  resetBtn.onclick = () => load(idx);
  hintBtn.onclick = () => ctx.toast('提示：' + PUZZLES[idx].hint);
  load(idx);
  return () => {};
}

/* ==================== 2. 经典黑白棋（Othello · 支持 AI / 同屏 / 线上联机） ==================== */
function othelloFlips(b, r, c, side) {
  if (b[r][c] !== 0) return [];
  const opp = 3 - side, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    let nr = r + dr, nc = c + dc, line = [];
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc] === opp) {
      line.push([nr, nc]); nr += dr; nc += dc;
    }
    if (line.length && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc] === side) out.push(...line);
  }
  return out;
}
function othelloValidMoves(b, side) {
  const res = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const f = othelloFlips(b, r, c, side);
    if (f.length) res.push({ r, c, f });
  }
  return res;
}
function othelloFreshBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(0));
  b[3][3] = 2; b[4][4] = 2; b[3][4] = 1; b[4][3] = 1;
  return b;
}

export function mountOthello(root, ctx) {
  return createModeShell(root, 'othello', '经典黑白棋', ctx, (host) => {
    let vsAI = true, board, turn, over, timer = 0, history = [], lastMove = null, flippedSet = new Set();
    const W = [
      [100,-20,10,5,5,10,-20,100],[-20,-50,-2,-2,-2,-2,-50,-20],
      [10,-2,5,1,1,5,-2,10],[5,-2,1,1,1,1,-2,5],
      [5,-2,1,1,1,1,-2,5],[10,-2,5,1,1,5,-2,10],
      [-20,-50,-2,-2,-2,-2,-50,-20],[100,-20,10,5,5,10,-20,100],
    ];

    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    const scoreEl = el('div', 'mg-othello-score');
    const statusEl = el('span', 'mg-badge');
    head.append(scoreEl, statusEl);

    const gridEl = el('div', 'mg-othello-board');
    const tools = el('div', 'mg-tools');
    const modeBtn = el('button', 'sub-btn', '当前：挑战 AI');
    const undoBtn = el('button', 'sub-btn', '悔棋');
    const resetBtn = el('button', 'sub-btn', '重新开局');
    tools.append(modeBtn, undoBtn, resetBtn);
    wrap.append(head, gridEl, tools);
    host.replaceChildren(wrap);

    function start() {
      clearTimeout(timer);
      board = othelloFreshBoard();
      turn = 1; over = false; history = []; lastMove = null; flippedSet = new Set();
      draw();
    }

    function applyMove(r, c, f) {
      history.push({ b: board.map(row => row.slice()), turn });
      board[r][c] = turn;
      flippedSet = new Set(f.map(([fr, fc]) => fr + ',' + fc));
      lastMove = r + ',' + c;
      f.forEach(([fr, fc]) => { board[fr][fc] = turn; });
      ctx.sfx('drop');
      const next = 3 - turn;
      if (othelloValidMoves(board, next).length) {
        turn = next;
      } else if (!othelloValidMoves(board, turn).length) {
        over = true;
        ctx.sfx('win');
      } else {
        ctx.toast((next === 1 ? '黑棋' : '白棋') + '无合法落点，跳过回合');
      }
      draw();
      if (!over && vsAI && turn === 2) {
        timer = setTimeout(() => {
          const moves = othelloValidMoves(board, 2);
          if (!moves.length) return;
          moves.sort((a, b) => (W[b.r][b.c] + b.f.length * 3) - (W[a.r][a.c] + a.f.length * 3));
          applyMove(moves[0].r, moves[0].c, moves[0].f);
        }, 420);
      }
    }

    function draw() {
      let nb = 0, nw = 0;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if (board[r][c] === 1) nb++; else if (board[r][c] === 2) nw++; }
      scoreEl.innerHTML = `<span class="ot-tag"><i class="h-dot black"></i>黑 ${nb}</span><span class="ot-tag"><i class="h-dot white"></i>白 ${nw}</span>`;
      statusEl.textContent = over ? (nb === nw ? '握手言和' : nb > nw ? '黑棋获胜！' : '白棋获胜！') : (turn === 1 ? '轮到黑棋' : vsAI ? 'AI 思考中…' : '轮到白棋');

      const legal = new Map(othelloValidMoves(board, turn).map(m => [m.r + ',' + m.c, m.f]));
      gridEl.replaceChildren();
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const cell = el('button', 'mg-ocell');
        cell.type = 'button';
        const v = board[r][c];
        const f = (!over && !(vsAI && turn === 2)) ? legal.get(r + ',' + c) : null;
        if (v) {
          const st = el('span', 'mg-stone ' + (v === 1 ? 'b' : 'w') + (flippedSet.has(r + ',' + c) ? ' is-flip' : ''));
          if (lastMove === r + ',' + c) st.classList.add('is-last');
          cell.append(st);
        } else if (f) {
          cell.classList.add('is-legal');
          cell.onclick = () => applyMove(r, c, f);
        }
        gridEl.append(cell);
      }
    }

    modeBtn.onclick = () => { vsAI = !vsAI; modeBtn.textContent = vsAI ? '当前：挑战 AI' : '当前：同屏双人'; start(); };
    undoBtn.onclick = () => {
      clearTimeout(timer);
      const steps = vsAI && history.length >= 2 ? 2 : 1;
      if (!history.length) return;
      let snap;
      for (let i = 0; i < steps && history.length; i++) snap = history.pop();
      board = snap.b; turn = snap.turn; over = false; lastMove = null; flippedSet = new Set();
      draw();
    };
    resetBtn.onclick = start;
    start();
    return () => clearTimeout(timer);
  }, (stageEl, state, push) => {
    stageEl.replaceChildren();
    const seated = state.players.filter(p => p.role !== 'spectator');
    const p = state.payload || {};
    const blackId = p.blackId || seated[0]?.id || '';
    const whiteId = p.whiteId || seated[1]?.id || '';
    const myId = state.me?.id || '';

    if (!p.board) {
      const card = el('div', 'mg-center-card');
      card.append(el('p', 'mg-note', seated.length >= 2
        ? `已就座：⚫ ${seated[0].name} vs ⚪ ${seated[1].name}，点击开始对局！`
        : '等待第二位棋友加入房间（复制邀请链接发给好友即可入座，多余成员自动观战）…'));
      if (state.isHost) {
        const go = el('button', 'btn btn-seal', seated.length >= 2 ? '开始双人联机黑白棋' : '先开盘（好友加入即刻白棋）');
        go.onclick = () => push({
          phase: 'playing',
          payload: {
            board: othelloFreshBoard(), turn: 1, over: false,
            blackId: seated[0]?.id || myId, whiteId: seated[1]?.id || '',
            last: '', flipped: [], round: 1,
          },
        });
        card.append(go);
      }
      stageEl.append(card);
      return;
    }

    const effWhiteId = whiteId || seated.find(x => x.id !== blackId)?.id || '';
    const effMySide = myId === blackId ? 1 : (myId && myId === effWhiteId ? 2 : 0);
    const board = p.board;
    const turn = p.turn || 1;
    const over = !!p.over;
    const flippedSet = new Set(p.flipped || []);
    let nb = 0, nw = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if (board[r][c] === 1) nb++; else if (board[r][c] === 2) nw++; }

    const bName = state.players.find(x => x.id === blackId)?.name || '黑棋';
    const wName = state.players.find(x => x.id === effWhiteId)?.name || '待入座';

    const head = el('div', 'mg-head');
    const scoreEl = el('div', 'mg-othello-score');
    for (const [color, name, count] of [['black', bName, nb], ['white', wName, nw]]) {
      const tag = el('span', 'ot-tag');
      tag.append(el('i', 'h-dot ' + color), name + ' ' + count);
      scoreEl.append(tag);
    }
    const statusText = over
      ? (nb === nw ? '握手言和！' : nb > nw ? `⚫ ${bName} 获胜！` : `⚪ ${wName} 获胜！`)
      : (turn === 1 ? `轮到黑棋（${bName}）` : `轮到白棋（${wName}）`) + (effMySide === turn ? ' · 你的回合' : '');
    head.append(scoreEl, el('span', 'mg-badge', statusText));

    const legal = (!over && effMySide === turn) ? new Map(othelloValidMoves(board, turn).map(m => [m.r + ',' + m.c, m.f])) : new Map();
    const gridEl = el('div', 'mg-othello-board');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const cell = el('button', 'mg-ocell');
      cell.type = 'button';
      const v = board[r][c];
      const f = legal.get(r + ',' + c);
      if (v) {
        const st = el('span', 'mg-stone ' + (v === 1 ? 'b' : 'w') + (flippedSet.has(r + ',' + c) ? ' is-flip' : ''));
        if (p.last === r + ',' + c) st.classList.add('is-last');
        cell.append(st);
      } else if (f) {
        cell.classList.add('is-legal');
        cell.onclick = () => {
          const nextB = board.map(row => row.slice());
          nextB[r][c] = turn;
          f.forEach(([fr, fc]) => { nextB[fr][fc] = turn; });
          let nextTurn = 3 - turn, nextOver = false;
          if (!othelloValidMoves(nextB, nextTurn).length) {
            if (!othelloValidMoves(nextB, turn).length) nextOver = true;
            else nextTurn = turn;
          }
          ctx.sfx(nextOver ? 'win' : 'drop');
          push({
            phase: nextOver ? 'finished' : 'playing',
            payload: {
              board: nextB, turn: nextTurn, over: nextOver,
              blackId, whiteId: effWhiteId,
              last: r + ',' + c, flipped: f.map(([fr, fc]) => fr + ',' + fc),
              round: p.round || 1,
            },
          });
        };
      }
      gridEl.append(cell);
    }

    const tools = el('div', 'mg-tools');
    if (over && (effMySide || state.isHost)) {
      const again = el('button', 'btn btn-seal sm', '🔄 换色再战一局');
      again.onclick = () => push({
        phase: 'playing',
        payload: {
          board: othelloFreshBoard(), turn: 1, over: false,
          blackId: effWhiteId || blackId, whiteId: blackId,
          last: '', flipped: [], round: (p.round || 1) + 1,
        },
      });
      tools.append(again);
    }
    stageEl.append(head, gridEl, tools);
  }, { offlineLabel: '🤖 单机 / 同屏双人' });
}

/* ==================== 3. 无限三子棋（绝无和局 · 支持 AI / 同屏 / 线上联机） ==================== */
const TTT_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function tttCheckWin(arr) {
  const s = new Set(arr);
  for (const l of TTT_LINES) if (l.every(p => s.has(p))) return l;
  return [];
}

export function mountInfiniteTTT(root, ctx) {
  return createModeShell(root, 'inf-ttt', '无限三子棋', ctx, (host) => {
    let vsAI = true, q1 = [], q2 = [], turn = 1, winLine = [], timer = 0;

    const wrap = el('div', 'mg-shell');
    const head = el('div', 'mg-head');
    const title = el('h3', 'mg-title', '无限三子棋 · 最多存3子');
    const status = el('span', 'mg-badge');
    head.append(title, status);
    const note = el('p', 'mg-note', '双方场上最多保留 3 颗子，落第 4 颗时闪烁的旧子将消失，永不和局！');
    const grid = el('div', 'mg-ttt-grid');
    const tools = el('div', 'mg-tools');
    const modeBtn = el('button', 'sub-btn', '当前：挑战 AI');
    const resetBtn = el('button', 'sub-btn', '重新开局');
    tools.append(modeBtn, resetBtn);
    wrap.append(head, note, grid, tools);
    host.replaceChildren(wrap);

    function start() {
      clearTimeout(timer);
      q1 = []; q2 = []; turn = 1; winLine = [];
      draw();
    }

    function play(i) {
      if (winLine.length || q1.includes(i) || q2.includes(i)) return;
      const q = turn === 1 ? q1 : q2;
      if (q.length >= 3) q.shift();
      q.push(i);
      ctx.sfx('drop');
      winLine = tttCheckWin(q);
      if (winLine.length) {
        ctx.sfx('win');
        ctx.toast((turn === 1 ? '黑棋' : '白棋') + '三连获胜！');
      } else {
        turn = 3 - turn;
      }
      draw();
      if (!winLine.length && vsAI && turn === 2) {
        timer = setTimeout(() => {
          const free = [0,1,2,3,4,5,6,7,8].filter(p => !q1.includes(p) && !q2.includes(p));
          let pick = free.find(p => tttCheckWin([...q2.slice(-2), p]).length);
          if (pick == null) pick = free.find(p => tttCheckWin([...q1.slice(-2), p]).length);
          if (pick == null) pick = free.includes(4) ? 4 : free[Math.floor(Math.random() * free.length)];
          if (pick != null) play(pick);
        }, 360);
      }
    }

    function draw() {
      status.textContent = winLine.length ? ((turn === 1 ? '黑棋' : '白棋') + '获胜！') : (turn === 1 ? '轮到黑棋' : vsAI ? 'AI 思考中…' : '轮到白棋');
      const warn1 = !winLine.length && turn === 1 && q1.length === 3 ? q1[0] : -1;
      const warn2 = !winLine.length && turn === 2 && q2.length === 3 ? q2[0] : -1;
      grid.replaceChildren();
      for (let i = 0; i < 9; i++) {
        const btn = el('button', 'mg-ttt-cell');
        btn.type = 'button';
        if (winLine.includes(i)) btn.classList.add('is-win');
        if (q1.includes(i)) {
          const s = el('span', 'mg-stone big b');
          if (i === warn1) s.classList.add('is-fading');
          btn.append(s);
        } else if (q2.includes(i)) {
          const s = el('span', 'mg-stone big w');
          if (i === warn2) s.classList.add('is-fading');
          btn.append(s);
        } else if (!winLine.length && !(vsAI && turn === 2)) {
          btn.onclick = () => play(i);
        }
        grid.append(btn);
      }
    }

    modeBtn.onclick = () => { vsAI = !vsAI; modeBtn.textContent = vsAI ? '当前：挑战 AI' : '当前：同屏双人'; start(); };
    resetBtn.onclick = start;
    start();
    return () => clearTimeout(timer);
  }, (stageEl, state, push) => {
    stageEl.replaceChildren();
    const seated = state.players.filter(p => p.role !== 'spectator');
    const p = state.payload || {};
    const myId = state.me?.id || '';

    if (!p.started) {
      const card = el('div', 'mg-center-card');
      card.append(el('p', 'mg-note', seated.length >= 2
        ? `已就座：⚫ ${seated[0].name} vs ⚪ ${seated[1].name}，30 秒一局绝无和局！`
        : '等待第二位玩家加入房间（可点击上方「复制邀请链接」发给好友）…'));
      if (state.isHost) {
        const go = el('button', 'btn btn-seal', '开始无限三子棋联机');
        go.onclick = () => push({
          phase: 'playing',
          payload: { started: true, q1: [], q2: [], turn: 1, winLine: [], blackId: seated[0]?.id || myId, whiteId: seated[1]?.id || '' },
        });
        card.append(go);
      }
      stageEl.append(card);
      return;
    }

    const blackId = p.blackId || seated[0]?.id || '';
    const whiteId = p.whiteId || seated.find(x => x.id !== blackId)?.id || '';
    const mySide = myId === blackId ? 1 : (myId && myId === whiteId ? 2 : 0);
    const q1 = p.q1 || [], q2 = p.q2 || [], turn = p.turn || 1, winLine = p.winLine || [];
    const bName = state.players.find(x => x.id === blackId)?.name || '黑棋';
    const wName = state.players.find(x => x.id === whiteId)?.name || '待入座';

    const head = el('div', 'mg-head');
    head.append(
      el('h3', 'mg-title', `⚫ ${bName} vs ⚪ ${wName}`),
      el('span', 'mg-badge', winLine.length ? ((turn === 1 ? `⚫ ${bName}` : `⚪ ${wName}`) + ' 获胜！') : ((turn === 1 ? `轮到 ${bName}` : `轮到 ${wName}`) + (mySide === turn ? ' · 你的回合' : '')))
    );

    const warn1 = !winLine.length && turn === 1 && q1.length === 3 ? q1[0] : -1;
    const warn2 = !winLine.length && turn === 2 && q2.length === 3 ? q2[0] : -1;
    const grid = el('div', 'mg-ttt-grid');
    for (let i = 0; i < 9; i++) {
      const btn = el('button', 'mg-ttt-cell');
      btn.type = 'button';
      if (winLine.includes(i)) btn.classList.add('is-win');
      if (q1.includes(i)) {
        const s = el('span', 'mg-stone big b');
        if (i === warn1) s.classList.add('is-fading');
        btn.append(s);
      } else if (q2.includes(i)) {
        const s = el('span', 'mg-stone big w');
        if (i === warn2) s.classList.add('is-fading');
        btn.append(s);
      } else if (!winLine.length && mySide === turn) {
        btn.onclick = () => {
          const nq1 = [...q1], nq2 = [...q2];
          const q = turn === 1 ? nq1 : nq2;
          if (q.length >= 3) q.shift();
          q.push(i);
          const wl = tttCheckWin(q);
          ctx.sfx(wl.length ? 'win' : 'drop');
          push({
            phase: wl.length ? 'finished' : 'playing',
            payload: { started: true, q1: nq1, q2: nq2, turn: wl.length ? turn : 3 - turn, winLine: wl, blackId, whiteId },
          });
        };
      }
      grid.append(btn);
    }

    const tools = el('div', 'mg-tools');
    if (winLine.length && (mySide || state.isHost)) {
      const again = el('button', 'btn btn-seal sm', '🔄 换色再来一局');
      again.onclick = () => push({
        phase: 'playing',
        payload: { started: true, q1: [], q2: [], turn: 1, winLine: [], blackId: whiteId || blackId, whiteId: blackId },
      });
      tools.append(again);
    }
    stageEl.append(head, grid, tools);
  }, { offlineLabel: '🤖 单机 / 同屏双人' });
}

/* ==================== 4. 围住玛卡巴卡（蜂窝围堵） ==================== */
export function mountTrapMaka(root, ctx) {
  const N = 11;
  let blocks, maka, steps, over, hard = false, hist = [], best = Number(localStorage.getItem('wzq.maka.best') || 0);

  const wrap = el('div', 'mg-shell');
  const head = el('div', 'mg-head');
  const title = el('h3', 'mg-title', '围住玛卡巴卡');
  const stat = el('span', 'mg-badge');
  head.append(title, stat);
  const note = el('p', 'mg-note', '落黑子堵住逃跑路线，在玛卡巴卡逃出边缘前将它彻底围死！');
  const hexWrap = el('div', 'mg-hex-board');
  const tools = el('div', 'mg-tools');
  const diffBtn = el('button', 'sub-btn', '难度：普通');
  const undoBtn = el('button', 'sub-btn', '撤回一步');
  const resetBtn = el('button', 'sub-btn', '重新开局');
  tools.append(diffBtn, undoBtn, resetBtn);
  wrap.append(head, note, hexWrap, tools);
  root.replaceChildren(wrap);

  function neighbors(r, c) {
    const dirs = r % 2 === 0
      ? [[-1,-1],[-1,0],[0,-1],[0,1],[1,-1],[1,0]]
      : [[-1,0],[-1,1],[0,-1],[0,1],[1,0],[1,1]];
    return dirs.map(([dr, dc]) => [r + dr, c + dc]).filter(([nr, nc]) => nr >= 0 && nr < N && nc >= 0 && nc < N);
  }

  function isEdge(r, c) { return r === 0 || c === 0 || r === N - 1 || c === N - 1; }

  function nextMakaMove() {
    // BFS 寻找到边界的最短路径
    const q = [[maka[0], maka[1], null]];
    const vis = new Set([maka[0] + ',' + maka[1]]);
    while (q.length) {
      const [r, c, first] = q.shift();
      if (isEdge(r, c) && first) return first;
      for (const [nr, nc] of neighbors(r, c)) {
        const k = nr + ',' + nc;
        if (vis.has(k) || blocks.has(k)) continue;
        vis.add(k);
        q.push([nr, nc, first || [nr, nc]]);
      }
    }
    // 已被完全围住，随便找个相邻空位挣扎一下
    return neighbors(maka[0], maka[1]).find(([nr, nc]) => !blocks.has(nr + ',' + nc)) || null;
  }

  function start() {
    blocks = new Set();
    maka = [5, 5];
    steps = 0; over = false; hist = [];
    let n = hard ? 6 : 11;
    while (n > 0) {
      const r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
      const k = r + ',' + c;
      if ((r === 5 && c === 5) || blocks.has(k)) continue;
      blocks.add(k); n--;
    }
    note.textContent = '落黑子堵住逃跑路线，在玛卡巴卡逃出边缘前将它彻底围死！';
    draw();
  }

  function draw() {
    stat.textContent = `已用 ${steps} 步` + (best ? ` · 最佳 ${best} 步` : '');
    hexWrap.replaceChildren();
    for (let r = 0; r < N; r++) {
      const row = el('div', 'mg-hex-row' + (r % 2 ? ' is-odd' : ''));
      for (let c = 0; c < N; c++) {
        const k = r + ',' + c;
        const btn = el('button', 'mg-hex-cell');
        btn.type = 'button';
        if (maka[0] === r && maka[1] === c) {
          btn.classList.add('is-maka');
          btn.textContent = '😠';
        } else if (blocks.has(k)) {
          btn.classList.add('is-block');
        } else if (!over) {
          btn.onclick = () => {
            hist.push({ blocks: new Set(blocks), maka: [...maka], steps });
            blocks.add(k); steps++; ctx.sfx('drop');
            const nxt = nextMakaMove();
            if (!nxt) {
              over = true; ctx.sfx('win');
              if (!best || steps < best) { best = steps; localStorage.setItem('wzq.maka.best', String(best)); }
              note.textContent = `🎉 成功围住玛卡巴卡！仅用 ${steps} 步！`;
              ctx.toast(`太强了！${steps} 步围死玛卡巴卡`);
            } else {
              maka = nxt;
              if (isEdge(maka[0], maka[1])) {
                over = true;
                note.textContent = '💨 玛卡巴卡逃出棋盘啦！点击「重新开局」再堵它！';
                ctx.toast('玛卡巴卡溜走了！');
              }
            }
            draw();
          };
        }
        row.append(btn);
      }
      hexWrap.append(row);
    }
  }

  diffBtn.onclick = () => { hard = !hard; diffBtn.textContent = hard ? '难度：地狱' : '难度：普通'; start(); };
  undoBtn.onclick = () => {
    if (!hist.length) return;
    const prev = hist.pop(); blocks = prev.blocks; maka = prev.maka; steps = prev.steps; over = false;
    draw();
  };
  resetBtn.onclick = start;
  start();
  return () => {};
}
