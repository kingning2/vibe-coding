# PITFALLS.md — 踩坑记录（跨账号通用）

> **规则（必守）**：做任何一期视频（写稿 → 分镜 → 素材 → 配音 → 编译 → 渲染 → QA）**开工前**，先读本文件与对应账号的 `accounts/<slug>/PITFALLS.md`；过程中踩到坑（报错、返工、与预期不符、工具 / 平台 / 校验脚本陷阱），在**当次任务结束前**追加一条记录。
> **只增不删**：已解决的问题写明解决方式和对应改动；不重复记录已有条目（有新现象可追加补充）。
> **归属**：通用坑（跨账号：工具链 / 渲染 / 素材 / 校验脚本 / 环境）记本文件；账号专属坑（写作模板、账号规则、单期素材约定）记 `accounts/<slug>/PITFALLS.md`。

## 记录格式

```markdown
### YYYY-MM-DD · [环节] 一句话标题
- 现象：报错原文 / 看到什么
- 原因：根因（不确定写「疑似」）
- 解决：怎么修 / 绕过；改了哪个文件或命令
- 防再踩：以后开工要注意的一句规则
- 关联：期号 / 镜头 / 脚本 / 文档（可省略）
```

环节取值：`写作` / `分镜` / `素材` / `配音` / `音频` / `编译` / `同步` / `渲染` / `QA` / `工具` / `环境`。

## 记录

### 2026-12-22 · [工具] `npx hyperframes skills update` 会把 6 个 HyperFrames skill 装到用户目录和 15 个 agent 目录
- 现象：只是想装官方 skill，结果 `~/.agents/skills`、`~/.claude/skills`、`~/.cursor/skills` 等 15 个目录都被写入 6 个 skill（hyperframes、hyperframes-cli、hyperframes-registry、media-use、reverse-any-video、style-sampling）。
- 原因：安装器默认全局安装并自动 link 到其它 agent 目录。
- 解决：本仓库只在 `.agents/skills/` 保留查询用的 `hyperframes-registry/`，其余删除、全局副本已清理。
- 防再踩：本仓库不跑 `hyperframes skills update`；查动画直接用 `npx -y hyperframes@0.10.60 catalog --query "<英文>" --json`。

### 2026-12-22 · [渲染] Remotion `OffthreadVideo` 播放 VP9 透明 WebM 时 alpha 被丢弃
- 现象：HyperFrames 渲染的透明漏光 WebM 在 Remotion 里 `blendMode: "normal"` 首帧整屏发黑、叠加像黑底；`screen` 混合过曝且出现色带。
- 原因：`OffthreadVideo` 默认按 yuv420p 抽帧，不保留 alpha；透明区被当作黑色。
- 解决：`src/remotion/primitives/fx-overlay.tsx` 的 `OffthreadVideo` 加 `transparent` 属性后透明通道保留（首尾帧与无叠层基线逐像素一致）。
- 防再踩：带 alpha 的 WebM / MOV 走 `OffthreadVideo` 必须加 `transparent`；渲染后用 `ffprobe` 看 `TAG:ALPHA_MODE=1`，并用 `ffmpeg -c:v libvpx-vp9 -i x.webm -frames:v 1 -pix_fmt rgba out.png` 验证 alpha。

### 2026-12-22 · [工具] HyperFrames 渲染会在工程目录生成 `.hyperframes/` 本地状态
- 现象：`hyperframes render` 后在 `src/hyperframes/organic-light-leak/` 下多出 `.hyperframes/`（history-id、video-state.json 等）。
- 原因：CLI 的本地历史 / 状态文件，不属于源工程。
- 解决：已从工程目录删除，并在 `.gitignore` 忽略 `src/hyperframes/**/.hyperframes/` 与 `renders/`。
- 防再踩：渲染完检查 `src/hyperframes/<name>/`，不要提交 `.hyperframes/`；只把成品 WebM 放期目录 `assets/fx/`。

### 2026-12-22 · [编译] 整期 compile 缺素材会直接 BLOCK，不写 `manifest.json`
- 现象：`node scripts/compile-visual-script.mjs ai-video-tutorial ep-01` 报 BLOCK 缺少 12 个素材（a01–a10 插画、bgm.mp3、cover.png），未写 manifest。
- 原因：设计如此——计划中的图片 / 音频尚无真实文件。
- 解决：先用 `--check` 只预检；等用户提供素材、把 `assetSummary` 状态改 `ready` 并写路径后再 compile。
- 防再踩：不要为绕过 BLOCK 造占位图或让脚本静默跳过；先跑 `--check` 看缺什么。

### 2026-12-22 · [工具] 用 Python 批量改 `.md` / `.json` 时 CRLF 导致匹配失败
- 现象：按 `\n` 写的替换脚本在根 `AGENTS.md`、`visual-script.json` 等文件上找不到锚点（AssertionError）。
- 原因：部分文件是 CRLF 行尾。
- 解决：读写时先检测 `\r\n` 占比，内部统一换成 `\n` 处理，写回时还原 CRLF；或直接用编辑工具改。
- 防再踩：脚本改文件前先读原始字节判断换行符；改完用 `git diff --stat` 确认没把整文件改乱。
