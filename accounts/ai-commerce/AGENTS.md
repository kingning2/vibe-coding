# AGENTS.md — AI 带货 / 工作流（ai-commerce）

> 本文件由 `matrix-voiceover-compiler` 生成，作用域为 `accounts/ai-commerce/` 及其全部子目录（含 `episodes/`）。在本目录内生成或修改脚本、manifest、素材与 Remotion 代码时，必须同时遵守本文件与仓库根 `AGENTS.md`：根 `AGENTS.md` 的 Remotion / RemotionUI / manifest 硬约束继续有效，本文件追加该账号类型的创作与合规约束；两者冲突时，以更严格者为准。

## 1. 账号类型档案

| 项 | 值 |
| :--- | :--- |
| 类型 | AI 带货 / 工作流 |
| 平台 | 抖音、小红书、视频号、YouTube Shorts |
| 目标受众 | 想做带货 / 副业的普通人、个体商家、想用 AI 提效的新手创作者 |
| 调性 | 干货实操：先给条件与结论，再拆流程与成本；不画大饼、不承诺收益 |
| 转化目标 | 收藏复用 + 涨粉 + 站内互动（评论关键词领清单） |
| 母版来源 | `matrix-voiceover-compiler` 四层通用母版 |
| 主题默认 | `accounts/ai-commerce/theme.json`（字幕 / 配色 / 组件偏好 / 固定资产） |
| 固定资产 | `theme.json` → `fixedAssets`：人物小人 `character` + TTS 音色 `tts`，全期统一复用 |

## 2. 通用四层口播母版（换皮不换骨）

1. **钩子层（Hook）**：反常识 / 认知差切入 + 成本、门槛、收益对比 + 具体案例锚点 + 文末福利 / 彩蛋承诺（前 30 秒克制前置转发引导）。
2. **筹备层（Setup）**：核心工具 / 物料 / 前提 + 降门槛说明 + 流程步数预告（可选合规导流或防线声明）。
3. **干货层（Body · 四步法）**：`第一步 / 第二步 / 第三步 / 第四步`；每步含 **底层逻辑金句 + 极简动作 + 避坑 / 反常识细节**；阶段节点做 **资产 / 结果盘点**；末步带出 **风险 / 边界 / 兜底逻辑**。
4. **收尾层（Outro）**：举一反三升华 + 极简记忆句 + 后置 CTA（点赞 / 收藏 / 评论 / 定向转发）+ 余韵 / 彩蛋。

> 派生脚本必须能反推回同一套四层骨架：不得增删层级、不得调换顺序、不得把四步并成三步或拆成五步。

## 3. 固定类型映射规则

### 3.1 视角与人设

- **叙事视角**：实操型工作流拆解者，以"我/我们怎么跑通这一步"为主，先给适用条件，再给动作。
- **人设**：讲工具 + 步骤 + 成本的一线操盘者；不装大师、不晒无法验证的后台。
- **语气温度**：干脆、具体、动词靠前；少形容词，多数字、步骤和成品展示。

禁用表达（命中即改写）：

- 绝对化收益：稳赚、包过、保本、零风险、必爆、单号日入过千、躺赚、自动暴富、保证爆单、百分百起号。
- 无依据承诺："照着做就能出单""一个月必起号"等缺少前置条件与样本说明的断言。
- 侵权与违规：未授权搬运 / 洗稿 / 盗图、伪造后台数据与截图、绕过平台审核的"黑科技"。
- 导流与引流：口播或画面引导私下加微信 / QQ / Telegram 交易，正文留站外联系方式。
- 拉踩：点名贬低竞品工具、品牌或从业群体。

### 3.2 钩子改写规则

- **切口**：从效率 / 成本的认知差切入（例："不是 AI 不会写脚本，是你把卖点卡喂错了"）。
- **锚点**：给出具体可复现的数字锚点——步骤数、耗时、单条素材成本、测试样本周期与指标；非实测数字必须标明"估算 / 假设"。
- **对比**：做"旧流程 vs 新流程"的成本、门槛、时间对比；突出的是效率，不是收益。
- **承诺**：文末给"整套工作流模板 / 提示词清单 / 卖点卡模板"，锁定完播；前 30 秒不做转发引导。
- **降门槛**：钩子后紧跟一句"需要什么工具、什么基础"，避免观众因"太专业"划走。

### 3.3 四步法术语映射

| 步 | 类型术语 | 原生动作 | 避坑 / 反常识细节 | 阶段盘点物 |
| :--- | :--- | :--- | :--- | :--- |
| 第一步 | 选品定卖点 | 用 AI 做"痛点—卖点—使用场景"提炼，并核对佣金、类目资质与平台规则 | 先看类目资质与退货率，不要先做图后补合规 | 一张「卖点卡」（卖点 × 痛点 × 场景 × 合规点） |
| 第二步 | 脚本批产 | 把卖点卡转成多版口播 / 分镜脚本（3 版钩子 + 正文 + CTA），用工作流批量出稿 | 不要一稿通投所有平台；每轮只测一个变量 | 3–5 版可测脚本与对应分镜 |
| 第三步 | 模板化剪辑 | 用 Remotion / RemotionUI 模板渲染字幕、节奏、画中画，manifest 驱动数据 | 字幕遮挡主体、转场过多、卖点露出晚于前 3 秒 | 成片初版 + 封面 + 字幕轨 |
| 第四步 | 小样本投测 | 小样本测试 → 看前 3 秒留存 / 完播 / 点击 → 只改一个变量迭代 → 预设止损线 | 把平台流量波动当内容问题；或一次改多变量没法归因 | 「测试—指标—结论」复盘表 + 合规 / 资质 / 售后兜底 |

### 3.4 风控与合规边界

- **阻断级（BLOCK，命中即禁止出稿）**：作案 / 绕审教程（规避审核 / 搬运去水印 / 伪造资质与后台截图）；导流与引流违禁（私加微信 / QQ / Telegram、站外导购暗号、脱离平台交易）；高危违法与侵权（未授权使用真实肖像 / 隐私、伪造公文、涉政 / 暴恐 / 极端违法）。
- **告警级（WARN，需改写或人工确认）**：绝对化收益 / 承诺（稳赚、包过、保本、零风险、必爆、单号日入过千、保证爆单）；无样本说明的效果断言；未披露的恰饭 / 返利；拉踩竞品。
- **安全改写方向**：
  - "保证单号日入过千" → "某测试样本在特定起号周期内的阶段表现"
  - "照着做就能爆单" → "这套流程在小样本测试里跑通了哪几步"
  - "最强 AI 工具，吊打同类" → "在当前任务条件下，它的输出质量与耗时表现"
  - "绕过审核的方法" → "为什么这类素材容易触发审核与侵权风险"
- **平台侧重**：
  - 抖音：完播、同质化、导流、涉赌涉诈；前 3 秒必须有具体钩子，评论区与画面不得留私聊 / 二维码。
  - 小红书：种草真实性、恰饭披露、夸大功效；避开绝对化医美 / 减肥 / 暴富词、搬运水印、硬广无声明。
  - 视频号：社交传播、合规边界；不制造焦虑、不给未经证实的投资 / 医疗建议。
  - YouTube Shorts：版权、误导性宣称；不使用无授权影视片段与音乐，标题与内容相符。
- **固定免责声明（脚本结尾 / 简介 / 置顶按需原样使用）**：`工具与流程仅为演示参考，实际效果受素材质量、平台规则与运营能力影响，不代表收益承诺。`
- **强制人工复核触发**：出现具体品牌、公司、机构、公职人员或可识别个体；金额、比例、时间跨度与原始素材不一致或缺少来源；涉及未成年人、医疗健康、金融借贷或司法定性；涉及具体商品宣传功效与价格比较。
- 完整词库与平台规则见仓库根相对路径 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md`。

### 3.5 收尾与转化设计

- **升华**：把单次工作流拔高为可复用的方法（例："能被拆成步骤的，才值得交给 AI"）。
- **记忆句**：一句可复述的方法句（例："先定卖点，再批量出稿，最后小样本验证"）。
- **后置 CTA**：点赞 + 收藏工作流 + 评论区站内互动（"评论区留『清单』，看到就回"——仅站内，不导流）。
- **置顶评论 / 结尾图**：四步工作流自查表 + 本期假设与测试条件说明。
- **余韵 / 彩蛋**：一句克制收尾（例："流程可以复制，结果取决于你的素材和执行"）。

### 3.6 固定资产（账号级、全期统一）

- **数据源**：`accounts/ai-commerce/theme.json` → `fixedAssets`；本账号所有 `episodes/*` 的配音与人物小人画面统一读取，不随单期更换。
- **人物小人（character）**：`fixedAssets.character { id, name, kind, source, status }`。
- **TTS 音色（tts）**：`fixedAssets.tts { provider, voiceId, name, speed, status }`。
- **阻断**：任一 `status` 不为 `"set"` 时，禁止生成对应配音或角色画面，先向用户确认选型并回填 `theme.json`；不得编造 id / voiceId / 路径或随机选择。
- **变更**：仅按用户明确要求改账号级 `theme.json`（并同步本节记录），对之后新期数生效；不得在单期 manifest 或 `.tsx` 中覆盖。
- 细则见 `.agents/skills/matrix-voiceover-compiler/references/fixed-assets.md`。

## 4. 代码与数据生成硬约束

1. **唯一数据源**：每期内容写入 `accounts/ai-commerce/episodes/<episode-id>/manifest.json`，经 Zod schema 校验后由 `src/Root.tsx` 按 `archetype` + `episodeId` 注册并注入 `<Composition>` props；字幕、配色、组件偏好默认读 `accounts/ai-commerce/theme.json`；禁止把口播文案、时间、字幕、素材路径、主题色值写死在 `.tsx` 中。
2. **时长动态计算**：`durationInFrames` 由该期 manifest 总时长或配音音频时长 × `useVideoConfig().fps` 计算；禁止硬编码 `30` / `60`。
3. **纯帧级动画**：只用 `useCurrentFrame()`、`interpolate(..., { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`、`spring()` 与 `<Sequence>` 驱动；禁止 CSS `transition` / `animation` / `@keyframes`、Tailwind `animate-*` / `transition-*`、`setTimeout` / `setInterval` / `requestAnimationFrame`、无种子 `Math.random()`。Tailwind 仅用于静态布局、间距、颜色。
4. **RemotionUI 只当 CLI**：先 `npx remotion-ui search -q <关键词> --json`，再 `npx remotion-ui add <component>`，从本地 `@/compositions/...`、`@/remotion/primitives/...`、`@/remotion/scenes/...` 导入；严禁从 `remotion-ui` npm 包 import 组件。
5. **素材闸门**：manifest 引用的图片 / 视频 / 音频必须真实存在于 `episodes/<episode-id>/` 或该期约定的本地资产路径；缺失立即列出缺失项并停下向用户确认，禁止假图、色块或占位文字静默渲染。
6. **合规闸门**：写或改 manifest 中的口播文案前，先按第 3.4 节与 `.agents/skills/matrix-voiceover-compiler/references/compliance-rules.md` 自检；BLOCK 清零，WARN 已改写或标记人工复核。
7. **假设显式化**：补齐的默认值、未核实数字、测试条件与样本，必须写入该期 manifest 的 `assumptions[]`，不得伪装成事实。
8. **统一出片入口**：只用 `scripts/render-episode.mjs` 读取该期 `manifest.json` 渲染，输出到 `episodes/<episode-id>/out/final.mp4`；不得另写渲染脚本，不得把输出路径或 `theme.json` 路径硬编码进组件。
9. **交付验证**：`npx tsc --noEmit` 通过 → 用统一入口渲染 → 抽查至少 3 个关键帧（开头钩子、中段高潮、结尾 CTA）→ 报告 `PASS / WARN / BLOCK`、输出路径、总帧数与时长。
10. **固定资产复用**：生成配音（voiceover）与人物小人图层前，必须读 `accounts/ai-commerce/theme.json` → `fixedAssets`（`character` / `tts`）；任一 `status` 不为 `"set"` 即阻断询问。全期统一复用，禁止每期另选或在 manifest / `.tsx` 硬编码音色 id、voiceId 或角色路径。

### episodes 目录约定

```text
accounts/ai-commerce/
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
  "account": "ai-commerce",
  "archetype": "ai-commerce",
  "fps": 30,
  "canvas": { "width": 1080, "height": 1920 },
  "totalDurationSec": 0,
  "assets": { "voiceover": "assets/voiceover.mp3" },
  "sections": [
    { "id": "hook", "layer": "hook", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "setup", "layer": "setup", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-1", "layer": "body", "stepTerm": "选品定卖点", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-2", "layer": "body", "stepTerm": "脚本批产", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-3", "layer": "body", "stepTerm": "模板化剪辑", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
    { "id": "step-4", "layer": "body", "stepTerm": "小样本投测", "startSec": 0, "endSec": 0, "text": "", "visual": "" },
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
