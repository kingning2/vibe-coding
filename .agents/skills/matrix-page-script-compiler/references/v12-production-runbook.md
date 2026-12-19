# v12 端到端出片运行手册（新会话必读）

本手册是当前仓库**生效中的生产规范**。新会话收到口播原文后，严格按本手册从 0 到成片执行；与旧文档冲突时以本手册与仓库根 `AGENTS.md` 为准。

## 0. 一句话流程

```text
原始口播脚本
  → script.md（四层，压缩 3–5 分钟）
  → visual-script.json（7 页四层 + shots 镜头脚本：画面/字幕/组件/文案/素材/sfx/bgm/cover）
  → assets/（动漫插画 / 静态场景图 / 可选宽屏裁剪 / 封面）
  → node scripts/build-episode.mjs <slug> <episode-id>
      配音(豆包 doubao-seed-tts-2.0) → 音效库 → BGM → 封面 → 编译 manifest → sync → tsc → 渲染
  → out/final.mp4 + out/cover.png
```

- 账号：`anti-fraud`；画布 `1920x1080`（16:9）、`30fps`；固定主角 `theme.json → fixedAssets.character`（hero 动漫版）；固定配音 `fixedAssets.tts`（`provider: "doubao"`, `model: "doubao-seed-tts-2.0"`, `voiceId: "zh_male_liufei_uranus_bigtts"` 刘飞 2.0）。
- 用户明确说“直接出片/生成视频”时，无需再等页面脚本二次确认；合规 BLOCK 或固定资产 `status != "set"` 才停下问。
- 唯一数据源是 `accounts/<slug>/episodes/<episode-id>/visual-script.json`（不要手写 `manifest.json`，由脚本编译）。

## 1. 第一步：口播脚本 `script.md`

- 固定四层：钩子 `hook` ×1 → 筹备 `setup` ×1 → 干货 `body` ×4（`step-1..4`，`stepTerm` 取账号 `AGENTS.md` 3.3：`识局 / 拆链 / 留证 / 设防`）→ 收尾 `outro` ×1。
- 目标总时长 3–5 分钟；长稿保留事实锚点（金额/时长/人数/道具）与四步机制，删冗余解释；不改事实、不编数字。
- 合规：先过 `accounts/anti-fraud/AGENTS.md` 3.4 禁词；结尾保留免责声明。
- 口播 narration 句子要有自然标点（逗号/句号/冒号），避免 TTS 断句怪异（例如“跨境副业，别只想到代购。”）。
- 落盘 `accounts/<slug>/episodes/<episode-id>/script.md`。

## 2. 第二步：镜头页面脚本 `visual-script.json`

顶层字段（参考 `accounts/anti-fraud/episodes/ep-01/visual-script.json`）：

- `kind: "matrix-visual-script"`, `account: slug`, `episodeId`, `title`
- `canvas: { width: 1920, height: 1080, fps: 30 }`
- `style`（如 `v2-dual-mode+anime-illustration+...`）
- `pages[]`：固定 7 页 `{ id, layer, stepTerm?, startSec, endSec, narration, shotIds }`；id = `hook/setup/step-1..4/outro`
- `shots[]`：核心，逐镜对象（见下）
- `captions[]`：由配音脚本自动重算覆盖（可先占位）
- `bgm: { needed, status, path: "assets/bgm.mp3", ... }`
- `cover: { path: "assets/cover.png", background: "assets/anime/h1.png", title, kicker, subtitle, pills[], meta? }`
- `sfxLibrary`、`assumptions[]`、`assetSummary` 等可保留说明。

每个 shot 最小结构：

```json
{
  "id": "s-h1", "pageId": "hook", "layer": "hook",
  "time": { "startSec": 0, "endSec": 0, "startFrame": 0, "endFrame": 0, "durationSec": 0 },
  "narration": "该镜完整口播原文（含标点）",
  "subtitles": [{ "text": "字幕分句（无标点）", "emphasis": [] }],
  "component": "anime-panel",            // 或 info-board / 旧 8 场景
  "screenText": { "variant": "editorial", "code": "案卷·S001", "kicker": "...", "headline": "...", "subtitle": "..." },
  "visual": "这一镜画面的中文描述（人读）",
  "visualAsset": "assets/anime/h1.png",   // 见下方素材规则；没有则省略
  "character": { "visible": false, "position": "bottom-left" },
  "sfx": [{ "id": "whoosh", "trigger": "切页入场", "offsetSec": 0 }],
  "variant": "editorial"
}
```

注意：`time` 可先填估算占位，**配音脚本会按实测音频重算全部 shot 时间、字幕时间、sfx 的 atSec/atFrame、page 时间、captions 与 totalDurationSec**。

### 2.1 场景组件（`component` / manifest `scene`）

合法 10 个值：`hook-card / auto-fit-title / feature-list / timeline-steps / stat-card / end-card / media-card / talk-stage / anime-panel / info-board`。本账号实际用 **双模式**：

- **`anime-panel`（奶油米白纸底大画框动漫演绎）**
  - `visualAsset` 必填：1280×720 动漫插画（人物与场景画在同一张图里）。
  - `screenText.variant`: `full`（整页大圆角画框，只有右上角 `code`）/ `editorial`（左图右标题卡，用 `kicker/headline/subtitle`）/ `strip`（上标题下横幅图，用 `kicker/headline`）。
  - 该场景渲染器自动隐藏角落角色层与左下角徽章；Ken Burns 推拉由 `motionVariant`/页码自动轮换；可选 `emojis`。
- **`info-board`（深色 #0B0F14 网格信息屏）**
  - 自动叠加 `DynamicGrid`、动态左下角圆形主角徽章 `CharacterBadge`（放射线随说话节奏伸缩），底部字幕无底条白字+阴影；全局叠加 TV 扫描线。
  - `screenText.variant` 及必填：
    - `chapter`: `chapterNo` + `headline`
    - `biglist`: `headline` + `points[]`（全宽大编号行；`itemTimingsSec[]` 控制逐条出现，通常对齐该条口播相对秒）
    - `cards`: `headline` + `points[]`（2–5 条卡片，`itemTimingsSec`）
    - `compare`: `headline` + `points[]`（2 张对比卡）
    - `flow`: `headline` + `steps[]`（横向节点流）
    - `quote`: `headline`（金句）
    - `stat`: `headline` + `stat { value, prefix?, suffix?, label?, decimals? }`（数字滚动）
    - `bars`: `barChart { items:[{label,value}], suffix? }` + `headline`
    - `metrics`: `metrics { items:[{label,value,suffix?,delta?}] }` + `headline`
    - `countdown`: `countdown { from, label?, zeroLabel?, urgentUnder? }` + `headline`
    - `window` / `window-right`: `visualAsset`（静态动漫插画）+ `headline` + `points[]`
    - `device`: `visualAsset`（16:9 宽屏图）+ 可选 `kicker/headline/subtitle/code`；3D 笔记本官方动画（开盖→旋转→推近），**屏幕宽高比固定 16:9**，屏幕图按 cover 裁切不拉伸。
    - `map-flight` / `map-markers`: `mapFlight { from, to?, via?, fromLabel?, toLabel?, markers[]? }` + `headline`（离线 SVG 世界地图，不联网）
- 屏上文案规则：短、通俗、清楚；**列表/卡片只写关键词，不复述字幕整句**；编号条目要与口播同步逐条点亮（`itemTimingsSec`）。

### 2.2 镜头拆分经验（v12）

- 7 页是骨架，**每页可拆多镜**（`shots[]`，同一 `pageId` 连续时间）；一镜 2–10 秒，保持奶油动漫页与深色信息屏交替、版式多样。
- **转场镜头**：3D 笔记本 `info-board/device` 只做短转场（约 1.5–2.5s，官方动画在该镜时长内完成），其屏幕图必须与**转场后紧接着的那一镜**是同一张图：
  - 做法：把方形/其他比例素材先裁成 16:9 宽图（如 `assets/setup-tools-wide.png`），`device` 镜用图 A + 一段短口播；紧随下一镜用 `anime-panel/full` 展示同一张图 A + 剩余口播。
- 同一画面不要重复；`visualAsset` 只在需要的镜头出现。

### 2.3 字幕

- 字幕只展示文本，**全部去掉标点**；`narration` 保留原文标点。
- 每条 ≤ 20 字（主题 `captions.maxCharsPerLine=18, maxLines=2`，实测 20 字内安全）；一个镜头 1–3 条；数字与单位不拆开。

## 3. 第三步：素材生成（`assets/`）

固定主角：`accounts/<slug>/fixed-assets/hero-anime.png`（动漫版），由 `generate-anime-scene.mjs` 自动作参考图，不单独粘贴角色层。

1. **动漫演绎插画（anime-panel 用）**：`1280x720` PNG，用
   `node scripts/generate-anime-scene.mjs --slug anti-fraud --scene "<场景+主角动作+表情>" --out accounts/anti-fraud/episodes/<ep>/assets/anime/<name>.png [--seed 42]`
   - 脚本内置：日系动漫 Q 版角色插画、绘本水彩感、奶油米白纸底、自动带固定主角参考图。提示词不要写文字/水印，动作表情要具体（如“低头看放大镜”“摊手无奈”）。
2. **场景 / 证据 / 道具静态图（info-board window 或 device 用）**：用 `scripts/generate-image.mjs`：
   `node scripts/generate-image.mjs --prompt "<日系动漫风格插画，赛璐璐平涂上色，粗黑线条描边，纯2D动漫画面，绝不是写实照片不是3D渲染，无人物、无文字、无字母、无数字、无水印；<场景描述>>" --out accounts/anti-fraud/episodes/<ep>/assets/<name>.png --size 1024x1024`
   - **场景/实物只做单张静态图，不做场景 GIF**（GIF 只属于主角角色动画）。画风必须动漫化，不要写实。
   - `device` 转场及紧随其后的 `anime-panel/full` 如需 16:9：把选定区域裁成 1024×576（或等比）宽图，两镜共用同一文件，保证屏幕与转场后画面一致。
3. **生图 API**：`.env` 的 `ARK_API_KEY`（Agent Plan，模型 `doubao-seedream-5-0-flash`，接口 `generate-image.mjs` 已处理）。报错重试；缺 Key/额度才停下告知用户。
4. 素材必须真实存在、非空；`compile-visual-script.mjs` 缺素材会 BLOCK。

## 4. 第四步：音频（全部脚本化，不用手工剪）

- **配音**：`node scripts/generate-voiceover-doubao.mjs anti-fraud <episode>`
  - 读 `theme.json → fixedAssets.tts`（`provider:"doubao"`, `model:"doubao-seed-tts-2.0"`, `voiceId:"zh_male_liufei_uranus_bigtts"`, `speed:1.0`）。
  - 每个 shot 调 `scripts/doubao_tts.py` 经 **WebSocket 单流** `wss://openspeech.bytedance.com/api/v3/plan/tts/unidirectional/stream`，请求头 `X-Api-Key: ARK_API_KEY`、`X-Api-Resource-Id: seed-tts-2.0`、`X-Api-Connect-Id: uuid`；请求体 `{"req_params":{"speaker":..., "text":..., "audio_params":{"format":"mp3","sample_rate":24000,"speech_rate":...}}}`。
  - 坑：HTTP `/api/v3/plan/tts/unidirectional` 可能返回空音频（code 0 + data null），**只用 WebSocket 单流**；Windows 下 Python 读 stdin 必须 `sys.stdin.buffer` 按 UTF-8 解码（否则中文 surrogate 报错）。
  - 逐镜缓存 `assets/voiceover-segments-doubao/<序号>-<shotId>.mp3` + `.json`（hash 含 provider/model/voice/speed/text；改文案只重生成该镜）。
  - 拼接后 `loudnorm=I=-16:TP=-1.5:LRA=11` 输出 `assets/voiceover.mp3`，再按实测时长重算全片时间轴与 sfx 时间戳。
  - 若 `fixedAssets.tts.provider === "edge"` 才用旧 `scripts/generate-voiceover.mjs`。
- **音效**：`node scripts/generate-sfx.mjs` 在 `public/sfx/` 生成 15 个 WAV（whoosh/pop/impact/tick/paper/notify/alarm/cash/stamp/riser/heartbeat/siren/click/ding/thud）。Episode 读取 manifest 每个 shot 的 `sfx[]`（`atSec` 绝对秒、`id`）用 `<Sequence><Audio>` 播放，音量表在 `Episode` 的 `SFX_GAIN`（sync 不清 `public/sfx`）。
- **BGM**：`node scripts/generate-bgm.mjs <slug> <episode>` 本地合成（92 BPM，Am–F–C–G，pad/bass/kick/snare/hats/arp 回声/破页 riser，按 7 页强度变化，时长=visual-script 总时长）→ `assets/bgm.mp3`。Episode 有配音时 BGM 音量 0.24，无配音 0.55。
- 每个镜头的 `sfx` 至少包含切页 `whoosh`（offset 0）和入场 `pop`/`impact` 等与画面节点对应的音效，写 `offsetSec`，配音脚本自动换算绝对时间。

## 5. 第五步：封面与第 0 帧

- 在 `visual-script.json` 顶层写 `cover`（见第 2 节），背景图一般用 `assets/anime/h1.png`（或本期主视觉 16:9 图）。
- 运行 `python scripts/generate-cover.py <slug> <episode>` 生成 `assets/cover.png`（1920×1080，16:9 不拉伸；标题两行白+强调色、副标题、三个卖点 pill、底部 meta）。
- `compile-visual-script.mjs` 把 `cover.path` 写入 `manifest.assets.cover` → `sync` 复制到 public → `Episode` 在 **`frame === 0`** 全屏覆盖封面，`frame >= 1` 正常正片（音频仍从 0 播放，无偏移）。
- 交付时额外 `cp assets/cover.png out/cover.png`，方便单独上传做抖音封面（发抖音选 16:9 封面不变形）。

## 6. 一键构建与命令

```bash
# 素材清单预检（缺什么一目了然）
node scripts/compile-visual-script.mjs anti-fraud ep-02 --check

# 一键出片：配音 → SFX → BGM → 封面 → manifest → sync → tsc → render
node scripts/build-episode.mjs anti-fraud ep-02

# 分步等价命令
node scripts/generate-voiceover-doubao.mjs anti-fraud ep-02
node scripts/generate-sfx.mjs
node scripts/generate-bgm.mjs anti-fraud ep-02
python scripts/generate-cover.py anti-fraud ep-02
node scripts/compile-visual-script.mjs anti-fraud ep-02
node scripts/sync-manifests.mjs
npx tsc --noEmit
node scripts/render-episode.mjs anti-fraud ep-02
cp accounts/anti-fraud/episodes/ep-02/assets/cover.png accounts/anti-fraud/episodes/ep-02/out/cover.png
```

`build-episode.mjs` 支持 `--skip-render` / `--skip-typecheck` 做快速校验。

## 7. 渲染器关键行为（改代码前必知）

- 硬约束：Remotion 纯帧驱动（`useCurrentFrame/interpolate clamp/spring/Sequence`），禁止 CSS transition/animation、timers、无种子随机；组件不硬编码文案/时间/路径；RemotionUI 组件只能 `npx remotion-ui add` 后用本地路径导入。
- `src/remotion/scenes/episode/index.tsx`：
  - `buildRenderSegments(manifest)` 展开 `sections[].shots[]`；每个 shot 一个 `<Sequence>`，非末镜尾部延长 `overlapFrames = max(maxTransitionFrames, 0.45s)` 让上一镜在下一镜淡入时保留残影（交叉溶解不硬切）。
  - `SectionEntrance` 用 `theme.motion.defaultTransition`（anti-fraud=`mixed`）多种过渡轮播。
  - `anime-panel`：无角落角色层/徽章，有 Ken Burns、AnimatedNoiseGrain、TvScreenOverlay、CaptionEmojiBeat、paper 圆角画框、图片 `object-fit: cover`。
  - `info-board`：DynamicGrid + LightRays(chapter/stat/quote) + 全局 TvScreenOverlay；`CharacterBadge` 左下 186u 圆头像 + 4 条随说话伸缩的强调色放射线；底部字幕无底条白字阴影；`DeviceMockup3D` 传 `durationFrames`（该镜时长）和 `screenAspect={16/9}`，屏幕贴图 cover 裁切。
  - 字幕：`anime-panel` 黑色圆角底条白字；`info-board` 无底白字阴影；均高亮关键词。
  - 音频：voiceover vol 1.0（已 -16 LUFS）、bgm 0.24、sfx 按 `SFX_GAIN`；`frame===0` 封面覆盖层 zIndex 100。
- 已安装并接入的 RemotionUI 组件：`light-rays`、`dynamic-grid`、`animated-noise-grain`、`caption-emoji-beat`、`animated-bar-chart`、`metric-ticker`、`countdown-timer`、`device-mockup-3d`；离线 SVG 地图 `info-board/offline-map.tsx` + `src/remotion/data/world-110m.json`（不用 maplibre）。

## 8. 出片 QA（必须执行）

1. `compile-visual-script.mjs --check` 无 missing；`build-episode.mjs` 输出 `PASS`；`sync` 输出 `OK` 无 `BLOCK`；`tsc --noEmit` 通过。
2. `ffprobe out/final.mp4`：1920x1080 / 30fps / 有音频（aac）；时长合理（3–5 分钟）。
3. 抽帧检查（`ffmpeg -ss`）：**第 0 帧=封面**、0.04s 已进入开场正片、开场动漫页、3D 电脑转场屏幕与紧接着的全屏画面一致、中段信息屏、结尾页。
4. 音量：`ffmpeg -af volumedetect` 成片均值约 -20 dB 左右、峰值 < -2 dB。
5. 交付：`out/final.mp4`、`out/cover.png`；报告时长/帧数/大小、配音音色、关键改动；`cp assets/cover.png out/cover.png`。
