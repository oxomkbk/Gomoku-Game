<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const PARTY_SEAL = "<?php http_response_code(404); exit; __halt_compiler();";
const PARTY_TTL = 21600;
const PARTY_GAMES = [
    'undercover', 'liar-dice', 'bomb-pass', 'codenames', 'draw-guess',
    'othello', 'inf-ttt', 'dice-roller', 'truth-dare', 'spin-wheel', 'stack-tower',
];
const PARTY_REACTIONS = ['👏 精彩', '😂 哈哈', '🔥 上头', '😱 离谱', '👍 厉害', '⚡ 搞快点'];

final class PartyError extends RuntimeException {}
function pReject(string $msg, int $code = 400): never { throw new PartyError($msg, $code); }

function pStorage(): string {
    $dir = __DIR__ . '/rooms/party';
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('storage');
    return $dir;
}
function pRead(string $path): ?array {
    if (!is_file($path)) return null;
    $raw = file_get_contents($path);
    if ($raw === false || !str_starts_with($raw, PARTY_SEAL)) return null;
    return json_decode(substr($raw, strlen(PARTY_SEAL)), true, 32, JSON_THROW_ON_ERROR);
}
function pSave(string $path, array $data): void {
    $content = PARTY_SEAL . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    $tmp = dirname($path) . '/.tmp-' . bin2hex(random_bytes(8)) . '.php';
    try {
        if (file_put_contents($tmp, $content) !== strlen($content) || !rename($tmp, $path)) throw new RuntimeException('save');
    } finally { if (is_file($tmp)) @unlink($tmp); }
}
function pLocked(string $key, callable $fn): mixed {
    $path = pStorage() . '/.lock-' . substr(hash('sha256', $key), 0, 2) . '.php';
    $fp = fopen($path, 'c+');
    if (!$fp || !flock($fp, LOCK_EX)) throw new RuntimeException('lock');
    try {
        if (fstat($fp)['size'] === 0) fwrite($fp, PARTY_SEAL);
        return $fn();
    } finally { flock($fp, LOCK_UN); fclose($fp); }
}
function pQuota(string $kind, int $limit): void {
    $key = hash('sha256', 'party:' . $kind . ':' . ($_SERVER['REMOTE_ADDR'] ?? 'local'));
    pLocked('rate-' . $kind, function () use ($kind, $key, $limit) {
        $path = pStorage() . '/.rate-' . $kind . '-' . substr($key, 0, 1) . '.php';
        $now = time();
        $rates = array_filter(pRead($path) ?? [], static fn($r) => is_array($r) && ($r[0] ?? 0) > $now - 600);
        [$start, $count] = $rates[$key] ?? [$now, 0];
        if ($count >= $limit) pReject('操作较频繁，请稍后再试', 429);
        $rates[$key] = [$start, $count + 1];
        pSave($path, $rates);
    });
}
function pCleanup(): void {
    $expired = time() - PARTY_TTL;
    $files = glob(pStorage() . '/p-*.php') ?: [];
    $checked = 0;
    foreach ($files as $file) {
        if ($checked++ >= 64) break;
        if (@filemtime($file) < $expired) @unlink($file);
    }
}
function pName(mixed $v, string $def = '棋友'): string {
    if (!is_string($v)) return $def;
    $s = trim(preg_replace('/[\p{C}\s]+/u', ' ', $v) ?? '');
    if ($s === '') return $def;
    if (preg_match('/^.{1,12}$/us', $s)) return $s;
    pReject('昵称请控制在 12 字以内');
}

function pPublicState(array $r, string $id, int $now): array {
    $players = [];
    $isHost = ($r['host'] ?? '') === $id;
    $me = null;
    foreach ($r['players'] as $pid => $p) {
        $online = ($now - ($p['seen'] ?? 0)) < 40;
        $item = [
            'id' => substr($pid, 0, 8),
            'name' => $p['name'],
            'role' => $p['role'] ?? 'player',
            'score' => $p['score'] ?? 0,
            'online' => $online,
            'isHost' => $pid === $r['host'],
        ];
        if ($pid === $id) { $item['isMe'] = true; $me = $item; }
        $players[] = $item;
    }
    $payload = $r['payload'] ?? [];
    if (!$isHost && $r['game'] === 'liar-dice') unset($payload['allDice']);
    if (!$isHost && $r['game'] === 'undercover' && isset($payload['spyId'])
        && !in_array($payload['spyId'], (array)($payload['eliminated'] ?? []), true)) {
        unset($payload['spyId']);
    }
    return [
        'code' => $r['code'],
        'game' => $r['game'],
        'v' => $r['v'],
        'phase' => $r['phase'],
        'isHost' => $isHost,
        'me' => $me,
        'players' => $players,
        'payload' => $payload,
        'secret' => $r['secrets'][$id] ?? null,
        'chat' => array_slice($r['chat'] ?? [], -30),
        'reactions' => array_slice($r['reactions'] ?? [], -10),
        'reactionId' => $r['reactionId'] ?? 0,
    ];
}

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') pReject('请使用游戏页面', 405);
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') pReject('请求格式无效', 415);
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') pReject('非法来源', 403);
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $host = $_SERVER['HTTP_HOST'] ?? '';
    if ($origin !== '' && $host !== '' && !in_array($origin, ['https://' . $host, 'http://' . $host], true)) {
        pReject('请求来源无效', 403);
    }

    $raw = file_get_contents('php://input', false, null, 0, 16385);
    if ($raw === false || strlen($raw) > 16384) pReject('数据过大', 413);
    $b = json_decode($raw, true);
    if (!is_array($b) || !is_string($b['action'] ?? null)) pReject('请求无效');
    $token = $b['token'] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) pReject('凭证无效', 403);
    $id = hash('sha256', $token);
    $act = $b['action'];
    $now = time();

    if ($act === 'list') {
        $gameFilter = is_string($b['game'] ?? null) ? $b['game'] : '';
        $out = [];
        foreach (glob(pStorage() . '/p-*.php') ?: [] as $file) {
            try { $r = pRead($file); } catch (Throwable) { continue; }
            if (!$r || ($r['alive'] ?? 0) < $now - 1800) continue;
            if (($r['public'] ?? true) === false) continue;
            if ($gameFilter !== '' && ($r['game'] ?? '') !== $gameFilter) continue;
            $playerCnt = 0; $watchCnt = 0;
            foreach ($r['players'] ?? [] as $p) {
                if (($p['role'] ?? 'player') === 'spectator') $watchCnt++; else $playerCnt++;
            }
            $out[] = [
                'code' => $r['code'],
                'game' => $r['game'],
                'phase' => $r['phase'],
                'count' => $playerCnt,
                'watchers' => $watchCnt,
                'hostName' => $r['players'][$r['host']]['name'] ?? '房主',
                'alive' => $r['alive'] ?? 0,
            ];
        }
        usort($out, static fn($a, $b) => ($b['alive'] <=> $a['alive']));
        $out = array_slice($out, 0, 24);
        foreach ($out as &$item) unset($item['alive']);
        unset($item);
        echo json_encode(['rooms' => $out], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($act === 'create') {
        pQuota('create', 30);
        pCleanup();
        $game = $b['game'] ?? '';
        if (!in_array($game, PARTY_GAMES, true)) pReject('不支持的游戏类型');
        $public = !isset($b['public']) || $b['public'] !== false;
        $state = null;
        for ($i = 0; $i < 16 && $state === null; $i++) {
            $code = (string)random_int(100000, 999999);
            $state = pLocked($code, function () use ($code, $game, $public, $id, $b, $now) {
                $file = pStorage() . '/p-' . $code . '.php';
                $existing = pRead($file);
                if ($existing && ($existing['alive'] ?? 0) > $now - PARTY_TTL) return null;
                $r = [
                    'code' => $code, 'game' => $game, 'v' => 1, 'phase' => 'lobby',
                    'public' => $public, 'host' => $id, 'alive' => $now,
                    'players' => [$id => ['name' => pName($b['name'] ?? null, '房主'), 'role' => 'player', 'score' => 0, 'seen' => $now]],
                    'payload' => is_array($b['payload'] ?? null) ? $b['payload'] : [],
                    'secrets' => [], 'chat' => [], 'reactions' => [], 'reactionId' => 0,
                ];
                pSave($file, $r);
                return pPublicState($r, $id, $now);
            });
        }
        if (!$state) pReject('创建失败，请稍后重试', 503);
        echo json_encode(['state' => $state], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $code = $b['code'] ?? '';
    if (!is_string($code) || !preg_match('/^[1-9][0-9]{5}$/D', $code)) pReject('请输入 6 位房间号');
    if (in_array($act, ['join', 'watch'], true)) pQuota('join', 120);
    if (in_array($act, ['chat', 'react'], true)) pQuota('chat', 120);

    $state = pLocked($code, function () use ($code, $act, $id, $b, $now) {
        $file = pStorage() . '/p-' . $code . '.php';
        $r = pRead($file);
        if (!$r || ($r['alive'] ?? 0) < $now - PARTY_TTL) pReject('房间不存在或已过期', 404);
        $dirty = false;

        if ($act === 'join' || $act === 'watch') {
            $role = $act === 'watch' ? 'spectator' : 'player';
            if (!isset($r['players'][$id])) {
                if (count($r['players']) >= 16) pReject('房间人数已满', 409);
                $r['players'][$id] = [
                    'name' => pName($b['name'] ?? null, $role === 'spectator' ? '观众' : '玩家'),
                    'role' => $role, 'score' => 0, 'seen' => $now,
                ];
                $r['v']++;
                $dirty = true;
            } elseif ($now - ($r['players'][$id]['seen'] ?? 0) >= 8) {
                $r['players'][$id]['seen'] = $now;
                $dirty = true;
            }
        } elseif (!isset($r['players'][$id])) {
            pReject('请先加入房间', 403);
        } elseif ($now - ($r['players'][$id]['seen'] ?? 0) >= 8) {
            $r['players'][$id]['seen'] = $now;
            $dirty = true;
        }

        if ($act === 'leave') {
            unset($r['players'][$id], $r['secrets'][$id]);
            if (empty($r['players'])) {
                @unlink($file);
                return ['left' => true];
            }
            if (($r['host'] ?? '') === $id) {
                $nextHost = null;
                foreach ($r['players'] as $pid => $p) {
                    if (($p['role'] ?? 'player') === 'player') { $nextHost = $pid; break; }
                }
                $r['host'] = $nextHost ?? array_key_first($r['players']);
            }
            $r['v']++;
            $r['alive'] = $now;
            pSave($file, $r);
            return ['left' => true];
        }

        if ($act === 'update') {
            if (($r['players'][$id]['role'] ?? 'player') === 'spectator') {
                pReject('观战模式仅支持观看与聊天', 403);
            }
            if ($r['host'] !== $id && $r['game'] === 'undercover') pReject('请由房主主持本局', 403);
            if ($r['host'] !== $id && $r['game'] === 'liar-dice') {
                $bid = $b['payload']['bid'] ?? null;
                if (!is_string($bid) || !preg_match('/^.{1,60}$/us', $bid)) pReject('请输入喊点内容');
                $b = ['payload' => array_replace($r['payload'] ?? [], ['bid' => $bid])];
            }
            if (is_string($b['phase'] ?? null) && strlen($b['phase']) <= 32) $r['phase'] = $b['phase'];
            if (is_array($b['payload'] ?? null)) $r['payload'] = $b['payload'];
            if (is_array($b['scoreEntry'] ?? null)) {
                $short = substr($id, 0, 8);
                if (!is_array($r['payload'] ?? null)) $r['payload'] = [];
                if (!is_array($r['payload']['scores'] ?? null)) $r['payload']['scores'] = [];
                $r['payload']['scores'][$short] = $b['scoreEntry'];
            }
            if (is_array($b['secrets'] ?? null) && $r['host'] === $id) {
                foreach ($r['players'] as $pid => $_) {
                    $short = substr($pid, 0, 8);
                    if (array_key_exists($short, $b['secrets'])) $r['secrets'][$pid] = $b['secrets'][$short];
                }
            }
            $r['v']++;
            $dirty = true;
        } elseif ($act === 'chat') {
            $txt = trim(preg_replace('/[\p{C}\s]+/u', ' ', (string)($b['text'] ?? '')) ?? '');
            if ($txt === '' || !preg_match('/^.{1,60}$/us', $txt)) pReject('聊天内容请控制在 1~60 字');
            $r['chat'][] = ['id' => count($r['chat']) + 1, 'name' => $r['players'][$id]['name'], 'text' => $txt, 'ts' => $now];
            $r['chat'] = array_slice($r['chat'], -30);
            $r['v']++;
            $dirty = true;
        } elseif ($act === 'react') {
            $txt = (string)($b['text'] ?? '');
            if (!in_array($txt, PARTY_REACTIONS, true)) pReject('不支持的互动表情');
            $r['reactionId'] = ($r['reactionId'] ?? 0) + 1;
            $r['reactions'][] = ['id' => $r['reactionId'], 'name' => $r['players'][$id]['name'], 'text' => $txt];
            $r['reactions'] = array_slice($r['reactions'], -10);
            $r['v']++;
            $dirty = true;
        }

        if ($dirty) {
            $r['alive'] = $now;
            pSave($file, $r);
        }
        return pPublicState($r, $id, $now);
    });
    echo json_encode(['state' => $state], JSON_UNESCAPED_UNICODE);
} catch (PartyError $e) {
    http_response_code($e->getCode());
    echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
} catch (Throwable) {
    http_response_code(500);
    echo '{"error":"聚会房间暂时繁忙"}';
}
