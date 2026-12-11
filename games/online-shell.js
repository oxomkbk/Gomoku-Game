// 通用联机房间引擎（v19）：公开大厅列表、直达邀请链接、智能状态同步、断线重连、表情互动与聊天

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const QUICK_REACTS = ['👏 精彩', '😂 哈哈', '🔥 上头', '😱 离谱', '👍 厉害', '⚡ 搞快点'];

export async function partyApi(body, ctx) {
  const r = await fetch('./party.php', {
    method: 'POST', credentials: 'omit', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, token: ctx.token() }),
  });
  let data;
  try { data = await r.json(); }
  catch { throw new Error('当前为静态预览环境，部署至 PHP 服务器后自动开启线上联机'); }
  if (!r.ok) throw new Error(data.error || '联机请求失败');
  return data;
}

export function createModeShell(root, gameId, gameName, ctx, renderOffline, renderOnlineGame, opts = {}) {
  const offlineLabel = opts.offlineLabel || '🤝 线下 / 单机模式';
  const onlineLabel = opts.onlineLabel || '🌐 线上联机房间';

  const wrap = el('div', 'mg-shell');
  const switcher = el('div', 'mg-mode-bar');
  const offBtn = el('button', 'mg-mode-tab is-active', offlineLabel);
  const onBtn = el('button', 'mg-mode-tab', onlineLabel);
  offBtn.type = 'button'; onBtn.type = 'button';
  switcher.append(offBtn, onBtn);
  const body = el('div', 'mg-body');
  wrap.append(switcher, body);
  root.replaceChildren(wrap);

  let cleanup = () => {};
  let poll = 0;
  let onVis = null;

  function stopPoll() {
    clearInterval(poll); poll = 0;
    if (onVis) { document.removeEventListener('visibilitychange', onVis); onVis = null; }
  }

  function showOffline() {
    stopPoll(); cleanup();
    offBtn.classList.add('is-active'); onBtn.classList.remove('is-active');
    body.replaceChildren();
    cleanup = renderOffline(body) || (() => {});
  }

  function showOnline(autoRoomCode = '') {
    stopPoll(); cleanup();
    onBtn.classList.add('is-active'); offBtn.classList.remove('is-active');
    body.replaceChildren();

    const box = el('div', 'mg-online-box');
    const desc = el('p', 'mg-note', `创建房间或一键加入大厅空桌，与好友跨网联机畅玩「${gameName}」（支持分享直达链接、观战与实时弹幕聊天）。`);

    const actions = el('div', 'mg-online-actions');
    const createBtn = el('button', 'btn btn-seal sm', '创建公开房');
    const privLbl = el('label', 'mg-priv-check');
    const privChk = el('input'); privChk.type = 'checkbox';
    privLbl.append(privChk, document.createTextNode('私密房'));
    privChk.onchange = () => { createBtn.textContent = privChk.checked ? '创建私密房' : '创建公开房'; };

    const codeInput = el('input', 'mg-input');
    codeInput.placeholder = '输入 6 位房号'; codeInput.maxLength = 6; codeInput.inputMode = 'numeric';
    const joinBtn = el('button', 'btn btn-ivory sm', '加入房间');
    const watchBtn = el('button', 'sub-btn', '观战');
    const refreshBtn = el('button', 'sub-btn', '刷新大厅');
    actions.append(createBtn, privLbl, codeInput, joinBtn, watchBtn, refreshBtn);

    const lobbyList = el('div', 'mg-online-lobby');
    const roomArea = el('div', 'mg-online-room');
    roomArea.hidden = true;
    box.append(desc, actions, lobbyList, roomArea);
    body.append(box);

    async function loadLobby() {
      lobbyList.replaceChildren(el('p', 'mg-note', '正在获取当前活跃房间…'));
      try {
        const res = await partyApi({ action: 'list', game: gameId }, ctx);
        const rooms = res.rooms || [];
        lobbyList.replaceChildren();
        if (!rooms.length) {
          lobbyList.append(el('p', 'mg-note', '暂无公开房间，点击上方「创建公开房」开一桌吧！'));
          return;
        }
        rooms.forEach(rm => {
          const row = el('div', 'mg-room-item');
          const info = el('div', 'mg-room-info');
          info.append(
            el('strong', '', `#${rm.code} · ${rm.hostName}的房间`),
            el('small', '', `${rm.count} 人在座${rm.watchers ? ` · ${rm.watchers} 观战` : ''}`)
          );
          const btns = el('div', 'mg-tools');
          const jb = el('button', 'btn btn-ivory sm', '加入');
          const wb = el('button', 'sub-btn', '观战');
          jb.onclick = () => enterRoom('join', rm.code);
          wb.onclick = () => enterRoom('watch', rm.code);
          btns.append(jb, wb);
          row.append(info, btns);
          lobbyList.append(row);
        });
      } catch (err) {
        lobbyList.replaceChildren(el('p', 'mg-note', err.message));
      }
    }

    async function enterRoom(act, code) {
      const c = String(code || '').trim();
      if (!/^\d{6}$/.test(c)) { ctx.toast('请输入 6 位数字房号'); return; }
      try {
        const res = await partyApi({ action: act, code: c, name: ctx.name() }, ctx);
        mountRoom(res.state);
      } catch (err) { ctx.toast(err.message); }
    }

    function mountRoom(initialState) {
      stopPoll();
      lobbyList.hidden = true;
      actions.hidden = true;
      roomArea.hidden = false;

      let cur = initialState, lastV = -1, lastReactId = initialState.reactionId || 0;
      let syncOk = true, busy = false;

      const headerEl = el('div', 'mg-head');
      const statusDot = el('span', 'mg-sync-pill is-ok', '● 已同步');
      const plistEl = el('div', 'mg-plist');
      const reactToast = el('div', 'mg-react-pop');
      const stageEl = el('div', 'mg-online-stage');
      const reactBar = el('div', 'mg-react-bar');
      QUICK_REACTS.forEach(txt => {
        const b = el('button', 'mg-react-btn', txt);
        b.type = 'button';
        b.onclick = async () => {
          try {
            const res = await partyApi({ action: 'react', code: cur.code, text: txt }, ctx);
            applyState(res.state);
          } catch (err) { ctx.toast(err.message); }
        };
        reactBar.append(b);
      });

      const chatWrap = el('div', 'mg-pchat');
      const msgsEl = el('div', 'mg-pchat-list');
      const chatForm = el('form', 'command-line');
      const chatInp = el('input', ''); chatInp.placeholder = '发消息互动或弹幕猜词…'; chatInp.maxLength = 60;
      const chatSend = el('button', 'sub-btn', '发送'); chatSend.type = 'submit';
      chatForm.append(chatInp, chatSend);
      chatWrap.append(msgsEl, chatForm);
      roomArea.replaceChildren(headerEl, plistEl, reactToast, stageEl, reactBar, chatWrap);

      function showReactBubble(item) {
        reactToast.textContent = `${item.name}：${item.text}`;
        reactToast.classList.remove('is-pop');
        void reactToast.offsetWidth;
        reactToast.classList.add('is-pop');
      }

      function applyState(nextState) {
        if (!nextState) return;
        cur = nextState;
        const incoming = (cur.reactions || []).filter(r => r.id > lastReactId);
        if (incoming.length) {
          lastReactId = incoming[incoming.length - 1].id;
          showReactBubble(incoming[incoming.length - 1]);
        }
        paint();
      }

      const pushUpdate = async (patch) => {
        try {
          const res = await partyApi({ action: 'update', code: cur.code, ...patch }, ctx);
          lastV = -1;
          applyState(res.state);
        } catch (err) { ctx.toast(err.message); }
      };

      chatForm.onsubmit = async e => {
        e.preventDefault();
        const t = chatInp.value.trim(); if (!t) return; chatInp.value = '';
        try {
          const res = await partyApi({ action: 'chat', code: cur.code, text: t }, ctx);
          lastV = -1;
          applyState(res.state);
        } catch (err) { ctx.toast(err.message); }
      };

      function paint() {
        if (cur.v === lastV) return;
        lastV = cur.v;
        headerEl.replaceChildren();

        const copyCodeBtn = el('button', 'sub-btn', `房号 #${cur.code}`);
        copyCodeBtn.onclick = () => { navigator.clipboard?.writeText(cur.code); ctx.toast('房号 ' + cur.code + ' 已复制'); };

        const shareBtn = el('button', 'btn btn-ivory sm', '🔗 复制邀请链接');
        shareBtn.onclick = () => {
          const u = new URL(location.href);
          u.search = `?game=${encodeURIComponent(gameId)}&room=${encodeURIComponent(cur.code)}`;
          navigator.clipboard?.writeText(u.toString());
          ctx.toast('直达邀请链接已复制，发给好友点开即进房！');
        };

        const leaveBtn = el('button', 'sub-btn', '退出房间');
        leaveBtn.onclick = async () => {
          stopPoll();
          try { await partyApi({ action: 'leave', code: cur.code }, ctx); } catch {}
          roomArea.hidden = true;
          lobbyList.hidden = false;
          actions.hidden = false;
          loadLobby();
        };

        headerEl.append(
          el('h3', 'mg-title', `${gameName} · #${cur.code}`),
          statusDot,
          el('span', 'mg-badge', cur.isHost ? '房主' : (cur.me?.role === 'spectator' ? '观战中' : '已入座')),
          copyCodeBtn, shareBtn, leaveBtn
        );

        plistEl.replaceChildren();
        cur.players.forEach(p => {
          const chip = el('span', 'mg-pchip' + (p.isMe ? ' is-me' : '') + (p.online ? '' : ' is-off'));
          chip.textContent = `${p.online ? '● ' : '○ '}${p.isHost ? '👑 ' : ''}${p.name}${p.role === 'spectator' ? ' (观)' : ''}`;
          plistEl.append(chip);
        });

        msgsEl.replaceChildren();
        (cur.chat || []).forEach(m => msgsEl.append(el('div', 'mg-pchat-line', `${m.name}：${m.text}`)));
        msgsEl.scrollTop = msgsEl.scrollHeight;
        renderOnlineGame(stageEl, cur, pushUpdate);
      }

      async function syncNow() {
        if (busy || document.hidden) return;
        busy = true;
        try {
          const res = await partyApi({ action: 'state', code: cur.code }, ctx);
          if (!syncOk) {
            syncOk = true;
            statusDot.className = 'mg-sync-pill is-ok';
            statusDot.textContent = '● 已同步';
          }
          applyState(res.state);
        } catch {
          if (syncOk) {
            syncOk = false;
            statusDot.className = 'mg-sync-pill is-warn';
            statusDot.textContent = '● 重连中…';
          }
        } finally { busy = false; }
      }

      paint();
      poll = setInterval(syncNow, 1500);
      onVis = () => { if (!document.hidden) syncNow(); };
      document.addEventListener('visibilitychange', onVis);
    }

    createBtn.onclick = async () => {
      try {
        const res = await partyApi({ action: 'create', game: gameId, name: ctx.name(), public: !privChk.checked }, ctx);
        ctx.toast(`房间 #${res.state.code} 已创建，点「复制邀请链接」叫好友！`);
        mountRoom(res.state);
      } catch (err) { ctx.toast(err.message); }
    };
    joinBtn.onclick = () => enterRoom('join', codeInput.value);
    watchBtn.onclick = () => enterRoom('watch', codeInput.value);
    refreshBtn.onclick = loadLobby;

    if (autoRoomCode && /^\d{6}$/.test(autoRoomCode)) {
      codeInput.value = autoRoomCode;
      enterRoom('join', autoRoomCode);
    } else {
      loadLobby();
    }
  }

  offBtn.onclick = showOffline;
  onBtn.onclick = () => showOnline('');

  if (ctx.pendingRoom && ctx.pendingRoom.game === gameId) {
    const code = ctx.pendingRoom.code;
    ctx.pendingRoom = null;
    showOnline(code);
  } else {
    showOffline();
  }

  return () => { stopPoll(); cleanup(); };
}
