> ⚠️ 旧版参考：当前生效规范（1920x1080 双模式 anime-panel / info-board、豆包 TTS、BGM/SFX、封面第 0 帧、build-episode）以 [v12-production-runbook.md](v12-production-runbook.md) 为准；本文仅作旧字段/历史参考。

# 场景组件库（scene catalog）

本仓库 `src/remotion/schema.ts` 的 `MANIFEST_SCENES` 只允许以下 8 个 `scene` 值。所有场景都从 manifest section 字段取数，主题色 / 字体由 `theme.json` 注入，页面脚本不得另设新场景名或改组件代码。

> 一页式决策树 / 口播信号速查 / 红线见仓库根 [SCENE-MAP.md](../../../../SCENE-MAP.md)；本文档是字段级完整规格。

## 1. 选型速查

| scene | 组件文件 | 适用场面 | 必填字段 | 可选字段 | 关键约束 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `hook-card` | `src/remotion/scenes/hook-card` | 钩子层开场：案卷式大标题 + 事实锚点 | `headline` | `kicker`, `subtitle`, `emphasis` | `emphasis` 必须是 `headline` 子串；`headline` 可含 `\n`，最多 2 行 |
| `timeline-steps` | `src/remotion/scenes/timeline-steps` | 筹备层四步预告 / 步骤总览 | `steps` ≥2（或 body 步的 `stepTerm` ≥2 自动推导） | `headline`, `kicker` | 组件最多渲染前 5 条（`slice(0, 5)`）；每步 `title` 短、`description` 一句 |
| `feature-list` | `src/remotion/scenes/feature-list` | 要点清单 / 避坑点 / 证据清单 / 链路节点 | `points` ≥1 | `headline`, `kicker` | 建议 2–5 条；每条 `string` 或 `{ label, detail? }`；`label` ≤14 字、`detail` ≤28 字 |
| `stat-card` | `src/remotion/scenes/stat-card` | 强数字页：金额、时长、比例、规模对比 | `stat.value`（number） | `stat.max/prefix/suffix/decimals/label/caption/delta/deltaSuffix`, `headline`, `subtitle` | `value` 必须是口播真实数字；`label` 缺省用 `headline`，`caption` 缺省用 `subtitle`；没有来源的 `delta` 不填 |
| `auto-fit-title` | `src/remotion/scenes/auto-fit-title` | 单句金句 / 反常识判断 / 转折 / 纯标题页 | `headline` 或 `stepTerm` | `subtitle` | 主标题会被自动缩放适配安全区，避免超过 ~20 字 |
| `end-card` | `src/remotion/scenes/end-card` | 收尾层：记忆句 + CTA + 免责声明 / 清单 | `headline`, `cta` | `kicker`, `subtitle`, `url`, `handles` | 没有真实 `url` / `handles` 就省略，不要编造账号或地址 |
| `media-card` | `src/remotion/scenes/media-card` | 有画面素材的页：**单张静态动漫插画**展示（场景/实物/证据） | `visualAsset`（期目录内文件真实存在，推荐 `.png` 静态图） | `headline`, `kicker`, `subtitle` | 图片面板在画面中上部，主角（动态 GIF）站左下或右下角；**主角不得挡住图片**；场景/实物不做 GIF，GIF 只属于主角动画 |
| `talk-stage` | `src/remotion/scenes/talk-stage` | 纯讲解页：没有图片 / GIF 要展示，角色主讲 | 无（配 `characterPosition: "center"`） | `headline`, `kicker`, `subtitle` | 文字只放顶部区域，中间留给主角；不要再设 `visualAsset` |
| （无 scene） | `episode/index.tsx` 的 `SectionVisual` 回退 | 旧式整屏图片页（保留兼容） | `visualAsset`（文件存在） | — | 仅在未写 `scene` 时生效；新页面脚本统一改用 `media-card` |

## 2. 默认回退逻辑（`pickScene`，勿依赖隐式回退）

`section.scene` 存在且该场景数据齐全时优先用它；否则按以下顺序回退：

1. `layer === "hook"` 且有 `headline` → `hook-card`
2. `layer === "setup"` 且步骤数 ≥2 → `timeline-steps`
3. `layer === "outro"` 且有 `headline` 且（`cta` 或 `handles`）→ `end-card`
4. 有 `points` → `feature-list`
5. 有 `stat` → `stat-card`
6. 有 `headline` 或 `stepTerm` → `auto-fit-title`
7. 否则 → 无文本场景，仅有 `visualAsset` 时才出画

**结论**：页面脚本里每页都要**显式写 `scene`** 并带齐对应必填字段；有图页写 `media-card`，纯讲解页写 `talk-stage`。

## 3. 主角调度（characterPosition）与过渡

主角由 `theme.json` → `fixedAssets.character` 提供（反诈号为透明底 `hero`），`manifest.useCharacter: true` 时全片常驻，层叠在场景之上、字幕之下。位置由每页 `characterPosition` 决定：

| 页面类型 | `characterPosition` | 画面表现 |
| :--- | :--- | :--- |
| 有图 / GIF 页（`media-card`） | `bottom-left`（默认）或 `bottom-right` | 主角站在左下角或右下角，不挡图片主体；画面主体重心偏左或左下角有前景文字时选右下 |
| 纯讲解页（`talk-stage`） | `center` | 主角平移到画面正中，成为视觉主体；顶部可留 kicker / headline / subtitle |
| 文字卡片页（其余 6 个 scene） | `bottom-left`（默认） | 主角在左下角，不挡卡片内容 |

- **平移过渡（自动）**：相邻两页 `characterPosition` 不同时，渲染器在切页后约 **0.5s**（`max(theme.motion.maxTransitionFrames, 0.5s)`，30fps 下 15 帧）内，用 ease-in-out 把主角从上一页位置平移到新位置，同时缩放（角落约屏宽 44% → 中间约屏宽 62%）。无需额外动画字段，但 `visual` 里要写明过渡方向。
- 典型节奏：有图页（主角在左下/右下角）→ 切到纯讲解页 → 主角平移到中间 → 再切回有图页 → 平移回角落。
- 不要为了“让主角出现”把纯讲解页也塞一张无意义图片；该用 `talk-stage` 就用它。

### 3.1 主角姿态（每页必写 + 是否生成姿态图）

固定角色 `fixedAssets.character.source` 只有一个默认姿态（反诈号 hero = 拿放大镜探查），**不是每页都合适**。每页都要按口播的情绪与动作决定姿态，并在页面脚本写出「主角姿态」与「是否生成姿态图」：

| 口播信号 / 页面任务 | 主角姿态示例 | 是否生成姿态图 |
| :--- | :--- | :--- |
| 分析、查看证据、拆解案卷（“我拆了一遍”“扒清楚”） | 持镜探查（默认姿态） | 否（复用 `fixedAssets.character.source`） |
| 摊手、反问、提醒、否定、结论落定 | 摊开双手掌心向上、无奈耸肩；抬手示意“停” | 是（`assets/pose-<name>.png`） |
| 思考、困惑、发现 | 托腮思考；歪头疑惑；睁大眼发现 | 是 |
| 收尾号召、鼓励、告别 | 竖起拇指；挥手；比心（视账号调性） | 是 |
| 指向、介绍、递出信息 | 侧身伸手指向一侧；双手递出 | 是 |

- 生成方式：`node scripts/generate-character-pose.mjs --slug <slug> --pose "<姿态描述>" --out accounts/<slug>/episodes/<episode-id>/assets/pose-<name>.png --size 1024x1024 [--seed 42]`。脚本以 `fixedAssets.character.source` 为参考图保持同一角色，提示词自动带入角色设定；生成后自动去纯色背景并裁切为透明底 PNG（`--no-cutout` 可跳过）。
- manifest：`characterPose`（姿态描述，必写）与 `characterAsset`（期目录内姿态图相对路径；复用默认姿态时不写）。
- 渲染：角色层按当前页的 `characterAsset` 切换图片；相邻页姿态图不同时约 0.4s 交叉淡入淡出，位置平移仍按 `characterPosition` 执行。
- 复用：同一姿态多页可共用一张 `pose-*.png`，不重复生成；整期通常 0–3 张姿态图即可，避免每页都换造型。
- 红线：姿态图里主角造型 / 服装 / 画风必须与固定角色一致（靠参考图保证），提示词不要写换装、换画风、加文字；姿态图与 `visualAsset`（场景图，不画主角）分开。

## 4. 各场景画面说明（写入 `visual` 描述时用）

### hook-card
- 画面：顶部小标签（kicker）计数式入场 → 超大标题逐行升起 → 强调词（emphasis）用强调色 / 下划线点出 → 副标题（subtitle）给出事实锚点。
- 字段建议：`headline` 用「选题 + 判断」句式（如「借名空壳：一场跨境过账局」），`kicker` 用案卷感小标签（「案卷 07」），`subtitle` 放 2–3 个数字锚点，`emphasis` 放冲击力最强的数字 / 结论词。

### timeline-steps
- 画面：纵向 / 横向轨道 + 节点依次点亮，每步有标题与一句说明，进度游标在节点间移动。
- 准备页推荐显式写 `steps`（四步术语 + 一句说明）；不写时自动用 body 页的 `stepTerm` + `headline` 推导。

### feature-list
- 画面：顶部小标签 + 标题，下面逐行出现清单条目；有 `detail` 的两行显示。
- 适合：避坑点、自查清单、证据清单、链路节点、并列要点。一条只讲一件事。

### stat-card
- 画面：环形 / 大数字计数器滚动到目标值，标签与脚注随后出现，可选 delta 变化徽章。
- 适合：一个强数字撑起一页——冻结金额、流水、时长、比例、人数。`value` 与口播数字一致，单位放 `prefix` / `suffix`。

### auto-fit-title
- 画面：逐词上浮 / 适配安全区的超大标题 + 副标题。
- 适合：步骤页里只有一句金句或一个反转判断；不适合承载多条要点。

### end-card
- 画面：小标签 → 标题 → 副标题 → CTA 按钮 →（可选）地址 / 账号栏。
- `cta` 用口播里的真实行动号召；`subtitle` 可放记忆句或账号固定免责声明；没有真实链接就不写 `url` / `handles`。

### media-card
- 画面：深色底 + 顶部可选 kicker / headline / subtitle，中间偏上是一个圆角图片面板（约 880×880 区域、细强调色描边），面板内显示 AI 分镜 GIF（循环播放）或静图；主角在左下 / 右下角。
- 字段：`visualAsset` 指向期目录内 `.gif` / 图片；`.gif` 自动识别为循环动画。
- 适合：案件中可画出来的东西——旧表壳、境外页面、合同、案卷、流程示意图、证据明细等。**每张图配一句 `headline` / `kicker` 点题即可，不要放长段文字。**
- 生成方式见 SKILL.md 硬约束第 4 条与 `scripts/generate-visual.mjs`：AI 一次生成多格分镜大图 → 等分切帧 → ffmpeg 合成 GIF。

### talk-stage
- 画面：深色底 + 中心柔和强调色光晕，顶部可选 kicker / headline / subtitle，画面中部留给居中的主角，底部是字幕条。
- 适合：纯观点输出、过渡段、口播金句、没有具体图像可画的段落。
- 字段：可不给任何文字（只露主角 + 字幕）；给文字时保持短句（headline ≤ 2 行）。

## 5. 四步 body 的常见编排（非强制，按口播内容选）

以反诈号 `anti-fraud` 为例：

| 步骤 | 口播内容特征 | 推荐 scene | 主角位置 |
| :--- | :--- | :--- | :--- |
| step-1 | 开局场景 + 道具 / 机制起点 | `media-card`（旧表壳 / 页面等 GIF）或 `feature-list` | 有图角落 / 文字左下 |
| step-2 | 多环节拆解、角色分工、避坑点 | `feature-list`（2–4 条链路节点）或 `media-card` | 左下 |
| step-3 | 阶段盘点 + 醒目金额 / 数量 | `stat-card` 或 `media-card`（证据图） | 左下 |
| step-4 | 清算 / 兜底 / 反转金句 | `auto-fit-title` 或 `talk-stage`（主角居中收束） | 左下 / 居中 |

同一组四步避免连续 4 页全是同一种场景；一页只用一个主场景，其余信息交给字幕和 `visual` 描述。

## 6. 生图 / GIF 提示词规则（media-card 用）

- **一次一张多格分镜图**：`scripts/generate-visual.mjs` 自动拼接 `prompt` + `motion` 成「N 列 × M 行等分格、每格一帧、严格一致风格、细白边分隔、无文字水印」的分镜大图提示词。
- `--frames` 支持 `4`（2×2，默认）、`6`（3×2）、`8`（4×2）、`9`（3×3）、`2`（2×1）；默认 `--size 1024x1024`、`--fps 8`。
- `prompt` 写：主体 + 场景 + 画风 + 色彩（与账号 palette 协调，如暗色案卷感、强调色点缀）；**不写主角小人**（主角单独叠加）、不写文字。
- `motion` 写：一个能首尾循环的单一连续动作（如「放大镜缓缓移到表壳上方，表盘指针转一圈」）；动作幅度小、主体始终在画面内，切帧后 GIF 才稳定。
- 生成后产物：`assets/<name>.gif`（manifest 引用）、`assets/<name>-sheet.png`（分镜原图）、`assets/<name>-frames/frame-01.png…`（切帧）；后两者留作溯源，不必进 manifest。
- 生成失败 / 缺少 `ARK_API_KEY`：停下告知用户，不写 manifest、不用占位图。

## 7. 素材生成规则（2026-12-19 用户修正）

- **场景 / 实物 / 证据 / 示意图 = 单张静态动漫插画（PNG）**：用 `scripts/generate-image.mjs` 生成一张，`media-card` 展示；提示词必须写明日系动漫风格（赛璐璐上色 / 暗色悬疑色调 / Q 版或日系插画），不画主角、不含文字水印。
- **主角动作 = 动态角色 GIF（透明底）**：用 `scripts/generate-character-gif.mjs` 让模型一次生成一张多格角色动作分镜大图（2×2 / 3×2 / 4×2 / 3×3），切帧、逐帧去背景、合成循环 GIF；提示词 `--pose` 写清手势 + 表情 + 朝向，角色一致性由固定角色参考图保证；静态单帧可用 `scripts/generate-character-pose.mjs`。
- **风格红线**：所有生成画面都要动漫化，不要写实摄影风；场景图提示词里不要出现主角，主角只由角色资产（透明 PNG / 动态 GIF）叠加。
- 生成失败 / 缺少 `ARK_API_KEY`：停下告知用户，不写 manifest、不用占位图。

## 8. 新场景需求

现有 8 个场景表达不了时：
- 在页面脚本里把该页标为 `待开发组件：<一句话描述>`，不要写进 `scene` 字段、不要用近似场景硬套；
- 向用户说明需要新增 `src/remotion/scenes/<name>/` 组件、登记 `MANIFEST_SCENES` 与 `Episode` 映射（遵循纯帧级动画与数据驱动硬约束），用户确认后再动代码。

## 9. 双模式版式（v2，借鉴参考视频 video-1.mp4 思路）

- `anime-panel`：16:9 横屏，奶油米白纸底 + 大圆角画框，框内是含主角的静态动漫演绎插画（`visualAsset` 必填，由 `scripts/generate-anime-scene.mjs` 以 anime 版固定角色为参考生成，1280x720，明亮奶油淡彩水彩风）；右上角小号 `code`（如 案卷·S001）；主角已画在插画里，渲染时隐藏角落角色层；底部黑色圆角字幕条。
- `info-board`：深色网格背景 + 强调色点缀（配色用账号主题，不照搬参考视频绿色）；`variant` = `chapter`（超大 `chapterNo` + 标题）/ `cards`（要点卡片）/ `stat`（`stat` 大数字）/ `window`（`visualAsset` 静态场景图放在带三点栏的圆角窗口里，可与要点卡片左右分布）；左下角是圆形主角头像徽章（`CharacterBadge`，奶油圆底 + 强调色放射线）——`anime-panel` 页隐藏、`info-board` 页显示 badge；底部字幕为无底白字 + 阴影。
- 节奏：两模式高频交替，信息屏可按 2 条字幕一切分，单镜头约 3–7 秒；主体叙事/情绪节点用动漫演绎页，步骤/数据/清单/证据图用信息屏。
- 主角动漫版资产：`accounts/anti-fraud/fixed-assets/hero-anime.png`（透明底立绘）+ `hero-anime-sheet.png`（六宫格表情设定），`theme.json` → `fixedAssets.character.source/sheet`。
- 参考视频（`C:/Users/Administrator/Downloads/video-1.mp4`）只学版式思路与节奏：画幅 1920x1080、动漫大画面 + 信息屏交替、章节号/卡片/窗口、左下角头像徽章、底部字幕条；不照搬其绿色配色或具体内容。
