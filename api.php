<?php
declare(strict_types=1);
define('GOMOKU_API', true);
require __DIR__ . '/game.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
try {
    if ($_SERVER['REQUEST_METHOD']!=='POST') reject('请使用游戏页面',405);
    if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') reject('请求格式无效',415);
    if (($_SERVER['HTTP_SEC_FETCH_SITE']??'')==='cross-site') reject('请从棋室页面操作',403);
    $origin=$_SERVER['HTTP_ORIGIN']??'';
    if ($origin!=='' && !in_array($origin,['https://'.($_SERVER['HTTP_HOST']??''),'http://'.($_SERVER['HTTP_HOST']??'')],true)) reject('请求来源无效',403);
    $raw=file_get_contents('php://input',false,null,0,2049);
    if (strlen($raw)>2048) reject('请求过大',413);
    $b=json_decode($raw,true);
    if (!is_array($b) || !is_string($b['action']??null)) reject('请求无效');
    $token=$b['token']??null;
    if (!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)) reject('对局凭证无效',403);
    $identity=hash('sha256',$token);
    if ($b['action']==='list') {
        echo json_encode(['rooms'=>listRooms()],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($b['action']==='create') {
        quota('create',24); cleanup(); $state=null;
        for ($i=0;$i<16 && $state===null;$i++) {
            $code=(string)(100000+(hexdec(substr(hash('sha256','wzq-code:'.$i.':'.$token),0,9))%900000));
            $state=transactRoom($code,$identity,$b);
        }
        if (!$state) reject('创建失败，请再试一次',503);
    } else {
        $code=$b['code']??'';
        if (!is_string($code)||!preg_match('/^[1-9][0-9]{5}$/D',$code)) reject('请输入 6 位房间号');
        if ($b['action']==='join') quota('join',80);
        if ($b['action']==='watch') quota('watch',120);
        if ($b['action']==='react') quota('react',120);
        if ($b['action']==='chat') quota('chat',120);
        $state=transactRoom($code,$identity,$b);
    }
    echo json_encode(['state'=>$state],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
} catch(GameError $e) {
    http_response_code($e->getCode());
    echo json_encode(['error'=>$e->getMessage()],JSON_UNESCAPED_UNICODE);
} catch(Throwable $e) {
    http_response_code(500); echo '{"error":"棋室暂时繁忙，请稍后重试"}';
}
