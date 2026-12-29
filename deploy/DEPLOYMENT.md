# 部署记录（本机 + Cloudflare 隧道）

目标 URL：<https://sgs.liulesi.cc/> · 备用短链：<https://sg.liulesi.cc/>（同一隧道/服务）

方案按用户 2026-12-29 的选择：现有 Cloudflare 命名隧道 `dsh` 接本机 `127.0.0.1:8794` 的 Node + SQLite 服务。

## 已做

1. `~/.cloudflared/config.yml` 的 ingress 中、`http_status:404` 前加入 `sgs.liulesi.cc` 与备用短链 `sg.liulesi.cc`；下面是主域名片段：

   ```yaml
   - hostname: sgs.liulesi.cc
     service: http://127.0.0.1:8794
   ```

   改动前备份为 `config.yml.bak-sgs-20261229-*`。
2. `cloudflared tunnel route dns dsh sgs.liulesi.cc` 建立 CNAME（或等效的 DNS API 写入）。
3. `launchctl kickstart -k gui/501/com.liulesi.dsh-tunnel` 重载现有隧道。会同时重新加载原来两个 DSH ingress。
4. 服务器用 LaunchAgent `com.odys.sangoku-sim` 常驻；plist 在仓库的 `deploy/com.odys.sangoku-sim.plist`，工作目录 `/Users/odys/4-farm/sangoku-sim`；日志 `data/server.log` / `data/server.err.log`。

   **已知限制**：`~/Library/LaunchAgents` 目前是 root 所有、不可写，`cp` 到那里会 Permission denied；所以这次是用 `launchctl bootstrap gui/501 <仓库内 plist>` 加载的。它在当前登录会话会一直 KeepAlive，但**重启/重新登录后可能不会自动加载**。恢复命令：

   ```bash
   /Users/odys/4-farm/sangoku-sim/deploy/ensure-server.sh
   # 或：launchctl bootstrap gui/$(id -u) /Users/odys/4-farm/sangoku-sim/deploy/com.odys.sangoku-sim.plist
   ```

   要走开机自启，需要把 plist 复制进 root 所有的 `~/Library/LaunchAgents`（需要管理员授权）或改用其他托管方式。
5. 公网核验：`curl https://sgs.liulesi.cc/api/health`、首页、`/results`、一个战报、一个模拟 POST。

## 维护

```bash
cd /Users/odys/4-farm/sangoku-sim
npm run build
launchctl kickstart -k gui/$(id -u)/com.odys.sangoku-sim
curl -sS https://sgs.liulesi.cc/api/health
```

- SQLite 路径：`data/comments.sqlite3`（被 .gitignore 忽略；勿删，评论/标记在里面）。
- 更新评论后热生效，无需重启；更新 `public/data/wiki.json` 后需重启才会在 API 模拟里读到最新数据（静态页面每次 fetch 都是新的）。
- 如隧道重启后公网不可达，先看 `~/.cloudflared/tunnel.err.log` 与 `launchctl print gui/$(id -u)/com.liulesi.dsh-tunnel`。
- 回退：恢复最近的 `config.yml.bak-sgs-*`，`launchctl kickstart -k`；停服务 `launchctl bootout gui/$(id -u)/com.odys.sangoku-sim`。DNS CNAME 可按需保留/删除。
- 本机/隧道必须在线。若未来要独立托管，可迁 Cloudflare Workers + D1（需要补权限），数据 JSON 与 server 逻辑可移植。

## 源码只读镜像

裸仓库位于 `public/git/sangoku-sim.git`（构建时随 `public/` 复制到 `dist/git/…`，由同一站点服务）。

```bash
git -c http.version=HTTP/1.1 clone https://sg.liulesi.cc/git/sangoku-sim.git
```

- 默认 HTTP/2 的 dumb clone 在 Cloudflare 上会卡在高 CPU（Git 2.54 对照；本地 HTTP/1.1 正常）。显式 `http.version=HTTP/1.1` 公网克隆已实测成功。
- 每次 `git push origin main` 后执行 `git --git-dir=public/git/sangoku-sim.git update-server-info` 并重新 `vite build`，镜像才会包含最新提交。
- 这是自托管镜像，不是 GitHub 同步；GitHub OAuth 令牌已失效，未创建 GitHub 仓库。若需 GitHub，请新建空库后 `git remote add gh git@github.com:<user>/sangoku-sim.git && git push gh main`。
