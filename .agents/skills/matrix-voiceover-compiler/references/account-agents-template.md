# 子 AGENTS.md 模板（accounts/<slug>/AGENTS.md）

> 由 `matrix-voiceover-compiler` 编译固定账号类型时套用。`{{...}}` 为必须替换的槽位；表格行数可增删，但四层结构、四步法、合规边界、代码硬约束四块不可省略。

```markdown
# AGENTS.md — {{TYPE_NAME}}（{{SLUG}}）

> 本文件由 `matrix-voiceover-compiler` 生成，作用域为 `accounts/{{SLUG}}/` 及其全部子目录（含 `episodes/`）。在本目录内生成或修改脚本、manifest、素材与 Remotion 代码时，必须同时遵守本文件与仓库根 `AGENTS.md`：根 `AGENTS.md` 的 Remotion / RemotionUI / manifest 硬约束继续有效，本文件追加该账号类型的创作与合规约束；两者冲突时，以更严格者为准。

## 1. 账号类型档案

| 项 | 值 |
| :--- | :--- |
| 类型 | {{TYPE_NAME}} |
| 平台 | {{PLATFORMS}} |
| 目标受众 | {{AUDIENCE}} |
| 调性 | {{TONE}} |
| 转化目标 | {{CONVERSION_GOAL}} |
| 母版来源 | `matrix-voiceover-compiler` 四层通用母版 |
| 主题默认 | `accounts/{{SLUG}}/theme.json`（字幕 / 配色 / 组件偏好 / 固定资产） |
| 固定资产 | `theme.json` → `fixedAssets`：人物小人 `character` + TTS 音色 `tts`，全期统一复用 |

## 2. 通用四层口播母版（换皮不换骨）

1. **钩子层（Hook）**：反常识 / 认知差切入 + 成本、门槛、收益对比 + 具体案例锚点 + 文末福利 / 彩蛋承诺（前 30 秒克制前置转发引导）。
2. **筹备层（Setup）**：核心工具 / 物料 / 前提 + 降门槛说明 + 流程步数预告（可选合规导流或防线声明）。
3. **干货层（Body · 四步法）**：`第一步 / 第二步 / 第三步 / 第四步`；每步含 **底层逻辑金句 + 极简动作 + 避坑 / 反常识细节**；阶段节点做 **资产 / 结果盘点**；末步带出 **风险 / 边界 / 兜底逻辑**。
4. **收尾层（Outro）**：举一反三升华 + 极简记忆句 + 后置 CTA（点赞 / 收藏 / 评论 / 定向转发）+ 余韵 / 彩蛋。

> 派生脚本必须能反推回同一套四层骨架：不得增删层级、不得调换顺序、不得把四步并成三步或拆成五步。

## 3. 固定类型映射规则

### 3.1 视角与人设

{{PERSPECTIVE_AND_PERSONA}}

禁用表达（命中即改写）：

{{FORBIDDEN_EXPRESSIONS}}

### 3.2 钩子改写规则

{{HOOK_RULES}}

### 3.3 四步法术语映射

| 步 | 类型术语 | 原生动作 | 避坑 / 反常识细节 | 阶段盘点物 |
| :--- | :--- | :--- | :--- | :--- |
{{FOUR_STEPS_TABLE}}

### 3.4 风控与合规边界

- **阻断级（BLOCK，命中即禁止出稿）**：{{BLOCK_RULES}}
- **告警级（WARN，需改写或人工确认）**：{{WARN_RULES}}
- **安全改写方向**：{{SAFE_REWRITES}}
- **平台侧重**：{{PLATFORM_FOCUS}}
- **固定免责声明（脚本/简介/置顶按需原样使用）**：`{{DISCLAIMER}}`
- **强制人工复核触发**：出现具体品牌 / 公司 / 机构 / 公职人员 / 可识别个体；金额、比例、时间跨度与原始素材不一致或缺少来源；涉及未成年人、医疗健康、金融借贷或司法定性。
- 完整词库与平台规则见仓库根相对路径 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md`。

### 3.5 收尾与转化设计

{{OUTRO_AND_CONVERSION}}

### 3.6 固定资产（账号级、全期统一）

- **数据源**：`accounts/{{SLUG}}/theme.json` → `fixedAssets`；本账号所有 `episodes/*` 的配音与人物小人画面统一读取，不随单期更换。
- **人物小人（character）**：`fixedAssets.character { id, name, kind, source, sheet?, status }`（`sheet` 可选，三视图 / 参考设定图）。
- **TTS 音色（tts）**：`fixedAssets.tts { provider, voiceId, name, speed, status }`。
- **阻断**：任一 `status` 不为 `"set"` 时，禁止生成对应配音或角色画面，先向用户确认选型并回填 `theme.json`；不得编造 id / voiceId / 路径或随机选择。
- **变更**：仅按用户明确要求改账号级 `theme.json`（并同步本节记录），对之后新期数生效；不得在单期 manifest 或 `.tsx` 中覆盖。
- 细则见 `.agents/skills/matrix-voiceover-compiler/references/fixed-assets.md`。

### 3.7 口播文案写法（v12 悬念互动版；与账号专属要求 / 所选风格文件冲突时取更严格者）

- **唯一文案源**：`accounts/{{SLUG}}/episodes/<episode-id>/script.md`；`visual-script.json` 的 `shots[].narration` 拼接必须与 `script.md` 口播正文逐字一致（仅忽略空白）。改文案先改 `script.md` 并经用户确认，再同步 `visual-script.json`；`script.md` 的引用块批注（5 秒完播结构、转场触发点、修订要点）只供制作，不朗读、不上屏。
- **结构与体量**：固定四层（钩子 → 筹备 → 干货四步 → 收尾）；目标约 6 分钟（5.5–6.5 分钟，有效口播约 1500–1700 字），四步篇幅均衡、单步不堆砌；保留事实锚点，不改事实、不编数字；过 3.4 禁词；固定免责声明原样保留。
- **钩子层（前 5 秒完播）**：首句只放轻量钩子（不堆高潮数字、无具体人物与第三人称、无「正片开始」）→ 工具 / 成本反差 → 反问拉入 + 案例数字 + 一个「为什么」的悬念；钩子层不做转发引导。
- **筹备层**：首句只给门槛，**不重复钩子已说过的卖点**；给四步地图 + 一个数字/反问；钩子层、筹备层不出现具体人物与第三人称；每层只给新信息。
- **「正片开始」转场**：筹备层全部说完后，正文首镜（`info-board/device` 3D 笔记本转场）固定口播「跟着我的视角，我将带你们走进这个套路，正片开始。」，全片仅一次；屏幕图与下一镜 `anime-panel/full` 同图。
- **干货层（悬念 + 互动）**：每步至少留一个悬念提问或选择题（先让观众猜、下一段揭晓）；善用「换作是你」「你猜」「这句话，你品出味道了吗？」；人物随出场交代身份，故事统一第三人称「他」，「你」只用于互动、反问和防骗提醒；保留避坑点、阶段盘点与清算。
- **收尾层**：举一反三 + 极简记忆句 + 评论区提问 + 定向转发 + 收藏清单；附录自查清单不朗读、不进时间轴。
- **平台发布文案（随 `script.md` 一并生成，不朗读）**：每次生成或修改 `script.md`，都在文末附 `## 附：平台发布文案（不朗读 · 不进入配音与时间轴）`，按本账号 `AGENTS.md` 平台清单逐平台输出（默认至少 抖音 / 小红书 / 视频号；平台表另有 YouTube Shorts 等也补齐），每个平台给「标题 / 正文 / 标签」三件套——标题带 1 个核心数字或反常识点、不标题党；正文 2–4 句（钩子/悬念 → 识别信号或提醒 → 评论区互动/转发/收藏），末尾原样附固定免责声明；标签 3–6 个 `#话题`（选题 + 垂类 + 防骗/受众）；另附 `### 首评（发布后置顶）`——可直接粘贴的首条评论（一句引入 + 4–6 条编号清单，可复用附录自查清单 + 一句互动提问 + 固定免责声明）。同样过 3.4 禁词与平台侧重，不写内部结构术语，不写入 `visual-script.json` / `manifest.json`。
- **屏上文案**：只面向观众，短、通俗；**严禁内部结构术语上屏**（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜等）；列表/卡片不复述字幕整句；`anime-panel/editorial` 标题约 ≤11 全角等效字符避免折行孤字；字幕无标点、每条 ≤20 字、`emphasis` 为字幕精确子串、cue 去标点拼合等于 `narration` 去标点。
- **增量改稿与复用**：改 `script.md`（确认）→ 同步 `visual-script.json` 改动镜头的 `narration / subtitles / screenText` → `node scripts/generate-voiceover-doubao.mjs {{SLUG}} <episode-id>`（`cache/` 中未改动分段按文本 hash 自动复用，只重生成改动镜头并重算时间轴）→ 时长变化时重跑 `generate-bgm.mjs` → `compile` → `sync` → `tsc --noEmit` → `render-episode` → 复制 `out/cover.png` → QA；素材优先复用 `assets/` 已有插画/静图，确实没有再生成并登记 `assetSummary`。

## 4. 代码与数据生成硬约束

1. **唯一数据源**：每期内容写入 `accounts/{{SLUG}}/episodes/<episode-id>/manifest.json`，经 Zod schema 校验后由 `src/Root.tsx` 按 `archetype` + `episodeId` 注册并注入 `<Composition>` props；字幕、配色、组件偏好默认读 `accounts/{{SLUG}}/theme.json`；禁止把口播文案、时间、字幕、素材路径、主题色值写死在 `.tsx` 中。
2. **时长动态计算**：`durationInFrames` 由该期 manifest 总时长或配音音频时长 × `useVideoConfig().fps` 计算；禁止硬编码 `30` / `60`。
3. **纯帧级动画**：只用 `useCurrentFrame()`、`interpolate(..., { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`、`spring()` 与 `<Sequence>` 驱动；禁止 CSS `transition` / `animation` / `@keyframes`、Tailwind `animate-*` / `transition-*`、`setTimeout` / `setInterval` / `requestAnimationFrame`、无种子 `Math.random()`。Tailwind 仅用于静态布局、间距、颜色。
4. **RemotionUI 只当 CLI**：先 `npx remotion-ui search -q <关键词> --json`，再 `npx remotion-ui add <component>`，从本地 `@/compositions/...`、`@/remotion/primitives/...`、`@/remotion/scenes/...` 导入；严禁从 `remotion-ui` npm 包 import 组件。
5. **素材闸门**：manifest 引用的图片 / 视频 / 音频必须真实存在于 `episodes/<episode-id>/` 或该期约定的本地资产路径；缺失立即列出缺失项并停下向用户确认，禁止假图、色块或占位文字静默渲染。
6. **合规闸门**：写或改 manifest 中的口播文案前，先按第 3.4 节与 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md` 自检；BLOCK 清零，WARN 已改写或标记人工复核。
7. **假设显式化**：补齐的默认值、未核实数字、测试条件与样本，必须写入该期 manifest 的 `assumptions[]`，不得伪装成事实。
8. **统一出片入口**：只用 `scripts/render-episode.mjs` 读取该期 `manifest.json` 渲染，输出到 `episodes/<episode-id>/out/final.mp4`；不得另写渲染脚本，不得把输出路径或 `theme.json` 路径硬编码进组件。
9. **交付验证**：`npx tsc --noEmit` 通过 → 用统一入口渲染 → 抽查至少 3 个关键帧（开头钩子、中段高潮、结尾 CTA）→ 报告 `PASS / WARN / BLOCK`、输出路径、总帧数与时长。
10. **固定资产复用**：生成配音（voiceover）与人物小人图层前，必须读 `accounts/{{SLUG}}/theme.json` → `fixedAssets`（`character` / `tts`）；任一 `status` 不为 `"set"` 即阻断询问。全期统一复用，禁止每期另选或在 manifest / `.tsx` 硬编码音色 id、voiceId 或角色路径。

### episodes 目录约定

```text
accounts/{{SLUG}}/
├── AGENTS.md              # 本文件：类型规范（继承根 AGENTS.md + 5 项映射）
├── theme.json             # 本类型默认字幕 / 配色 / 组件偏好 + 固定资产（人物小人 / TTS）
└── episodes/
    └── <episode-id>/      # 如 ep-01
        ├── script.md          # 本期口播定稿（唯一文案源：口播 + 自查清单 + 平台发布文案）
        ├── visual-script.json # 镜头页面脚本（唯一镜头内容源）
        ├── manifest.json      # 编译产物：本期时间轴、文案、相对素材路径、assumptions
        ├── cache/             # TTS 分段 hash 缓存（已 gitignore，长期保留、增量复用）
        ├── assets/            # 本期音视频 / 图片，路径与 manifest 一一对应
        └── out/final.mp4      # scripts/render-episode.mjs 渲染输出
```

> 组件与出片位置：`src/compositions/`（`remotion-ui add` 引入）、`src/remotion/primitives/`、`src/remotion/scenes/`、`scripts/render-episode.mjs`、`remotion.config.ts`。

### manifest.json 最小字段

```json
{
  "episodeId": "<episode-id>",
  "account": "{{SLUG}}",
  "archetype": "{{SLUG}}",
  "fps": 30,
  "canvas": { "width": 1080, "height": 1920 },
  "totalDurationSec": 0,
  "assets": { "voiceover": "assets/voiceover.mp3" },
  "sections": [
    { "id": "hook", "layer": "hook", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "setup", "layer": "setup", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-1", "layer": "body", "stepTerm": "{{STEP_1_TERM}}", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-2", "layer": "body", "stepTerm": "{{STEP_2_TERM}}", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-3", "layer": "body", "stepTerm": "{{STEP_3_TERM}}", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-4", "layer": "body", "stepTerm": "{{STEP_4_TERM}}", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "outro", "layer": "outro", "startSec": 0, "endSec": 0, "text": "", "visual": "" }
  ],
  "assumptions": []
}
```

> 若仓库根已定义统一 Zod schema，以根 schema 为准，本节字段为最小集。

### theme.json 最小字段（同目录，随 `AGENTS.md` 一并生成）

```json
{
  "schemaVersion": 1,
  "slug": "{{SLUG}}",
  "name": "{{TYPE_NAME}}",
  "canvas": { "width": 1080, "height": 1920, "fps": 30 },
  "palette": { "background": "", "surface": "", "text": "", "muted": "", "accent": "", "warning": "", "danger": "" },
  "typography": { "titleFont": "", "bodyFont": "", "titleWeight": 800, "bodyWeight": 500, "titleSizePx": 84, "bodySizePx": 52, "lineHeight": 1.3 },
  "captions": { "position": "bottom", "safeBottomPx": 240, "maxLines": 2, "maxCharsPerLine": 15, "color": "", "highlightColor": "", "background": "", "emphasisUnit": "keyword", "style": "" },
  "components": { "preferred": [{ "role": "hook", "kind": "" }], "avoid": [] },
  "fixedAssets": {
    "character": { "id": "", "name": "", "kind": "", "source": "", "sheet": "", "status": "unset" },
    "tts": { "provider": "", "voiceId": "", "name": "", "speed": 1.0, "status": "unset" }
  },
  "motion": { "pace": "", "defaultTransition": "cut", "maxTransitionFrames": 8 }
}
```

> `theme.json` 承载默认视觉 / 字幕 / 组件偏好与账号固定资产（`fixedAssets.character` 人物小人、`fixedAssets.tts` 配音音色）；视角、禁词、四步术语等固定映射参数写在 `AGENTS.md` 内，不放进 `theme.json`。`fixedAssets` 未确定时 `status` 写 `"unset"`，不得省略字段。

## 5. 禁止项速查

- ❌ 把口播、时间轴、素材路径写死在 `.tsx`。
- ❌ CSS 动画 / Tailwind 动画类 / 浏览器计时器 / 无种子随机数。
- ❌ 从 `remotion-ui` 包 import 组件；未 `search` 就直接手写可复用组件。
- ❌ 用占位图、色块、假素材冒充缺失资产。
- ❌ BLOCK 级表达、账号类型禁词、无来源数字。
- ❌ 把四层结构压扁成"开头—正文—结尾"三段式。
```
