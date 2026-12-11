import {SIZE, LIMIT, occupancy, computerMove} from './engine.js?v=21';

const axes=[[1,0],[0,1],[1,1],[1,-1]];
function finishes(cells,p,side) {
  const x=p%SIZE, y=Math.floor(p/SIZE);
  for(const [dx,dy] of axes){
    let n=1;
    for(const sign of [-1,1]){
      let col=x+sign*dx,row=y+sign*dy;
      while(col>=0&&col<SIZE&&row>=0&&row<SIZE&&cells[row*SIZE+col]===side){
        n++;col+=sign*dx;row+=sign*dy;
      }
    }
    if(n>=5)return true;
  }
  return false;
}
function forcedPoint(moves){
  if(!moves.length)return 112;
  if(moves.length<7)return null;
  const cells=occupancy(moves),side=moves.length%2+1;
  let block=null;
  for(let p=0;p<LIMIT;p++)if(!cells[p]){
    if(finishes(cells,p,side))return p;
    if(finishes(cells,p,3-side))block=p;
  }
  return block;
}

// Only one board search can own this engine. Terminating an active Worker
// also stops synchronous WASM search on browsers without shared memory.
let engine=null, ready=false, job=null, bootTimer, lastFailure=0;
function reset(error){
  clearTimeout(bootTimer);
  if(engine){engine.terminate();engine=null;}
  ready=false;
  if(job){const old=job;job=null;old.finish(error);}
}
function failed(){lastFailure=Date.now();reset(new Error('大师引擎暂不可用'));}
function search(){
  if(!job||!ready||job.started)return;
  job.started=true;
  const moves=job.moves;
  const stones=moves.map((p,i)=>[p%SIZE,Math.floor(p/SIZE),i%2===moves.length%2?1:2].join(','));
  try{
    engine.postMessage('INFO TIMEOUT_TURN '+job.budget);
    engine.postMessage('INFO TIME_LEFT 600000');
    engine.postMessage(['BOARD',...stones,'DONE'].join(' '));
  }catch{failed();}
}
export function warmEngine(){
  if(engine||Date.now()-lastFailure<10000)return;
  try{
    const worker=new Worker(new URL('./ai/rapfi-single.js',import.meta.url));
    engine=worker;
    bootTimer=setTimeout(failed,12000);
    worker.onerror=()=>{if(engine===worker)failed();};
    worker.onmessage=({data})=>{
      if(engine!==worker)return;
      if(data.ready){
        clearTimeout(bootTimer);ready=true;
        for(const cmd of ['INFO HASH_SIZE 8192','INFO RULE 0','INFO STRENGTH 100','INFO PONDERING 0','INFO SHOW_DETAIL 0','START 15'])worker.postMessage(cmd);
        search();return;
      }
      if(!job||!job.started)return;
      const line=String(data.output).trim(), match=/^(\d+),(\d+)$/.exec(line);
      if(!match){if(/^ERROR\b/.test(line))failed();return;}
      const x=Number(match[1]),y=Number(match[2]),p=y*SIZE+x;
      if(x>=SIZE||y>=SIZE||job.moves.includes(p)){failed();return;}
      const done=job;job=null;done.finish(null,p);
    };
  }catch{failed();}
}
export async function chooseMove(moves,level,signal){
  signal.throwIfAborted?.();
  const point=forcedPoint(moves);
  if(point!==null)return {point,source:'tactic'};
  if(level==='normal')return {point:computerMove(moves,'normal'),source:'light'};
  try{
    warmEngine();
    if(!engine)throw Error('engine unavailable');
    const point=await new Promise((resolve,reject)=>{
      const cancel=()=>reset(new DOMException('Cancelled','AbortError'));
      if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
      const budget=level==='deep'?1800:640;
      const timer=setTimeout(failed,ready?budget+1700:6500+budget);
      job={moves:moves.slice(),budget,started:false,finish(error,p){
        clearTimeout(timer);signal.removeEventListener('abort',cancel);
        if(error)reject(error);else resolve(p);
      }};
      signal.addEventListener('abort',cancel,{once:true});
      search();
    });
    return {point,source:'rapfi'};
  }catch(error){
    if(signal.aborted||error.name==='AbortError')throw error;
    return {point:computerMove(moves,'strong'),source:'fallback'};
  }
}
