# 画面组件选型地图（SCENE-MAP · v12 生效版）

> 完整端到端流程、字段细则与坑点见
> [v12-production-runbook.md](.agents/skills/matrix-page-script-compiler/references/v12-production-runbook.md)。
> 合法 `scene` = `src/remotion/schema.ts` → `MANIFEST_SCENES`（10 个）；本账号实际采用 **双模式**。

## 0. 总规则

1. 固定 7 页骨架：`hook` ×1 → `setup` ×1 → `body` ×4（0each 有 `stepTerm`）→ `outro` ×1；每页可拆多个 `shots[]`（一镜 2–10s）。
2. 每镜显式写 `component`（manifest `scene`）+ `screenText`（含 `variant`）并带齐必填字段。
3. 画布 `1920x1080`、`30fps`；主体是 `anime-panel`（奶油纸底动漫演绎）与 `info-board`（深色网格信息屏）高频交替。
4. 屏上文案短、通俗、清楚；列表/卡片不复述字幕整句；字幕无标点、每条 ≤20 字。
5. 没有合适组件时标「待开发组件」并停下问用户，不写 schema 之外的值。

## 1. 双模式选型

| 口播 / 画面信号 | component | variant 与必填（screenText 内） | 说明 |
| :--- | :--- | :--- | :--- |
| 有具体故事场景/人物动作/情绪，适合动漫画面 | `anime-panel` | `full`（整页大画框，`visualAsset` + `code`）；`editorial`（左图右标题卡，`headline/kicker/subtitle`）；`strip`（上标题下横幅图） | `visualAsset` 必填（1280×720 动漫插画）；无角落角色层/徽章；Ken Burns、颗粒、TV 质感、emoji 拍点自动叠加 |
| 章节开场 / 大标题 | `info-board` | `chapter`：`chapterNo` + `headline` | 深色网格 + LightRays |
| 金句 / 反常识判断 | `info-board` | `quote`：`headline` | 大字居中 |
| 2–5 条要点 / 清单（整行大编号） | `info-board` | `biglist`：`headline` + `points[]` + `itemTimingsSec[]` | 每条随口播出现；右侧水印大数字 |
| 3+ 卡片要点 | `info-board` | `cards`：`headline` + `points[]` + `itemTimingsSec[]` | 2 列网格 |
| 两项对比 | `info-board` | `compare`：`headline` + `points[]`（2 条） | 双卡 + 箭头 |
| 流程 / 多步骤（横向） | `info-board` | `flow`：`headline` + `steps[]` + `itemTimingsSec[]` | 圆圈节点 + 连线 |
| 强数字 / 金额 / 比例 | `info-board` | `stat`：`headline` + `stat{value,prefix?,suffix?,label?,decimals?}` | 数字滚动；或 `bars`：`barChart{items[],suffix?}` + `headline`；`metrics`：`metrics{items[]}` + `headline` |
| 倒计时 / 紧迫节点 | `info-board` | `countdown`：`countdown{from,label?,zeroLabel?,urgentUnder?}` + `headline` | 圆环倒计时 |
| 证据图片 / 页面截图（静态动漫图） | `info-board` | `window` / `window-right`：`visualAsset` + `headline` + `points[]` | 圆角窗口 + 侧卡 |
| 3D 笔记本转场 | `info-board` | `device`：`visualAsset`（16:9 宽图）+ `kicker/headline/subtitle/code` 可选 | 官方开盖→旋转→推近；屏幕与**紧接着的下一镜**用同一张图（下一镜用 `anime-panel/full` 同图）；镜长约 1.5–2.5s |
| 地点 / 航线 / 多国资金节点 | `info-board` | `map-flight` / `map-markers`：`mapFlight{from,to?,via?,fromLabel?,toLabel?,markers[]?}` + `headline` | 离线 SVG 世界地图，不联网 |

旧版 8 场景（`hook-card / auto-fit-title / feature-list / timeline-steps / stat-card / end-card / media-card / talk-stage`）保留兼容，但新期统一用上表双模式。

## 2. 角色层规则

- `anime-panel`：角色已画在插画里，渲染器自动隐藏角落角色层/徽章（`character.visible:false`）。
- `info-board`：渲染器自动在左下角叠加圆形 `CharacterBadge`（hero 动漫头像 + 4 条随说话节奏伸缩的强调色放射线）与底部无底白字字幕；不需要 `characterPosition` 字段。
- 固定主角来源：`theme.json → fixedAssets.character.source`（`hero-anime.png`），全期统一。

## 3. 音效 / 字幕 / 封面

- 每镜 `sfx[]`：`{id, trigger, offsetSec}`；`id` 取 `whoosh/pop/impact/tick/paper/notify/alarm/cash/stamp/riser/heartbeat/siren/click/ding/thud`。切页 `whoosh`（offset 0）+ 节点音效。
- 字幕 `subtitles[]`：无标点、每条 ≤20 字；`narration` 保留原文标点。
- 封面 `visual-script.cover` → `python scripts/generate-cover.py <slug> <ep>` 生成 `assets/cover.png`（1920×1080）；Episode 第 0 帧显示封面、其余帧正片。
- 一键构建：`node scripts/build-episode.mjs <slug> <episode-id>`（配音 → SFX → BGM → 封面 → manifest → sync → tsc → render）。
