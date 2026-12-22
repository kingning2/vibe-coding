# v12 端到端出片运行手册（新会话必读）

本手册是当前仓库**生效中的生产规范**。新会话收到口播原文后，严格按本手册从 0 到成片执行；与旧文档冲突时以本手册与仓库根 `AGENTS.md` 为准。

## 0. 一句话流程

```text
原始口播脚本
  → script.md（四层，约 6 分钟，悬念互动版）
  → visual-script.json（7 页四层 + shots 镜头脚本：画面/字幕/组件/文案/素材/sfx/bgm/cover）
  → assets/（动漫插画 / 静态场景图 / 可选宽屏裁剪 / 封面）
  → node scripts/build-episode.mjs <slug> <episode-id>
      配音(豆包 doubao-seed-tts-2.0) → 音效库 → BGM → 封面 → 编译 manifest → sync → tsc → 渲染
  → out/final.mp4 + out/cover.png
```

- 账号：`anti-fraud`；画布 `1920x1080`（16:9）、`30fps`；固定主角 `theme.json → fixedAssets.character`（hero 动漫版）；固定配音 `fixedAssets.tts`（`provider: "doubao"`, `model: "doubao-seed-tts-2.0"`, `voiceId: "zh_male_m191_uranus_bigtts"` 云舟 2.0）。
- 用户明确说“直接出片/生成视频”时，无需再等页面脚本二次确认；合规 BLOCK 或固定资产 `status != "set"` 才停下问。
- 唯一数据源是 `accounts/<slug>/episodes/<episode-id>/visual-script.json`（不要手写 `manifest.json`，由脚本编译）。

## 1. 第一步：口播脚本 `script.md`（唯一文案源）

### 1.1 结构、体量与一致性

- 固定四层：钩子 `hook` ×1 → 筹备 `setup` ×1 → 干货 `body` ×4（`step-1..4`，`stepTerm` 取账号 `AGENTS.md` 3.3：`识局 / 拆链 / 留证 / 设防`）→ 收尾 `outro` ×1；层次不得增删、调换或压扁。
- 目标总时长**约 6 分钟**（5.5–6.5 分钟；配音有效字数约 1500–1700 字，实测豆包 TTS 约 1600 字 ≈ 6 分钟）；四步篇幅尽量均衡，单步不堆砌，删冗余解释。
- 保留事实锚点（人物身份/年龄/金额/时长/人数/道具/地点/时间节点/结局）与四步机制；不改事实、不编数字。
- 合规：先过 `accounts/<slug>/AGENTS.md` 3.4 禁词；结尾保留固定免责声明原文。
- **`script.md` 是唯一文案源**：`visual-script.json` 中 `shots[].narration` 拼接后必须与 `script.md` 口播正文逐字一致（仅忽略空白）。改文案先改 `script.md` 并经用户确认，再同步 `visual-script.json`，不要只在 JSON 或 `.tsx` 里改。
- `script.md` 中的引用块批注（5 秒完播结构、转场触发点、修订要点）只供制作参考，不朗读、不进画面。

### 1.2 钩子层（前 5 秒完播 + 轻量钩子）

1. **轻量钩子首句**：只放一句品类/认知差，不堆高潮数字，不出现具体人物、人称代词或「正片开始」。例：`跨境副业，别只想到代购。今天拆一条更隐蔽的链子：借名空壳卖货链。`
2. **工具 / 反差**：点出两样工具或成本收益落差。例：`这套链条备齐的工具就两样：一沓境外公司注册书，和一份借名合同。` / `38 块收的旧表壳，挂到境外卖 2900 美金，不用露脸、不找客户、不投广告。`
3. **反问拉入 + 案例锚点 + 悬念**：先用一句反问把观众拉进来（`听到这儿，你心动了吗？`），再给案例结果数字与一个「为什么」。例：`搭六个怀表页面，44 小时到账 78 万欧元，转头 1600 万被扣。钱来得快，去得更快，为什么？`
4. 钩子层不做转发引导、不放「正片开始」转场。

### 1.3 筹备层（降门槛 + 四步地图 + 一个反问；不与钩子重复）

- 首句直接给门槛，**不得重复钩子已说过的卖点**：钩子说过「不用露脸、不找客户、不投广告」，筹备层就不能再说「不用找客户、不用货源、不用投广告」，改为 `门槛只剩两条：会搭页面，肯借名字，别的都不要求。`
- 给出四步流程名（与正文四步一致）+ 一个数字锚点/反问。例：`整条链分四步：造壳挂价、扩盘借名、换壳转嫁、封口清算。` / `420 亿过一趟，抽六个点，就是 25 亿。先别急着羡慕：换作是你，这钱你敢接吗？`
- 钩子层、筹备层都不出现具体人物与第三人称；每层只给新信息，层与层之间不重复同一卖点或解释。

### 1.4 「正片开始」转场（只在筹备层全部说完之后）

- 筹备层全部说完后，正文第一镜（`info-board/device`，3D 笔记本转场）的口播固定为：`跟着我的视角，我将带你们走进这个套路，正片开始。`
- 渲染上同步启动 3D 笔记本转场，屏幕图与紧接着的下一镜 `anime-panel/full` 同一张图（见 2.2）。
- 全片只出现这一次「正片开始」，不得提前到钩子层或筹备层。

### 1.5 干货层（四步法 + 每步一个悬念 + 互动）

- **人物与称呼**：人物随出场立刻交代身份（如「跑资金生意的祁姐」「老崔是线上出面的人，背后老板是秦叔，人在境外」）；故事统一用第三人称「他」；「你」只用于互动、反问和防骗提醒，不用于叙述人物行为。
- **悬念**：每步至少留一个悬念提问或选择题，先让观众猜、下一段再揭晓。例：`明知道有坑，他为什么还接？` / `你猜最后被买走的是什么？不是货，是你这个人。` / `你猜，他在怕什么？` / `转手，真能把风险也转出去吗？` / `这七个字，是安慰还是警告？` / `这一按下去，他还是当年那个卖挖掘机的人吗？`
- **互动**：善用「换作是你」「你猜」「这句话，你品出味道了吗？」等反问；每步收尾抛下一问，形成连环悬念。
- 保留四步机制、避坑点、阶段盘点与清算；单步不展开成说明文。

### 1.6 收尾层与附录

- 举一反三一句 + 极简记忆句 + 互动 CTA（评论区提问 + 定向转发 + 收藏清单）。例：`你身边有人接过这种活吗？评论区说说，也转给想找副业的朋友。清单放最后，记得收藏。`
- `## 附：防骗自查清单` 4–6 条 `- [ ]`，只做结尾图 / 置顶评论 / 简介，不朗读、不进时间轴；末尾保留固定免责声明原文。

### 1.7 口播与字幕友好

- 口播 `narration` 句子要有自然标点（逗号 / 句号 / 冒号），避免 TTS 断句怪异（例如“跨境副业，别只想到代购。”）。
- 字幕 `subtitles[]`：全部去掉标点、每条 ≤20 字，数字与单位不拆开；`emphasis` 必须是对应字幕的精确子串；同一镜多条 cue 去标点拼合后逐字等于 `narration` 去标点。
- **屏上文案只面向观众**：`screenText` 的 `kicker / headline / subtitle / points` 等严禁写入内部结构术语（如「钩子」「悬念」「筹备」「干货」「收尾」「转折」「分镜」等），脚本批注、修订要点也不得搬上屏；用「价差」「问题来了」「避坑点」这类观众看得懂的话。
- 落盘 `accounts/<slug>/episodes/<episode-id>/script.md`。

### 1.8 平台发布文案（随 `script.md` 一并生成，不朗读）

- 每次生成或修改 `script.md`，都在文末附 `## 附：平台发布文案（不朗读 · 不进入配音与时间轴）`，按账号 `AGENTS.md` 平台清单逐平台输出（默认至少 **抖音 / 小红书 / 视频号**；账号平台表列了 YouTube Shorts 等其他平台也一并补齐）。每个平台写三件套：
  - **标题**：短标题，带 1 个核心数字或反常识点，不做标题党、不堆感叹号、不与内容不符；抖音 / 小红书约 20 字内，视频号约 18 字内，YouTube Shorts 可带英文关键词。
  - **正文**：2–4 句发布文案——首句抛钩子 / 悬念，中句给一句价值、识别信号或提醒，末句引导评论区互动、转发或收藏；可按平台语感调整（小红书可分行，视频号更直白）；**末尾原样附账号固定免责声明**。
  - **标签**：3–6 个 `#话题`，含 1 个选题词 + 1 个垂类词 + 1 个防骗 / 受众人群词（如 `#反诈 #黑灰产拆解 #副业避坑`）。
  - **首评（发布后置顶）**：同区块再给出 `### 首评（发布后置顶）`，即可直接整段复制的首条评论——视频发完后作者在评论区首发的置顶评论：**一句引入（点题 / 放清单）→ 4–6 条 `1.` 编号的识别信号或自查清单（可复用文末「防骗自查清单」并压缩成短句，去掉 `- [ ]` 复选框）→ 一句评论区互动提问 → 固定免责声明**。各平台通用（如需平台差异化可另写短版）；不得出现内部术语、禁词或导流话术。
- 发布文案与首评与口播同事实、同合规（过账号 `AGENTS.md` 3.4 禁词与平台侧重，不编数字、不写收益承诺）；**不得出现内部结构术语**（钩子 / 悬念 / 筹备 / 干货 / 收尾等）与脚本批注。
- 平台发布文案与首评只用于发布与评论区，**不朗读、不写入 `visual-script.json` / `manifest.json`**；与口播一样是 `script.md` 的一部分，随最新定稿同步更新。

## 2. 第二步：镜头页面脚本 `visual-script.json`

顶层字段（参考 `accounts/anti-fraud/episodes/ep-01/visual-script.json`）：

- `kind: "matrix-visual-script"`, `account: slug`, `episodeId`, `title`
- `code`：全集右上角全局标题（如 `案卷 07 · 借名空壳卖货链`）；编译为 manifest 顶层 `code`，由渲染器在所有页面（含 `device` 转场）统一显示；**不要在单个 shot 里写 `screenText.code`**（同时存在时编译会报错）。
- `canvas: { width: 1920, height: 1080, fps: 30 }`
- `style`（如 `v2-dual-mode+anime-illustration+...`）
- `pages[]`：固定 7 页 `{ id, layer, stepTerm?, startSec, endSec, narration, shotIds }`；id = `hook/setup/step-1..4/outro`
- `shots[]`：核心，逐镜对象（见下）
- `captions[]`：由配音脚本自动重算覆盖（可先占位）
- `bgm: { needed, status, path: "assets/bgm.mp3", ... }`
- `cover: { path: "assets/cover.png", background: "assets/anime/h1.png", title, kicker, subtitle, pills[], meta? }`
- `sfxLibrary`、`assumptions[]`、`assetSummary` 等可保留说明。

每个 shot 最小结构：

```json
{
  "id": "s-h1", "pageId": "hook", "layer": "hook",
  "time": { "startSec": 0, "endSec": 0, "startFrame": 0, "endFrame": 0, "durationSec": 0 },
  "narration": "该镜完整口播原文（含标点）",
  "subtitles": [{ "text": "字幕分句（无标点）", "emphasis": [] }],
  "component": "anime-panel",            // 或 info-board / 旧 8 场景
  "screenText": { "variant": "editorial", "kicker": "...", "headline": "...", "subtitle": "..." },
  "visual": "这一镜画面的中文描述（人读）",
  "visualAsset": "assets/anime/h1.png",   // 见下方素材规则；没有则省略
  "character": { "visible": false, "position": "bottom-left" },
  "sfx": [{ "id": "whoosh", "trigger": "切页入场", "offsetSec": 0 }],
  "variant": "editorial"
}
```

注意：`time` 可先填估算占位，**配音脚本会按实测音频重算全部 shot 时间、字幕时间、sfx 的 atSec/atFrame、page 时间、captions 与 totalDurationSec**。

### 2.1 场景组件（`component` / manifest `scene`）

合法 11 个值：`hook-card / auto-fit-title / feature-list / timeline-steps / stat-card / end-card / media-card / talk-stage / anime-panel / info-board / screen-recording`。本账号实际用 **双模式**（出现真实录屏时另加 `screen-recording`）：

- **`anime-panel`（奶油米白纸底大画框动漫演绎）**
  - `visualAsset` 必填：1280×720 动漫插画（人物与场景画在同一张图里）。
  - `screenText.variant`: `full`（整页大圆角画框）/ `editorial`（左图右标题卡，用 `kicker/headline/subtitle`）/ `strip`（上标题下横幅图，用 `kicker/headline`）。
  - 该场景渲染器自动隐藏角落角色层与左下角徽章；Ken Burns 推拉由 `motionVariant`/页码自动轮换；可选 `emojis`。
- **`info-board`（深色 #0B0F14 网格信息屏）**
  - 自动叠加 `DynamicGrid`、动态左下角圆形主角徽章 `CharacterBadge`（放射线随说话节奏伸缩），底部字幕无底条白字+阴影；全局叠加 TV 扫描线。
  - `screenText.variant` 及必填：
    - `chapter`: `chapterNo` + `headline`
    - `biglist`: `headline` + `points[]`（全宽大编号行；`itemTimingsSec[]` 控制逐条出现，通常对齐该条口播相对秒）
    - `cards`: `headline` + `points[]`（2–5 条卡片，`itemTimingsSec`）
    - `compare`: `headline` + `points[]`（2 张对比卡）
    - `flow`: `headline` + `steps[]`（横向节点流）
    - `quote`: `headline`（金句）
    - `stat`: `headline` + `stat { value, prefix?, suffix?, label?, decimals? }`（数字滚动）
    - `bars`: `barChart { data:[{label,value}], title?, subtitle?, highlightLabel?, suffix? }` + `headline`
    - `metrics`: `metrics [{label,value,suffix?,prefix?,delta?,trend?,color?}]` + `headline`
    - `countdown`: `countdown { from, label?, zeroLabel?, urgentUnder? }` + `headline`
    - `window` / `window-right`: `visualAsset`（静态动漫插画）+ `headline` + `points[]`（可加 `itemTimingsSec`）
    - `device`: `visualAsset`（16:9 宽屏图）+ 可选 `kicker/headline/subtitle`；3D 笔记本官方动画（开盖→旋转→推近），**屏幕宽高比固定 16:9**，屏幕图按 cover 裁切不拉伸。
    - `map-flight` / `map-markers`: `mapFlight { from, to?, via?:[{coord,label?}], fromLabel?, toLabel?, markers?:[[lng,lat]] }` + `headline`（离线 SVG 世界地图，不联网）
- **`screen-recording`（真实录屏 / 界面实录，可数字推拉）**
  - 必填 `videoClip { src, startSec, endSec, camera?: { from: {x,y,zoom}, to?: {x,y,zoom} }, muted? }`；`src` 是期目录内真实存在的视频相对路径，`startSec / endSec` 是源视频播放区间；同一文件可被多镜复用，**不做物理切割**。
  - 播放时 `playbackRate = (endSec - startSec) ÷ 镜头秒数` 自动把源区间适配到镜头时长（配音重算时间轴后区间内容不变；建议 0.5–2.0，超出时 compile 打印提示）；`camera.from → to` 为帧驱动数字推拉（`x/y` 为 0–1 归一化焦点、`zoom ≥ 1`，超出源画面的部分自动夹回），省略 `to` 即固定构图，省略 `camera` 为原画幅。
  - 无角落角色 / 徽章；字幕走无底白字（同 `info-board`）；非末镜重叠帧定格末帧。需要静帧起播时，把从同一视频抽出的 16:9 静帧放进 `visualAsset`（如 `info-board/device` 转场），下一镜 `screen-recording` 的 `startSec` 与该静帧同帧即无缝。
- **可选镜头叠层 `overlay`（HyperFrames 烘焙动效，试点能力）**
  - 任一 scene 的 shot 都可加 `overlay { src, atSec?, inSec?, durationSec, opacity?, blendMode? }`：`src` 为 `assets/fx/*.webm` 等烘焙好的效果片（带 alpha 的 VP9 WebM），`atSec` 为镜头内延迟秒（默认 0），`inSec` 为叠层片内入点，`durationSec` 为叠层片总长（播完即卸载）。叠层**不拉伸、不变速**（`playbackRate=1`，只播到镜头末尾或片尾为止），与 `videoClip` 的自动适配相反。
  - 已烘焙 / 已验证的 HyperFrames 叠层统一登记在 `SCENE-MAP.md` §2.1（FX01 暖色漏光、FX02 左图飘雪，含源工程、规格、使用镜头与参数），新烘焙的先查表复用、再回填。烘焙源工程放 `src/hyperframes/<name>/`（HyperFrames HTML + GSAP，目录组件 Apache-2.0，如 `organic-light-leak`），渲染：`npx -y hyperframes@0.10.60 render src/hyperframes/<name> --format webm --fps 30 --quality high -o accounts/<slug>/episodes/<id>/assets/fx/<file>.webm`；产物仍须真实存在于期目录（compile 校验存在性，sync 暂存到 `resolved.videoSrcs["<shotId>:overlay"]`）。
  - 渲染层 `primitives/fx-overlay.tsx`：`OffthreadVideo` 必须带 `transparent` 才保留 alpha（否则透明区按黑底合成、正常混合会发黑/屏幕混合过曝），`trimBefore / durationInFrames` 定位；放在 `SectionEntrance` 之外、字幕/标题/徽章之下；`blendMode` 对应 CSS `mix-blend-mode`（发光 / 漏光类用 `screen`，普通覆盖用 `normal`）。仅用于**不跟口播节拍的镜头氛围 / 光效**；需要卡口播拍点的动效仍用帧驱动 Remotion 原语。
- 屏上文案规则：短、通俗、清楚；**列表/卡片只写关键词，不复述字幕整句**；编号条目要与口播同步逐条点亮（`itemTimingsSec`）。**严禁内部结构术语上屏**（钩子 / 悬念 / 筹备 / 干货 / 收尾 / 转折 / 分镜等只留在制作文档）。`anime-panel/editorial` 的 `headline` 控制在约 11 个全角等效字符内（数字/空格按实测宽度折算），避免折行出孤字；`strip` 标题单行不换行；`quote` 单行约 20 字内。

### 2.2 镜头拆分经验（v12）

- 7 页是骨架，**每页可拆多镜**（`shots[]`，同一 `pageId` 连续时间）；一镜 2–10 秒，保持奶油动漫页与深色信息屏交替、版式多样。
- **转场镜头**：3D 笔记本 `info-board/device` 只做短转场（约 1.5–2.5s，官方动画在该镜时长内完成），其屏幕图必须与**转场后紧接着的那一镜**是同一张图：
  - 做法：把方形/其他比例素材先裁成 16:9 宽图（如 `assets/setup-tools-wide.png`），`device` 镜用图 A + 一段短口播；紧随下一镜用 `anime-panel/full` 展示同一张图 A + 剩余口播。
- 同一画面不要重复；`visualAsset` 只在需要的镜头出现。

### 2.3 字幕

- 字幕只展示文本，**全部去掉标点**；`narration` 保留原文标点。
- 每条 ≤ 20 字（主题 `captions.maxCharsPerLine=18, maxLines=2`，实测 20 字内安全）；一个镜头 1–3 条；数字与单位不拆开。

## 3. 第三步：素材（用户提供 / 复用优先）

**素材来源规则**：图片素材（插画 / 截图 / 照片 / 封面）与真实录屏由用户提供。分镜定稿前就在 `visual-script.json` 写清待录制 / 待提供的清单：`assetSummary.assets[]`（`status:"planned"`，写 id、名称、用途 role、尺寸、画面内容 scene、composition、shotIds、proposedOutput）、`recordingPlan`（画幅 1920×1080 / 30fps、静音、隐私脱敏要求、每种用途的起止秒与画面动作）及镜头级 `recordingCue { id, usage, required, status:"planned" }`、`visualAssetStatus:"planned"`，并在 `script.md` 批注块写素材需求摘要。用户录制 / 提供后把文件放进期目录、状态改 `"ready"` 并填路径；未就绪时 `compile-visual-script.mjs` 报 PENDING_ASSETS / BLOCK。**不得**用占位图、假图代替，也不得擅自生成；仅当用户明确要求 AI 生成某张图时，才用下列脚本并在 `assetSummary` 登记来源。已有素材（未改镜头沿用、能匹配就复用）不重复生成。

固定主角：`accounts/<slug>/fixed-assets/hero-anime.png`（动漫版），由 `generate-anime-scene.mjs` 自动作参考图，不单独粘贴角色层。

1. **动漫演绎插画（仅用户明确要求 AI 生成时；anime-panel 用）**：`1280x720` PNG，用
   `node scripts/generate-anime-scene.mjs --slug anti-fraud --scene "<场景+主角动作+表情>" --out accounts/anti-fraud/episodes/<ep>/assets/anime/<name>.png [--seed 42]`
   - 脚本内置：日系动漫 Q 版角色插画、绘本水彩感、奶油米白纸底、自动带固定主角参考图。提示词不要写文字/水印，动作表情要具体（如“低头看放大镜”“摊手无奈”）。
2. **场景 / 证据 / 道具静态图（仅用户明确要求 AI 生成时；info-board window 或 device 用）**：用 `scripts/generate-image.mjs`：
   `node scripts/generate-image.mjs --prompt "<日系动漫风格插画，赛璐璐平涂上色，粗黑线条描边，纯2D动漫画面，绝不是写实照片不是3D渲染，无人物、无文字、无字母、无数字、无水印；<场景描述>>" --out accounts/anti-fraud/episodes/<ep>/assets/<name>.png --size 1024x1024`
   - **场景/实物只做单张静态图，不做 GIF**。画风必须动漫化，不要写实。
   - `device` 转场及紧随其后的 `anime-panel/full` 如需 16:9：把选定区域裁成 1024×576（或等比）宽图，两镜共用同一文件，保证屏幕与转场后画面一致。
3. **生图 API**：`.env` 的 `ARK_API_KEY`（Agent Plan，模型 `doubao-seedream-5-0-flash`，接口 `generate-image.mjs` 已处理）。报错重试；缺 Key/额度才停下告知用户。
4. 素材必须真实存在、非空；`compile-visual-script.mjs` 缺素材会 BLOCK。

## 4. 第四步：音频（全部脚本化，不用手工剪）

- **配音**：`node scripts/generate-voiceover-doubao.mjs anti-fraud <episode>`
  - 读 `theme.json → fixedAssets.tts`（`provider:"doubao"`, `model:"doubao-seed-tts-2.0"`, `voiceId:"zh_male_m191_uranus_bigtts"`, `speed:1.0`）。
  - 每个 shot 调 `scripts/doubao_tts.py` 经 **WebSocket 单流** `wss://openspeech.bytedance.com/api/v3/plan/tts/unidirectional/stream`，请求头 `X-Api-Key: ARK_API_KEY`、`X-Api-Resource-Id: seed-tts-2.0`、`X-Api-Connect-Id: uuid`；请求体 `{"req_params":{"speaker":..., "text":..., "audio_params":{"format":"mp3","sample_rate":24000,"speech_rate":...}}}`。
  - 坑：HTTP `/api/v3/plan/tts/unidirectional` 可能返回空音频（code 0 + data null），**只用 WebSocket 单流**；Windows 下 Python 读 stdin 必须 `sys.stdin.buffer` 按 UTF-8 解码（否则中文 surrogate 报错）。
  - 逐镜分段按文本 hash 缓存在期目录 `<episodeDir>/cache/`，即 `accounts/<slug>/episodes/<episodeId>/cache/<序号>-<shotId>.mp3` + 同名 `.json`（如 `accounts/anti-fraud/episodes/ep-01/cache/001-s-h1.mp3`；json 记 `hash/text/speaker/model/speed`，hash = `sha1(provider|model|voiceId|speed|text)`；可用 `MATRIX_TTS_CACHE_DIR` 覆盖；已在 `.gitignore` 忽略）：同序号/镜头且 hash 一致的分段直接复用，**只对新增/改动镜头请求 TTS**；每次运行清理过期条目并删除 `concat.txt`，`assets/` 不残留分段缓存。`cache/` 是长期增量缓存、**用完不删**。`--warm-cache` 只补齐缓存、不改 `voiceover.mp3` / 时间轴（可用于新期预热或核对复用率）。改文案流程：先改 `script.md`（唯一文案源，经确认）→ 同步 `visual-script.json` 对应 shots → 重跑本脚本（只重生成改动镜头并重算时间轴，日志与 JSON 输出 `reusedSegments / generatedSegments / cacheDir`）→ 时长变化时重生成 BGM → compile → sync → tsc → render → 复制 `out/cover.png` → QA。
  - 拼接后 `loudnorm=I=-16:TP=-1.5:LRA=11` 输出 `assets/voiceover.mp3`，再按实测时长重算全片时间轴与 sfx 时间戳。
  - 若 `fixedAssets.tts.provider === "edge"` 才用旧 `scripts/generate-voiceover.mjs`。
- **音效**：`node scripts/generate-sfx.mjs` 在 `public/sfx/` 生成 15 个 WAV（whoosh/pop/impact/tick/paper/notify/alarm/cash/stamp/riser/heartbeat/siren/click/ding/thud）。Episode 读取 manifest 每个 shot 的 `sfx[]`（`atSec` 绝对秒、`id`）用 `<Sequence><Audio>` 播放，音量表在 `Episode` 的 `SFX_GAIN`（sync 不清 `public/sfx`）。
- **BGM**：`node scripts/generate-bgm.mjs <slug> <episode>` 本地合成（92 BPM，Am–F–C–G，pad/bass/kick/snare/hats/arp 回声/破页 riser，按 7 页强度变化，时长=visual-script 总时长）→ `assets/bgm.mp3`。Episode 有配音时 BGM 音量 0.24，无配音 0.55。
- 每个镜头的 `sfx` 至少包含切页 `whoosh`（offset 0）和入场 `pop`/`impact` 等与画面节点对应的音效，写 `offsetSec`，配音脚本自动换算绝对时间。

## 5. 第五步：封面与第 0 帧

- 在 `visual-script.json` 顶层写 `cover`（见第 2 节），背景图一般用 `assets/anime/h1.png`（或本期主视觉 16:9 图）。
- 运行 `python scripts/generate-cover.py <slug> <episode>` 生成 `assets/cover.png`（1920×1080，16:9 不拉伸；标题两行白+强调色、副标题、三个卖点 pill、底部 meta）。
- `compile-visual-script.mjs` 把 `cover.path` 写入 `manifest.assets.cover` → `sync` 复制到 public → `Episode` 在 **`frame === 0`** 全屏覆盖封面，`frame >= 1` 正常正片（音频仍从 0 播放，无偏移）。
- 交付时额外 `cp assets/cover.png out/cover.png`，方便单独上传做抖音封面（发抖音选 16:9 封面不变形）。

## 6. 一键构建与命令

```bash
# 素材清单预检（缺什么一目了然）
node scripts/compile-visual-script.mjs anti-fraud ep-02 --check

# 一键出片：配音 → SFX → BGM → 封面 → manifest → sync → tsc → render
node scripts/build-episode.mjs anti-fraud ep-02

# 分步等价命令
node scripts/generate-voiceover-doubao.mjs anti-fraud ep-02
node scripts/generate-sfx.mjs
node scripts/generate-bgm.mjs anti-fraud ep-02
python scripts/generate-cover.py anti-fraud ep-02
node scripts/compile-visual-script.mjs anti-fraud ep-02
node scripts/sync-manifests.mjs
npx tsc --noEmit
node scripts/render-episode.mjs anti-fraud ep-02
cp accounts/anti-fraud/episodes/ep-02/assets/cover.png accounts/anti-fraud/episodes/ep-02/out/cover.png

# 只预热 / 补齐 TTS 分段缓存（不写 voiceover.mp3 与时间轴；重复运行应显示 reusedSegments 全复用）
node scripts/generate-voiceover-doubao.mjs anti-fraud ep-02 --warm-cache
```

`build-episode.mjs` 支持 `--skip-render` / `--skip-typecheck` 做快速校验。

缓存与复用策略：配音分段按镜头文本 hash 缓存在期目录 `accounts/<slug>/episodes/<episodeId>/cache/`（已在 `.gitignore` 忽略；`MATRIX_TTS_CACHE_DIR` 可覆盖），长期保留、用完不删，供下次改稿时**只重生成改动镜头**（日志与 JSON 输出 `reusedSegments / generatedSegments / cacheDir`）；`assets/` 下不留分段目录，每次运行清理过期条目与 `concat.txt`。**改稿增量流程**：改 `script.md`（唯一文案源，先确认）→ 同步 `visual-script.json` 改动镜头的 `narration/subtitles`（+ `screenText` 等，shots 拼接逐字等于 script.md）→ `generate-voiceover-doubao.mjs <slug> <ep>`（只重生成改动镜头并重算时间轴）→ 时长变化时重跑 `generate-bgm.mjs` → `compile-visual-script.mjs` → `sync-manifests.mjs` → `tsc --noEmit` → `render-episode.mjs`（或直接 `build-episode.mjs` 全量重跑，同样自动复用缓存）→ 复制 `out/cover.png` → QA。**素材复用**：改文案 / 重拆镜头时优先复用期目录已有插画与静图（一图可多镜，未改镜头沿用原图），确实没有匹配画面时才用 `generate-anime-scene.mjs` / `generate-image.mjs` 新生成并登记 `assetSummary`，已生成素材不重画；临时 patch 脚本、QA 截图、帧序列等一次性中间产物用完即删，不要留在仓库里。

## 7. 渲染器关键行为（改代码前必知）

- 硬约束：Remotion 纯帧驱动（`useCurrentFrame/interpolate clamp/spring/Sequence`），禁止 CSS transition/animation、timers、无种子随机；组件不硬编码文案/时间/路径；RemotionUI 组件只能 `npx remotion-ui add` 后用本地路径导入。
- `src/remotion/scenes/episode/index.tsx`：
  - `buildRenderSegments(manifest)` 展开 `sections[].shots[]`；每个 shot 一个 `<Sequence>`，非末镜尾部延长 `overlapFrames = max(maxTransitionFrames, 0.45s)` 让上一镜在下一镜淡入时保留残影（交叉溶解不硬切）。
  - `SectionEntrance` 用 `theme.motion.defaultTransition`（两账号均 `mixed`）多种过渡轮播；**规则：页面切换禁止硬切**——schema 限定 `mixed` / `fade` / `slide-up`（拒绝 `cut`），`maxTransitionFrames ≥ 8`，渲染层 `resolveSceneTransition` 把未知值回落 `mixed`；第一镜同样走过渡，由封面在第 0 帧后 `max(8 帧, 0.4s)` 淡出揭示（旧写法「第 0 帧封面、0.04s 直接进正片」已废止）。
  - `anime-panel`：无角落角色层/徽章，有 Ken Burns、AnimatedNoiseGrain、TvScreenOverlay、CaptionEmojiBeat、paper 圆角画框、图片 `object-fit: cover`。
  - `info-board`：DynamicGrid + LightRays(chapter/stat/quote) + 全局 TvScreenOverlay；`CharacterBadge` 左下 186u 圆头像 + 4 条随说话伸缩的强调色放射线；底部字幕无底条白字阴影；`DeviceMockup3D` 传 `durationFrames`（该镜时长）和 `screenAspect={16/9}`，屏幕贴图 cover 裁切。
  - 字幕：`anime-panel` 黑色圆角底条白字；`info-board` / `screen-recording` 无底白字阴影；均高亮关键词。
  - `screen-recording`：`OffthreadVideo` + `trimBefore` / `durationInFrames` / `playbackRate` 播放 `videoClip` 区间（源文件不切开），`camera.from → to` 帧驱动数字推拉，重叠帧 `<Freeze>` 定格末帧；无角落角色 / 徽章；`resolved.videoSrcs[shotId]` 由 `sync-manifests.mjs` 把 `videoClip.src` 暂存到 `public/`。
  - 镜头叠层 `overlay`：`Episode` 在每个 shot 的 `<Sequence>` 内、`SectionEntrance` 之后渲染 `<Sequence from={atSec×fps}><FxOverlay/></Sequence>`（`OffthreadVideo transparent`，`mixBlendMode` + `opacity`），时长 = `min(durationSec − inSec, 镜头余量)`，帧来自 `resolved.videoSrcs["<shotId>:overlay"]`。
  - 音频：voiceover vol 1.0（已 -16 LUFS）、bgm 0.24、sfx 按 `SFX_GAIN`；封面覆盖层 zIndex 100，第 0 帧不透明，`frame < max(8, 0.4s×fps)` 内帧驱动淡出。
- **动效检索顺序（按序）**：① `.agents/skills/hyperframes-registry/`（`npx -y hyperframes@0.10.60 catalog --query "<English>" --json`；命中后在 `src/hyperframes/<name>/` 烘焙透明叠层 `overlay` 或移植参数）→ ② RemotionUI 市场（`npx remotion-ui search/view/add`）→ ③ 两者都没有才手写帧驱动原语 / 定制场景；检索词与结论记入 `registryReview`。
- 已安装并接入的 RemotionUI 组件：`light-rays`、`dynamic-grid`、`animated-noise-grain`、`caption-emoji-beat`、`animated-bar-chart`、`metric-ticker`、`countdown-timer`、`device-mockup-3d`；离线 SVG 地图 `info-board/offline-map.tsx` + `src/remotion/data/world-110m.json`（不用 maplibre）。
- **新增动画必须同步登记**：每次加新场景/变体/转场/全局叠加动画/组件原语，必须同时更新 `SCENE-MAP.md`（选型表 + 全局动效登记表）与本手册；SCENE-MAP 是动画总清单，未登记不得写进 manifest。

## 8. 出片 QA（必须执行）

1. `compile-visual-script.mjs --check` 无 missing；`build-episode.mjs` 输出 `PASS`；`sync` 输出 `OK` 无 `BLOCK`；`tsc --noEmit` 通过。
2. `ffprobe out/final.mp4`：1920x1080 / 30fps / 有音频（aac）；时长合理（约 6 分钟，5.5–6.5 分钟）。
3. 文案校验：`shots[].narration` 拼接逐字等于 `script.md` 口播正文；钩子首句为轻量钩子，钩子/筹备层无具体人物、第三人称与「正片开始」；「正片开始」只在 `device` 镜出现一次；每步有悬念提问/互动；所有字幕无标点、每条 ≤20 字、`emphasis` 为子串；全量扫描 `screenText` 确认无「钩子 / 悬念 / 筹备 / 干货 / 收尾」等内部术语；`script.md` 文末含各平台发布文案（标题 / 正文 / 标签齐全，正文带固定免责声明，合规且无内部术语）与可直接粘贴的「首评（发布后置顶）」（一句引入 + 4–6 条编号清单 + 互动提问 + 固定免责声明）。
4. 抽帧检查（`ffmpeg -ss`）：**第 0 帧=封面**、约 0.4s 后封面淡出露出开场正片（期间是渐变不是硬切）、开场动漫页、3D 电脑转场屏幕与紧接着的全屏画面一致、中段信息屏、结尾页；另在任意 2–3 处镜切点前后各抽 1 帧（切点 ±3 帧）确认是交叉溶解残影，**发现硬切即返工**。
5. 音量：`ffmpeg -af volumedetect` 成片均值约 -20 dB 左右、峰值 < -2 dB。
6. 交付：`out/final.mp4`、`out/cover.png`；报告时长/帧数/大小、配音音色、关键改动；`cp assets/cover.png out/cover.png`。
7. 踩坑记录：把本次新踩的坑（现象 / 原因 / 解决 / 防再踩）追加到根 `PITFALLS.md`（通用工具链）或 `accounts/<slug>/PITFALLS.md`（账号专属）；开工前先读这两个文件。
