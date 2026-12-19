> ⚠️ 旧版参考：当前生效规范（1920x1080 双模式 anime-panel / info-board、豆包 TTS、BGM/SFX、封面第 0 帧、build-episode）以 [v12-production-runbook.md](v12-production-runbook.md) 为准；本文仅作旧字段/历史参考。

# Manifest 契约（manifest.json）

`manifest.json` 是页面脚本的机读版，也是 `scripts/sync-manifests.mjs` → `src/data/manifest.json` → `src/Root.tsx` → `Episode` 的唯一数据源。Zod schema 定义在 `src/remotion/schema.ts`；结构校验在 `scripts/sync-manifests.mjs`。二者冲突时以代码为准。

## 1. 文件位置

```text
accounts/<slug>/episodes/<episode-id>/
├── script.md          # 口播定稿（上游 matrix-voiceover-compiler）
├── visual-script.md   # 页面脚本（本 Skill，人读）
├── manifest.json      # 机读时间轴（本 Skill）
├── assets/            # 本期素材（voiceover.* / 静态动漫插画 PNG / 主角动态 GIF / bgm），路径相对期目录
└── out/final.mp4      # scripts/render-episode.mjs 输出
```

- `episodeId` 必须等于期目录名；`account` 与 `archetype` 均为账号 slug（小写 kebab-case），且 `account` 必须等于账号目录名。
- 所有素材路径必须是**期目录内的相对路径**（`assets/xxx.png`），不能是绝对路径或含 `..`。
- 已有 `manifest.json` 时先读取并按确认门更新，不覆盖用户手改内容。

## 2. 顶层字段

```json
{
  "schemaVersion": 1,
  "episodeId": "ep-01",
  "account": "anti-fraud",
  "archetype": "anti-fraud",
  "title": "借名空壳跨境过账黑灰产拆解",
  "description": "",
  "fps": 30,
  "canvas": { "width": 1080, "height": 1920 },
  "totalDurationSec": 539.0,
  "assets": { "voiceover": "assets/voiceover.mp3" },
  "useCharacter": true,
  "sections": [],
  "captions": [],
  "assumptions": []
}
```

| 字段 | 必填 | 说明 |
| :--- | :---: | :--- |
| `schemaVersion` | 否 | 建议写 `1` |
| `episodeId` / `account` / `archetype` | 是 | 与目录一致；`archetype` 小写 kebab-case |
| `title` / `description` | 否 | 本期标题 / 说明 |
| `fps` | 否 | 缺省用 `theme.canvas.fps`；一般可不写或写 30 |
| `canvas` | 是 | 读 `theme.canvas` 的 `width` / `height` |
| `totalDurationSec` | 是 | 实测或估算总时长（> 0） |
| `assets` | 否 | `voiceover` / `bgm`；文件必须存在；`voiceover` 声明时 `theme.fixedAssets.tts.status` 必须为 `"set"` |
| `useCharacter` | 否 | 默认 `false`；为 `true` 时要求 `fixedAssets.character.status == "set"` 且 `source` 文件存在；人物小人全片常驻，位置按每页 `characterPosition` 在左下角 / 右下角 / 画面中间切换（切页约 0.5s 平移过渡），姿态按每页 `characterAsset` 切换（约 0.4s 交叉淡入） |
| `sections` | 是 | ≥1，实际固定 7 页 |
| `captions` | 否 | 默认 `[]`；每项 `{ startSec, endSec, text, emphasis? }` |
| `assumptions` | 否 | 估算条件、待确认项；提交前必须显式化 |

## 3. section 字段

```json
{
  "id": "step-3",
  "layer": "body",
  "stepTerm": "留证",
  "startSec": 320.0,
  "endSec": 414.2,
  "text": "口播关键句摘录（不渲染）",
  "headline": "1600 万被冻结",
  "kicker": "案卷 07",
  "subtitle": "公开案例样本",
  "emphasis": "must be a substring of headline (hook-card only)",
  "points": ["要点一", { "label": "要点二", "detail": "一句解释" }],
  "steps": ["第一步", { "title": "第二步", "description": "一句说明" }],
  "stat": { "value": 1600, "suffix": " 万", "label": "被冻结金额", "caption": "公开案例样本" },
  "cta": "收藏自查清单",
  "url": "",
  "handles": [],
  "scene": "stat-card",
  "characterPosition": "bottom-left",
  "characterPose": "持镜探查",
  "characterAsset": "assets/pose-open-hands.gif",
  "visual": "画面描述（不参与渲染）",
  "visualAsset": "assets/step-3-watch.png"
}
```

- `id`：本期内唯一；固定用 `hook / setup / step-1 / step-2 / step-3 / step-4 / outro`。
- `layer`：`hook | setup | body | outro`，按此顺序排列。
- `stepTerm`：`body` 页**必填**（无则 BLOCK）；`setup` 页可选；取账号 `AGENTS.md` 3.3 的四步术语。
- `startSec` / `endSec`：`endSec > startSec`，不超过 `totalDurationSec`，相邻页不重叠，按 `startSec` 排序后层顺序正确。
- 屏上文案字段与场景组件对应关系见 `scene-catalog.md`；未使用的字段直接省略，不写 `null`。
- `scene`：`hook-card | auto-fit-title | feature-list | timeline-steps | stat-card | end-card | media-card | talk-stage`。`media-card` 必须有 `visualAsset`；`talk-stage` 是纯讲解无图页。
- `characterPosition`：`bottom-left | bottom-right | center`（可选）。缺省规则：`talk-stage` 为 `center`，其余为 `bottom-left`。`media-card` 页用 `bottom-left` 或 `bottom-right`，不让主角挡图。
- `characterPose`：该页主角姿态描述（如「持镜探查」「摊开双手，掌心向上」），页面脚本必写；仅作溯源与说明，不参与渲染。
- `characterAsset`：该页主角动作图（期目录内相对路径，如 `assets/pose-open-hands.gif`，`generate-character-gif.mjs` 生成的透明底循环 GIF；也兼容 `.png` 静态姿态，文件必须存在）。不写则用 `theme.fixedAssets.character.source` 默认姿态；相邻页姿态不同时渲染器约 0.4s 交叉淡入淡出。
- `visualAsset`：`media-card` 必填（期目录内静态图 `.png` / `.jpg` / `.webp`，文件必须存在）。场景/实物素材用单张静态动漫插画，不做 GIF；`.gif` 仅用于主角动画（`characterAsset`）。旧的“无 `scene` + `visualAsset` 整屏图”回退仍兼容，但页面脚本统一用 `media-card`。
- `visual` / `text` 是人读/溯源字段，当前不渲染，但必须填写且真实对应口播；`visual` 要写明主角位置与位置变化时的平移过渡。
- `shots`（可选、推荐）：页内镜头数组，让同一页在时间里切换多个组件 / 素材 / 主角位置与姿态。字段：`id`（全期唯一）、`startSec`/`endSec`（绝对时间，须落在所属 section 内、首尾等于 section 的起止、相邻镜头连续无重叠）、`scene`、`narration`、屏上文案字段（`headline/kicker/subtitle/emphasis/points/steps/stat/cta/url/handles`）、`characterPosition`、`characterPose`、`characterAsset`、`visual`、`visualAsset`、`sfx[]`。不写 `shots` 时整页按旧行为渲染成一个镜头。`shots[].layer`/`stepTerm` 省略时继承所属 section。
- `sfx`（逐画面音效触发清单）与顶层 `bgm` 配置目前是页面脚本（`visual-script.json`）的设计字段；manifest schema 已允许保存（`shots[].sfx`、顶层 `bgm`、`assets.bgm`），但渲染器目前只播放 `assets.bgm`（0.12 循环），逐镜头 sfx 与 bgm 分段 ducking 需后续扩展渲染层，落盘时写入 `assumptions`。
- **页面脚本 → manifest 编译**：确认 `visual-script.json` 后，素材（静态动漫图 / 主角 GIF / bgm）生成齐备再运行 `node scripts/compile-visual-script.mjs <slug> <episode-id>`（会先检查素材存在，缺素材 BLOCK 不写文件；`--check` 可只查看待生成清单），它会把 `pages` → `sections`、`shots` → `sections[].shots`、`captions` 原样映射并写出 `manifest.json`。

## 4. captions 字段

```json
{ "startSec": 320.0, "endSec": 324.6, "text": "1600 万被冻结，这才是代价", "emphasis": ["1600 万"] }
```

- `startSec ≥ 0`，`endSec > startSec`，`endSec ≤ totalDurationSec`。
- `text` 非空；`emphasis` 每个词必须是对应 `text` 的精确子串。
- 切分与时长规则见 `timing-and-captions.md`。

## 5. sync-manifests 阻断规则（必须全过）

`node scripts/sync-manifests.mjs` 对每期检查：

1. `theme.json` 存在且通过 `themeSchema`，`slug` 与目录一致。
2. `manifest.json` 通过 `manifestSchema`。
3. `manifest.account === slug`、`manifest.episodeId === episodeId`、`archetype` 为 kebab-case。
4. `checkFourLayerStructure`：
   - section `id` 不重复；`endSec > startSec`；`endSec ≤ totalDurationSec`；
   - `body` 页必须有 `stepTerm`；
   - `emphasis`（若写）必须是 `headline` 的子串；
   - 按 `startSec` 排序后无时间重叠；第一页从 0s 开始、相邻页首尾相接（无空档）、末页 `endSec` 等于 `totalDurationSec`；
   - 层顺序不得倒退（hook → setup → body → outro）；
   - `hook ≥ 1`、`setup ≥ 1`、`body` **恰好 4**、`outro ≥ 1`。
5. 每个 section 若带 `shots[]`：shot `id` 全期唯一（与 section id 也不得重复）；`endSec > startSec`；每个 shot 落在所属 section 的 `[startSec, endSec]` 内；按时间排序后第一个 shot 必须从 `section.startSec` 开始、最后一个 `endSec` 必须等于 `section.endSec`；相邻 shot 连续无重叠无空档；shot `emphasis` 必须是 shot `headline` 的子串。
6. 每条 caption：`endSec > startSec`、`endSec ≤ totalDurationSec`；`emphasis` 每个词必须是 `text` 的子串。
7. 资产闸门：
   - `manifest.assets` 每个值必须是期目录内合法相对路径且文件存在；
   - `sections[].visualAsset`、`sections[].characterAsset` 同上；
   - `sections[].shots[].visualAsset`、`sections[].shots[].characterAsset`（主角姿态图）同上：必须是期目录内合法相对路径且文件存在，随后被 stage 到 `public/` 并通过 `resolved.visualSrcs[shot.id]` / `resolved.characterSrcs[shot.id]` 交给渲染层；
   - `assets.voiceover` 存在时 `theme.fixedAssets.tts.status === "set"`；
   - `useCharacter: true` 时 `theme.fixedAssets.character.status === "set"` 且 `source` 文件存在，随后会被复制到 `public/fixed-assets/<slug>/`。
8. compositionId 不重复：`${archetype}--${episodeId}`。

> 渲染：`Episode` 把有 `shots` 的 section 展开为按 shot 时间渲染的 `<Sequence>`（组件、素材、主角位置/姿态、音效字段都按 shot 取）；角色层按 shot 时间轴做位置平移（约 0.5s）与姿态交叉淡入（约 0.4s）；没有 `shots` 的 section 仍按整页渲染，旧 manifest 兼容。

校验通过会输出 `OK anti-fraud--ep-01 (...)`，并把索引写入 `src/data/manifest.json`；任何一条失败输出 `BLOCK ...` 并列出原因——按原因修 manifest，不要改校验脚本。

## 6. 落盘后验证

```bash
node scripts/compile-visual-script.mjs <slug> <episode-id>   # visual-script.json → manifest.json（缺素材则 BLOCK）
node scripts/sync-manifests.mjs
npx tsc --noEmit                      # 可选；仅涉及代码改动时必跑
node scripts/render-episode.mjs <slug> <episode-id>   # 仅在用户要求出片时
```

渲染输出固定为 `accounts/<slug>/episodes/<episode-id>/out/final.mp4`，结束后报告输出路径、总帧数、时长、宽高与 `PASS / WARN / BLOCK`。
