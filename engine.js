export const SIZE = 15;
export const LIMIT = SIZE * SIZE;
const axes = [[1,0],[0,1],[1,1],[1,-1]];
export const colorAt = (turn) => turn % 2 === 0 ? 'black' : 'white';
export const coord = (point) => String.fromCharCode(65 + point % SIZE) + (Math.floor(point / SIZE) + 1);
export function occupancy(moves) {
  const cells = new Uint8Array(LIMIT);
  moves.forEach((p,i) => { cells[p] = i % 2 + 1; });
  return cells;
}
function ray(cells, point, dx, dy, side) {
  let x = point % SIZE + dx;
  let y = Math.floor(point / SIZE) + dy;
  const stones = [];
  while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
    const index = y * SIZE + x;
    if (cells[index] !== side) return {stones, open: cells[index] === 0};
    stones.push(index);
    x += dx; y += dy;
  }
  return {stones, open: false};
}
export function winningLine(moves) {
  if (moves.length < 9) return [];
  const last = moves[moves.length - 1], cells = occupancy(moves);
  for (const [dx,dy] of axes) {
    const before = ray(cells,last,-dx,-dy,cells[last]).stones;
    const after = ray(cells,last,dx,dy,cells[last]).stones;
    if (before.length + after.length >= 4) return [...before.reverse(),last,...after];
  }
  return [];
}
function strength(cells, point, side) {
  let score = 0;
  for (const [dx,dy] of axes) {
    const left = ray(cells,point,-dx,-dy,side), right = ray(cells,point,dx,dy,side);
    const size = left.stones.length + 1 + right.stones.length, open = Number(left.open) + Number(right.open);
    if (size >= 5) return 1000000;
    if (open === 0) continue;
    if (size === 4) score += open === 2 ? 18000 : 1800;
    else if (size === 3) score += open === 2 ? 1100 : 85;
    else if (size === 2) score += open === 2 ? 55 : 10;
    else score += open;
  }
  return score;
}
export function computerMove(moves, level) {
  if (!moves.length) return 112;
  const cells = occupancy(moves), side = moves.length % 2 + 1;
  const candidates = [];
  for (let point = 0; point < LIMIT; point++) {
    if (cells[point]) continue;
    const attack = strength(cells,point,side), defense = strength(cells,point,3-side);
    if (attack >= 1000000) return point;
    const center = 7 - Math.max(Math.abs(point % SIZE - 7), Math.abs(Math.floor(point / SIZE) - 7));
    const score = defense >= 1000000 ? 500000 + attack : attack + defense * (level === 'strong' ? 1.1 : .68) + center + Math.random() * (level === 'strong' ? 4 : 65);
    candidates.push({point,score});
  }
  candidates.sort((a,b) => b.score-a.score);
  return candidates[0]?.point;
}
export const DEFAULT_HOST_NAME = '糕手';
export function localGame(mode, level, black = 0) {
  return {mode,level,phase:'playing',black,round:1,seat:0,players:[
    {name:mode === 'bot' ? '你' : DEFAULT_HOST_NAME,wins:0,online:true},
    {name:mode === 'bot' ? '电脑' : '玛卡巴卡',wins:0,online:true}],
    moves:[],line:[],winner:null,reason:'',offer:null,again:[]};
}
export function localFinish(game, winner, reason) {
  game.phase='finished'; game.winner=winner; game.reason=reason;
  if (winner !== null) game.players[winner].wins++;
}
export const nextSeat = game => game.black ^ (game.moves.length % 2);
export function localMove(game, point) {
  if (game.phase!=='playing'||!Number.isInteger(point)||point<0||point>=LIMIT||game.moves.includes(point)) return false;
  const seat=nextSeat(game);
  game.moves.push(point);
  game.line=winningLine(game.moves);
  if (game.line.length) localFinish(game,seat,'five');
  else if (game.moves.length===LIMIT) localFinish(game,null,'full');
  return true;
}
