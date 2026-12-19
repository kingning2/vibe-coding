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
│   ├── generate-anime-scene.mjs / generate-image.mjs  # AI 动漫演绎插画 / 静态场景图
│   └── generate-visual.mjs / generate-character-*.mjs # 旧版分镜/角色素材脚本（兼容保留）
├── .agents/skills/
│   ├── matrix-voiceover-compiler/   # 母版与子 AGENTS.md 编译器
│   ├── matrix-page-script-compiler/ # 口播 → 页面脚本 / manifest 编译器（含 scene-catalog）
│   └── remotionui-agent/            # RemotionUI CLI 检索与安装指南
└── accounts/
    ├── anti-fraud/                  # 类型文件夹 1：反诈 / 黑灰产揭露（同类账号共用）
    │   ├── AGENTS.md                # 子规范（继承根 AGENTS.md + 5 项映射）
    │   ├── theme.json               # 该类的默认字幕 / 配色 / 组件偏好 + 固定资产（人物小人 / TTS）
    │   └── episodes/
    │       └── ep-01/
    │           ├── script.md
    │           ├── manifest.json    # 本期时间轴、文案、相对素材路径
    │           ├── assets/          # 本期音视频 / 图片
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
- 每期目录固定为 `episodes/<episode-id>/{script.md, visual-script.json, manifest.json, assets/, out/}`；`visual-script.json` 是唯一内容源，`manifest.json` 由 `scripts/compile-visual-script.mjs` 编译生成，主题默认值读同类型 `theme.json`；不得把口播、时间轴、素材路径、主题色值写死进组件。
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
- **音效 / 配音 / BGM / 封面**：每镜 `sfx[]`（whoosh/pop/impact/...）；配音用账号固定 `fixedAssets.tts`（豆包 `doubao-seed-tts-2.0` 刘飞 2.0）经 `generate-voiceover-doubao.mjs` 逐镜生成并重算时间轴；BGM/SFX 本地脚本合成；封面写 `visual-script.cover`，`generate-cover.py` 生成 1920×1080 PNG 并在第 0 帧隐藏展示。
- 一键构建：`node scripts/build-episode.mjs <slug> <episode-id>`；输出 `out/final.mp4` 与 `out/cover.png`。