> ⚠️ 旧版参考：当前生效规范（1920x1080 双模式 anime-panel / info-board、豆包 TTS、BGM/SFX、封面第 0 帧、build-episode）以 [v12-production-runbook.md](v12-production-runbook.md) 为准；本文仅作旧字段/历史参考。

# 页面脚本模板（visual-script.md）

> 对话里先输出本模板内容，用户确认后原样落盘为 `accounts/<slug>/episodes/<episode-id>/visual-script.md`。所有 `{{...}}` 为槽位；固定 7 页，页面顺序与 id 不得改动。

```markdown
# {{TOPIC}} — 页面脚本（{{SLUG}}/{{EPISODE_ID}}）

> 口播来源：`accounts/{{SLUG}}/episodes/{{EPISODE_ID}}/script.md` ｜ 主题：`accounts/{{SLUG}}/theme.json` ｜ 画布：{{WIDTH}}x{{HEIGHT}} @ {{FPS}}fps
> 总时长：{{TOTAL_SEC}}s（{{实测配音 / 估算依据：{{SPOKEN_CHARS}} 字 ÷ 4.8 字/秒 × 语速 {{SPEED}}}}）
> 页面数：7（钩子 1 / 筹备 1 / 干货 4 / 收尾 1） ｜ 人物小人：{{开 / 关}}

## 页面总览

| # | id | layer | 时间（秒 / 帧） | scene | 主角位置 | 主角姿态 / 是否生成 | 屏上主标题 | 画面一句话 | 素材 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | hook | hook | {{0.0–X.X}}（{{0–Nf}}） | {{scene}} | {{左下 / 右下 / 中间}} | {{姿态}} / {{是（角色 GIF） / 否（复用固定）}} | {{headline}} | {{一句话画面}} | {{无 / assets/x.png 静态动漫图 / 姿态 GIF}} |
| 2 | setup | setup | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |
| 3 | step-1 | body（{{stepTerm}}） | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |
| 4 | step-2 | body（{{stepTerm}}） | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |
| 5 | step-3 | body（{{stepTerm}}） | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |
| 6 | step-4 | body（{{stepTerm}}） | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |
| 7 | outro | outro | {{...}} | {{scene}} | {{...}} | {{...}} | {{...}} | {{...}} | {{...}} |

## 逐页画面脚本

### 页面 1 · hook · 钩子层

- **口播摘要**：「{{该页口播关键句 / 摘要，保留原始数字与事实锚点}}」
- **时间**：{{start}}s – {{end}}s（{{startFrame}} – {{endFrame}} 帧，@{{FPS}}fps）
- **场景组件**：`{{scene}}` —— {{为什么选它；文字卡 / 有图页 media-card / 纯讲解 talk-stage}}
- **主角位置**：`{{bottom-left | bottom-right | center}}` {{若与上一页不同写：—— 切页时主角从 {{上一位置}} 平移到 {{新位置}}（约 0.5s）}}
- **主角姿态**：{{姿态描述，如：持镜探查 / 摊开双手，掌心向上，无奈耸肩 / 指向远方}} —— **是否生成姿态图**：{{否（复用固定角色 `fixedAssets.character.source`） / 是（生成 `assets/pose-<name>.gif` 角色动态 GIF；与上一页姿态不同则约 0.4s 交叉淡入）}}
- **画面描述**：{{背景 / 布局 / 文字层级 / 强调色 / 图片面板内容 / 入场动效 / 切页方式 / 主角位置、姿态与过渡 / 与口播句的对应关系}}
- **屏上文案**：
  - `headline`: {{主标题；media-card 可省}}
  - `kicker`: {{小标签，≤8 字；不需要则省略}}
  - `subtitle`: {{事实锚点 / 补充句；不需要则省略}}
  - `emphasis`: {{hook-card 用；必须是 headline 的子串}}
  - `points`: {{feature-list 用，2–5 条，string 或 {label, detail} }}
  - `steps`: {{timeline-steps 用，2–5 条，string 或 {title, description} }}
  - `stat`: {{stat-card 用，如 {value, suffix, label, caption} }}
  - `cta`: {{end-card 用，来自口播的行动号召}}
- **画面素材**：{{无 / `assets/<name>.png`（单张静态动漫插画，场景/实物不做 GIF，已生成 / 待生成）}}
- **动效**：`{{theme.motion.defaultTransition}}`，入场不超过 `{{theme.motion.maxTransitionFrames}}` 帧；主角平移过渡约 0.5s（切页时自动）
- **动效音效**：`whoosh`（0.0s，切页入场）｜ `pop`（0.3s，标题/要点出现）｜ `impact`（{{0.6}}s，金句/数字落定）｜{{按该页实际动画节点补充：tick / paper / notify / alarm / cash / siren / heartbeat / click / ding / stamp / thud}}
- **字幕**：

| 时间（秒） | 文本 | emphasis |
| :--- | :--- | :--- |
| {{s–e}} | {{字幕}} | {{["关键词"]}} |

### 页面 2 · setup · 筹备层
（同页面 1 结构；`timeline-steps` 时给出 `steps`）

### 页面 3 · step-1 · 干货层第一步
（同页面 1 结构；有画面价值时用 `media-card` + `visualAsset`，主角 `bottom-left` 或 `bottom-right`）

### 页面 4 · step-2 · 干货层第二步
（同页面 3 结构）

### 页面 5 · step-3 · 干货层第三步
（同页面 3 结构）

### 页面 6 · step-4 · 干货层第四步
（同页面 3 结构）

### 页面 7 · outro · 收尾层
（同页面 1 结构；`end-card` 必带 `headline` + `cta`）

## 素材需求清单

| 文件 | 类型 | 用途页 | 分镜格数 / 尺寸 | 画面提示词 prompt | 动作提示词 motion / pose | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `assets/{{name}}.png` | 静态动漫插画 | 页面 {{N}} · {{section id}} | {{1024x1024}} | {{日系动漫风格提示词，赛璐璐上色，不画主角、不含文字}} | — | {{待生成 / 已生成}} |
| `assets/pose-{{name}}.gif` | 主角动态 GIF | 页面 {{N}} · {{section id}} | {{2×2（4 帧）}} / {{1024x1024}} | （角色参考图由 fixedAssets.character 自动带入）动作：{{摊开双手，掌心向上，表情无奈，微微耸肩}} | — | {{待生成 / 已生成}} |

> 无素材需求时写「无」。生成命令模板：
> - 静态动漫图：`node scripts/generate-image.mjs --prompt "<日系动漫风格提示词>" --out accounts/<slug>/episodes/<episode-id>/assets/<name>.png --size 1024x1024`
> - 主角动态 GIF：`node scripts/generate-character-gif.mjs --slug <slug> --pose "<动作描述>" --out accounts/<slug>/episodes/<episode-id>/assets/pose-<name>.gif --frames 4 --size 1024x1024 --fps 8 [--seed 42]`

## 全局背景音乐（BGM）

- **文件**：`assets/{{bgm}}.mp3`（待生成 / 已有）
- **风格与情绪**：{{冷峻、悬疑、克制的纪实电子底色}}
- **速度 / 时长 / 循环**：约 {{84}} BPM ｜ 覆盖全片 {{TOTAL_SEC}}s ｜ 循环
- **与人声关系**：口播时压低到约 {{0.10–0.14}}；留白处可抬到 {{0.18}}；淡入 {{2}}s / 淡出 {{3}}s
- **分段强弱**：hook {{...}}；setup {{...}}；step-1 {{...}}；step-2 {{...}}；step-3 {{...}}；step-4 {{...}}；outro {{...}}
- **生成提示词**：{{一段可直接用于音乐生成的提示词}}
- **避免**：{{欢快旋律 / 人声歌词 / 强节奏电子舞曲 / 高频刺耳音色}}

## 假设与待确认

- {{无音频时的时长估算说明}}
- {{待用户确认的素材 / 组件 / 数字口径 / 主角位置 / 音效 / BGM}}
```

## 填写要点

- **口播摘要**保留原始数字、道具、时间点，不改写为鸡汤；只做摘要，不改立场。
- **画面描述**写“观众实际看到什么”：背景取 `theme.palette` 语义（`background / surface / text / muted / accent / danger / success`），主体是哪个场景组件、文字怎么排、什么用强调色、图片面板里是什么、如何入场。
- **主角调度**：有图页 `media-card` 主角在角（默认 `bottom-left`，画面重心偏左或左下打架时 `bottom-right`）；纯讲解无图页 `talk-stage` 主角 `center`；文字卡片页默认 `bottom-left`。相邻页位置变化时在 `visual` 里写明平移过渡。
- **主角姿态**：固定角色只有一个默认姿态（反诈号 hero = 持镜探查），**每页**都要根据口播情绪/动作写 `主角姿态` 与 `是否生成姿态图`：分析/查看/排查 → 复用默认（否）；摊手、反问、提醒、否定、递结论、惊讶、思考、指向、号召等 → 生成新姿态图（是，`--pose` 写法要具体到手势、表情、朝向）。提示词里不要换服装/画风/加字，角色一致性由脚本自动带入的参考图保证。同一姿态多页共用一张。
- **动效**一律引用 `theme.motion`（反诈号为 `cut` / 8 帧），主角平移过渡由渲染器自动做约 0.5s；不要自行发明过场动画。
- **音效与 BGM**：每个动画节点写明音效（id + 触发动作 + 页内 `offsetSec`，落盘换算 `atSec` / 帧号），音量不得盖过口播；全局 `bgm` 必写（风格 / 情绪 / BPM / 时长 / 循环 / ducking / 分段强弱 / 生成提示词 / 避免项）。待生成状态写入 assumptions。
- **画面素材**：场景/实物素材用 `scripts/generate-image.mjs` 生成单张静态动漫插画 `.png`；主角动作 GIF 用 `scripts/generate-character-gif.mjs` 从多格角色分镜大图切帧去底合成（保留 `-sheet.png` 与 `-frames/` 溯源）。未生成前不得写入 manifest。
- **字幕表**按页列全，时间必须在页面区间内；没有口播的页字幕表写「无」。
- 页面数量固定 7；`section id` 固定为 `hook / setup / step-1 / step-2 / step-3 / step-4 / outro`。
