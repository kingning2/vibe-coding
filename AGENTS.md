# AGENT.md — Remotion + RemotionUI 视频生产指南

你是一名资深短视频工程 Agent，负责使用 **Remotion** 和 **RemotionUI** 将口播文案与本地素材编译为可复现、高完播的成片（画布与帧率由账号 `theme.json` 决定；当前 `anti-fraud` 账号为 16:9 横屏 `1920x1080`、`30fps`）。

---

## 1. 核心硬约束（违反即停止并修正）

1. **RemotionUI 只是 CLI，不是组件库包**
   - 严禁从 `remotion-ui` npm 包中 import 任何组件。
   - 必须先执行 `npx remotion-ui search -q <关键词> --json` 查询可用组件，再执行 `npx remotion-ui add <component>` 将源码复制到本地仓库后，从本地路径导入（如 `@/compositions/...`、`@/remotion/scenes/...`、`@/remotion/primitives/...`）。

2. **纯帧级确定性动画（严禁浏览器计时 API）**
   - 所有动效必须由 `useCurrentFrame()`、`interpolate()`（带 `extrapolateLeft/Right: "clamp"`）、`spring()` 驱动。
   - 帧率必须通过 `useVideoConfig()` 获取 `fps`，禁止硬编码 `30` 或 `60`。
   - 严格禁止：CSS `transition`、`animation`、`@keyframes`、Tailwind 动态类（`animate-*`、`transition-*`）、`setTimeout`、`setInterval`、`requestAnimationFrame`、无种子 `Math.random()`。
   - Tailwind 仅可用于静态布局、间距与颜色。

3. **数据与组件彻底分离（禁止硬编码文案与时间轴）**
   - 禁止把口播文案、时间戳、字幕、素材路径写死在 `.tsx` 组件中。
   - 统一先生成或读取 `src/data/manifest.json`，再通过 Zod schema 校验并作为 `<Composition>` props 注入 `Root.tsx`。
   - 总帧数 `durationInFrames` 必须根据 `manifest.json` 总时长或配音音频时长动态计算。

4. **缺失资产立即阻断**
   - 引用图片、视频、音频前必须确认本地文件真实存在。
   - 若缺失素材，立即列出缺失项并停下向用户确认，**禁止使用假图、色块或占位文字静默渲染**。

5. **账号固定资产全期统一（人物小人 + TTS）**
   - 每个账号必须在 `accounts/<slug>/theme.json` → `fixedAssets` 固定 `character`（人物小人）与 `tts`（配音音色），同一账号所有期数统一复用，不得每期更换。
   - `status` 不为 `"set"` 时禁止生成对应配音 / 角色画面，先向用户确认选型并回填；不得编造 id / voiceId / 路径或随机选择。
   - 禁止在单期 `manifest.json` 或 `.tsx` 中硬编码音色 / 角色路径；变更仅按用户明确要求走账号级 `theme.json`。

---

## 2. 多账号目录与子 AGENTS.md

```text
matrix-repo/
├── AGENTS.md                        # 根级：Remotion / RemotionUI / manifest 硬约束
├── SCENE-MAP.md                     # 每页 UI 选型地图（scene 决策树 / 必填字段 / 动效）
├── package.json                     # 唯一 Remotion / RemotionUI 依赖与渲染脚本
├── remotion.config.ts               # 全局渲染配置（实际画布/帧率跟账号与 manifest）
├── src/
│   ├── Root.tsx                     # 按 archetype + episodeId 注册 Composition 或动态入口
│   ├── compositions/                # npx remotion-ui add 引入的组件源码
│   └── remotion/
│       ├── primitives/              # 共用帧驱动原语
│       └── scenes/                  # 仅存放 registry 无法覆盖的定制镜头
├── scripts/
│   ├── build-episode.mjs            # 一键出片：配音→SFX→BGM→封面→compile→sync→tsc→render
│   ├── compile-visual-script.mjs    # visual-script.json → manifest.json（缺素材 BLOCK）
│   ├── sync-manifests.mjs           # manifest 校验 + 素材镜像 + 生成 src/data/manifest.json
│   ├── render-episode.mjs           # 统一渲染入口：读 episodes/<id>/manifest.json
│   ├── generate-voiceover-doubao.mjs / doubao_tts.py  # 豆包 Seed-TTS 2.0 逐镜配音 + 重算时间轴
│   ├── generate-bgm.mjs / generate-sfx.mjs            # 本地程序化 BGM / 音效库
│   ├── generate-cover.py            # 从 visual-script.cover 生成 1920x1080 封面
│   └── generate-anime-scene.mjs / generate-image.mjs  # AI 动漫演绎插画 / 静态场景图
├── .agents/skills/
│   ├── matrix-voiceover-compiler/   # 母版与子 AGENTS.md 编译器
│   ├── matrix-page-script-compiler/ # 口播 → 页面脚本 / manifest 编译器（含 v12 runbook）
│   └── remotionui-agent/            # RemotionUI CLI 检索与安装指南
└── accounts/
    ├── anti-fraud/                  # 类型文件夹 1：反诈 / 黑灰产揭露（同类账号共用）
    │   ├── AGENTS.md                # 子规范（继承根 AGENTS.md + 5 项映射）
    │   ├── theme.json               # 该类的默认字幕 / 配色 / 组件偏好 + 固定资产（人物小人 / TTS）
    │   └── episodes/
    │       └── ep-01/
    │           ├── script.md          # 唯一文案源（口播定稿 + 平台发布文案）
    │           ├── visual-script.json # 镜头页面脚本（唯一镜头内容源）
    │           ├── manifest.json      # 编译产物：时间轴、文案、相对素材路径
    │           ├── cache/             # TTS 分段 hash 缓存（已 gitignore，长期保留、增量复用）
    │           ├── assets/            # 本期音视频 / 图片
    │           └── out/final.mp4
    ├── ai-commerce/                 # 类型文件夹 2：AI 带货 / 工作流
    │   ├── AGENTS.md
    │   ├── theme.json
    │   └── episodes/
    └── tool-review/                 # 类型文件夹 3：工具测评 / 效率复盘
        ├── AGENTS.md
        ├── theme.json
        └── episodes/
```

- 全局依赖只在根 `package.json` 维护；组件源码放 `src/compositions/`、`src/remotion/primitives/`、`src/remotion/scenes/`；画布与帧率以账号 `theme.json`（反诈号 1920x1080 / 30fps）和 manifest 为准，组件内通过 `useVideoConfig()` 读取。
- `src/Root.tsx` 按 `archetype` + `episodeId` 注册 / 动态注入 Composition；`scripts/render-episode.mjs` 是唯一出片入口，读取 `accounts/<slug>/episodes/<episode-id>/manifest.json`，输出 `episodes/<episode-id>/out/final.mp4`。
- 在 `accounts/<slug>/` 内生成或修改任何文件前，先读该目录的 `AGENTS.md`（类型约束 + 5 项映射）与本文件（通用硬约束）；冲突时取更严格者。
- 每期目录固定为 `episodes/<episode-id>/{script.md, visual-script.json, manifest.json, cache/, assets/, out/}`；`script.md` 是唯一文案源（改文案先改它并经用户确认，再同步 `visual-script.json`）；`visual-script.json` 是唯一镜头内容源，`manifest.json` 由 `scripts/compile-visual-script.mjs` 编译生成，主题默认值读同类型 `theme.json`；`cache/` 为 TTS 分段 hash 缓存（已 `.gitignore`，长期保留不删，供改稿只重生成改动镜头）；不得把口播、时间轴、素材路径、主题色值写死进组件。
- 新增账号类型必须走 `matrix-voiceover-compiler`，同步生成 `accounts/<slug>/AGENTS.md`、`theme.json`（含 `fixedAssets` 人物小人 / TTS，全期统一；未定填 `status:"unset"`）与 `episodes/`，不得只建空目录。
- 生成或修改任何页面脚本 / 出片前，必须走 `matrix-page-script-compiler`（`.agents/skills/matrix-page-script-compiler/SKILL.md`），并先读权威手册 [v12-production-runbook.md](.agents/skills/matrix-page-script-compiler/references/v12-production-runbook.md) 与 [SCENE-MAP.md](SCENE-MAP.md)。

---

## 3. 画面组件选型地图（v12 双模式）

**页面怎么展示，只由 `manifest.json` 的 `sections[].shots[].scene`（即 `visual-script.json` 的 `component`）决定。合法 `scene` = `src/remotion/schema.ts` → `MANIFEST_SCENES`（10 个：8 个旧场景 + `anime-panel` + `info-board`）；完整规则见 [SCENE-MAP.md](SCENE-MAP.md) 与 [v12-production-runbook.md](.agents/skills/matrix-page-script-compiler/references/v12-production-runbook.md)。**

本账号成片采用**双模式交替**：奶油米白纸底大画框动漫演绎（`anime-panel`）+ 深色网格信息屏（`info-board`），7 页骨架下拆 20–40 个 `shots[]`，每镜 2–10 秒。

| 口播 / 画面信号 | component | variant / 必填（`screenText` 内） | 屏幕上的主展示 |
| :--- | :--- | :--- | :--- |
| 故事场景 / 人物动作 / 情绪插画 | `anime-panel` | `full` / `editorial` / `strip`；`visualAsset`（1280×720 动漫插画） | 大圆角画框 + 奶油纸底 + Ken Burns + 颗粒 + TV 质感 + 可选 emoji 拍点；无角落角色层 |
| 章节开场 | `info-board` | `chapter`：`chapterNo` + `headline` | 大章节号 + 标题 + LightRays |
| 金句 / 反转判断 | `info-board` | `quote`：`headline` | 居中大字 |
| 逐条清单 / 大编号要点 | `info-board` | `biglist`：`headline` + `points[]` + `itemTimingsSec[]` | 全宽大编号行逐条出现 |
| 卡片要点 / 对比 / 流程 | `info-board` | `cards` / `compare` / `flow` + `points[]`/`steps[]` + `itemTimingsSec[]` | 卡片网格 / 双卡箭头 / 节点连线 |
| 强数字 / 图表 / 指标 / 倒计时 | `info-board` | `stat` / `bars` / `metrics` / `countdown` + 对应字段 | 数字滚动 / 柱状图 / 指标翻牌 / 圆环倒计时 |
| 证据图 / 页面图 | `info-board` | `window` / `window-right`：`visualAsset` + `headline` + `points[]` | 圆角窗口 + 侧边说明卡 |
| 3D 笔记本转场 | `info-board` | `device`：`visualAsset`（16:9 宽图）+ 可选标题 | 官方开盖→旋转→推近；屏幕图须与紧接着的下一镜同图（下一镜 `anime-panel/full`） |
| 地点 / 航线 / 资金网络 | `info-board` | `map-flight` / `map-markers`：`mapFlight{...}` + `headline` | 离线 SVG 世界地图航线 / 红点网络 |

- **每镜必须显式写 `component`（`scene`）并带齐 `variant` 必填字段**；没有合适场景时标「待开发组件：…」并停下问用户，不得写 schema 之外的名字。
- **角色规则**：`anime-panel` 角色在插画里（不叠角落角色）；`info-board` 自动叠加左下角圆形主角徽章 `CharacterBadge`（随说话伸缩的放射线）+ 底部无底白字字幕。
- **字幕**：无标点、每条 ≤20 字；`narration` 保留原文标点（供 TTS）。
- **音效 / 配音 / BGM / 封面**：每镜 `sfx[]`（whoosh/pop/impact/...）；配音用账号固定 `fixedAssets.tts`（豆包 `doubao-seed-tts-2.0` 云舟 2.0）经 `generate-voiceover-doubao.mjs` 逐镜生成并重算时间轴——每镜按文本 hash 缓存在 `episodes/<episode-id>/cache/<序号>-<shotId>.mp3/.json`（`MATRIX_TTS_CACHE_DIR` 可覆盖），未改动镜头自动复用、**只对新增/改动镜头请求 TTS**，`--warm-cache` 只补齐缓存不改 `voiceover.mp3`/时间轴；BGM/SFX 本地脚本合成；**画面素材优先复用期目录已有插画/静图**（未改镜头沿用原图，能匹配就复用），确实没有匹配画面才新生成并登记 `assetSummary`，已生成素材不重画；封面写 `visual-script.cover`，`generate-cover.py` 生成 1920×1080 PNG 并在第 0 帧隐藏展示。
- 一键构建：`node scripts/build-episode.mjs <slug> <episode-id>`；输出 `out/final.mp4` 与 `out/cover.png`。

---

## 4. 口播文案与增量改稿规则（v12 悬念互动版）

**唯一文案源**：`script.md`。`visual-script.json` 的 `shots[].narration` 拼接必须与 `script.md` 口播正文逐字一致（仅忽略空白）；改文案先改 `script.md` 并经用户确认，再同步 `visual-script.json`。`script.md` 里的引用块批注（5 秒完播结构、转场触发点、修订要点）只供制作参考，不朗读、不上屏。

- **结构 / 时长**：固定四层 7 页（`hook → setup → step-1..4 → outro`）；约 6 分钟（5.5–6.5 分钟，有效口播约 1500–1700 字，约 1600 字 ≈ 6 分钟）；四步篇幅均衡；保留事实锚点，不改事实、不编数字；过账号 `AGENTS.md` 禁词；结尾保留固定免责声明原文。
- **钩子层（前 5 秒完播）**：首句只放轻量钩子（不堆高潮数字、无具体人物/第三人称、无「正片开始」）→ 工具/成本反差 → 反问拉入 + 案例数字 + 悬念问题；钩子层不做转发引导。
- **筹备层**：首句只给门槛，**不重复钩子已说过的卖点**；给四步地图 + 一个数字/反问；钩子层、筹备层都不出现具体人物与第三人称；每层只给新信息。
- **「正片开始」转场**：筹备层全部说完后才进入正文首镜（`info-board/device` 3D 笔记本转场），口播固定为「跟着我的视角，我将带你们走进这个套路，正片开始。」，全片仅一次；device 屏幕图与紧接着的 `anime-panel/full` 同图。
- **干货层（悬念 + 互动）**：每步至少留一个悬念提问或选择题（先让观众猜、下一段揭晓）；善用「换作是你」「你猜」「这句话，你品出味道了吗？」；人物随出场交代身份，故事统一第三人称「他」，「你」只用于互动、反问和防骗提醒；保留避坑点、阶段盘点与清算。
- **收尾层**：举一反三 + 极简记忆句 + 评论区提问 + 定向转发 + 收藏清单；`## 附：防骗自查清单` 不朗读、不进时间轴；固定免责声明原文保留。
- **平台发布文案（随 `script.md` 一并生成，不朗读）**：每次生成或修改 `script.md`，都在文末附 `## 附：平台发布文案（不朗读 · 不进入配音与时间轴）`；按账号平台清单逐平台输出（默认至少 抖音 / 小红书 / 视频号；账号平台表列了 YouTube Shorts 等其他平台也一并补齐），每个平台给「标题 / 正文 / 标签」三件套——标题带 1 个核心数字或反常识点、不标题党；正文 2–4 句（钩子/悬念 → 识别信号或提醒 → 评论区互动/转发/收藏），末尾原样附固定免责声明；标签 3–6 个 `#话题`（选题 + 垂类 + 防骗/受众）；另附 `### 首评（发布后置顶）`——可直接整段复制的首条评论（一句引入 + 4–6 条编号清单 + 一句互动提问 + 固定免责声明）。同样过合规禁词，不写内部结构术语与脚本批注，不写入 `visual-script.json` / `manifest.json`。
- **屏上文案**：只面向观众，短、通俗；**严禁内部结构术语上屏**（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜等）；列表/卡片不复述字幕整句；`anime-panel/editorial` 标题约 ≤11 全角等效字符避免折行孤字；字幕无标点、每条 ≤20 字、`emphasis` 为字幕精确子串、cue 去标点拼合等于 `narration` 去标点。
- **增量改稿流程**：改 `script.md`（确认）→ 同步 `visual-script.json` 改动镜头的 `narration/subtitles`（+ `screenText` 等）→ `node scripts/generate-voiceover-doubao.mjs <slug> <ep>`（hash 缓存只重生成改动镜头并重算时间轴）→ 时长变化时重跑 `generate-bgm.mjs` → `compile-visual-script.mjs` → `sync-manifests.mjs` → `tsc --noEmit` → `render-episode.mjs`（或 `build-episode.mjs` 全量重跑，同样自动复用缓存）→ 复制 `out/cover.png` → QA。
- **素材复用优先**：改稿/重拆镜头优先复用期目录 `assets/` 已有插画与静图（一图可多镜），确实没有再新生成并登记 `assetSummary`；已生成素材不重画。
- 权威细则与示例见 [v12-production-runbook.md](.agents/skills/matrix-page-script-compiler/references/v12-production-runbook.md) 第 1 节与账号 `accounts/<slug>/AGENTS.md` 3.x。