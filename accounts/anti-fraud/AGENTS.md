# AGENTS.md — 反诈 / 黑灰产揭露（anti-fraud）

> 本文件由 `matrix-voiceover-compiler` 生成，作用域为 `accounts/anti-fraud/` 及其全部子目录（含 `episodes/`）。在本目录内生成或修改脚本、manifest、素材与 Remotion 代码时，必须同时遵守本文件与仓库根 `AGENTS.md`：根 `AGENTS.md` 的 Remotion / RemotionUI / manifest 硬约束继续有效，本文件追加该账号类型的创作与合规约束；两者冲突时，以更严格者为准。

## 1. 账号类型档案

| 项 | 值 |
| :--- | :--- |
| 类型 | 反诈 / 黑灰产揭露 |
| 平台 | 抖音、小红书、视频号、YouTube Shorts |
| 目标受众 | 普通网民、易受骗人群及其家属、关注黑灰产机制与防骗的泛知识用户 |
| 调性 | 冷峻纪实：事实先行、克制不煽情、只拆机制不教操作 |
| 转化目标 | 避坑传播 + 涨粉 + 收藏自查清单 |
| 母版来源 | `matrix-voiceover-compiler` 四层通用母版 |
| 主题默认 | `accounts/anti-fraud/theme.json`（字幕 / 配色 / 组件偏好 / 固定资产） |
| 固定资产 | `theme.json` → `fixedAssets`：人物小人 `character` + TTS 音色 `tts`，全期统一复用 |

## 2. 通用四层口播母版（换皮不换骨）

1. **钩子层（Hook）**：反常识 / 认知差切入 + 成本、门槛、收益对比 + 具体案例锚点 + 文末福利 / 彩蛋承诺（前 30 秒克制前置转发引导）。
2. **筹备层（Setup）**：核心工具 / 物料 / 前提 + 降门槛说明 + 流程步数预告（可选合规导流或防线声明）。
3. **干货层（Body · 四步法）**：`第一步 / 第二步 / 第三步 / 第四步`；每步含 **底层逻辑金句 + 极简动作 + 避坑 / 反常识细节**；阶段节点做 **资产 / 结果盘点**；末步带出 **风险 / 边界 / 兜底逻辑**。
4. **收尾层（Outro）**：举一反三升华 + 极简记忆句 + 后置 CTA（点赞 / 收藏 / 评论 / 定向转发）+ 余韵 / 彩蛋。

> 派生脚本必须能反推回同一套四层骨架：不得增删层级、不得调换顺序、不得把四步并成三步或拆成五步。

## 3. 固定类型映射规则

### 3.1 视角与人设

- **叙事视角**：第三人称案例拆解 + 第二人称风险提醒；像做完案卷梳理的复盘者，不像"圈内人"。
- **人设**：冷峻纪实拆解者——先摆事实、再拆机制、最后给防线；不猎奇、不渲染恐慌、不扮演"教你操作"的内行人。
- **语气温度**：克制、平实、有判断；关键节点用短句钉住，不喊口号。

禁用表达（命中即改写）：

- 定性敏感词：涉诈、涉黄、判刑、洗钱、诈骗团伙（未结案或泛指时）→ 改写为"灰色套路 / 涉案风险 / 法律边界"。
- 绝对化承诺：稳赚、包过、保本、零风险、必爆、单号日入过千、一定能追回。
- 作案 / 绕审诱导："我教你 / 手把手"式教学、具体话术模板、规避风控 / 封号 / 实名核验的操作步骤。
- 导流与引流：私下加微信 / QQ / Telegram、站外交易暗号、引导脱离平台交易。
- 拉踩：点名贬低竞品、特定机构或从业群体。

### 3.2 钩子改写规则

- **切口**：从"被忽视的暗流 / 反常识认知差"切入（例："你以为被骗是因为贪，其实是被一套固定节奏推着走"）。
- **锚点**：优先使用公开通报、判决或报道中的金额、比例、时间节点、道具、冲突瞬间；无来源数字不编，改写为区间或标注假设。
- **对比**：做成本 / 门槛 / 风险落差对比（例："一句台词的复制成本，对比一个家庭的损失"）。
- **承诺**：文末给"识别自查清单"或"证据留存清单"，锁定完播；前 30 秒不做转发引导，转发 CTA 后置。
- **克制**：不靠制造恐慌开局；不预告"惊天内幕"之类空泛噱头。

### 3.3 四步法术语映射

| 步 | 类型术语 | 原生动作 | 避坑 / 反常识细节 | 阶段盘点物 |
| :--- | :--- | :--- | :--- | :--- |
| 第一步 | 识局 | 拆解"人设—话术—情绪"三件套，讲清每个角色分工与说话目的 | 不只看单句台词；诱导节奏与场景切换才是识别点 | 「角色—话术—目的」拆解表 |
| 第二步 | 拆链 | 按公开案例讲清引流 → 建立信任 → 转化 → 结算的链路节点，只描述机制与风险信号 | 机制拆解不等于操作教程；不写可执行步骤，不点名可复制的作案工具 | 链路图（节点 + 风险点 + 可能留痕） |
| 第三步 | 留证 | 讲证据意识：截图、转账记录、聊天时间线、官方通报核验渠道 | 不要教人"照话术反套路"而错过第一时间止损 | 「证据留存 + 官方核验」清单 |
| 第四步 | 设防 | 给止损与兜底：立即止付 / 报警 / 平台举报 / 告知家人，带出法律边界与免责声明 | 不承诺"一定能追回"，不制造二次恐慌 | 按时间顺序排列的「止损动作卡」 |

### 3.4 风控与合规边界

- **阻断级（BLOCK，命中即禁止出稿）**：作案 / 绕审教程（具体话术模板、引流脚本、规避风控 / 封号 / 实名核验的操作步骤）；导流与引流违禁（私加微信 / QQ / Telegram、站外导购暗号、脱离平台交易）；高危违法与侵权（涉政 / 暴恐 / 极端违法、未授权使用真实肖像或隐私信息、伪造截图或假公文）。
- **告警级（WARN，需改写或人工确认）**：绝对化收益 / 承诺（稳赚、包过、保本、零风险、必爆、单号日入过千）；定性 / 敏感词（涉诈、涉黄、判刑、洗钱、诈骗团伙）；拉踩与对比（贬低竞品、点名攻击特定机构或从业群体）。
- **安全改写方向**：
  - "怎么用话术掏空男人" → "拆解情感围猎里的常见话术逻辑"
  - "保证单号日入过千" → "某测试样本在特定起号周期内的阶段表现"
  - "绕过人脸审核的方法" → "为什么真实人脸素材更容易触发审核与侵权风险"
  - "某某平台就是骗子" → "该类模式在监管通报中常见的合规争议点"
- **平台侧重**：
  - 抖音：完播、同质化、导流、涉赌涉诈；避开前 3 秒空泛、评论区引导私聊、画面含二维码 / 联系方式。
  - 小红书：种草真实性、恰饭披露、夸大功效；避开绝对化医美 / 减肥 / 暴富词、搬运水印、硬广无声明。
  - 视频号：社交传播、中老年防骗、合规边界；不制造恐慌、不给未经证实的医疗 / 投资建议。
  - YouTube Shorts：版权、仇恨言论、误导性宣称；不盗用无授权影视片段、不做标题党。
- **固定免责声明（脚本结尾 / 简介 / 置顶按需原样使用）**：`内容基于公开案例与机制拆解，旨在提升防骗识别能力，不构成法律意见；涉及具体案件以官方通报为准。`
- **强制人工复核触发**：出现具体品牌、公司、机构、公职人员或可识别个体；金额、比例、时间跨度与原始素材不一致或缺少来源；涉及未成年人、医疗健康、金融借贷或司法定性。
- 完整词库与平台规则见仓库根相对路径 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md`。

### 3.5 收尾与转化设计

- **升华**：把单个案例拔高为可复用的识别原则（例："凡是先让你脱离平台、再让你保密转账的，先停"）。
- **记忆句**：一句可复述的克制提醒（例："先停三秒，再核对来源"）。
- **后置 CTA**：点赞 + 收藏清单 + 定向转发（"转发给家里最容易相信陌生来电的人"），放在情绪收束之后。
- **置顶评论 / 结尾图**：4 条左右的「识别自查清单」或「止损动作卡」。
- **余韵 / 彩蛋**：留一句冷静提醒，不煽情、不恐吓。

### 3.6 固定资产（账号级、全期统一）

- **数据源**：`accounts/anti-fraud/theme.json` → `fixedAssets`；本账号所有 `episodes/*` 的配音与人物小人画面统一读取，不随单期更换。
- **人物小人（character）**：`fixedAssets.character { id, name, kind, source, sheet, status }`。当前绑定：`hero`（白圆头连帽卫衣主角·动漫版）→ 透明底动漫版立绘 `accounts/anti-fraud/fixed-assets/hero-anime.png`，表情设定图 `hero-anime-sheet.png`，`status: "set"`。新风格（2026-12-19 用户确认）：16:9 横屏 `1920x1080`、配色沿用本账号主题（深色 `#0B0F14` + 强调色 `#F5A524`），借鉴参考视频的“双模式”思路——奶油底大圆角动漫演绎画面（`anime-panel`，主角画在画面里，隐藏角落角色层）与深色网格信息屏（`info-board`，左下角圆形主角头像徽章）高频交替；不照搬参考视频的绿色配色。
- **TTS 音色（tts）**：`fixedAssets.tts { provider, model, voiceId, name, speed, status }`。当前绑定：`doubao`（豆包语音合成 2.0）/ `doubao-seed-tts-2.0` / `zh_male_liufei_uranus_bigtts`（刘飞 2.0，厚重成熟男声·纪实解说）/ `speed: 1.0`，`status: "set"`；生成脚本 `scripts/generate-voiceover-doubao.mjs`（Agent Plan 共用 `ARK_API_KEY`，经 `scripts/doubao_tts.py` WebSocket 接口逐镜头合成）。
- **阻断**：任一 `status` 不为 `"set"` 时，禁止生成对应配音或角色画面，先向用户确认选型并回填 `theme.json`；不得编造 id / voiceId / 路径或随机选择。
- **变更**：仅按用户明确要求改账号级 `theme.json`（并同步本节记录），对之后新期数生效；不得在单期 manifest 或 `.tsx` 中覆盖。
- **v12 出片流程**：新会话按 `.agents/skills/matrix-page-script-compiler/references/v12-production-runbook.md` 执行（原始口播 → 7 页多镜 `visual-script.json` → 动漫插画/静态图/封面 → `node scripts/build-episode.mjs anti-fraud <episode-id>` 一键出片）；成片 1920x1080 / 30fps / 3–5 分钟，含刘飞 2.0 配音、BGM、SFX、第 0 帧隐藏封面。
- 细则见 `.agents/skills/matrix-voiceover-compiler/references/fixed-assets.md`。

## 4. 代码与数据生成硬约束

1. **唯一数据源**：每期内容写入 `accounts/anti-fraud/episodes/<episode-id>/manifest.json`，经 Zod schema 校验后由 `src/Root.tsx` 按 `archetype` + `episodeId` 注册并注入 `<Composition>` props；字幕、配色、组件偏好默认读 `accounts/anti-fraud/theme.json`；禁止把口播文案、时间、字幕、素材路径、主题色值写死在 `.tsx` 中。
2. **时长动态计算**：`durationInFrames` 由该期 manifest 总时长或配音音频时长 × `useVideoConfig().fps` 计算；禁止硬编码 `30` / `60`。
3. **纯帧级动画**：只用 `useCurrentFrame()`、`interpolate(..., { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`、`spring()` 与 `<Sequence>` 驱动；禁止 CSS `transition` / `animation` / `@keyframes`、Tailwind `animate-*` / `transition-*`、`setTimeout` / `setInterval` / `requestAnimationFrame`、无种子 `Math.random()`。Tailwind 仅用于静态布局、间距、颜色。
4. **RemotionUI 只当 CLI**：先 `npx remotion-ui search -q <关键词> --json`，再 `npx remotion-ui add <component>`，从本地 `@/compositions/...`、`@/remotion/primitives/...`、`@/remotion/scenes/...` 导入；严禁从 `remotion-ui` npm 包 import 组件。
5. **素材闸门**：manifest 引用的图片 / 视频 / 音频必须真实存在于 `episodes/<episode-id>/` 或该期约定的本地资产路径；缺失立即列出缺失项并停下向用户确认，禁止假图、色块或占位文字静默渲染。
6. **合规闸门**：写或改 manifest 中的口播文案前，先按第 3.4 节与 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md` 自检；BLOCK 清零，WARN 已改写或标记人工复核。
7. **假设显式化**：补齐的默认值、未核实数字、测试条件与样本，必须写入该期 manifest 的 `assumptions[]`，不得伪装成事实。
8. **统一出片入口**：只用 `scripts/render-episode.mjs` 读取该期 `manifest.json` 渲染，输出到 `episodes/<episode-id>/out/final.mp4`；不得另写渲染脚本，不得把输出路径或 `theme.json` 路径硬编码进组件。
9. **交付验证**：`npx tsc --noEmit` 通过 → 用统一入口渲染 → 抽查至少 3 个关键帧（开头钩子、中段高潮、结尾 CTA）→ 报告 `PASS / WARN / BLOCK`、输出路径、总帧数与时长。
10. **固定资产复用**：生成配音（voiceover）与人物小人图层前，必须读 `accounts/anti-fraud/theme.json` → `fixedAssets`（`character` / `tts`）；任一 `status` 不为 `"set"` 即阻断询问。全期统一复用，禁止每期另选或在 manifest / `.tsx` 硬编码音色 id、voiceId 或角色路径。

### episodes 目录约定

```text
accounts/anti-fraud/
├── AGENTS.md              # 本文件：类型规范（继承根 AGENTS.md + 5 项映射）
├── theme.json             # 本类型默认字幕 / 配色 / 组件偏好 + 固定资产（人物小人 / TTS）
└── episodes/
    └── <episode-id>/      # 如 ep-01
        ├── script.md      # 本期口播定稿（合规复核与对照）
        ├── manifest.json  # 本期时间轴、文案、相对素材路径、assumptions
        ├── assets/        # 本期音视频 / 图片，路径与 manifest 一一对应
        └── out/final.mp4  # scripts/render-episode.mjs 渲染输出
```

> 组件与出片位置：`src/compositions/`（`remotion-ui add` 引入）、`src/remotion/primitives/`、`src/remotion/scenes/`、`scripts/render-episode.mjs`、`remotion.config.ts`。

### manifest.json 最小字段

```json
{
  "episodeId": "<episode-id>",
  "account": "anti-fraud",
  "archetype": "anti-fraud",
  "fps": 30,
  "canvas": { "width": 1080, "height": 1920 },
  "totalDurationSec": 0,
  "assets": { "voiceover": "assets/voiceover.mp3" },
  "sections": [
    { "id": "hook", "layer": "hook", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "setup", "layer": "setup", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-1", "layer": "body", "stepTerm": "识局", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-2", "layer": "body", "stepTerm": "拆链", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-3", "layer": "body", "stepTerm": "留证", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-4", "layer": "body", "stepTerm": "设防", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "outro", "layer": "outro", "startSec": 0, "endSec": 0, "text": "", "visual": "" }
  ],
  "assumptions": []
}
```

> 若仓库根已定义统一 Zod schema，以根 schema 为准，本节字段为最小集。

## 5. 禁止项速查

- ❌ 把口播、时间轴、素材路径写死在 `.tsx`。
- ❌ CSS 动画 / Tailwind 动画类 / 浏览器计时器 / 无种子随机数。
- ❌ 从 `remotion-ui` 包 import 组件；未 `search` 就直接手写可复用组件。
- ❌ 用占位图、色块、假素材冒充缺失资产。
- ❌ BLOCK 级表达、账号类型禁词、无来源数字。
- ❌ 把四层结构压扁成"开头—正文—结尾"三段式。
