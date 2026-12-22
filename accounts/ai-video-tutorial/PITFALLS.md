# PITFALLS.md — ai-video-tutorial 账号踩坑记录

> **规则**：同根 `PITFALLS.md`——写稿 / 分镜 / 素材 / 配音 / 编译 / 渲染 / QA **开工前先读**本文件与根 `PITFALLS.md`；踩坑后在**当次任务结束前**追加记录，**只增不删**。
> 账号专属坑（写作模板、校验口径、账号规则、单期素材约定）记这里；通用工具链坑记根 `PITFALLS.md`。格式见根文件「记录格式」。

## 记录

### 2026-12-22 · [写作] 钩子层 / 筹备层出现「他 / 她」字会被 `review-script.mjs` 判 BLOCK（含「其他」「他们」）
- 现象：`scripts/review-script.mjs` 对 ai-video-tutorial 检查钩子 + 筹备层时用 `/[他她]/`，写「其他的」「他们」也会命中「人物 / 第三人称」。
- 原因：校验正则按字匹配。
- 解决：钩子层、筹备层改写为「我 / 你 / 大家」或删掉该词。
- 防再踩：写钩子 / 筹备时避免任何「他 / 她」字。

### 2026-12-22 · [写作] 四步术语由 `> 写作模式：…` 批注行决定，必须单独一行
- 现象：review-script 用 `^> 写作模式：(成长开篇|成长记录|作品拆解)\s*$` 选四步术语表；写成「> 写作模式：成长记录（第二期）」或不在单独一行时匹配不到，会按默认术语校验。
- 原因：校验脚本用正则解析批注块。
- 解决：批注块第一行严格写 `> 写作模式：成长记录` 之一；ep-01 用 `成长开篇`。
- 防再踩：模板批注行不改写、不附加说明。

### 2026-12-22 · [写作] 口播正文里不能出现「钩子 / 筹备 / 干货 / 收尾 / 悬念 / 分镜 / 转折」等内部术语
- 现象：review-script 全量扫描正文（不含标题与引用块），命中即 BLOCK。
- 原因：内部结构术语不上屏、不进正文。
- 解决：换成观众听得懂的口语（如「先问你三个问题」「下一步」）。
- 防再踩：写完自查内部术语列表；平台发布文案正文同样适用。

### 2026-12-22 · [素材] ep-01 整期仍缺 10 张插画 + BGM + 封面，且无配音（`PENDING_ASSETS` 12 项）
- 现象：`node scripts/compile-visual-script.mjs ai-video-tutorial ep-01 --check` → `PENDING_ASSETS`，missingAssets 12。
- 原因：图片素材由用户提供、尚未到位；配音未生成。
- 解决：素材需求已列在 `visual-script.json` 的 `assetSummary`（`status:"planned"`），等用户提供 → 改 `"ready"` 写路径 → compile；配音在 `script.md` 定稿后跑 `node scripts/generate-voiceover-doubao.mjs ai-video-tutorial ep-01`。
- 防再踩：开工前先 `--check`；不要把 `PENDING_ASSETS` 当 bug，也不要造占位图。

### 2026-12-22 · [分镜] 录屏素材不物理切割，用 `videoClip` 源区间 + `camera` 数字裁切
- 现象：同一段 18.37 秒 Claude 桌面录屏要在 4 个镜头使用；原录屏放大段右侧带约 118px 壁纸条和悬浮按钮。
- 原因：整段复用要求不切文件；源画面带进无关区域。
- 解决：s-11 取第 0 帧静帧做 `info-board/device` 屏幕图；s-12 / s-21 / s-22 用 `screen-recording` + `videoClip{startSec,endSec,camera}`，s-21 / s-22 用 `camera {x:0.4703,y:0.5,zoom:1.14}` 裁掉右侧壁纸；播放速率自动按镜头时长适配。
- 防再踩：录屏源文件保持原样，不要用 ffmpeg 切片；camera zoom 先确认能裁掉无关区域又不切到关键信息。

### 2026-12-22 · [写作] skill 的「写前必读」引用了不存在的 `references/writing-craft.md`
- 现象：`matrix-growth-voiceover-compiler/SKILL.md` 写前必读列了 `references/writing-craft.md`，但 `references/` 下只有 locked-template / compliance-rules / episode-playbook 三个文件。
- 原因：写作手法确认前只在 SKILL §3 写了待确认说明，没有落对应参考文件。
- 解决：用户确认 W1–W8 后新建 `references/writing-craft.md`（写作手法 v1.1 锁定）并把 SKILL §3 改为指向它。
- 防再踩：skill 里引用的每个 `references/*.md` 必须真实存在；新建或改名参考文件后跑一遍 `ls` 对照。
