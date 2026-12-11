<?php
declare(strict_types=1);
if (!defined('GOMOKU_API')) { http_response_code(404); exit; }

const BOARD = 15;
const TTL = 86400;
const ROOM_LIST_ACTIVE = 3600;
const WATCHER_TTL = 38;
const MAX_WATCHERS = 32;
const MAX_CHAT = 40;
const REACTIONS = ['👏 妙手', '🔥 精彩', '🍵 慢思', '👍 佩服', '⚡ 决胜', '😅 等等我'];
const SEAL = "<?php http_response_code(404); exit; __halt_compiler();";

final class GameError extends RuntimeException {}
function reject(string $reason, int $status = 400): never { throw new GameError($reason, $status); }

function storage(): string {
    $dir = __DIR__ . '/rooms';
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException('storage');
    return $dir;
}
function record(string $path): ?array {
    if (!is_file($path)) return null;
    $raw = file_get_contents($path);
    if ($raw === false || !str_starts_with($raw, SEAL)) throw new RuntimeException('read');
    return json_decode(substr($raw, strlen(SEAL)), true, 32, JSON_THROW_ON_ERROR);
}
function saveRecord(string $path, array $data): void {
    $content = SEAL . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    $tmp = dirname($path) . '/.save-' . bin2hex(random_bytes(8)) . '.php';
    try {
        if (file_put_contents($tmp, $content) !== strlen($content) || !rename($tmp, $path)) throw new RuntimeException('save');
    } finally { if (is_file($tmp)) @unlink($tmp); }
}
function locked(string $bucket, callable $fn): mixed {
    $path = storage() . '/.lock-' . $bucket . '.php';
    $fp = fopen($path, 'c+');
    if (!$fp || !flock($fp, LOCK_EX)) throw new RuntimeException('lock');
    try {
        if (fstat($fp)['size'] === 0) fwrite($fp, SEAL);
        return $fn();
    } finally { flock($fp, LOCK_UN); fclose($fp); }
}
function bucket(string $code): string { return substr(hash('sha256', $code), 0, 1); }
function quota(string $kind, int $limit): void {
    $key = hash('sha256', $kind . ':' . ($_SERVER['REMOTE_ADDR'] ?? 'local'));
    locked('rate', function () use ($kind, $key, $limit) {
        $path = storage() . '/.rate-' . $kind . '-' . substr($key, 0, 1) . '.php';
        $now = time();
        $rates = array_filter(record($path) ?? [], static fn($r) => $r[0] > $now - 600);
        [$start, $count] = $rates[$key] ?? [$now, 0];
        if ($count >= $limit) reject('操作较频繁，请稍后再试', 429);
        $rates[$key] = [$start, $count + 1];
        saveRecord($path, $rates);
    });
}
function cleanup(): void {
    $shard = dechex(random_int(0, 15));
    locked($shard, function () use ($shard) {
        $expired = time() - TTL;
        foreach (glob(storage() . '/r-' . $shard . '-*.php') ?: [] as $file) {
            if (filemtime($file) < $expired) @unlink($file);
        }
    });
}
function playerName(mixed $input, string $default): string {
    if (!is_string($input)) return $default;
    $input = trim(preg_replace('/[\p{C}\s]+/u', ' ', $input) ?? '');
    if (preg_match('/^.{1,12}$/us', $input)) return $input;
    if ($input === '') return $default;
    reject('昵称请控制在 12 个字以内');
}
function roomTitle(mixed $input): string {
    if (!is_string($input)) return '';
    $input = trim(preg_replace('/[\p{C}\s]+/u', ' ', $input) ?? '');
    if ($input === '') return '';
    if (preg_match('/^.{1,16}$/us', $input)) return $input;
    reject('房间名请控制在 16 个字以内');
}
function pruneWatchers(array &$r, int $now): array {
    $watchers = $r['watchers'] ?? [];
    if (!is_array($watchers)) $watchers = [];
    $active = [];
    foreach ($watchers as $id => $w) {
        if (is_array($w) && ($w['seen'] ?? 0) > $now - WATCHER_TTL) $active[$id] = $w;
    }
    $r['watchers'] = $active;
    return $active;
}
function newRoom(string $code, string $hash, array $body, int $now): array {
    $public = ($body['public'] ?? false) === true;
    return [
        'code' => $code, 'v' => 1, 'phase' => 'waiting', 'round' => 1, 'black' => 0,
        'moves' => [], 'line' => [], 'winner' => null, 'reason' => '',
        'offer' => null, 'again' => [], 'alive' => $now, 'receipts' => [null, null],
        'public' => $public, 'title' => roomTitle($body['title'] ?? ''),
        'watchers' => [], 'reactions' => [], 'reactionId' => 0, 'chat' => [], 'chatId' => 0,
        'players' => [['id' => $hash, 'name' => playerName($body['name'] ?? null, '糕手'), 'seen' => $now, 'wins' => 0], null],
    ];
}
function visibleVersion(array $r, int $seat): int {
    return $r['v'] + ($seat >= 0 ? ($r['controlV'][$seat] ?? 0) : 0);
}
function stateFor(array $r, int $seat, int $now): array {
    $r['v'] = visibleVersion($r, $seat);
    $activeWatchers = pruneWatchers($r, $now);
    $r['spectators'] = count($activeWatchers);
    $r['watcherNames'] = array_values(array_slice(array_map(static fn($w) => $w['name'] ?? '观战棋友', $activeWatchers), 0, 12));
    $r['public'] = $r['public'] ?? false;
    $r['title'] = $r['title'] ?? '';
    $r['reactions'] = array_values(array_slice($r['reactions'] ?? [], -12));
    $r['reactionId'] = $r['reactionId'] ?? 0;
    $r['chat'] = array_values(array_slice($r['chat'] ?? [], -MAX_CHAT));
    $r['chatId'] = $r['chatId'] ?? 0;
    unset($r['alive'], $r['receipts'], $r['aiMoves'], $r['controlV'], $r['watchers']);
    $own = $seat >= 0 ? ($r['control'][$seat] ?? null) : null;
    $r['control'] = [null, null];
    if ($seat >= 0) $r['control'][$seat] = $own;
    $events = [];
    foreach ($r['events'] ?? [] as $e) {
        if (in_array($e['text'], ['开启 AI 托管', '更新托管应答设置', '收回控制'], true)) continue;
        $e['text'] = str_replace('AI 自动', '', $e['text']);
        $events[] = $e;
    }
    $r['events'] = $events;
    foreach ($r['players'] as &$p) if ($p !== null) {
        unset($p['id']);
        $p['online'] = $now - $p['seen'] < 32;
        unset($p['seen']);
    }
    unset($p);
    $r['seat'] = $seat;
    $r['role'] = $seat >= 0 ? 'player' : 'spectator';
    return $r;
}
function listRooms(): array {
    $now = time();
    $rooms = [];
    foreach (glob(storage() . '/r-*-*.php') ?: [] as $file) {
        try {
            $r = record($file);
        } catch (Throwable) {
            continue;
        }
        if (!$r || ($r['phase'] ?? '') === 'closed') continue;
        if (($r['alive'] ?? 0) < $now - ROOM_LIST_ACTIVE) continue;
        if (($r['public'] ?? false) !== true) continue;
        $watchers = 0;
        foreach ($r['watchers'] ?? [] as $w) {
            if (is_array($w) && ($w['seen'] ?? 0) > $now - WATCHER_TTL) $watchers++;
        }
        $players = [];
        foreach ($r['players'] ?? [null, null] as $p) {
            $players[] = $p ? [
                'name' => $p['name'],
                'wins' => $p['wins'] ?? 0,
                'online' => ($now - ($p['seen'] ?? 0)) < 32,
            ] : null;
        }
        $rooms[] = [
            'code' => $r['code'],
            'title' => $r['title'] ?? '',
            'phase' => $r['phase'],
            'round' => $r['round'] ?? 1,
            'moves' => count($r['moves'] ?? []),
            'spectators' => $watchers,
            'players' => $players,
            'alive' => $r['alive'] ?? 0,
        ];
    }
    usort($rooms, static function (array $a, array $b): int {
        $rank = ['waiting' => 0, 'playing' => 1, 'finished' => 2];
        $ra = $rank[$a['phase']] ?? 3;
        $rb = $rank[$b['phase']] ?? 3;
        if ($ra !== $rb) return $ra <=> $rb;
        return ($b['alive'] ?? 0) <=> ($a['alive'] ?? 0);
    });
    $rooms = array_slice($rooms, 0, 24);
    foreach ($rooms as &$item) unset($item['alive']);
    unset($item);
    return $rooms;
}
function playLine(array $moves): array {
    $last = count($moves) - 1;
    $start = $moves[$last];
    $x = $start % BOARD;
    $y = intdiv($start, BOARD);
    $stones = [];
    for ($i = $last % 2; $i <= $last; $i += 2) $stones[$moves[$i]] = true;
    foreach ([[1,0],[0,1],[1,1],[1,-1]] as [$dx,$dy]) {
        $chain = [$start];
        foreach ([-1,1] as $sign) {
            for ($col=$x+$dx*$sign,$row=$y+$dy*$sign; $col>=0 && $col<BOARD && $row>=0 && $row<BOARD; $col+=$dx*$sign,$row+=$dy*$sign) {
                $point = $row*BOARD+$col;
                if (!isset($stones[$point])) break;
                if ($sign===1) $chain[]=$point; else array_unshift($chain,$point);
            }
        }
        if (count($chain)>=5) return $chain;
    }
    return [];
}
function finishRound(array &$r, ?int $winner, string $reason): void {
    $r['phase']='finished'; $r['winner']=$winner; $r['reason']=$reason; $r['offer']=null;
    if ($winner !== null) $r['players'][$winner]['wins']++;
}
function event(array &$r, int $seat, string $text): void {
    $r['eventId']=($r['eventId']??0)+1;
    $r['events'][]=['id'=>$r['eventId'],'seat'=>$seat,'text'=>$text];
    $r['events']=array_slice($r['events'],-32);
}
function pushReaction(array &$r, int $seat, string $name, string $text): void {
    if (!in_array($text, REACTIONS, true)) reject('不支持的互动表情');
    $r['reactionId'] = ($r['reactionId'] ?? 0) + 1;
    $r['reactions'][] = ['id' => $r['reactionId'], 'seat' => $seat, 'name' => $name, 'text' => $text];
    $r['reactions'] = array_slice($r['reactions'], -12);
}
function pushChat(array &$r, int $seat, string $name, mixed $input, int $now): void {
    if (!is_string($input)) reject('请输入聊天内容');
    $text = trim(preg_replace('/[\p{C}\s]+/u', ' ', $input) ?? '');
    if ($text === '' || !preg_match('/^.{1,60}$/us', $text)) reject('聊天内容请控制在 1~60 字');
    $r['chatId'] = ($r['chatId'] ?? 0) + 1;
    $r['chat'][] = ['id' => $r['chatId'], 'seat' => $seat, 'name' => $name, 'text' => $text, 'ts' => $now];
    $r['chat'] = array_slice($r['chat'], -MAX_CHAT);
}
function decideOffer(array &$r, int $seat, bool $accept): void {
    $offer=$r['offer'];
    $type=$offer['type']==='draw'?'求和':'悔棋';
    event($r,$seat,($accept?'同意':'拒绝').$type);
    if ($accept && $offer['type']==='undo') {
        array_splice($r['moves'], -$offer['count']);
    }
    if ($accept && $offer['type']==='draw') finishRound($r,null,'draw');
    $r['offer']=null;
}
function changeGame(array &$r, int $seat, array $body, int $now): void {
    $act=$body['action'];
    if ($act==='control') {
        if (!is_bool($body['enabled']??null)) reject('请选择托管状态');
        $policy=[];
        foreach (['undo','draw','again'] as $kind) {
            $value=$body['policy'][$kind]??'ask';
            $allowed=$kind==='again'?['ask','accept']:['ask','accept','decline'];
            if (!in_array($value,$allowed,true)) reject('应答设置无效');
            $policy[$kind]=$value;
        }
        $r['control']??=[null,null];
        $strength=$body['strength']??'strong';
        if (!in_array($strength,['strong','deep'],true)) reject('棋力设置无效');
        $r['control'][$seat]=['enabled'=>$body['enabled'],'policy'=>$policy,'strength'=>$strength];
        $offer=$r['offer'];
        if ($body['enabled'] && $offer && $offer['seat']!==$seat && $policy[$offer['type']]!=='ask')
            decideOffer($r,$seat,$policy[$offer['type']]==='accept');
        if ($body['enabled'] && $policy['again']==='accept' && $r['phase']==='finished' && in_array(1-$seat,$r['again'],true))
            changeGame($r,$seat,['action'=>'again'],$now);
        return;
    }
    if ($act==='leave') {
        event($r,$seat,'离开房间');
        if ($r['phase']==='playing') finishRound($r,1-$seat,'leave');
        $r['phase']='closed'; $r['offer']=null; return;
    }
    if ($act==='again') {
        if ($r['phase']!=='finished') reject('本局还未结束',409);
        if (!in_array($seat,$r['again'],true)) {
            event($r,$seat,$r['again']?'接受换色再战':'邀请换色再战');
            $r['again'][]=$seat;
        }
        $other=$r['control'][1-$seat]??null;
        if (count($r['again'])===1 && !empty($other['enabled']) && $other['policy']['again']==='accept') {
            event($r,1-$seat,'接受换色再战');
            $r['again'][]=1-$seat;
        }
        if (count($r['again'])===2) {
            $r['black']=1-$r['black']; $r['round']++; $r['phase']='playing';
            $r['winner']=null; $r['reason']=''; $r['line']=[]; $r['moves']=[]; $r['again']=[];
        }
        return;
    }
    if ($r['phase']!=='playing') reject('当前无法操作，请查看棋局状态',409);
    if ($act==='resign') { event($r,$seat,'认输'); finishRound($r,1-$seat,'resign'); return; }
    $turn = (count($r['moves'])%2) ^ $r['black'];
    if ($act==='reply') {
        $offer=$r['offer'];
        if (!$offer || $seat===$offer['seat'] || !is_bool($body['accept']??null)) reject('请求已变化',409);
        decideOffer($r,$seat,$body['accept']);
        return;
    }
    if ($r['offer']) reject('请先处理对局请求',409);
    if ($act==='undo' || $act==='draw') {
        $count = $turn===$seat ? 2 : 1;
        if ($act==='undo' && count($r['moves'])<$count) reject('还没有可撤回的棋子');
        event($r,$seat,$act==='undo'?'申请悔棋':'申请和棋');
        $r['offer']=['type'=>$act,'seat'=>$seat,'count'=>$act==='undo'?$count:0,'until'=>$now+60];
        $other=$r['control'][1-$seat]??null;
        if (!empty($other['enabled']) && $other['policy'][$act]!=='ask')
            decideOffer($r,1-$seat,$other['policy'][$act]==='accept');
        return;
    }
    if ($act!=='move') reject('未知操作');
    if ($turn!==$seat) reject('请等待对手落子',409);
    $point=$body['point']??null;
    if (!is_int($point)||$point<0||$point>=BOARD*BOARD||in_array($point,$r['moves'],true)) reject('请选择空的交叉点',409);
    $ai=$body['byAI']??false;
    if (!is_bool($ai) || $ai!==($r['control'][$seat]['enabled']??false)) reject('控制权已变化，请刷新棋局',409);
    $r['moves'][]=$point;
    $r['line']=playLine($r['moves']);
    if ($r['line']) finishRound($r,$seat,'five');
    elseif (count($r['moves'])===BOARD*BOARD) finishRound($r,null,'full');
}
function transactRoom(string $code, string $identity, array $body): ?array {
    $act=$body['action']; $shard=bucket($code);
    return locked($shard,function() use($code,$shard,$identity,$body,$act) {
        $now=time(); $file=storage().'/r-'.$shard.'-'.$code.'.php';
        $original=record($file);
        $r=$original && $original['alive'] > $now-TTL ? $original : null;
        $seat=null;
        if ($r) foreach ($r['players'] as $i=>$p) if ($p && hash_equals($p['id'],$identity)) $seat=$i;
        if ($act==='create') {
            if (!$r) { $r=newRoom($code,$identity,$body,$now); $seat=0; }
            elseif ($seat!==0) return null;
        } elseif (!$r) reject('房间不存在或已过期，请检查房间号',404);

        // 观战、互动与聊天处理
        if ($seat===null && in_array($act,['watch','state','react','chat'],true)) {
            $activeWatchers = pruneWatchers($r, $now);
            $isWatching = isset($activeWatchers[$identity]);
            if ($act==='watch' || $isWatching) {
                if (!$isWatching && count($activeWatchers) >= MAX_WATCHERS) reject('该房间观战人数已满',409);
                $wName = $activeWatchers[$identity]['name'] ?? playerName($body['name'] ?? null, '观战棋友');
                if ($act==='watch' && is_string($body['name'] ?? null) && trim($body['name']) !== '') {
                    $wName = playerName($body['name'], $wName);
                }
                if (!$isWatching || $now - ($activeWatchers[$identity]['seen'] ?? 0) >= 8) {
                    $r['watchers'][$identity] = ['name' => $wName, 'seen' => $now];
                }
                if ($act==='react') {
                    pushReaction($r, -1, $wName, (string)($body['text'] ?? ''));
                }
                if ($act==='chat') {
                    pushChat($r, -1, $wName, $body['text'] ?? '', $now);
                }
                if ($r !== $original) saveRecord($file, $r);
                return stateFor($r, -1, $now);
            }
        }

        if ($act==='join' && $seat===null) {
            if ($r['phase']!=='waiting') reject('房间已满或已关闭，可切换为观战模式',409);
            $seat=1;
            $r['players'][1]=['id'=>$identity,'name'=>playerName($body['name']??null,'玛卡巴卡'),'seen'=>$now,'wins'=>0];
            if (isset($r['watchers'][$identity])) unset($r['watchers'][$identity]);
            $r['phase']='playing'; $r['v']++;
        }
        if ($seat===null) reject('请从邀请入口加入或观战房间',403);
        if ($now-$r['players'][$seat]['seen']>=8) $r['players'][$seat]['seen']=$now;
        $r['alive']=max(array_column(array_filter($r['players']),'seen'));
        if ($r['offer'] && $r['offer']['until']<=$now) {
            event($r,$r['offer']['seat'],'请求已超时'); $r['offer']=null; $r['v']++;
        }
        if ($act==='react') {
            pushReaction($r, $seat, $r['players'][$seat]['name'], (string)($body['text'] ?? ''));
            if ($r!==$original) saveRecord($file,$r);
            return stateFor($r,$seat,$now);
        }
        if ($act==='chat') {
            pushChat($r, $seat, $r['players'][$seat]['name'], $body['text'] ?? '', $now);
            if ($r!==$original) saveRecord($file,$r);
            return stateFor($r,$seat,$now);
        }
        if (!in_array($act,['state','create','join','watch'],true)) {
            $req=$body['req']??'';
            if (!is_string($req)||!preg_match('/^[a-f0-9]{32}$/D',$req)) reject('请求编号无效');
            if ($r['receipts'][$seat]!==$req) {
                if (($body['v']??null)!==visibleVersion($r,$seat)) reject('棋盘已更新，请确认后再操作',409);
                if ($r['phase']==='closed') reject('房间已关闭',409);
                $beforeEvent=$r['eventId']??0;
                changeGame($r,$seat,$body,$now);
                $r['receipts'][$seat]=$req;
                if ($act==='control' && ($r['eventId']??0)===$beforeEvent)
                    $r['controlV'][$seat]=($r['controlV'][$seat]??0)+1;
                else $r['v']++;
            }
        }
        if ($r!==$original) saveRecord($file,$r);
        return stateFor($r,$seat,$now);
    });
}
