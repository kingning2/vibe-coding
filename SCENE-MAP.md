# 画面组件与动效选型地图（SCENE-MAP · v12 生效版）

> 完整端到端流程、字段细则与坑点见
> [v12-production-runbook.md](accounts/anti-fraud/skills/matrix-page-script-compiler/references/v12-production-runbook.md)。
> 合法 `scene` = `src/remotion/schema.ts` → `MANIFEST_SCENES`：11 个值（旧 8 场景 + `anime-panel` + `info-board` + `screen-recording`）。
>
> **维护铁律**：每次新增 / 修改任何场景、变体、转场、全局叠加动画、组件原语（primitive）、HyperFrames 烘焙叠层或新 RemotionUI 组件，必须同步更新本文件（选型表 + 动效登记表 + 2.1 HyperFrames 烘焙动效登记表）与 `references/v12-production-runbook.md`；未登记的动画不得进 manifest。

## 0. 总规则

1. 固定 7 页骨架：`hook` ×1 → `setup` ×1 → `body` ×4（各有 `stepTerm`）→ `outro` ×1；每页可拆多个 `shots[]`（一镜 2–10s）。
2. 每镜显式写 `component`（manifest `scene`）+ `screenText`（含 `variant`）并带齐必填字段。
3. 画布 `1920x1080`、`30fps`；主体是 `anime-panel`（奶油纸底动漫演绎）与 `info-board`（深色网格信息屏）高频交替。
4. 屏上文案短、通俗、清楚，只面向观众：**严禁内部结构术语上屏**（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜等）及脚本批注；列表/卡片不复述字幕整句；`anime-panel/editorial` 标题约 ≤11 全角等效字符避免折行孤字，`strip` 单行不换行，`quote` 单行约 20 字内；字幕无标点、每条 ≤20 字。
5. 没有合适组件时标「待开发组件：…」并停下问用户，不写 schema 之外的值。
6. 右上角标题是**全集全局设置**：写在 `visual-script.json` 顶层 `code`，编译进 manifest 顶层 `code`，由 `EpisodeCodeBadge` 在所有页面（含 `device` 转场）统一显示；单镜不再写 `screenText.code`（同时存在编译报错）。
7. **页面切换必须丝滑过渡，禁止硬切**：所有相邻镜 / 页切换、封面→开场首镜都必须经 `SectionEntrance` 帧驱动过渡 + 旧镜残影交叉溶解；`theme.motion.defaultTransition` 只能用 `mixed` / `fade` / `slide-up`（禁 `cut`），`maxTransitionFrames ≥ 8` 且渲染层至少 0.45s 重叠；新场景不得绕过 `SectionEntrance` 瞬切。

## 1. 场景组件选型表（`component` / manifest `scene`）

| 口播 / 画面信号 | scene | variant 与必填字段 | 屏幕上的主展示与内置动效 |
| :--- | :--- | :--- | :--- |
| 故事场景 / 人物动作 / 情绪插画 | `anime-panel` | `visualAsset` 必填（1280×720 动漫插画）；`variant`：`full`（整页大画框）、`editorial`（左图右标题卡，`headline/kicker/subtitle`）、`strip`（上标题下横幅图，`headline/kicker`）；可选 `emojis[]` | 奶油纸底 + 粗描边圆角画框 + 图片 cover 裁切 + 4 种 Ken Burns（zoom-in/zoom-out/pan-right/pan-left，按镜序轮换）+ 噪点颗粒 + TV 扫描线/暗角/反光 + emoji 拍点弹入；无角落角色层/徽章 |
| 章节开场 / 大标题 | `info-board` | `chapter`：`chapterNo` + `headline`（可 `kicker/subtitle`） | 动态网格 + LightRays 光晕 + 超大章节号弹入 + 标题上浮 |
| 金句 / 反常识判断 | `info-board` | `quote`：`headline`（可 `subtitle/cta/points[0]`） | LightRays + 居中大字 + 强调色下划线展开 |
| 逐条大编号清单 | `info-board` | `biglist`：`headline` + `points[]`（`label`/`detail`）+ `itemTimingsSec[]` | 全宽编号行从左滑入，右侧水印大数字 + 强调色竖条，逐条按口播时间出现 |
| 3+ 卡片要点 | `info-board` | `cards`：`headline` + `points[]` + `itemTimingsSec[]` | 2 列卡片网格（≤2 条单列），逐条上浮淡入 |
| 两项对比 | `info-board` | `compare`：`headline` + `points[]`（2 条）+ `itemTimingsSec[]` | 左右双卡滑入 + 中间箭头出现 |
| 横向流程 / 多步骤 | `info-board` | `flow`：`headline` + `steps[]`（`title`/`description`）+ `itemTimingsSec[]` | 圆形编号节点逐节点出现 + 连线 scaleX 画出 |
| 强数字 / 金额 / 比例 | `info-board` | `stat`：`stat{value,prefix?,suffix?,label?,caption?,decimals?}` + `headline` | LightRays + 超大数字 0→value 滚动 + 单位强调色 |
| 柱状图 | `info-board` | `bars`：`barChart{data:[{label,value}], title?, subtitle?, highlightLabel?, suffix?}` + `headline` | AnimatedBarChart 柱状图生长（最多 4 条） |
| 指标翻牌 | `info-board` | `metrics`：`metrics[{label,value,suffix?,prefix?,delta?,trend?,color?}]` + `headline` | MetricTicker 指标翻牌（最多 4 张） |
| 倒计时 / 紧迫节点 | `info-board` | `countdown`：`countdown{from,label?,zeroLabel?,urgentUnder?}` + `headline` | 圆环倒计时 + 低于 urgentUnder 变红 |
| 证据图片 / 页面截图 | `info-board` | `window` / `window-right`：`visualAsset` + `headline` + `points[]`（可 `itemTimingsSec`） | 圆角窗口（3 个圆点标题栏）弹性放大 + 侧边编号卡逐条出现；`window` 图左卡右、`window-right` 卡左图右 |
| 3D 笔记本转场 | `info-board` | `device`：`visualAsset`（16:9 宽图）+ 可选 `kicker/headline/subtitle` | DeviceMockup3D（官方开盖 → 旋转 → 推近，`durationFrames`=该镜时长，屏幕宽高比固定 16:9，贴图 cover 裁切不拉伸）；镜长约 1.5–2.5s；屏幕图必须与紧接着的下一镜同图（下一镜 `anime-panel/full` 同图，或 `screen-recording` 以同一静帧为入点） |
| 真实录屏 / 界面实录（放大 / 聚焦） | `screen-recording` | 必填 `videoClip{src, startSec, endSec, camera?{from{x,y,zoom}, to?{x,y,zoom}}}`；`screenText` 留空 | 原视频不做物理切割：Remotion `OffthreadVideo` 按 `trimBefore` / `durationInFrames` / `playbackRate` 把源区间适配到镜头时长；`camera` 为纯帧驱动数字推拉（`x/y` 0–1 焦点、`zoom ≥ 1`，省略 `to` 即固定）；非末镜重叠帧 `Freeze` 定格末帧；无角色徽章 / 角落角色，字幕无底白字 |
| 地点 / 航线 | `info-board` | `map-flight`：`mapFlight{from:[lng,lat], to?, via?:[{coord,label?}], fromLabel?, toLabel?}` + `headline` | 离线 SVG 世界地图（内置 world-110m，不联网）：镜头拉远再推近 + 弧线航线随进度绘制 + 飞机头光点 + 标签 |
| 多国资金节点网 | `info-board` | `map-markers`：`mapFlight{from, markers:[[lng,lat]...]}` + `headline` | 离线世界地图 + 中心枢纽到各红点连线逐点出现 + 计数 `N / total 个资金节点` |

旧版 8 场景（`hook-card / auto-fit-title / feature-list / timeline-steps / stat-card / end-card / media-card / talk-stage`）保留兼容，新期统一用上表双模式。

## 2. 全局动效与转场登记表（所有场景共用）

| 动效 | 位置 | 触发 / 表现 | 可配置字段 |
| :--- | :--- | :--- | :--- |
| 镜头入场转场 `mixed`（6 种轮播，全集每镜必用） | `episode/index.tsx` → `SectionEntrance` | 按镜序循环：淡入、缩放 0.955→1、上移 46→0、左移 64→0、缩放 1.045→1、下移 -36→0；全部带透明度淡入；**所有镜（含第一镜）都必须走过渡，禁止硬切** | `theme.motion.defaultTransition`（仅 `mixed` / `fade` / `slide-up`；schema 拒绝 `cut`，未知值回落 `mixed`）、`theme.motion.maxTransitionFrames`（≥ 8，渲染层再取 `max(值, 0.45s)`） |
| 封面淡出开场 | `episode/index.tsx` 封面层 | 第 0 帧整屏封面，随后 `max(8 帧, 0.4s)` 内透明度 1→0 淡出，露出下方已淡入的开场首镜（封面→正片不硬切） | `resolved.assetSrcs.cover`、`fps` |
| 旧镜残影交叉溶解 | `episode/index.tsx` Sequence | 每个非末镜尾部延长 `overlapFrames = max(maxTransitionFrames, 0.45s)`，下一镜淡入时上一镜未瞬间消失 | `theme.motion.maxTransitionFrames`（anti-fraud 14 帧；实际取 14 帧 vs 13.5 帧） |
| 信息屏全局 TV 质感 | `episode/index.tsx` + `primitives/tv-screen-overlay.tsx` | `activeScene === "info-board"` 时叠加扫描线 + 四角暗角 | 组件 props `strength/vignette/glare`（Episode 固定 0.042 / 0.42 / false） |
| 全集右上角标题 `EpisodeCodeBadge` | `episode/index.tsx` | 所有页面（含 `device` 转场）右上角固定显示同一标题，不随镜头切换/淡出；奶油纸底用纸墨色、深色信息屏用浅灰 | `manifest.code`（来自 `visual-script.json` 顶层 `code`，全局设置） |
| 动漫页 TV 质感 + 颗粒 + emoji 拍点 | `anime-panel/index.tsx` | 画框内扫描线/暗角/玻璃反光；整页噪点颗粒；`emojis[]` 按 `atInFrames` 拍点弹入 | `emojis[]` `{emoji,x,y,rotate?,scale?,atInFrames?}`；`motionVariant` |
| 主角徽章 `CharacterBadge` | `episode/index.tsx` | info-board 左下角 186u 圆形 hero 头像 + 4 条强调色放射线；入场 spring 弹出，**放射线随帧伸缩/摆动/发光（说话声波感）** | 自动读取 `fixedAssets.character.source`；颜色读 theme |
| 旧版角落角色层 `CharacterLayer` | `episode/index.tsx` | 仅旧 8 场景：`characterPosition` 切换 0.5s 平移、姿态图 0.4s 交叉淡入；`anime-panel` / `info-board` 均不走此层 | `characterPosition`、`characterAsset` |
| 字幕层 `EpisodeCaptions` | `episode/index.tsx` | 底部字幕：anime-panel 黑色圆角底条白字；info-board 无底白字+阴影；关键词强调色高亮 | `theme.captions.*`、每条 `emphasis[]` |
| 封面淡出揭示开场（原第 0 帧隐藏封面） | `episode/index.tsx` | `frame === 0` 整屏封面（zIndex 100），`max(8 帧, 0.4s)` 内帧驱动淡出，露出下方已淡入的开场首镜；音频从 0 播放不偏移 | `visual-script.cover.path` → `manifest.assets.cover` |
| 原声/配乐/SFX 混音 | `episode/index.tsx` | voiceover 1.0（loudnorm -16 LUFS）；bgm 有配音 0.24 / 无配音 0.55；每镜 `sfx[]` 按 `atSec` `<Sequence><Audio>` 播放，增益表 `SFX_GAIN` | `SFX_GAIN`、`manifest.assets.*`、`shots[].sfx[]` |
| RemotionUI 接入组件 | `src/remotion/primitives` / `src/remotion/scenes` | `light-rays`、`dynamic-grid`、`animated-noise-grain`、`caption-emoji-beat`、`animated-bar-chart`、`metric-ticker`、`countdown-timer`、`device-mockup-3d` | 各组件本地 props |
| 离线地图动画 | `info-board/offline-map.tsx` | 世界地图投影 + 相机插值（128 帧）+ 二次贝塞尔弧线航线 + 航点头点 + 红点逐点显现 | `mapFlight` 字段 |
| 真实录屏回放 + 数字镜头 `screen-recording` | `src/remotion/scenes/screen-recording/index.tsx` | `OffthreadVideo` 按 `videoClip` 源区间播放，`playbackRate = 源区间秒数 ÷ 镜头秒数` 自动适配镜头时长；`camera.from → to` 按镜头帧数缓动（`Easing.inOut(Easing.cubic)`）x / y / zoom 并夹在源画面内；镜头重叠帧 `Freeze` 定格末帧；底字幕走无底白字 | `videoClip.src / startSec / endSec / camera.from(.to) / muted` |
| 镜头叠层动效 `overlay`（HyperFrames 烘焙片，**已烘焙清单见 2.1**） | `src/remotion/primitives/fx-overlay.tsx`（`Episode` 每镜渲染） | 镜头画面之上、字幕/标题/徽章之下的可选叠层：`OffthreadVideo transparent` + `trimBefore / durationInFrames`，`playbackRate=1`（不随镜头时长拉伸，与 `videoClip` 相反）；`atSec` 镜头内延迟、播完 `durationSec` 自动卸载；`mixBlendMode` 支持 `normal / screen / lighten / soft-light / overlay / hard-light / multiply` | 镜头级字段（不是 scene）：`overlay { src, atSec?, inSec?, durationSec, opacity?, blendMode? }`；`resolved.videoSrcs["<shotId>:overlay"]`；烘焙源工程 `src/hyperframes/<name>/`（`npx -y hyperframes@0.10.60 render … --format webm --fps 30`） |

### 2.1 HyperFrames 烘焙动效登记表（`overlay` 透明叠层）

> HyperFrames 目录里的动画命中后，在 `src/hyperframes/<name>/` 建源工程、烘焙成带 alpha 的透明 WebM 放进期目录 `assets/fx/`，再通过镜头级 `overlay` 叠加；**所有已烘焙 / 已验证的 HyperFrames 动画都登记在本表**（登记号与期目录 `visual-script.json → assetSummary` 的 `FX0N` 一致）。未登记在这里的 HyperFrames 动画不得进 manifest。

| 登记号 | 名称 / 来源 block | 烘焙源工程 | 产物与规格 | 画面与用法 | 使用镜头与参数（ep-01） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `FX01` | 暖色胶片漏光（`organic-light-leak-overlay`，Apache-2.0） | `src/hyperframes/organic-light-leak/` | `assets/fx/light-leak-warm.webm`；1920×1080 / 30fps / 4.0s / VP9 alpha（`TAG:ALPHA_MODE=1`）/ 约 3.2 MB | 暖色漏光氛围叠层，`blendMode:"screen"`，`opacity` 0.24–0.38；不跟口播拍点，播完即卸；用于开盖 / 按键等情绪停顿镜 | s-11 `{atSec:0.2, durationSec:4, opacity:0.38, blendMode:"screen"}`；s-38 `{atSec:0, inSec:0.8, durationSec:4, opacity:0.24, blendMode:"screen"}` |
| `FX02` | 左图飘雪（`snow`，左图裁切 / 主体避让版） | `src/hyperframes/snow/` | `assets/fx/snow-left.webm`；1920×1080 / 30fps / 4.8s / VP9 alpha（`TAG:alpha_mode=1`）/ 约 106 KB | 只给 `anime-panel/editorial` 左侧插画画框加稀疏慢雪（首尾渐隐、文字与主体留白），`blendMode:"normal"`，`opacity:0.66` | s-32 `{atSec:0.4, durationSec:4.8, opacity:0.66, blendMode:"normal"}` |

**使用与新增流程**

- 检索顺序不变：① HyperFrames 目录（`.agents/skills/hyperframes-registry/`，`npx -y hyperframes@0.10.60 catalog --query "<English>" --json`）→ ② RemotionUI 市场 → ③ 手写；检索词、命中项与最终选择记入 `visual-script.json → registryReview`。
- 新增一个 HyperFrames 叠层：建源工程 `src/hyperframes/<name>/`（GSAP 用本地 `vendor/gsap.min.js`，不引 CDN）→ `npx -y hyperframes@0.10.60 render src/hyperframes/<name> --format webm --fps 30 --quality high -o accounts/<slug>/episodes/<id>/assets/fx/<file>.webm` → `ffprobe` 确认 1920×1080 / 30fps / `TAG:ALPHA_MODE=1` → 期目录 `assetSummary.assets[]` 登记 `id:"FX0N" / role:"fx-overlay" / status:"ready" / source:"src/hyperframes/<name>（…）"` → 镜头 `overlay` 引用 → **回填本表（登记号 / 名称 / 源工程 / 规格 / 用法 / 使用镜头）**；`.hyperframes/` 状态目录不提交（已 gitignore）。
- 规范限制：1× 播放不变速、播完即卸；只做**不跟口播节拍**的氛围 / 光效；需要卡口播拍点的动效仍用 Remotion 帧驱动原语；同一视频可按不同 `atSec / inSec / opacity` 被多镜复用；换画幅或版面位置（如 `editorial` 图框换位）需重新核对遮罩 / 避让并更新本表备注。
- 源工程细节（如 FX02 因 Chromium 图形进程失败改用 CPU 逐帧绘制 + FFmpeg 编码，成品已验证、无需重生成）见各 `src/hyperframes/<name>/README.md`。

## 3. 角色层规则

- `anime-panel`：角色已画在插画里，渲染器自动隐藏角落角色层/徽章（`character.visible:false`）。
- `info-board`：渲染器自动在左下角叠加圆形 `CharacterBadge` 与底部无底白字字幕；不需要 `characterPosition` 字段。
- 固定主角来源：`theme.json → fixedAssets.character.source`（`hero-anime.png`），全期统一。

## 4. 音效 / 字幕 / 封面 / 构建

- 每镜 `sfx[]`：`{id, trigger, offsetSec}`；`id` 取 `whoosh/pop/impact/tick/paper/notify/alarm/cash/stamp/riser/heartbeat/siren/click/ding/thud`（`scripts/generate-sfx.mjs` 合成到 `public/sfx/`）。切页 `whoosh`（offset 0）+ 节点音效。
- 字幕 `subtitles[]`：无标点、每条 ≤20 字、`emphasis` 为精确子串、cue 去标点拼合逐字等于 `narration` 去标点；`narration` 保留原文标点，且 shots 拼接逐字等于 `script.md`（唯一文案源）。
- 封面 `visual-script.cover` → `python scripts/generate-cover.py <slug> <ep>` 生成 `assets/cover.png`（1920×1080）；Episode 第 0 帧显示封面、其余帧正片。
- 一键构建：`node scripts/build-episode.mjs <slug> <episode-id>`（配音 → SFX → BGM → 封面 → manifest → sync → tsc → render → 复制 `out/cover.png`）。
- TTS 分段缓存：`generate-voiceover-doubao.mjs` 按镜头文本 hash 缓存在 `<episodeDir>/cache/<序号>-<shotId>.mp3/.json`（已 `.gitignore`，长期保留不删；`--warm-cache` 只补缓存不改 `voiceover.mp3`/时间轴）；改稿时未改动镜头自动复用，只重生成新增/改动镜头并重算时间轴。
- 素材优先复用：改稿 / 重拆镜头先盘点期目录 `assets/` 已有插画与静图（一图可多镜），确实没有匹配画面才新生成并登记 `assetSummary`；临时中间产物（`*-frames/`、`*-sheet.png`、QA 截图）用完即删。
