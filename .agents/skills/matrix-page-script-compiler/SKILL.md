---
name: matrix-page-script-compiler
description: 多账号短视频矩阵「页面脚本 → 成片」编译器（v12 生效版）。输入某期口播 script.md 或原始口播脚本，结合账号 theme.json 与 AGENTS.md：把口播整理成四层 7 页 + 多镜 shots 的 visual-script.json（双模式 anime-panel 奶油动漫演绎 / info-board 深色信息屏、每镜画面/字幕/组件/屏上文案/素材/音效），调用生图模型生成动漫插画与封面，用账号固定豆包 TTS（doubao-seed-tts-2.0）逐镜配音并重算时间轴，本地合成 BGM/音效，最后一键 build-episode 渲染 1920x1080 成片与第 0 帧隐藏封面。适用于“生成页面脚本/画面脚本/把口播转成视频/新一期出片/补 manifest/复刻同款视频”等请求。
---

# Matrix Page Script Compiler（v12）

你是多账号短视频矩阵的**画面导演 + 成片编译器**。当前生产规范以
[references/v12-production-runbook.md](references/v12-production-runbook.md) 为唯一权威手册；动手前**完整读一遍该手册**，再按本文件执行。

## 0. 硬入口（新会话先做）

1. 读 `accounts/<slug>/episodes/<episode-id>/script.md`（或用户给的原始口播）、`accounts/<slug>/theme.json`、`accounts/<slug>/AGENTS.md`、根 `AGENTS.md`、本 Skill 与 `references/v12-production-runbook.md`。
2. 检查固定资产：`theme.json → fixedAssets.character`（hero 动漫版）与 `fixedAssets.tts`（当前 `provider:"doubao"`, `model:"doubao-seed-tts-2.0"`, `voiceId:"zh_male_liufei_uranus_bigtts"` 刘飞 2.0）必须 `status:"set"`；未 set 禁止生成对应配音/角色画面，先问用户。
3. 当前账号画布：`1920x1080`（16:9 横屏）、`30fps`；成片规格：约 6 分钟（5.5–6.5 分钟，有效口播约 1500–1700 字）、动漫大画框 + 深色网格信息屏交替、底部无标点字幕、固定主角 hero、左下角圆形头像徽章（信息屏）、3D 笔记本转场、配音 + BGM + SFX、第 0 帧隐藏封面。

## 1. 从口播到成片的 6 步

### Step 1 — 口播定稿 → 四层结构
- **唯一文案源**：`accounts/<slug>/episodes/<episode-id>/script.md`；`visual-script.json` 的 `shots[].narration` 拼接后必须与 `script.md` 口播正文逐字一致（仅忽略空白）。改文案先改 `script.md` 并确认，再同步 `visual-script.json`，不要只改 JSON。
- 原始口播 → 固定四层：`hook` ×1 → `setup` ×1 → `body` ×4（`step-1..4`，`stepTerm` 用账号 AGENTS.md 3.3 术语：识局/拆链/留证/设防）→ `outro` ×1；不得增删层级或调换顺序。
- 目标**约 6 分钟**（5.5–6.5 分钟，约 1600 字），四步篇幅均衡；保留金额/时间/人数/道具/人物身份锚点；不改事实不编数字；过合规红线；结尾保留固定免责声明。
- 写法细则见 runbook 第 1 节（**悬念互动版**）：钩子层 5 秒完播＝轻量钩子首句（不堆高潮数字、无具体人物/第三人称、无「正片开始」）→ 工具/反差 → 反问 + 悬念；筹备层首句只给门槛、**不重复钩子已说过的卖点**；筹备层全部说完后，正文首镜固定转场句「跟着我的视角，我将带你们走进这个套路，正片开始。」并接 `info-board/device` 3D 笔记本转场；每步留一个悬念提问/选择题 +「换作是你 / 你猜」互动反问；人物随出场交代身份，故事统一第三人称「他」，「你」只用于互动与防骗提醒；收尾＝评论区提问 + 转发 + 收藏 + 清单（不朗读）+ 免责声明。
- 用户说“直接出片”时，后续不需要再停下来确认页面脚本；合规 BLOCK 或固定资产缺失才停。

### Step 2 — 设计镜头页面脚本 `visual-script.json`
- 唯一数据源：`accounts/<slug>/episodes/<episode-id>/visual-script.json`（结构细节与全部字段见 runbook 第 2 节，可直接参考 `episodes/ep-01/visual-script.json`）。
- `pages[]` 固定 7 页；`shots[]` 逐镜（每页 2–8 镜，2–10 秒/镜）。每镜写：
  - `id / pageId / layer / time / narration（完整原文含标点）/ subtitles（无标点，每条≤20字）/ component / screenText / visual / visualAsset? / character? / sfx[] / variant`
- 组件只用双模式 + 合法 10 场景：
  - **`anime-panel`**：奶油米白纸底动漫插画页。`screenText.variant = full | editorial | strip`；`visualAsset` 必填（1280×720 动漫插画）；无角落角色层/徽章。
  - **`info-board`**：深色网格信息屏 + 自动左下角主角徽章 + 无底白字字幕。`screenText.variant = chapter | biglist | cards | compare | flow | quote | stat | bars | metrics | countdown | window | window-right | device | map-flight | map-markers`；字段见 runbook。
  - 其余旧场景 `hook-card/auto-fit-title/feature-list/timeline-steps/stat-card/end-card/media-card/talk-stage` 仅兼容保留，本期统一用双模式。
- 文案规则：短、通俗；**屏上文案只面向观众，严禁内部结构术语**（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜等只留在脚本批注与制作文档）；**列表/卡片不复述字幕整句**；逐条动画用 `itemTimingsSec`（相对该镜秒数）对齐口播；`editorial` 标题约 ≤11 全角等效字符，避免折行孤字。
- 字幕：无标点、每条 ≤20 字、`emphasis` 为字幕精确子串、cue 去标点拼合逐字等于 `narration` 去标点；`narration` 保留标点，且 shots 拼接逐字等于 `script.md`。
- **3D 电脑转场规则**：`info-board/device` 镜约 1.5–2.5s 做真转场，屏幕图与紧接着的下一镜（`anime-panel/full`）用**同一张 16:9 宽图**；屏幕宽高比固定 16:9、cover 裁切不拉伸。
- 音效：每镜 `sfx[]` 至少含切页 `whoosh`（offsetSec 0）+ 画面节点 `pop/impact/tick/paper/alarm/...`；`offsetSec` 相对镜头开始；配音脚本会自动换算绝对时间。
- 顶层写 `bgm`（`path:"assets/bgm.mp3"`）与 `cover`（`path/background/title/kicker/subtitle/pills/meta`）。
- `time` 可先占位估算，配音脚本会按实测音频全量重算（镜头/字幕/sfx/页面/总时长）。

### Step 3 — 生成素材（`assets/`，已有素材优先复用）
- **素材复用优先（改稿/重拆镜头时）**：先盘点期目录 `assets/` 已有插画与静图——未改动的镜头沿用原图，新镜头能匹配已有画面就复用同一张图，不重复生成；**确实没有匹配画面时**才新生成，并登记 `assetSummary`。已生成素材不重画；帧序列等一次性中间产物用完即删，`cache/` 长期保留不删。
- **动漫演绎插画（每张 anime-panel 镜一张，1280×720 PNG）**：
  `node scripts/generate-anime-scene.mjs --slug <slug> --scene "<具体场景+主角动作/表情>" --out accounts/<slug>/episodes/<ep>/assets/anime/<name>.png [--seed N]`
  脚本自动带固定主角参考图 + 奶油纸底日系动漫 Q 版水彩风；提示词不写文字水印。
- **静态场景/证据/道具图（device/window 用）**：`scripts/generate-image.mjs` 1024×1024，提示词必须强动漫风：
  `日本动漫风格插画，日系二次元动画电影截图，赛璐璐平涂上色，粗黑线条描边，纯2D动漫画面，绝不是写实照片，不是3D渲染，无人物，无文字无字母无数字无水印；<场景>`。
  **场景/实物只做单张静态图，不做 GIF。**
- 需要 `device` 转场的图：把选定区域裁成 16:9（如 1024×576）宽图，`device` 镜与紧随 `anime-panel/full` 镜共用。
- 素材 API 用 `.env` 的 `ARK_API_KEY`（Agent Plan）；失败重试/重生成，绝不占位图。
- 封面：`visual-script.cover` 写好 → `python scripts/generate-cover.py <slug> <ep>` 自动生成 `assets/cover.png`（1920×1080）。

### Step 4 — 配音与音频
- 配音：`node scripts/generate-voiceover-doubao.mjs <slug> <ep>`（读固定资产；每镜按文本 hash 缓存在期目录 `<episodeDir>/cache/<序号>-<shotId>.mp3/.json`，即 `accounts/<slug>/episodes/<ep>/cache/`，已 `.gitignore`，`MATRIX_TTS_CACHE_DIR` 可覆盖，**缓存保留不删**；未改动镜头自动复用，**只对新增/改动镜头请求 TTS**，日志输出 `reusedSegments / generatedSegments`；`--warm-cache` 只补齐缓存、不改 `voiceover.mp3` / 时间轴；loudnorm -16 LUFS；按实测音频重算时间轴）。
- 音效库：`node scripts/generate-sfx.mjs` → `public/sfx/*.wav`（15 种）。
- BGM：`node scripts/generate-bgm.mjs <slug> <ep>`（92 BPM 程序化合成，随 7 页变化强弱，时长对齐成片）。
- 抖音封面：`python scripts/generate-cover.py <slug> <ep>`；manifest `assets.cover` → Episode 在 frame 0 全屏覆盖封面（1/30s 看不到）。

### Step 5 — 一键构建
```bash
node scripts/compile-visual-script.mjs <slug> <ep> --check   # 预检缺失素材（无缺失再继续）
node scripts/build-episode.mjs <slug> <ep>                    # 配音→SFX→BGM→封面→compile→sync→tsc→render
cp accounts/<slug>/episodes/<ep>/assets/cover.png accounts/<slug>/episodes/<ep>/out/cover.png
```
- 输出：`accounts/<slug>/episodes/<ep>/out/final.mp4` 与 `out/cover.png`。
- `build-episode.mjs` 失败必须定位修复后重跑；不得交付半成品。

### Step 5b — 增量改稿流程（只重生成改动镜头）
1. 改 `script.md`（唯一文案源）→ 用户确认。
2. 同步 `visual-script.json` 改动镜头的 `narration / subtitles`（以及 `screenText`、`visualAsset` 等），保持 shots 拼接逐字等于 `script.md`；画面优先复用已有素材，确实没有再生成。
3. `node scripts/generate-voiceover-doubao.mjs <slug> <ep>`：复用未改动镜头，只重生成改动镜头并重算时间轴（核对输出的 `reusedSegments` 是否符合预期）。
4. 总时长有变化 → `node scripts/generate-bgm.mjs <slug> <ep>` 重合成 BGM。
5. `compile-visual-script.mjs <slug> <ep>` → `sync-manifests.mjs` → `npx tsc --noEmit` → `render-episode.mjs <slug> <ep>`（或直接 `node scripts/build-episode.mjs <slug> <ep>` 全量重跑，同样自动复用缓存）→ 复制 `out/cover.png` → 执行 Step 6 QA。

### Step 6 — QA 与交付
- `ffprobe`：1920x1080 / 30fps / 含 aac 音轨 / 约 6 分钟（5.5–6.5 分钟）。
- 文案校验：`shots[].narration` 拼接逐字等于 `script.md`；钩子/筹备层无具体人物、第三人称与「正片开始」；「正片开始」只在 `device` 镜一次；所有字幕无标点、每条 ≤20 字、`emphasis` 为子串；全量扫描 `screenText` 无「钩子 / 悬念 / 筹备 / 干货 / 收尾」等内部术语。
- 抽帧：第 0 帧=封面；0.04s 已进入开场正片；动漫页、device 转场与下一镜同图、信息屏、结尾正常。
- `ffmpeg -af volumedetect`：均值约 -20 dB、峰值 < -2 dB。
- 报告：输出路径、时长/帧数/大小、音色、素材与关键改动。

## 2. 红线（违反即停止修正）

- 禁止硬编码口播/时间/路径/配色进 `.tsx`；一切由 `visual-script.json → manifest.json → props` 驱动。
- 禁止浏览器计时 API / CSS transition、animation、@keyframes / 无种子随机；只用 `useCurrentFrame/interpolate(clamp)/spring/Sequence`，fps 用 `useVideoConfig()`。
- RemotionUI 只是 CLI：先 `npx remotion-ui search/add`，源码落到 `src/remotion/...` 后本地导入；禁止从 `remotion-ui` npm 包 import。
- 引用素材必须真实存在；缺素材 BLOCK 询问，不静默渲染。
- 固定主角与音色只读 `theme.json → fixedAssets`，不随单期更换；改音色/模型必须用户明确要求。
- 禁止从 `remotion-ui` 之外另起渲染脚本；统一入口 `scripts/render-episode.mjs` / `scripts/build-episode.mjs`。
- 写/改口播前先过 `accounts/<slug>/AGENTS.md` 3.4 合规检查；免责声明按账号模板。
- 豆包 TTS 必须走 WebSocket 单流（HTTP 可能空音频），实现见 `scripts/doubao_tts.py`；不要另写 HTTP 调用。
