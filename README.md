<div align="center">

# 泥嚎糕手五子棋 · Gomoku-Game

**GOMOKU SALON · 多人联机与观战**

15×15 自由五子棋，6 位房号跨网联机、多房间大厅、实时观战与喝彩、Rapfi WASM 大师 AI、同屏双人，以及 19 款聚会互动玩法。PHP + 原生 JavaScript，无需构建、无需数据库。

![PHP](https://img.shields.io/badge/PHP-8.1%2B-777BB4)
![JavaScript](https://img.shields.io/badge/Vanilla%20JS-ES%20Modules-F7DF1E)
![Rapfi](https://img.shields.io/badge/AI-Rapfi%20WASM-654FF0)
![No Build](https://img.shields.io/badge/build-none-brightgreen)
![MIT](https://img.shields.io/badge/license-MIT-green)

[中文](#中文) · [English](#english)

<sub>by <a href="https://github.com/oxomkbk">@oxomkbk</a> · <a href="https://github.com/oxomkbk/Gomoku-Game">GitHub Repository</a></sub>

</div>

<p align="center">
  <a href="screenshot/01-gomoku-salon.jpg"><img src="screenshot/01-gomoku-salon.jpg" alt="泥嚎糕手五子棋 · 棋馆大厅" width="100%"></a>
</p>

<p align="center"><sub><b>棋馆大厅</b> — 联机棋室、Rapfi 大师 AI、同屏双人与棋盘材质<br>Gomoku Salon — online rooms, Rapfi AI, local two-player mode and board themes</sub></p>

---

# 中文

> 一间可以邀请朋友进来的在线五子棋馆。
> 开公开房或私密好友房，发 6 位房号或邀请链接；下棋、观战、聊天、喝彩，或者干脆去隔壁游戏馆玩一局派对游戏。

## ✨ 功能

- **15×15 自由五子棋** — 无禁手，横 / 竖 / 斜连成五子即胜；棋盘填满判和。支持坐标显示、落子音效、复盘历史与快捷指令（如 `落子 H8`、`悔棋`、`求和`）。
- **在线多房间联机** — 创建公开 / 私密棋室，6 位房号加入；大厅按「等待入座 / 激战观战」筛选，支持快速加入与直接观战。
- **实时观战与互动** — 观战者可以看棋、聊天、发送喝彩表情；棋手与观众共享同一间房的实时状态。
- **Rapfi WASM 大师 AI** — 内置 Rapfi 棋力引擎（WebAssembly Worker），提供「轻松切磋 / 大师快棋 / 大师深算」三档；另有本地战术判断与引擎不可用时的回退棋力。
- **同屏双人** — 同一台设备面对面轮流落子，适合线下聚会。
- **棋馆成长** — 记录总对局、胜率、最高连胜与「胜大师」次数，并有棋馆新客 → 纵横五子 → 国手名家 → 一代宗师等段位。
- **对局细节** — 悔棋 / 求和需对手同意，支持认输、换色再战、断线后用原浏览器续局；可开启「先预览再确认」防误触。
- **19 款互动玩法** — 谁是卧底、吹牛骰子、你画我猜、词海特工、真心话大冒险、幸运大转盘、定时炸弹、黑白棋、无限三子棋、双人 10 秒大乱斗、霓虹冰球、合成大球、叠高楼、成语密码等，分线上联机 / 线下聚会 / 棋类策略 / 社交推理 / 动作解压。
- **三种棋盘材质** — 典藏榧木、墨玉鎏金、青花瓷韵；支持全屏与移动端布局。
- **无构建、无数据库** — 纯 PHP + 原生 ES Modules + CSS，房间数据以 JSON 文件存放在 `rooms/`，不需要 npm、打包器或数据库迁移。

## 📸 截图

<p align="center"><sub>实机截图，包含界面（约 2270×1210）。<br>Captured from the running app, including the UI.</sub></p>

<table>
  <tr>
    <td width="50%">
      <a href="screenshot/02-party-hub.jpg"><img src="screenshot/02-party-hub.jpg" alt="互动游戏馆" width="100%"></a>
      <br><sub><b>互动游戏馆</b> — 19 款线上 / 线下玩法<br>Party Hub — 19 online and offline mini-games</sub></td>
    <td width="50%">
      <a href="screenshot/03-online-room.jpg"><img src="screenshot/03-online-room.jpg" alt="在线棋室" width="100%"></a>
      <br><sub><b>在线棋室</b> — 15 路棋盘、观战、聊天与快捷指令<br>Online Room — 15×15 board, spectators, chat and commands</sub></td>
  </tr>
</table>

<p align="center">
  <a href="screenshot/04-party-duel.jpg"><img src="screenshot/04-party-duel.jpg" alt="双人 10 秒大乱斗" width="80%"></a>
</p>

<p align="center"><sub><b>双人 10 秒大乱斗</b> — 面对面上下分屏，极速拔河 / 抢点 / 盲猜<br>Party Duel — split-screen tug-of-war, reaction and timing games</sub></p>

## 🚀 快速开始

环境：**PHP 8.1+**（需要 `json` 扩展；无需 Node.js / npm / 数据库）。

```bash
git clone https://github.com/oxomkbk/Gomoku-Game.git
cd Gomoku-Game
php -S 127.0.0.1:8080
```

打开 <http://127.0.0.1:8080/>。

- 局域网联机：在项目根目录执行 `php -S 0.0.0.0:8080`，让朋友访问 `http://<你的局域网 IP>:8080/`，并放行 8080 端口。
- 生产环境：使用 Apache / Nginx + PHP-FPM，把站点根目录指向本项目；确保 PHP 对 `rooms/` 有写权限（建议仅服务账号可读写）。
- Apache 会读取 `rooms/.htaccess` 禁止直接访问房间数据；Nginx 请添加等价规则，例如 `location ^~ /rooms/ { deny all; }`。
- 建议为 `.wasm` 配置 `application/wasm` MIME；Rapfi 引擎加载失败时会自动回退到内置棋力。
- 生产环境建议启用 HTTPS；本项目不使用 Cookie 登录，对局凭证仅保存在当前浏览器的 `localStorage`。

## 🎮 使用

| 场景 | 操作 |
| :--- | :--- |
| 开始一局 | 大厅选择 AI 难度、同屏双人，或创建 / 加入在线棋室 |
| 在线房间 | 分享 6 位房号或邀请链接；等待席位或直接观战 |
| 落子 | 点击 / 触摸交叉点；开启防误触后先点选，再按「确认落子」 |
| 棋盘键盘 | 方向键移动焦点，回车落子（无障碍棋盘支持） |
| 对局操作 | 悔棋、求和、认输、换色再战；在线悔棋 / 求和需对手同意 |
| 观战 / 社交 | 切换「历史 / 聊天 / 指令」页签；发送聊天、喝彩或快捷指令 |
| 设置 | 切换棋盘材质、音效、坐标、防误触、全屏 |
| 游戏馆 | 顶部「🎮 游戏馆」进入 19 款互动玩法，支持搜索、分类与随机开局 |

## 🧱 技术栈

| 层 | 实现 |
| :--- | :--- |
| 前端 | 原生 HTML + CSS + ES Modules（无框架、无打包） |
| 棋规 | `engine.js`：15×15 棋盘、胜负判定、坐标、本地走子评估 |
| AI | Rapfi WebAssembly Worker（`ai/`）+ 本地战术 / 回退棋力 |
| 联机 | `api.php` + `game.php`：JSON POST、同源校验、6 位房号、轮询同步、观战、聊天、喝彩 |
| 派对游戏 | `party.php` + `games/*.js`：19 款线上 / 线下互动玩法 |
| 存储 | `rooms/` 下的 PHP 封印 JSON 文件（`__halt_compiler`），无数据库 |
| 运行环境 | PHP 8.1+；Apache / Nginx + PHP-FPM；纯静态前端资源 |

## 📁 项目结构

| 文件 | 职责 |
| :--- | :--- |
| `index.html` | 单页应用：棋馆大厅、在线棋室、互动游戏馆、弹窗与页脚 |
| `app.js` | 客户端主逻辑：大厅、匹配、棋局、轮询、聊天、指令、复盘、设置 |
| `engine.js` | 15×15 规则、胜负 / 和棋、坐标、本地 AI 评估 |
| `chess-ai.js` | Rapfi Worker 调度、战术必杀、超时与回退 |
| `style.css` | 全套 UI、棋盘材质、动画与响应式布局 |
| `api.php` | 棋室 JSON API 入口：来源校验、速率限制、创建 / 加入 / 观战 |
| `game.php` | 棋室状态机：落子、悔棋、求和、聊天、喝彩、房间列表、文件锁 |
| `party.php` | 派对游戏 API：房间、发牌、投票、同步状态 |
| `games/hub.js` | 游戏馆目录、分类、搜索、最近常玩与挂载 |
| `games/*.js` | 棋类、派对、动作、工具四组共 19 款玩法 |
| `rooms/` | 运行时房间 / 派对数据（**不提交**；`.htaccess` 禁止直接访问） |
| `ai/` | Rapfi WASM 引擎、数据包与 MIT 许可 |
| `assets/` | 海报、图标等静态素材 |
| `screenshot/` | README 展示截图 |

## 🔐 安全与发布检查

- **不提交运行时数据**：`.gitignore` 已排除 `rooms/` 下生成的对局、聊天、派对与频率限制文件，只保留 `rooms/index.php` 和 `rooms/.htaccess`。
- **不提交密钥**：`.gitignore` 同时排除 `.env`、`*.key`、`*.pem`、`*.p12`、`*.log`、`*.bak`、`*.sql`；发布前请再检查是否有本地配置、备份或日志。
- **房间数据保护**：房间文件以 `<?php ... __halt_compiler();` 封印，直接访问会执行 404；Apache 另由 `.htaccess` 拒绝整个目录，Nginx 请使用等价的 `deny all`。
- **凭证设计**：每位玩家持有 64 位十六进制对局 token，服务端只保存其 SHA-256 身份哈希；不使用 Cookie 会话，也没有数据库密码。
- **接口防护**：同源校验、`Sec-Fetch-Site` 检查、请求体大小限制、创建 / 加入 / 观战 / 聊天等操作的速率限制。
- **部署建议**：生产环境启用 HTTPS；只给 PHP 进程写 `rooms/` 的权限；不要把项目目录、日志或源码备份暴露为静态下载。

## 🔗 链接与致谢

- 作者 GitHub：[oxomkbk](https://github.com/oxomkbk)
- 工作室官网：[hillm.ai](https://hillm.ai)
- Ai 资源网：[human.rlybtd.com](https://human.rlybtd.com/)

AI 引擎：[Rapfi](https://github.com/dotb1ue/Rapfi-gomocup)，浏览器构建来自 [Gomoku Calculator](https://github.com/gomocalc/gomocalc.github.io)，遵循 MIT 许可；详见 [`ai/LICENSE-Rapfi.txt`](ai/LICENSE-Rapfi.txt)。

## 📄 许可证

本项目代码以 **MIT License** 开源，详见 [LICENSE](LICENSE)。

---

# English

**Gomoku Salon · Gomoku-Game**

A 15×15 free-style Gomoku salon with online rooms, live spectating and reactions, a Rapfi WebAssembly AI, local two-player mode, and 19 party mini-games. Built with plain PHP and vanilla JavaScript — no build step, no database.

## Features

- **15×15 free Gomoku** — no forbidden moves; five in a row wins, a full board draws. Coordinates, sounds, move history and quick commands such as `H8`, `undo` or `draw`.
- **Online rooms** — public or private rooms with 6-digit codes; a lobby with waiting / playing filters, quick join and direct spectating.
- **Spectators and social** — watch live games, chat with players and send reactions from the same room state.
- **Rapfi WASM AI** — a WebAssembly Rapfi worker with three strengths (casual, master rapid, master deep), plus tactical checks and a local fallback.
- **Local two-player** — pass-and-play on one device.
- **Salon progression** — games played, win rate, best streak and wins against the master, with salon ranks from newcomer to grandmaster.
- **Match details** — undo and draw offers require the opponent's approval; resign, colour swap, reconnect and an optional “preview then confirm” mode.
- **19 mini-games** — Undercover, Liar's Dice, Draw & Guess, Codenames, Truth or Dare, Spin Wheel, Bomb Pass, Othello, Infinite Tic-Tac-Toe, 10-Second Duel, Neon Air Hockey, Merge Balls, Stack Tower and more.
- **Three board themes** — classic wood, dark jade and blue porcelain; fullscreen and responsive layouts.
- **No build, no database** — PHP file-based room storage, vanilla ES modules and CSS; no npm, bundler or migrations.

## Quick Start

Requires **PHP 8.1+** with the `json` extension. No Node.js, npm or database.

```bash
git clone https://github.com/oxomkbk/Gomoku-Game.git
cd Gomoku-Game
php -S 127.0.0.1:8080
```

Open <http://127.0.0.1:8080/>.

For LAN play, run `php -S 0.0.0.0:8080` and let friends open `http://<your-LAN-IP>:8080/`. For production, use Apache or Nginx with PHP-FPM, make `rooms/` writable by PHP only, deny direct access to `rooms/` (the bundled `.htaccess` does this on Apache), serve `.wasm` as `application/wasm`, and enable HTTPS.

## Security and Publishing Checklist

- Runtime room, chat, party and rate-limit data under `rooms/` is excluded by `.gitignore`; only `rooms/index.php` and `rooms/.htaccess` are tracked.
- `.env`, private keys, certificates, logs, backups and SQL dumps are excluded as well.
- Room records are sealed PHP files and return 404 when opened directly; Apache also denies the whole directory via `.htaccess`, and Nginx should use an equivalent `deny all`.
- Players hold a 64-hex room token; the server stores only its SHA-256 identity hash. There are no cookies, database passwords or cloud credentials in the project.
- The API enforces same-origin checks, `Sec-Fetch-Site`, request-size limits and per-action rate limits.
- Enable HTTPS in production and grant write access to `rooms/` only to the PHP process.

## Tech Stack

PHP 8.1+ · vanilla HTML / CSS / ES modules · WebAssembly (Rapfi) · JSON POST APIs · file-based PHP storage · no framework, no bundler, no database.

## Screenshots

[Gomoku Salon](screenshot/01-gomoku-salon.jpg) · [Party Hub](screenshot/02-party-hub.jpg) · [Online Room](screenshot/03-online-room.jpg) · [Party Duel](screenshot/04-party-duel.jpg)

## Links & Credits

- Author: [oxomkbk](https://github.com/oxomkbk)
- Studio: [hillm.ai](https://hillm.ai)
- Ai 资源网: [human.rlybtd.com](https://human.rlybtd.com/)
- AI engine: [Rapfi](https://github.com/dotb1ue/Rapfi-gomocup) (MIT), browser build from [Gomoku Calculator](https://github.com/gomocalc/gomocalc.github.io); see [`ai/LICENSE-Rapfi.txt`](ai/LICENSE-Rapfi.txt).

## License

Code is released under the **MIT License**; see [LICENSE](LICENSE).
