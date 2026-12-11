import {SIZE,LIMIT,colorAt,coord,nextSeat,localGame,localMove,localFinish,DEFAULT_HOST_NAME} from './engine.js?v=21';

import {chooseMove,warmEngine} from './chess-ai.js?v=21';

import {initGameHub} from './games/hub.js?v=21';

const el = id => document.getElementById(id);
const $dialog = el('dialog');
const cache = new Map();
const prefix = 'wzq.club.v1.';
function get(key) {
  try { return JSON.parse(localStorage.getItem(prefix+key) || 'null') ?? cache.get(key); }
  catch { return cache.get(key); }
}
function put(key, val) {
  cache.set(key,val);
  try { if(val==null) localStorage.removeItem(prefix+key); else localStorage.setItem(prefix+key,JSON.stringify(val)); }
  catch { /* Private browsing can still play in the current tab. */ }
}
function hex(bytes) { return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),v=>v.toString(16).padStart(2,'0')).join(''); }
const validCode = code => typeof code==='string' && /^[1-9][0-9]{5}$/.test(code);
let game=null, credential='', serial=0, busy=false, pendingWrite=null;
let task=null, needsSync=false, manualHold=false, hintTimer;
let pollTimer, failures=0, polling=false, toastTimer, focusPoint=112;
let sound = get('sound')===true, numbers=get('numbers')===true, audio;
const THEMES=[{id:'wood',name:'典藏榧木'},{id:'jade',name:'墨玉鎏金'},{id:'porcelain',name:'青花瓷韵'}];
let boardTheme = THEMES.some(t=>t.id===get('boardTheme'))?get('boardTheme'):'wood';
let confirmMode = get('confirmMode')===true, pendingPoint = null;
let turnStartAt=Date.now(), lastMoveKey='', celebratedKey='', victoryDismissed=false;
function applyBoardTheme(){
  document.body.dataset.boardTheme=boardTheme;
  const idx=THEMES.findIndex(t=>t.id===boardTheme);
  const cur=THEMES[idx>=0?idx:0], next=THEMES[(idx+1)%THEMES.length];
  const topLabel=el('theme-top-label'); if(topLabel)topLabel.textContent=cur.name;
  const topBtn=el('theme-top'); if(topBtn)topBtn.setAttribute('aria-pressed',String(boardTheme!=='wood'));
  const skinBtn=el('skin-toggle');
  if(skinBtn){skinBtn.textContent=next.name;skinBtn.setAttribute('aria-pressed',String(boardTheme!=='wood'));}
  document.querySelectorAll('[data-set-theme]').forEach(btn=>{
    const active=btn.dataset.setTheme===boardTheme;
    btn.classList.toggle('is-active',active);
    btn.setAttribute('aria-checked',String(active));
  });
}
function setBoardTheme(id,silent=false){
  if(!THEMES.some(t=>t.id===id))return;
  boardTheme=id;put('boardTheme',boardTheme);applyBoardTheme();
  if(!silent){const cur=THEMES.find(t=>t.id===boardTheme);toast('已切换棋盘：'+cur.name);}
}
function toggleBoardTheme(){
  const idx=THEMES.findIndex(t=>t.id===boardTheme);
  setBoardTheme(THEMES[(idx+1)%THEMES.length].id);
}
if(el('theme-top'))el('theme-top').onclick=toggleBoardTheme;
if(el('skin-toggle'))el('skin-toggle').onclick=toggleBoardTheme;
document.querySelectorAll('[data-set-theme]').forEach(btn=>{btn.onclick=()=>setBoardTheme(btn.dataset.setTheme);});
applyBoardTheme();

// 60fps 动态粒子与特效 Canvas（微光尘埃 + 落子火花波纹 + 胜利彩花）
const fx={canvas:el('fx-canvas'),ctx:null,w:0,h:0,dpr:1,motes:[],sparks:[],rings:[],confetti:[],raf:0};
const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
function initFx(){
  if(!fx.canvas||reduceMotion)return;
  fx.ctx=fx.canvas.getContext('2d');
  const resize=()=>{
    fx.dpr=Math.min(window.devicePixelRatio||1,2);
    fx.w=window.innerWidth;fx.h=window.innerHeight;
    fx.canvas.width=Math.round(fx.w*fx.dpr);fx.canvas.height=Math.round(fx.h*fx.dpr);
    fx.ctx.setTransform(fx.dpr,0,0,fx.dpr,0,0);
  };
  resize();window.addEventListener('resize',resize);
  for(let i=0;i<26;i++){
    fx.motes.push({x:Math.random()*fx.w,y:Math.random()*fx.h,r:0.8+Math.random()*1.7,vx:(Math.random()-0.5)*0.18,vy:-0.12-Math.random()*0.26,a:0.12+Math.random()*0.24,p:Math.random()*6.28});
  }
  const tick=()=>{
    fx.raf=requestAnimationFrame(tick);
    if(document.hidden||!fx.ctx)return;
    const c=fx.ctx;c.clearRect(0,0,fx.w,fx.h);
    // 漂浮暖金微尘
    for(const m of fx.motes){
      m.x+=m.vx;m.y+=m.vy;m.p+=0.018;
      if(m.y<-8){m.y=fx.h+8;m.x=Math.random()*fx.w;}
      if(m.x<-8)m.x=fx.w+8;if(m.x>fx.w+8)m.x=-8;
      c.globalAlpha=m.a*(0.65+0.35*Math.sin(m.p));
      c.fillStyle='#f0cf8b';c.beginPath();c.arc(m.x,m.y,m.r,0,6.283);c.fill();
    }
    // 落子扩散光环
    for(let i=fx.rings.length-1;i>=0;i--){
      const r=fx.rings[i];r.rad+=2.6;r.a*=0.91;
      if(r.a<0.02){fx.rings.splice(i,1);continue;}
      c.globalAlpha=r.a;c.strokeStyle=r.col;c.lineWidth=1.8;
      c.beginPath();c.arc(r.x,r.y,r.rad,0,6.283);c.stroke();
    }
    // 落子火花
    for(let i=fx.sparks.length-1;i>=0;i--){
      const s=fx.sparks[i];s.x+=s.vx;s.y+=s.vy;s.vx*=0.94;s.vy*=0.94;s.a*=0.92;
      if(s.a<0.03){fx.sparks.splice(i,1);continue;}
      c.globalAlpha=s.a;c.fillStyle=s.col;
      c.beginPath();c.arc(s.x,s.y,s.r,0,6.283);c.fill();
    }
    // 胜利彩花
    for(let i=fx.confetti.length-1;i>=0;i--){
      const f=fx.confetti[i];f.x+=f.vx;f.y+=f.vy;f.vy+=0.08;f.vx*=0.99;f.rot+=f.vr;f.a-=0.0055;
      if(f.a<=0||f.y>fx.h+24){fx.confetti.splice(i,1);continue;}
      c.save();c.globalAlpha=Math.min(1,f.a);c.translate(f.x,f.y);c.rotate(f.rot);
      c.fillStyle=f.col;c.fillRect(-f.w/2,-f.h/2,f.w,f.h);c.restore();
    }
    c.globalAlpha=1;
  };
  tick();
}
function burstStone(point,isBlack){
  if(!fx.ctx||reduceMotion)return;
  const node=squares[point];if(!node)return;
  const r=node.getBoundingClientRect();
  if(!r.width)return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  fx.rings.push({x:cx,y:cy,rad:r.width*0.3,a:0.9,col:isBlack?'#f0cf8b':'#fff7e2'});
  fx.rings.push({x:cx,y:cy,rad:r.width*0.14,a:0.75,col:'#e84e35'});
  const colors=['#f0cf8b','#e84e35','#fff7e2','#d4ad64'];
  for(let i=0;i<18;i++){
    const ang=(6.283*i)/18+(Math.random()-0.5)*0.3, spd=1.6+Math.random()*3.2;
    fx.sparks.push({x:cx,y:cy,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,r:1.1+Math.random()*1.7,a:0.98,col:colors[i%colors.length]});
  }
}
function burstVictory(){
  if(!fx.ctx||reduceMotion)return;
  const colors=['#f0cf8b','#d4ad64','#e84e35','#fff7e2','#3eb881'];
  for(let i=0;i<78;i++){
    const ang=-Math.PI/2+(Math.random()-0.5)*1.5, spd=4+Math.random()*7.5;
    fx.confetti.push({
      x:fx.w*(0.25+Math.random()*0.5), y:fx.h*0.42,
      vx:Math.cos(ang)*spd+(Math.random()-0.5)*3, vy:Math.sin(ang)*spd-1.5,
      w:5+Math.random()*5, h:3+Math.random()*3, rot:Math.random()*6.28, vr:(Math.random()-0.5)*0.22,
      a:1.15, col:colors[i%colors.length]
    });
  }
}
initFx();

// 卡片光标追踪流光高光（桌面悬停精奢质感）
if(!reduceMotion){
  document.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const card=e.target?.closest?.('.mode-card,.plaque');
    if(!card)return;
    const r=card.getBoundingClientRect();
    card.style.setProperty('--gx',(e.clientX-r.left).toFixed(0)+'px');
    card.style.setProperty('--gy',(e.clientY-r.top).toFixed(0)+'px');
  },{passive:true});
}

// 实时黑白盘面势能评估（根据棋型连子与活度计算动态胜率风向）
function updateEvalBar(moves){
  const fill=el('eval-fill'), bEl=el('eval-black'), wEl=el('eval-white'), stEl=el('eval-state'), noteEl=el('eval-note');
  if(!fill)return;
  if(!moves||!moves.length){
    fill.style.width='52%';if(bEl)bEl.textContent='52%';if(wEl)wEl.textContent='48%';
    if(stEl)stEl.textContent='黑先微优';if(noteEl)noteEl.textContent='开局布阵中，天元与星位为要冲';
    return;
  }
  if(game.phase==='finished'&&game.winner!==null){
    const blackWon=game.winner===game.black;
    fill.style.width=blackWon?'100%':'0%';
    if(bEl)bEl.textContent=blackWon?'100%':'0%';if(wEl)wEl.textContent=blackWon?'0%':'100%';
    if(stEl)stEl.textContent=blackWon?'黑方胜定':'白方胜定';
    if(noteEl)noteEl.textContent='本局已分高下，可使用下方回放条复盘';
    return;
  }
  const cells=new Uint8Array(LIMIT);
  moves.forEach((p,i)=>{cells[p]=i%2+1;});
  const scoreSide=side=>{
    let total=0;
    for(let p=0;p<LIMIT;p++)if(cells[p]===side){
      const x=p%SIZE,y=Math.floor(p/SIZE);
      for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
        const px=x-dx,py=y-dy;
        if(px>=0&&px<SIZE&&py>=0&&py<SIZE&&cells[py*SIZE+px]===side)continue;
        let len=0,cx=x,cy=y;
        while(cx>=0&&cx<SIZE&&cy>=0&&cy<SIZE&&cells[cy*SIZE+cx]===side){len++;cx+=dx;cy+=dy;}
        let open=0;
        if(px>=0&&px<SIZE&&py>=0&&py<SIZE&&cells[py*SIZE+px]===0)open++;
        if(cx>=0&&cx<SIZE&&cy>=0&&cy<SIZE&&cells[cy*SIZE+cx]===0)open++;
        if(len>=5)total+=10000;
        else if(len===4)total+=open===2?1600:open===1?320:0;
        else if(len===3)total+=open===2?220:open===1?35:0;
        else if(len===2)total+=open===2?26:open===1?6:0;
        else total+=1;
      }
    }
    return total;
  };
  const sb=scoreSide(1)+14, sw=scoreSide(2)+10;
  const ratio=Math.max(8,Math.min(92,Math.round(50+Math.tanh((sb-sw)/260)*42)));
  fill.style.width=ratio+'%';
  if(bEl)bEl.textContent=ratio+'%';if(wEl)wEl.textContent=(100-ratio)+'%';
  if(stEl)stEl.textContent=ratio>=68?'黑方大优':ratio>=56?'黑方占优':ratio<=32?'白方大优':ratio<=44?'白方占优':'势均力敌';
  if(noteEl)noteEl.textContent=moves.length<8?'序盘试探阶段，争夺中腹先机':ratio>=62?'黑棋攻势凌厉，白棋需紧盯要点':ratio<=38?'白棋反攻得势，黑棋注意防守':'中盘缠斗胶着，一子可定乾坤';
}

// 战术威胁检测（检测最新一手是否形成冲四/活四）
function detectFourThreat(moves){
  if(!moves||moves.length<7)return 0;
  const last=moves[moves.length-1], side=(moves.length-1)%2+1;
  const cells=new Uint8Array(LIMIT);
  moves.forEach((p,i)=>{cells[p]=i%2+1;});
  const x=last%SIZE, y=Math.floor(last/SIZE);
  let bestOpen=0;
  for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    let count=1, open=0;
    for(const sign of [-1,1]){
      let cx=x+dx*sign, cy=y+dy*sign;
      while(cx>=0&&cx<SIZE&&cy>=0&&cy<SIZE&&cells[cy*SIZE+cx]===side){count++;cx+=dx*sign;cy+=dy*sign;}
      if(cx>=0&&cx<SIZE&&cy>=0&&cy<SIZE&&cells[cy*SIZE+cx]===0)open++;
    }
    if(count===4&&open>bestOpen)bestOpen=open;
  }
  return bestOpen;
}

let introTimer=0;
function playMatchIntro(){
  const intro=el('match-intro');
  if(!intro||!game||reduceMotion)return;
  const pb=game.players[game.black]?.name||'黑棋', pw=game.players[1-game.black]?.name||'白棋';
  if(el('intro-black'))el('intro-black').textContent=pb;
  if(el('intro-white'))el('intro-white').textContent=pw;
  if(el('intro-sub'))el('intro-sub').textContent='第 '+game.round+' 局 · 落子开弈';
  intro.hidden=false;
  intro.style.animation='none';void intro.offsetWidth;intro.style.animation='';
  clearTimeout(introTimer);
  introTimer=setTimeout(()=>{intro.hidden=true;},1180);
}

// 大厅主海报 3D 视差微倾与高光跟踪
const heroTilt=el('hero-tilt');
if(heroTilt&&!reduceMotion){
  heroTilt.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const r=heroTilt.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    heroTilt.style.setProperty('--mx',(x*100).toFixed(1)+'%');
    heroTilt.style.setProperty('--my',(y*100).toFixed(1)+'%');
    heroTilt.style.transform=`rotateY(${((x-0.5)*4.5).toFixed(2)}deg) rotateX(${((0.5-y)*3.5).toFixed(2)}deg)`;
  });
  heroTilt.addEventListener('pointerleave',()=>{heroTilt.style.transform='';});
}

// 大厅 AI 难度快捷开局按钮
document.querySelectorAll('[data-quick-bot]').forEach(btn=>{
  btn.onclick=()=>{warmEngine();begin(localGame('bot',btn.dataset.quickBot));};
});

// 回合计时器（每秒刷新）
setInterval(()=>{
  const clockEl=el('clock-val');
  if(!clockEl||!game||game.phase!=='playing')return;
  const sec=Math.max(0,Math.floor((Date.now()-turnStartAt)/1000));
  clockEl.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
},1000);

// 胜利浮层按钮
if(el('victory-again'))el('victory-again').onclick=()=>{if(el('victory-overlay'))el('victory-overlay').hidden=true;again();};
if(el('victory-review'))el('victory-review').onclick=()=>{victoryDismissed=true;if(el('victory-overlay'))el('victory-overlay').hidden=true;};
function applyConfirmMode(){
  const btn=el('confirm-toggle');
  if(btn)btn.setAttribute('aria-pressed',String(confirmMode));
  if(!confirmMode){pendingPoint=null;const bar=el('confirm-bar');if(bar)bar.hidden=true;}
}
if(el('confirm-toggle'))el('confirm-toggle').onclick=()=>{
  confirmMode=!confirmMode;put('confirmMode',confirmMode);applyConfirmMode();
  if(game)drawBoard();
  toast(confirmMode?'已开启防误触：点击预览后再确认落子':'已关闭防误触：点击直接落子');
};
applyConfirmMode();
const BASE_TITLE=document.title;
let activeLogTab='history', replayStep=null, replayTimer=0, hintPoint=null, hintBusy=false;
let seenChatId=0, unreadChat=0, recordedOutcomeKey='';
function getStats(){
  const s=get('stats');
  return s&&typeof s==='object'?{games:s.games||0,wins:s.wins||0,streak:s.streak||0,best:s.best||0,aiWins:s.aiWins||0}:{games:0,wins:0,streak:0,best:0,aiWins:0};
}
function rankIndex(wins,aiWins){
  if(wins>=30||aiWins>=10)return 4;
  if(wins>=15||aiWins>=5)return 3;
  if(wins>=6||aiWins>=2)return 2;
  if(wins>=2)return 1;
  return 0;
}
function rankTitle(wins,aiWins){
  return ['初入棋馆','弈林新秀','纵横五子','国手名家','一代宗师'][rankIndex(wins,aiWins)];
}
function renderCareer(){
  const s=getStats(), name=get('name')||'棋馆新客';
  const idx=rankIndex(s.wins,s.aiWins);
  if(el('career-name'))el('career-name').textContent=name;
  if(el('career-rank'))el('career-rank').textContent=rankTitle(s.wins,s.aiWins);
  if(el('stat-games'))el('stat-games').textContent=String(s.games);
  if(el('stat-rate'))el('stat-rate').textContent=s.games?Math.round((s.wins/s.games)*100)+'%':'0%';
  if(el('stat-streak'))el('stat-streak').textContent=String(s.best);
  if(el('stat-ai'))el('stat-ai').textContent=String(s.aiWins);
  const targets=[2,6,15,30], nextNeed=targets[idx];
  const pct=idx>=4?100:Math.max(8,Math.min(100,Math.round((s.wins/nextNeed)*100)));
  if(el('ladder-fill'))el('ladder-fill').style.width=pct+'%';
  if(el('ladder-progress-text'))el('ladder-progress-text').textContent=idx>=4?'已登顶棋馆宗师':('距下一段位还需 '+Math.max(1,nextNeed-s.wins)+' 胜');
  document.querySelectorAll('#ladder-steps li').forEach(li=>{
    const r=Number(li.dataset.rank);
    li.classList.toggle('is-reached',r<idx);
    li.classList.toggle('is-current',r===idx);
  });
}
function recordOutcome(){
  if(!game||game.phase!=='finished'||isSpectator())return;
  const oKey=serial+'/'+game.round+'/'+game.winner+'/'+game.moves.length;
  if(oKey===recordedOutcomeKey)return;
  recordedOutcomeKey=oKey;
  const s=getStats();
  s.games++;
  const won=game.mode==='local'?(game.winner!==null):(game.winner===game.seat);
  if(won){
    s.wins++;s.streak++;if(s.streak>s.best)s.best=s.streak;
    if(game.mode==='bot'&&(game.level==='strong'||game.level==='deep'))s.aiWins++;
  }else if(game.winner!==null){s.streak=0;}
  put('stats',s);renderCareer();
}
if(el('edit-profile'))el('edit-profile').onclick=()=>{
  const f=textField('棋手昵称',get('name')||'',{maxLength:12,placeholder:'例如：玛卡巴卡'});
  modal('修改棋手昵称',[f.wrap,note('该昵称会同步用于联机房间、观战与聊天互动。')],'保存昵称',()=>{
    put('name',f.input.value.trim());renderCareer();toast('棋手昵称已更新');
  });
};
if(el('hall-jump'))el('hall-jump').onclick=()=>{
  el('rooms-hall')?.scrollIntoView({behavior:'smooth',block:'start'});
};
if(el('hub-jump'))el('hub-jump').onclick=()=>{
  el('game-hub')?.scrollIntoView({behavior:'smooth',block:'start'});
};
renderCareer();

function stopReplayAuto(){
  if(replayTimer){clearInterval(replayTimer);replayTimer=0;}
  const btn=el('rp-play');if(btn)btn.textContent='▶';
}
function setReplayStep(step){
  if(!game)return;
  const total=game.moves.length;
  if(step===null||step>=total){replayStep=null;stopReplayAuto();}
  else replayStep=Math.max(0,step);
  updateReplayBar();drawBoard();
  updateEvalBar(replayStep==null?game.moves:game.moves.slice(0,replayStep));
  document.querySelectorAll('#history li[data-step]').forEach(li=>{
    const active=(replayStep??total)===Number(li.dataset.step);
    li.classList.toggle('is-current',active);
  });
}
function updateReplayBar(){
  const bar=el('replay-bar');if(!bar||!game)return;
  const show=game.phase==='finished'&&game.moves.length>0;
  bar.hidden=!show;
  if(!show)return;
  const total=game.moves.length, cur=replayStep??total;
  if(el('rp-label'))el('rp-label').textContent=cur===total?'终局 · '+total+' 手':'第 '+cur+' / '+total+' 手';
  if(el('rp-start'))el('rp-start').disabled=cur===0;
  if(el('rp-prev'))el('rp-prev').disabled=cur===0;
  if(el('rp-next'))el('rp-next').disabled=cur>=total;
  if(el('rp-end'))el('rp-end').disabled=cur>=total;
}
if(el('rp-start'))el('rp-start').onclick=()=>{stopReplayAuto();setReplayStep(0);};
if(el('rp-prev'))el('rp-prev').onclick=()=>{stopReplayAuto();if(game)setReplayStep((replayStep??game.moves.length)-1);};
if(el('rp-next'))el('rp-next').onclick=()=>{stopReplayAuto();if(game)setReplayStep((replayStep??game.moves.length)+1);};
if(el('rp-end'))el('rp-end').onclick=()=>{stopReplayAuto();setReplayStep(null);};
if(el('rp-play'))el('rp-play').onclick=()=>{
  if(!game||!game.moves.length)return;
  if(replayTimer){stopReplayAuto();return;}
  if((replayStep??game.moves.length)>=game.moves.length)setReplayStep(0);
  el('rp-play').textContent='⏸';
  replayTimer=setInterval(()=>{
    if(!game||game.phase!=='finished'){stopReplayAuto();return;}
    const next=(replayStep??0)+1;
    if(next>=game.moves.length){setReplayStep(null);return;}
    setReplayStep(next);
  },650);
};

async function requestHint(){
  if(!game||game.phase!=='playing'||!canPlace()||hintBusy)return;
  hintBusy=true;toast('大师引擎推演中…');
  try{
    warmEngine();
    const ctrl=new AbortController();
    const {point}=await chooseMove(game.moves,'strong',ctrl.signal);
    if(!game||game.phase!=='playing'||game.moves.includes(point))return;
    hintPoint=point;drawBoard();
    toast('大师推荐落点：'+coord(point));
  }catch{toast('暂时无法获取支招，请重试');}
  finally{hintBusy=false;}
}

function setLogTab(which){
  activeLogTab=which;
  for(const k of ['history','chat','command']){
    const on=k===which;
    el('tab-'+k)?.classList.toggle('is-active',on);
    el('tab-'+k)?.setAttribute('aria-selected',String(on));
    if(el('panel-'+k))el('panel-'+k).hidden=!on;
  }
  if(which==='chat'){unreadChat=0;const b=el('chat-badge');if(b)b.hidden=true;}
}
if(el('tab-history'))el('tab-history').onclick=()=>setLogTab('history');
if(el('tab-chat'))el('tab-chat').onclick=()=>setLogTab('chat');
if(el('tab-command'))el('tab-command').onclick=()=>setLogTab('command');

function renderChat(){
  const listEl=el('chat-list');if(!listEl||!game)return;
  const items=game.chat||[];
  if(!items.length){
    listEl.replaceChildren(make('li','','暂无消息，发一句问候或对局心得吧'));
    return;
  }
  const nodes=items.map(m=>{
    const li=make('li');
    const meta=make('div','chat-meta');
    const roleCls=m.seat===-1?'r-watch':m.seat===game.black?'r-black':'r-white';
    const roleTxt=m.seat===-1?'观':m.seat===game.black?'黑':'白';
    meta.append(make('span','chat-role '+roleCls,roleTxt),make('strong','',m.name));
    li.append(meta,document.createTextNode(m.text));
    return li;
  });
  listEl.replaceChildren(...nodes);
  listEl.scrollTop=listEl.scrollHeight;
}
if(el('chat-form'))el('chat-form').onsubmit=async e=>{
  e.preventDefault();
  const input=el('chat-input');if(!input||!game)return;
  const text=input.value.trim();if(!text)return;
  input.value='';
  const sender=game.mode==='online'?(isSpectator()?(get('name')||'观战棋友'):game.players[game.seat]?.name||'我'):(get('name')||'棋友');
  if(game.mode==='online'){
    try{
      const state=await api({action:'chat',code:game.code,token:credential,text});
      useState(state);
    }catch(err){toast(err.message||'发送失败');}
  }else{
    game.chatId=(game.chatId||0)+1;
    game.chat=[...(game.chat||[]),{id:game.chatId,seat:nextSeat(game),name:sender,text}].slice(-40);
    spawnDanmaku(text,sender);renderChat();
  }
};
if(el('spectator-pill'))el('spectator-pill').onclick=()=>{
  if(!game?.watcherNames?.length){toast('当前暂无其他观战棋友');return;}
  toast('在线观战：'+game.watcherNames.join('、'));
};
if(el('invite-watch'))el('invite-watch').onclick=async()=>{
  const url=String(roomUrl(game.code,true));
  if(navigator.share){
    try{await navigator.share({title:BASE_TITLE,text:'来围观五子棋房间 '+game.code,url});return;}
    catch(error){if(error.name==='AbortError')return;}
  }
  await copy(url,'观战链接已复制');
};
function toast(message) {
  el('toast').textContent=message; el('toast').hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{el('toast').hidden=true;},2900);
}
function haptic(kind='tap') {
  try {
    if (!navigator.vibrate) return;
    navigator.vibrate(kind==='win'?[18,36,28]:10);
  } catch {}
}
function chime() {
  haptic('tap');
  if(!sound) return;
  try {
    audio ??= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended') void audio.resume().catch(()=>{});
    const t=audio.currentTime;
    // 拟真木盘落子清脆敲击声：短促噪声瞬态 + 温润木腔共振
    const len=Math.floor(audio.sampleRate*0.028);
    const buf=audio.createBuffer(1,len,audio.sampleRate), data=buf.getChannelData(0);
    for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);
    const noise=audio.createBufferSource();noise.buffer=buf;
    const filter=audio.createBiquadFilter();filter.type='bandpass';filter.frequency.setValueAtTime(1650,t);filter.Q.setValueAtTime(1.4,t);
    const ng=audio.createGain();ng.gain.setValueAtTime(0.28,t);ng.gain.exponentialRampToValueAtTime(0.001,t+0.028);
    noise.connect(filter).connect(ng).connect(audio.destination);noise.start(t);
    const wood=audio.createOscillator(), wg=audio.createGain();
    wood.type='triangle';wood.frequency.setValueAtTime(340,t);wood.frequency.exponentialRampToValueAtTime(128,t+0.055);
    wg.gain.setValueAtTime(0.16,t);wg.gain.exponentialRampToValueAtTime(0.001,t+0.068);
    wood.connect(wg).connect(audio.destination);wood.start(t);wood.stop(t+0.072);
  } catch { /* The board also marks every move visually. */ }
}
function victoryChime() {
  haptic('win');
  if(!sound) return;
  try {
    audio ??= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended') void audio.resume().catch(()=>{});
    const t=audio.currentTime;
    [587.3,740,880,1174.7].forEach((freq,i)=>{
      const osc=audio.createOscillator(), g=audio.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(freq,t+i*0.09);
      g.gain.setValueAtTime(0.001,t+i*0.09);
      g.gain.linearRampToValueAtTime(0.09,t+i*0.09+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,t+i*0.09+0.42);
      osc.connect(g).connect(audio.destination);osc.start(t+i*0.09);osc.stop(t+i*0.09+0.45);
    });
  } catch {}
}
function soundControl(){
  const button=el('sound');
  button.querySelector('use').setAttribute('href',sound?'#i-sound':'#i-mute');
  button.setAttribute('aria-pressed',String(sound));
  button.setAttribute('aria-label',sound?'关闭落子音效':'开启落子音效');
}
el('sound').onclick=()=>{sound=!sound;put('sound',sound);soundControl();if(sound)chime();};
soundControl();
function make(tag, cls, text) {
  const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
}
function button(text, cls, run, disabled=false) {
  const b=make('button',cls,text);b.type='button';b.disabled=disabled;b.onclick=run;return b;
}
let submitDialog=null, dialogBusy=false, dialogVersion=0;
function closeDialog(){ if(!dialogBusy && $dialog.open)$dialog.close(); }
el('dialog-close').onclick=closeDialog;
$dialog.addEventListener('cancel',e=>{if(dialogBusy)e.preventDefault();});
$dialog.addEventListener('close',()=>{if(!$dialog.open){submitDialog=null;dialogVersion++;}});
function modal(title,nodes,submitText,submit,cancelText='取消') {
  dialogVersion++; dialogBusy=false;
  el('dialog-title').textContent=title;
  el('dialog-body').replaceChildren(...nodes);
  el('dialog-error').hidden=true;el('dialog-close').disabled=false;
  const cancel=button(cancelText,'btn outline',closeDialog);
  const buttons=[];
  if(submitText){
    buttons.push(cancel);const confirm=make('button','btn primary',submitText);confirm.type='submit';buttons.push(confirm);
  } else buttons.push(button('知道了','btn primary',closeDialog));
  el('dialog-actions').replaceChildren(...buttons);
  submitDialog=submit;
  if(!$dialog.open)$dialog.showModal();
}
el('dialog-form').onsubmit=async e=>{
  e.preventDefault();if(dialogBusy||!submitDialog)return;
  dialogBusy=true;const ver=dialogVersion;
  const buttons=Array.from($dialog.querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);
  el('dialog-error').hidden=true;
  try {
    await submitDialog();
    if(ver===dialogVersion){dialogBusy=false;closeDialog();}
  } catch(error) {
    if(ver===dialogVersion){el('dialog-error').textContent=error.message||'操作失败，请重试';el('dialog-error').hidden=false;}
  } finally { if(ver===dialogVersion){buttons.forEach(b=>b.disabled=false);dialogBusy=false;} }
};
function textField(label, value='', options={}) {
  const wrap=make('label','field',label), input=make('input');
  input.value=value; Object.assign(input,options); wrap.append(input); return {wrap,input};
}
const note=text=>make('p','dialog-copy',text);
el('rules').onclick=()=>{
  const list=make('ol','rule-list');
  for(const text of ['黑棋先手，双方轮流在空的交叉点落一子。','横、竖或斜线连续五子及以上获胜，无禁手。棋盘填满仍未分胜负则和棋。','好友联机时，悔棋和求和需对手同意。悔棋会撤回到发起者上次落子前。','双方选择再来一局后交换黑白。断线后用原浏览器回到同一房间即可续局。'])list.append(make('li','',text));
  const credit=make('a','text-btn','Rapfi 棋力引擎 · 开源说明');credit.href='./ai/ORIGIN.txt';credit.target='_blank';credit.rel='noopener';
  modal('对局玩法',[list,credit]);
};
class RoomError extends Error { constructor(message,status){super(message);this.status=status;} }
async function apiRaw(body) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8500);
  try {
    const r=await fetch('./api.php',{method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    let data;
    try{data=await r.json();}catch{throw new RoomError('棋室连接异常，请重试',r.status);}
    if(!r.ok)throw new RoomError(data.error||'连接失败，请重试',r.status);
    return data;
  } catch(error){if(error instanceof RoomError)throw error;throw new RoomError('网络暂时中断，请重试',0);}
  finally{clearTimeout(timer);}
}
async function api(body) {
  const data=await apiRaw(body);
  if(!data.state)throw new RoomError(data.error||'连接失败，请重试',500);
  return data.state;
}
function visitorToken(){
  let t=get('visitor');
  if(typeof t!=='string'||!/^[a-f0-9]{64}$/.test(t)){t=hex(32);put('visitor',t);}
  return t;
}
function isSpectator(){
  return game?.mode==='online'&&(game.seat===-1||game.role==='spectator');
}
function roomUrl(code,watch=false){
  const u=new URL(location.href);u.search='';u.hash='';
  if(code){u.searchParams.set('room',code);if(watch)u.searchParams.set('watch','1');}
  return u;
}
let roomsCache=[], roomFilter='all', roomsTimer=0, seenReactionId=0;
function spawnDanmaku(text,sender=''){
  const layer=el('danmaku-layer');if(!layer)return;
  const bubble=make('div','danmaku-bubble');
  bubble.style.setProperty('--dx',(24+Math.random()*52).toFixed(1)+'%');
  if(sender)bubble.append(make('small','',sender));
  bubble.append(document.createTextNode(text));
  layer.append(bubble);
  setTimeout(()=>bubble.remove(),2450);
}
function renderRooms(offline=false){
  const listEl=el('room-list'), countEl=el('rooms-count');
  if(!listEl)return;
  const filtered=roomsCache.filter(r=>roomFilter==='all'||(roomFilter==='waiting'&&r.phase==='waiting')||(roomFilter==='playing'&&r.phase!=='waiting'));
  if(countEl)countEl.textContent=roomsCache.length+' 桌在线';
  if(el('hall-jump-label'))el('hall-jump-label').textContent=roomsCache.length?'在线大厅 · '+roomsCache.length:'在线大厅';
  if(!filtered.length){
    // 没有公开联机房间时展示 3 张可即点开玩的热门预设棋桌，拒绝空洞大白框
    const presets=[
      {code:'AI-FAST',title:'大师快棋练兵桌',tag:'热门人机',cls:'is-playing',p0:'你（先手）',p1:'Rapfi 快棋',meta:'即时开局 · 15路自由',act:'开始切磋',run:()=>{warmEngine();begin(localGame('bot','strong'));}},
      {code:'AI-DEEP',title:'宗师深算擂台',tag:'高难挑战',cls:'is-waiting',p0:'你（先手）',p1:'Rapfi 深算',meta:'深度推演 · 计入胜大师',act:'挑战擂台',run:()=>{warmEngine();begin(localGame('bot','deep'));}},
      {code:'PVP-01',title:'好友在线联机房',tag:'跨网对战',cls:'is-waiting',p0:get('name')||'房主',p1:'邀好友入座',meta:offline?'部署 PHP 后端后自动联机':'支持最多 32 人观战',act:'创建房间',run:()=>openOnline('create')}
    ];
    const nodes=presets.map(p=>{
      const card=make('article','room-item');
      const top=make('div','room-top');
      const left=make('div','');
      left.append(make('span','room-code-chip',p.title));
      const st=make('span','room-status '+p.cls);st.append(make('i'),document.createTextNode(p.tag));
      top.append(left,st);
      const vs=make('div','room-vs');
      const s0=make('span','room-vs-side');s0.append(make('i','h-dot black'),make('span','',p.p0));
      const s1=make('span','room-vs-side');s1.append(make('i','h-dot white'),make('span','',p.p1));
      vs.append(s0,make('span','room-vs-mid','VS'),s1);
      const foot=make('div','room-foot');
      foot.append(make('span','room-meta',p.meta),button(p.act,'mini-act',p.run));
      card.append(top,vs,foot);
      return card;
    });
    listEl.replaceChildren(...nodes);
    return;
  }
  const nodes=filtered.map(r=>{
    const card=make('article','room-item');
    const top=make('div','room-top');
    const left=make('div','');
    left.append(make('span','room-code-chip','#'+r.code));
    if(r.title)left.append(make('span','room-name-sub',' · '+r.title));
    const st=make('span','room-status '+(r.phase==='waiting'?'is-waiting':r.phase==='playing'?'is-playing':'is-finished'));
    st.append(make('i'),document.createTextNode(r.phase==='waiting'?'等待入座':r.phase==='playing'?'激战中':'已终局'));
    top.append(left,st);

    const vs=make('div','room-vs');
    const p0=r.players?.[0], p1=r.players?.[1];
    const s0=make('span','room-vs-side');s0.append(make('i','h-dot black'),make('span','',p0?p0.name:'虚位以待'));
    const s1=make('span','room-vs-side');s1.append(make('i','h-dot white'),make('span','',p1?p1.name:'等待对手'));
    vs.append(s0,make('span','room-vs-mid','VS'),s1);

    const foot=make('div','room-foot');
    const meta=make('span','room-meta','第 '+r.round+' 局 · '+r.moves+' 手'+(r.spectators?' · '+r.spectators+' 观战':''));
    const btns=make('div','room-btns');
    if(r.phase==='waiting')btns.append(button('入座','mini-act',()=>openOnline('join',r.code)));
    btns.append(button('观战','mini-act ghost',()=>watchRoom(r.code)));
    foot.append(meta,btns);
    card.append(top,vs,foot);
    return card;
  });
  listEl.replaceChildren(...nodes);
}
async function refreshRooms(manual=false){
  const btn=el('refresh-rooms');
  if(manual&&btn)btn.classList.add('is-spinning');
  try{
    const data=await apiRaw({action:'list',token:visitorToken()});
    roomsCache=Array.isArray(data.rooms)?data.rooms:[];
    renderRooms(false);
    if(manual)toast('在线棋室已刷新');
  }catch{
    roomsCache=[];
    renderRooms(true);
    if(manual)toast('当前环境未启用联机服务');
  }finally{
    if(btn)btn.classList.remove('is-spinning');
  }
}
document.querySelectorAll('[data-room-filter]').forEach(btn=>{
  btn.onclick=()=>{
    roomFilter=btn.dataset.roomFilter||'all';
    document.querySelectorAll('[data-room-filter]').forEach(b=>{
      const on=b===btn;b.classList.toggle('is-active',on);b.setAttribute('aria-selected',String(on));
    });
    renderRooms();
  };
});
if(el('refresh-rooms'))el('refresh-rooms').onclick=()=>void refreshRooms(true);
if(el('quick-room-form'))el('quick-room-form').onsubmit=e=>{
  e.preventDefault();
  const code=(el('quick-code')?.value||'').trim();
  if(!validCode(code)){toast('请输入有效的 6 位房间号');return;}
  openOnline('join',code);
};
if(el('quick-watch-btn'))el('quick-watch-btn').onclick=()=>{
  const code=(el('quick-code')?.value||'').trim();
  if(!validCode(code)){toast('请输入有效的 6 位房间号再观战');return;}
  void watchRoom(code);
};
async function watchRoom(code){
  try{
    const token=get('seat.'+code)||visitorToken();
    const state=await api({action:'watch',code,name:get('name')||'',token});
    if(state.phase==='closed'){toast('该房间已关闭');return;}
    begin(state,token);
    if(state.seat===-1)toast('已进入 '+code+' 房间观战');
  }catch(error){
    toast(error.message||'无法进入观战');
  }
}
let gameHub=null;
function showLobby(){
  gameHub?.close();
  serial++;stopSearch();stopReplayAuto();replayStep=null;hintPoint=null;needsSync=false;manualHold=false;clearTimeout(pollTimer);clearInterval(roomsTimer);game=null;credential='';busy=false;pendingWrite=null;polling=false;failures=0;pendingPoint=null;seenReactionId=0;seenChatId=0;unreadChat=0;
  document.title=BASE_TITLE;
  document.body.classList.remove('in-game');
  history.replaceState(null,'',roomUrl(''));el('table').hidden=true;el('lobby').hidden=false;
  renderCareer();
  const active=get('active');
  const resume=el('resume');resume.hidden=!active;
  resume.textContent=active?.mode==='online'?(active.watch?'继续观战 · 房间 ':'继续在线对局 · 房间 ')+active.code+'　→':'继续上次的练习棋局　→';
  window.scrollTo(0,0);
  void refreshRooms(false);
  roomsTimer=setInterval(()=>{if(!document.hidden&&!el('lobby').hidden)void refreshRooms(false);},9000);
}
function begin(state,token=''){
  gameHub?.close();
  serial++;stopSearch();stopReplayAuto();replayStep=null;hintPoint=null;needsSync=false;manualHold=false;clearTimeout(pollTimer);clearInterval(roomsTimer);pendingWrite=null;polling=false;busy=false;failures=0;pendingPoint=null;
  document.title=BASE_TITLE;
  const online=!!token;
  game=online?{...state,mode:'online'}:state;credential=token;focusPoint=game.moves.at(-1)??112;
  if(game.mode==='local')game.players[0].name=DEFAULT_HOST_NAME;
  seenReactionId=game.reactionId||0;seenChatId=game.chatId||0;unreadChat=0;
  if(el('chat-badge'))el('chat-badge').hidden=true;
  const watching=online&&(state.seat===-1||state.role==='spectator');
  if(online){
    if(!watching)put('seat.'+state.code,token);
    put('active',{mode:'online',code:state.code,watch:watching});
  } else {put('practice',game);put('active',{mode:game.mode});}
  document.body.classList.add('in-game');
  history.replaceState(null,'',roomUrl(online?game.code:'',watching));
  el('lobby').hidden=true;el('table').hidden=false;render();window.scrollTo(0,0);
  if(game.phase==='playing'&&game.moves.length===0)playMatchIntro();
  if(online)schedulePoll(150);
}
function forgetRoom(code){
  put('seat.'+code,null);if(get('active')?.code===code)put('active',null);
}
function openOnline(kind,initial=''){
  const isJoin=kind==='join', name=textField('你的昵称（选填）',get('name')||'',{maxLength:12,placeholder:isJoin?'玛卡巴卡':DEFAULT_HOST_NAME,autoComplete:'nickname'});
  const field=textField('房间号',initial,{inputMode:'numeric',maxLength:6,placeholder:'输入 6 位房间号',required:true,pattern:'[1-9][0-9]{5}'});
  const titleField=textField('房间名称（选填）','',{maxLength:16,placeholder:'例如：高手切磋桌、休闲五子棋'});
  const visLabel=make('label','field','房间可见性'), visSelect=make('select');
  for(const [v,t] of [['public','公开房间 · 展示在在线大厅（支持观战）'],['private','私密房间 · 仅凭房间号或邀请链接进入']]){
    const opt=make('option','',t);opt.value=v;visSelect.append(opt);
  }
  visLabel.append(visSelect);
  const nodes=isJoin
    ?[field.wrap,name.wrap,note('若房间已满，可直接在大厅输入房号点击「观战」旁观实时对局。')]
    :[name.wrap,titleField.wrap,visLabel,note('你执黑先手。创建后可把链接发给朋友，或等待大厅棋友入座。')];
  const token=hex(32);
  modal(isJoin?'加入好友房间':'创建联机房间',nodes,isJoin?'加入对局':'创建并入座',async()=>{
    const code=field.input.value.trim();
    const seatKey=isJoin?(get('seat.'+code)||token):token;
    const payload=isJoin
      ?{action:kind,code,name:name.input.value.trim(),token:seatKey}
      :{action:kind,name:name.input.value.trim(),title:titleField.input.value.trim(),public:visSelect.value==='public',token:seatKey};
    const state=await api(payload);
    if(state.phase==='closed'){forgetRoom(state.code);throw Error('这个房间已经关闭');}
    put('name',name.input.value.trim());begin(state,seatKey);
  });
}
el('create').onclick=()=>openOnline('create');
el('join').onclick=()=>openOnline('join');
async function reconnect(code){
  const token=get('seat.'+code);
  if(!token){openOnline('join',code);return;}
  const run=++serial;el('resume').disabled=true;
  try {
    const state=await api({action:'state',code,token});if(run!==serial)return;
    if(state.phase==='closed'){forgetRoom(code);showLobby();toast('上一个房间已关闭');return;}
    begin(state,token);
  } catch(error){
    if(run!==serial)return;
    if(error.status===403||error.status===404){forgetRoom(code);showLobby();openOnline('join',code);}
    toast(error.message);
  } finally{el('resume').disabled=false;}
}
el('resume').onclick=()=>{
  const a=get('active');
  if(a?.mode==='online'){if(a.watch)void watchRoom(a.code);else void reconnect(a.code);}
  else if(get('practice'))begin(get('practice'));
  else {put('active',null);showLobby();}
};
el('local').onclick=()=>begin(localGame('local','normal'));
el('bot').onclick=()=>{
  warmEngine();
  const field=make('label','field','电脑棋力'), select=make('select');
  for(const [value,title] of [['strong','大师快棋 · 快速推演'],['deep','大师深算 · 复杂局面约 2 秒'],['normal','轻松切磋']]){
    const option=make('option','',title);option.value=value;select.append(option);
  }
  field.append(select);
  modal('挑战电脑',[field,note('第一局由你执黑先行，再战时交换先后手。')],'开始对局',()=>begin(localGame('bot',select.value)));
};
function toLobby(){if(game?.mode!=='online'&&game)put('practice',game);showLobby();}
el('to-lobby').onclick=toLobby;el('brand').onclick=e=>{e.preventDefault();toLobby();};
function useState(state){
  if(!game||state.code!==game.code||state.v<game.v)return;
  const moved=state.moves.length>game.moves.length&&game.round===state.round;
  const recent=(state.events||[]).filter(e=>e.id>(game.eventId||0));
  const freshReacts=(state.reactions||[]).filter(r=>r.id>seenReactionId);
  if(state.reactionId>seenReactionId)seenReactionId=state.reactionId;
  const freshChats=(state.chat||[]).filter(m=>m.id>seenChatId);
  if(state.chatId>seenChatId)seenChatId=state.chatId;
  game={...state,mode:'online'};
  for(const r of freshReacts)spawnDanmaku(r.text,r.name);
  for(const m of freshChats){
    spawnDanmaku(m.text,m.name);
    if(activeLogTab!=='chat'){unreadChat++;const b=el('chat-badge');if(b){b.textContent=String(unreadChat);b.hidden=false;}}
  }
  if(recent.length)toast(recent.map(describeEvent).join(' · '));
  if(moved){
    chime();
    if(document.hidden&&!isSpectator()&&game.phase==='playing'&&nextSeat(game)===game.seat)document.title='【轮到你了】'+BASE_TITLE;
  }
  if(game.phase==='closed')forgetRoom(game.code);
  render();
}
function schedulePoll(ms){
  clearTimeout(pollTimer);
  if(game?.mode==='online'&&game.phase!=='closed')pollTimer=setTimeout(poll,ms);
}
async function poll(){
  if(game?.mode!=='online'||game.phase==='closed')return;
  if(polling||busy){schedulePoll(500);return;}
  const run=serial;polling=true;
  try {
    const state=await api({action:'state',code:game.code,token:credential});
    if(run!==serial)return;
    failures=0;needsSync=false;useState(state);
  } catch(error){
    if(run!==serial)return;
    if(error.status===403||error.status===404){forgetRoom(game.code);showLobby();toast(error.message);return;}
    failures++;render();
  } finally {
    if(run===serial){polling=false;schedulePoll(document.hidden?8500:failures?Math.min(12000,1200*2**Math.min(failures,4)):game?.phase==='playing'?(game.control?.some(c=>c?.enabled)?550:950):2000);}
  }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){document.title=BASE_TITLE;schedulePoll(0);}});
window.addEventListener('online',()=>schedulePoll(0));
async function onlineAction(action,extra={},reportInDialog=false){
  if(game?.mode!=='online'||busy)return;
  const run=serial, code=game.code;
  const key=JSON.stringify([game.v,action,extra]);
  if(!pendingWrite||pendingWrite.key!==key)pendingWrite={key,req:hex(16)};
  const body={action,...extra,code,token:credential,v:game.v,req:pendingWrite.req};
  busy=true;render();
  try {
    const state=await api(body);if(run!==serial)return;
    pendingWrite=null;failures=0;useState(state);
    if(action==='leave'){forgetRoom(code);showLobby();toast('已退出房间');}
  }catch(error){
    if(run!==serial)return;
    needsSync=true;
    if(error.status===409)pendingWrite=null;
    if(!error.status)failures++;
    if(reportInDialog)throw error;
    toast(error.message);
  }finally{
    if(run===serial){busy=false;render();schedulePoll(0);}
  }
}
function persistLocal(){put('practice',game);render();}
function stopSearch(){
  clearTimeout(hintTimer);
  if(task){task.abort.abort();task=null;}
}
function automated(seat){return !!game?.control?.[seat]?.enabled;}
function locallyDriven(){
  if(!game||game.phase!=='playing'||game.offer||busy||needsSync||failures||manualHold)return false;
  const seat=nextSeat(game);
  return (game.mode==='bot'&&seat===1) || (automated(seat)&&(game.mode!=='online'||seat===game.seat));
}
function syncSearch(){
  if(!locallyDriven()){stopSearch();return;}
  const key=[serial,game.v,game.round,game.moves.join('.')].join('/');
  if(task?.key===key)return;
  stopSearch();
  const abort=new AbortController();
  task={key,abort};
  // Yield the first paint so the takeover indicator is visible before a forced move.
  hintTimer=setTimeout(async()=>{
    try{
      const seat=nextSeat(game),level=automated(seat)?(game.control[seat].strength||'strong'):game.level;
      const {point,source}=await chooseMove(game.moves,level,abort.signal);
      if(abort.signal.aborted||task?.key!==key||!locallyDriven()||game.moves.includes(point))return;
      if(source==='fallback')toast('大师引擎暂未就绪，本手使用基础棋力');
      if(game.mode==='online'){await onlineAction('move',{point,byAI:true});return;}
      if(localMove(game,point)){
        chime();persistLocal();
      }
    }catch(error){if(!abort.signal.aborted)toast('棋手计算中断，请收回控制或重试');}
  },0);
}
function canPlace(){
  if(isSpectator())return false;
  return game?.phase==='playing'&&!game.offer&&!busy&&!automated(nextSeat(game))&&(game.mode==='local'||(nextSeat(game)===game.seat&&(!failures||game.mode!=='online')));
}
function commitPlace(point){
  if(!canPlace()||game.moves.includes(point))return;
  pendingPoint=null;focusPoint=point;
  if(game.mode==='online'){void onlineAction('move',{point});return;}
  if(localMove(game,point)){chime();persistLocal();}
}
function place(point,direct=false){
  if(!canPlace()||game.moves.includes(point))return;
  if(confirmMode&&!direct&&pendingPoint!==point){
    pendingPoint=point;focusPoint=point;drawBoard();return;
  }
  commitPlace(point);
}
if(el('confirm-place'))el('confirm-place').onclick=()=>{if(pendingPoint!=null)commitPlace(pendingPoint);};
if(el('confirm-cancel'))el('confirm-cancel').onclick=()=>{pendingPoint=null;if(game)drawBoard();};
const $board=el('board'), lattice=make('div','lattice'), squares=[], colLabels=[], rowLabels=[];
$board.append(lattice);
function position(node,left,top){node.style.left=left+'%';node.style.top=top+'%';}
for(let i=0;i<SIZE;i++){
  const pct=7.4+i*(86.5/14);
  const horizontal=make('span','coordinate',String.fromCharCode(65+i));position(horizontal,pct,3.3);
  const vertical=make('span','coordinate',String(i+1));position(vertical,3.1,pct);
  horizontal.setAttribute('aria-hidden','true');vertical.setAttribute('aria-hidden','true');$board.append(horizontal,vertical);
  colLabels.push(horizontal);rowLabels.push(vertical);
}
for(const p of [48,56,112,168,176]){
  const star=make('span','dot');position(star,p%SIZE/14*100,Math.floor(p/SIZE)/14*100);lattice.append(star);
}
for(let row=0;row<SIZE;row++){
  const group=make('div');group.setAttribute('role','row');lattice.append(group);
  for(let col=0;col<SIZE;col++){
    const p=row*SIZE+col,square=make('button','square');square.type='button';square.dataset.point=String(p);
    square.setAttribute('role','gridcell');position(square,col/14*100,row/14*100);
    square.onclick=()=>place(p);
    square.onpointerenter=()=>{colLabels[col]?.classList.add('is-hl');rowLabels[row]?.classList.add('is-hl');};
    square.onpointerleave=()=>{colLabels[col]?.classList.remove('is-hl');rowLabels[row]?.classList.remove('is-hl');};
    square.onkeydown=e=>{
      let x=col,y=row;
      if(e.key==='ArrowLeft')x--;else if(e.key==='ArrowRight')x++;
      else if(e.key==='ArrowUp')y--;else if(e.key==='ArrowDown')y++;else return;
      e.preventDefault();focusPoint=Math.min(14,Math.max(0,y))*15+Math.min(14,Math.max(0,x));
      squares[p].tabIndex=-1;squares[focusPoint].tabIndex=0;squares[focusPoint].focus();
    };
    squares.push(square);group.append(square);
  }
}
function paintWinBeam(){
  const svg=el('win-svg');if(!svg)return;
  if(!game?.line||game.line.length<2){svg.replaceChildren();return;}
  const sorted=[...game.line].sort((a,b)=>a-b);
  const a=sorted[0], b=sorted[sorted.length-1];
  const pt=p=>[7.4+(p%SIZE)*(86.5/14),7.4+Math.floor(p/SIZE)*(86.5/14)];
  const [x1,y1]=pt(a), [x2,y2]=pt(b);
  const key=`${x1},${y1},${x2},${y2}`;
  if(svg.dataset.beam===key)return;
  svg.dataset.beam=key;
  svg.innerHTML=`<line class="win-beam-glow" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><line class="win-beam-core" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}
function drawBoard(){
  const visibleMoves=replayStep==null?game.moves:game.moves.slice(0,replayStep);
  const inReplay=replayStep!=null&&replayStep<game.moves.length;
  const ord=new Map(visibleMoves.map((p,i)=>[p,i+1])), last=visibleMoves.at(-1), enabled=!inReplay&&canPlace();
  document.body.dataset.turnColor=colorAt(visibleMoves.length);
  if(!enabled||(pendingPoint!=null&&ord.has(pendingPoint)))pendingPoint=null;
  if(hintPoint!=null&&(!enabled||ord.has(hintPoint)))hintPoint=null;
  const bar=el('confirm-bar');
  if(bar){
    bar.hidden=pendingPoint==null;
    if(pendingPoint!=null&&el('confirm-coord'))el('confirm-coord').textContent=coord(pendingPoint);
  }
  for(let p=0;p<LIMIT;p++){
    const square=squares[p],n=ord.get(p),color=n?colorAt(n-1):'';
    const isPending=p===pendingPoint&&!n&&enabled;
    const isHint=p===hintPoint&&!n&&enabled;
    const isWin=!inReplay&&game.line.includes(p);
    const stamp=[n||0,p===last,isWin,numbers,enabled,isPending,isHint].join('/');
    square.tabIndex=p===focusPoint?0:-1;
    if(square.dataset.stamp===stamp)continue;
    const fresh=!inReplay&&n&&p===last&&!square.firstChild;
    square.dataset.stamp=stamp;square.replaceChildren();
    square.className='square'+(p===last?' recent':'')+(numbers?' numbered':'')+(fresh?' fresh':'')+(isWin?' win':'')+(enabled&&!n?' preview':'')+(isPending?' pending':'')+(isHint?' hint':'');
    square.setAttribute('aria-disabled',String(!enabled||!!n));
    square.setAttribute('aria-label',coord(p)+(n?' '+(color==='black'?'黑棋':'白棋')+' 第'+n+'手':' 空位'));
    if(n)square.append(make('span','stone '+color,numbers?String(n):''));
    if(fresh)burstStone(p,color==='black');
  }
  if(inReplay){const svg=el('win-svg');if(svg){svg.dataset.beam='';svg.replaceChildren();}}
  else paintWinBeam();
}
function playerColor(seat){return seat===game.black?'黑棋':'白棋';}
function statusText(){
  if(game.phase==='waiting')return '等待好友入座';
  if(game.phase==='closed')return game.reason==='leave'?'对手已退出，棋局结束':'房间已关闭';
  if(game.phase==='finished'){
    if(game.winner===null)return '本局和棋';
    const winning=(game.mode==='local'||isSpectator())?playerColor(game.winner):game.winner===game.seat?'你':game.players[game.winner].name;
    return winning+'获胜'+(game.reason==='resign'?' · 认输结算':'');
  }
  if(game.offer)return game.offer.type==='undo'?'等待确认悔棋':'等待确认和棋';
  if(game.mode==='local'||isSpectator())return '轮到'+playerColor(nextSeat(game))+'落子';
  return nextSeat(game)===game.seat?'轮到你落子':game.mode==='bot'?'电脑思考中…':'等待对手落子';
}
function paintPlayers(){
  const activeSeat=game.phase==='playing'?nextSeat(game):-1;
  const rows=[game.black,1-game.black].map(seat=>{
    const p=game.players[seat],row=make('div','player'+(seat===activeSeat?' active':''));
    row.append(make('span','disc '+(seat===game.black?'black':'white')));
    const info=make('div','player-info');
    info.append(make('strong','',p?p.name+(game.mode==='online'&&seat===game.seat?' · 你':''):'空席'),
      make('small','',playerColor(seat)+(p?(game.mode==='online'&&!p.online?' · 暂离':''):' · 等待加入')));
    row.append(info);if(p)row.append(make('span','player-score',p.wins+' 胜'));return row;
  });
  el('players').replaceChildren(...rows);
}
function describeEvent(e){
  return (game.players[e.seat]?.name||playerColor(e.seat))+' · '+e.text;
}
function localEvent(seat,text){
  game.eventId=(game.eventId||0)+1;
  game.events=[...(game.events||[]),{id:game.eventId,seat,text}].slice(-32);
}
function controlSeat(){
  if(game.mode!=='local')return game.seat;
  const held=(game.control||[]).findIndex(c=>c?.enabled);
  return held===-1?nextSeat(game):held;
}
function paintActivity(){
  // Older practice saves included private control changes in the activity list.
  const items=(game.events||[]).filter(e=>!['开启 AI 托管','收回控制','更新托管应答设置'].includes(e.text)).reverse();
  el('events').replaceChildren(...items.map(e=>make('li','',describeEvent(e))));
  const info=items.length?'最近动态 · '+describeEvent(items[0]):'尚无对局请求';
  if(el('activity-status').textContent!==info)el('activity-status').textContent=info;
}
async function setPilot(seat,enabled,policy={},strength='strong'){
  const run=serial;
  manualHold=true;stopSearch();
  try{
    if(game.mode==='online'){
      while(busy&&run===serial)await new Promise(resolve=>setTimeout(resolve,40));
      if(run!==serial)return;
      try{await onlineAction('control',{enabled,policy,strength},true);}
      catch(error){
        if(error.status!==409||run!==serial)throw error;
        const fresh=await api({action:'state',code:game.code,token:credential});
        if(run!==serial)return;
        useState(fresh);
        await onlineAction('control',{enabled,policy,strength},true);
      }
      needsSync=false;
    }else{
      game.control??=[null,null];
      game.control[seat]={enabled,policy,strength};
      persistLocal();
    }
  }finally{if(run===serial){manualHold=false;render();}}
}
function pilotSettings(){
  if(!game||game.phase==='closed'||isSpectator())return;
  const seat=controlSeat(),online=game.mode==='online',run=serial;
  warmEngine();
  const nodes=[note('确认后，AI 将替'+playerColor(seat)+'落子。保持棋局页面打开，再按 O 可立即收回控制。')];
  const strengthLabel=make('label','field','托管棋力'),strength=make('select');
  for(const [value,title] of [['strong','大师快棋'],['deep','大师深算 · 约 2 秒']]){
    const option=make('option','',title);option.value=value;strength.append(option);
  }
  strength.value=game.control?.[seat]?.strength||'strong';
  strengthLabel.append(strength);nodes.push(strengthLabel);
  const fields={};
  if(online){
    nodes.push(note('房间按以下设置应答，直到你收回控制。认输与离开房间需要你本人确认。'));
    for(const [key,title] of [['undo','对手请求悔棋'],['draw','对手请求和棋'],['again','对手邀请再战']]){
      const label=make('label','field',title),select=make('select');
      for(const [value,text] of [['ask','由我决定'],['accept','自动同意'],['decline','自动拒绝']]){
        if(key==='again'&&value==='decline')continue;
        const option=make('option','',text);option.value=value;select.append(option);
      }
      select.value=game.control?.[seat]?.policy?.[key]||'ask';
      fields[key]=select;label.append(select);nodes.push(label);
    }
  }
  const current=automated(seat);
  modal(current?'AI 托管设置':'让 AI 接管'+playerColor(seat)+'？',nodes,current?'保存设置':'确认接管',()=>{
    if(run!==serial||game.phase==='closed')throw Error('棋局已变化');
    return setPilot(seat,true,Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),strength.value);
  });
}
async function reclaim(){
  if(!automated(controlSeat())){toast('当前由你控制');return;}
  try{const control=game.control[controlSeat()];await setPilot(controlSeat(),false,control.policy,control.strength);}
  catch(error){toast(error.message);}
}
document.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()!=='o'||event.repeat||event.isComposing||event.keyCode===229||
     event.ctrlKey||event.metaKey||event.altKey||event.defaultPrevented)return;
  if(!game||game.phase==='closed'||manualHold||$dialog.open)return;
  const target=event.target;
  if(target?.isContentEditable||target?.closest?.('input,textarea,select,[role="textbox"]'))return;
  event.preventDefault();
  if(automated(controlSeat()))void reclaim();
  else pilotSettings();
});
function confirmAction(title,copy,label,run){
  const version=serial,round=game.round;
  modal(title,[note(copy)],label,()=>{
    if(!game||version!==serial||round!==game.round)throw Error('棋局已变化，请重新操作');
    return run();
  });
}
function undo(){
  if(game.mode==='online'){void onlineAction('undo');return;}
  stopSearch();
  const count=game.mode==='bot'&&nextSeat(game)===0?2:1;
  game.moves.splice(Math.max(0,game.moves.length-count));game.line=[];
  localEvent(controlSeat(),'撤回落子');persistLocal();
}
function again(){
  if(game.mode==='online'){void onlineAction('again');return;}
  const next=localGame(game.mode,game.level,1-game.black);
  localEvent(controlSeat(),'换色再战');
  next.players=game.players;next.round=game.round+1;next.control=game.control;
  next.events=game.events;next.eventId=game.eventId;begin(next);
}
function paintControls(){
  const online=game.mode==='online', spectating=isSpectator(), offer=el('offer'), controls=make('div','controls-grid');
  const add=(text,action,unavailable=false,cls='sub-btn')=>controls.append(button(text,cls,action,busy||unavailable));
  offer.replaceChildren();offer.hidden=!game.offer||spectating;
  if(spectating){
    if(game.phase==='waiting')add('立即入座对战',()=>openOnline('join',game.code),false,'btn btn-seal');
    add('退出观战',()=>{if(get('active')?.code===game.code)put('active',null);toLobby();},false,'sub-btn');
    el('controls').replaceChildren(controls);
    return;
  }
  if(game.offer){
    const mine=game.offer.seat===game.seat, type=game.offer.type==='undo'?'悔棋':'和棋';
    offer.append(make('p','',mine?'已发出'+type+'请求，等待对方确认。':'对手请求'+type+(game.offer.type==='undo'?'，将撤回 '+game.offer.count+' 手。':'。')));
    if(!mine)for(const [answer,agree] of [['同意',true],['拒绝',false]])offer.append(button(answer,'sub-btn',()=>onlineAction('reply',{accept:agree}),busy));
  }
  if(game.phase==='playing'){
    const undoNeed=(online||game.mode==='bot')&&nextSeat(game)===game.seat?2:1;
    add(online?'请求悔棋':'悔棋',undo,!!game.offer||game.moves.length<undoNeed);
    if(!online)add('大师支招',()=>void requestHint(),!canPlace());
    if(online)add('求和',()=>onlineAction('draw'),!!game.offer);
    if(online||game.mode==='bot')add('认输',()=>confirmAction('确认认输？','本局将判对手获胜，结束后可以再战。','认输',()=>{
      if(online)return onlineAction('resign',{},true);stopSearch();localEvent(0,'认输');localFinish(game,1,'resign');persistLocal();
    }));
    if(!online)add('重新开局',()=>confirmAction('重新开局？','当前落子会清空。','重新开局',()=>begin(localGame(game.mode,game.level))));
  }
  if(game.phase==='finished'){
    const waiting=online&&game.again.includes(game.seat);
    add(waiting?'等待对手再战':online&&game.again.length?'接受再战':'换色再战',again,waiting,'btn cobalt');
  }
  if(online&&game.phase!=='closed')add(game.phase==='waiting'?'关闭房间':'退出房间',()=>confirmAction('离开这个房间？',game.phase==='playing'?'对局进行中，退出将判对手获胜。':'双方将无法继续使用此房间。','确认退出',()=>onlineAction('leave',{},true)));
  if(game.phase==='closed')add('回到大厅',toLobby);
  el('controls').replaceChildren(controls);
}
let renderKey='', historyKey='';
function render(){
  if(!game)return;
  const online=game.mode==='online',spectating=isSpectator(),mode=online?(spectating?'实时观战':'好友联机'):game.mode==='local'?'同屏双人':'挑战电脑';
  el('mode-name').textContent=mode;
  const specPill=el('spectator-pill'), specText=el('spectator-text'), seatSpec=el('seat-spectators');
  const specCount=game.spectators||0;
  if(specPill&&specText){
    specPill.hidden=!online||(!spectating&&specCount===0);
    specText.textContent=spectating?(specCount>1?'观战中 · '+specCount+' 人':'观战中'):specCount+' 人观战';
  }
  if(seatSpec){
    seatSpec.hidden=!online||specCount===0;
    seatSpec.textContent=specCount+' 人观战';
  }
  if(el('room-title-label'))el('room-title-label').textContent=game.title?game.title:'在线对局房号';
  const conn=el('connection');conn.className='connection'+(failures?' warn':'');
  conn.textContent=online?(failures?'正在重新连接':busy?'正在同步':'已连接'):'本机对局';
  el('round-label').textContent='第 '+game.round+' 局'+(game.mode==='bot'?' · '+(game.level==='deep'?'大师深算':game.level==='strong'?'大师快棋':'轻松切磋'):'');
  el('turn-label').textContent=statusText();el('move-count').textContent='第 '+game.moves.length+' 手';
  const index=game.moves.length-1;
  el('last-move').textContent=index<0?'最近落子':'最近落子 · '+coord(game.moves[index]);
  el('numbers').textContent=numbers?'隐藏手数':'显示手数';el('numbers').setAttribute('aria-pressed',String(numbers));
  el('invite-panel').hidden=!online;
  document.querySelector('.side-left')?.classList.toggle('no-invite',!online);
  const boardCard=document.querySelector('.board-stage-card');
  if(boardCard)boardCard.dataset.phase=game.phase;
  if(online){el('room-code').textContent=game.code;el('invite').disabled=game.phase==='closed';el('wait-note').hidden=game.phase!=='waiting';}
  const key=JSON.stringify([serial,game.v,game.moves.length,game.players,game.phase,game.again,game.offer,game.black,game.control,game.eventId,busy]);
  if(key!==renderKey){paintPlayers();paintControls();paintActivity();renderKey=key;}
  const seq=serial+'/'+game.moves.join(',');
  if(seq!==historyKey){
    const list=game.moves.map((p,i)=>{
      const li=make('li');
      li.dataset.step=String(i+1);
      li.append(
        make('span','h-num',String(i+1).padStart(2,'0')),
        make('i','h-dot '+(i%2===0?'black':'white')),
        make('span','h-side',i%2===0?'黑棋':'白棋'),
        make('strong','h-coord',coord(p))
      );
      li.onpointerenter=()=>squares[p]?.classList.add('locate');
      li.onpointerleave=()=>squares[p]?.classList.remove('locate');
      li.onclick=()=>{
        if(game.phase==='finished'){
          victoryDismissed=true;if(el('victory-overlay'))el('victory-overlay').hidden=true;
          stopReplayAuto();setReplayStep(i+1);
        }else{
          squares[p]?.classList.add('locate');
          setTimeout(()=>squares[p]?.classList.remove('locate'),700);
        }
      };
      return li;
    }).reverse();
    el('record-count').textContent=game.moves.length+' 手';el('history').replaceChildren(...(list.length?list:[make('li','','尚未落子')]));historyKey=seq;
  }
  renderChat();
  updateReplayBar();
  const moveKey=serial+'/'+game.round+'/'+game.moves.length;
  if(moveKey!==lastMoveKey){
    lastMoveKey=moveKey;turnStartAt=Date.now();hintPoint=null;
    if(el('clock-val'))el('clock-val').textContent='00:00';
  }
  const trayEl=document.querySelector('.board-tray'), threatEl=el('threat-pill');
  const activeMoves=replayStep==null?game.moves:game.moves.slice(0,replayStep);
  updateEvalBar(activeMoves);
  const threatLevel=(game.phase==='playing'&&replayStep==null)?detectFourThreat(game.moves):0;
  if(trayEl)trayEl.classList.toggle('is-threat',threatLevel>0);
  if(threatEl){
    threatEl.hidden=threatLevel===0;
    if(threatLevel>0)threatEl.textContent=threatLevel>=2?'🔥 活四绝杀威胁！':'⚡ 冲四告警 · 谨慎应手';
  }
  const vOverlay=el('victory-overlay');
  if(vOverlay){
    if(game.phase==='finished'){
      recordOutcome();
      const vKey=serial+'/'+game.round+'/'+game.winner;
      if(vKey!==celebratedKey){
        celebratedKey=vKey;victoryDismissed=false;
        burstVictory();victoryChime();
        const tray=document.querySelector('.board-tray');
        if(tray){tray.classList.remove('is-shake');void tray.offsetWidth;tray.classList.add('is-shake');}
      }
      if(!victoryDismissed){
        el('victory-sub').textContent='第 '+game.round+' 局 · 终局结算';
        el('victory-title').textContent=statusText();
        el('victory-meta').textContent='共 '+game.moves.length+' 手'+(game.winner===null?' · 握手言和':game.reason==='resign'?' · 对手认输':' · 五子连珠');
        const waiting=online&&game.again.includes(game.seat);
        el('victory-again').hidden=isSpectator();
        el('victory-again').textContent=waiting?'等待对手再战':online&&game.again.length?'接受再战':'换色再战';
        el('victory-again').disabled=waiting;
        vOverlay.hidden=false;
      }
    } else {
      victoryDismissed=false;vOverlay.hidden=true;
      const svg=el('win-svg');if(svg){svg.dataset.beam='';svg.replaceChildren();}
    }
  }
  drawBoard();syncSearch();
}
function runCommand(raw){
  const cmd=raw.trim().replace(/[\s，。！？!？]+/gu,'').toUpperCase();
  if(!cmd)return;
  if(!game||game.phase==='closed'){toast('当前棋局已经结束');return;}
  if(/^(AI接管|接管|托管|开启托管|让AI下棋|开启AI接管)$/.test(cmd)){pilotSettings();return;}
  if(/^(收回|收回控制|取消托管|停止托管|关闭AI接管)$/.test(cmd)){void reclaim();return;}
  if(/^(托管设置|应答设置)$/.test(cmd)){pilotSettings();return;}
  const point=/^(?:落子|下在|下)?([A-O])(1[0-5]|[1-9])$/.exec(cmd);
  if(point){
    const p=(Number(point[2])-1)*SIZE+point[1].charCodeAt(0)-65;
    if(!canPlace()||game.moves.includes(p)){toast('当前无法在该位置落子');return;}
    place(p,true);return;
  }
  const names={'悔棋':['请求悔棋','悔棋'],'请求悔棋':['请求悔棋'],'求和':['求和'],'认输':['认输'],'同意':['同意','接受再战'],'批准':['同意','接受再战'],'拒绝':['拒绝'],'再战':['换色再战','接受再战'],'退出房间':['退出房间','关闭房间'],'重新开局':['重新开局']};
  const options=names[cmd];
  if(!Array.isArray(options)){toast('可输入落子 H8、悔棋、求和、同意、拒绝、认输或再战');return;}
  const action=[...document.querySelectorAll('#controls button,#offer button')].find(b=>options.includes(b.textContent)&&!b.disabled);
  if(action)action.click();else toast('当前没有可以执行的这项操作');
}
el('command').onsubmit=e=>{e.preventDefault();const input=el('command-input');runCommand(input.value);input.value='';};
el('numbers').onclick=()=>{numbers=!numbers;put('numbers',numbers);render();};
async function copy(value,text){
  try{await navigator.clipboard.writeText(value);toast(text);}
  catch{const f=textField('长按或选择后复制',value,{readOnly:true});modal('复制邀请',[f.wrap],null);f.input.select();}
}
el('copy-code').onclick=()=>copy(game.code,'房间号已复制');
el('invite').onclick=async()=>{
  const url=String(roomUrl(game.code));
  if(navigator.share){
    try{await navigator.share({title:BASE_TITLE,text:'来我的五子棋房间 '+game.code,url});return;}
    catch(error){if(error.name==='AbortError')return;}
  }
  await copy(url,'邀请链接已复制');
};
document.querySelectorAll('[data-react]').forEach(btn=>{
  btn.onclick=async()=>{
    if(!game)return;
    const text=btn.dataset.react;
    const sender=game.mode==='online'?(isSpectator()?(get('name')||'观战棋友'):game.players[game.seat]?.name||'我'):'棋友';
    if(game.mode==='online'){
      try{
        const state=await api({action:'react',code:game.code,token:credential,text});
        useState(state);
      }catch{spawnDanmaku(text,sender);}
    }else{
      spawnDanmaku(text,sender);
    }
  };
});
// 全屏沉浸模式切换 + 全局快捷键（M 静音 / Esc 退出小游戏）
const fsBtn=el('fullscreen-btn');
function syncFs(){
  if(!fsBtn)return;
  const on=!!document.fullscreenElement;
  fsBtn.setAttribute('aria-pressed',String(on));
  const sp=fsBtn.querySelector('span');if(sp)sp.textContent=on?'退出':'全屏';
}
if(fsBtn){
  if(!document.fullscreenEnabled)fsBtn.hidden=true;
  fsBtn.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{toast('当前浏览器暂不支持全屏切换');}
  };
  document.addEventListener('fullscreenchange',syncFs);
}
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  const tag=e.target;
  if(tag?.isContentEditable||tag?.closest?.('input,textarea,select,[role="textbox"]'))return;
  if(e.key==='Escape'&&!$dialog.open&&gameHub?.isOpen?.()){
    e.preventDefault();gameHub.close();showLobby();
  }else if(e.key.toLowerCase()==='m'&&!$dialog.open){
    e.preventDefault();el('sound')?.click();
  }
});

gameHub=initGameHub({
  sfx:kind=>{if(kind==='win'){victoryChime();burstVictory();}else chime();},
  toast,
  token:visitorToken,
  name:()=>get('name')||'棋友',
  backToLobby:showLobby,
});
const initParams=new URL(location.href).searchParams;
const initialGame=initParams.get('game');
const initialCode=initParams.get('room');
const initialWatch=initParams.get('watch')==='1';
showLobby();
if(!initialGame){
  if(validCode(initialCode)){
    history.replaceState(null,'',roomUrl(initialCode,initialWatch));
    if(initialWatch)void watchRoom(initialCode);else void reconnect(initialCode);
  }
  else if(initialCode)toast('邀请中的房间号无效');
}
