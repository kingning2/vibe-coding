# 单期写作 playbook（成长记录型口播）

> 配合 `SKILL.md` 与 `locked-template.md` 使用。目标：把本期真实素材按锁定模板写成 `script.md`，过 QA，经用户确认后落盘并交接下游。

## 1. 开工前（读与问）

1. 读 `accounts/ai-video-tutorial/AGENTS.md`（3.1 人设 / 3.2 钩子 / 3.3 / 3.4 合规 / 3.7 口播 / 3.8 子系列 B / 3.9 首发与连载约定）、`references/locked-template.md`、`SKILL.md` 第 3 节与 `references/writing-craft.md`（写作手法 v1.1，已锁定：W1–W8 + 自检清单）、`references/compliance-rules.md`。
2. 读基线样例 `accounts/ai-video-tutorial/episodes/ep-01/script.md`；如本期是续写，读上一期 `script.md` 的第四步（连载预告）确认本期主题与承诺。
3. 读根 `PITFALLS.md` 与 `accounts/ai-video-tutorial/PITFALLS.md`，避开已记录的坑。
4. 向用户收集本期输入（能问清再写，缺事实不编）：
   - 期号 / `episode-id`、写作模式（成长记录 / 作品拆解；ep-01 为成长开篇）
   - 本期真实产物或进展（做出了什么、这周发生了什么）
   - 真实踩坑 / 返工 / 意外 / 实测数字
   - 下期预告
   - 是否指定篇幅（时长的字数要求）
   - 不可披露的信息（雇主、同事、项目、隐私）
   - 本期需要哪些真实素材（要用户录制的录屏 / 截图、要用户提供的插画 / 图片 / 封面）——写稿时写进批注块需求摘要，交接到页面脚本时登记为 `planned`，等用户录制 / 提供后置 `ready`
5. 若用户只给了含糊想法（如「想写圣诞树」），先用 1–2 句复述本期「一句话处境 / 核心反差」并请用户确认，再动笔。

## 2. 写稿步骤

1. **标题候选 ×3**（第一人称、带具体时间 / 数字或反差），标记推荐。
2. **填锁定骨架**：按 `locked-template.md` 顺序逐层写；先写批注块（`> 写作模式：…` 单独一行、`> 结构公式：…`），再钩子层 → 筹备层 → 四步 → 收尾层 → 自查清单 → 平台发布文案 + 首评。
3. **四步自查「阶段盘点物」**：起点=处境卡或需求；踩坑=踩坑清单或选型表；成品=产物 + 可验证数据 + 边界；连载=下期预告 + 路线图 + 不承诺收益。
4. **写法（W1–W8，见 `references/writing-craft.md`）**：每段 / 每步按「结论 → 中间互动 → 描述 → 交付结论」展开；每步至少一处互动但不句句都问；每步一个小钩子 + 一个小成果；钩子句式对照上一期轮换；每期 1 句金句；身份锚点全期一致。
5. **口语化（W3）**：短句、一句一行、名词换动作、加「你」与场景；读出声改一遍。
6. **附：出片自查清单**：4–6 条可执行动作（`- [ ]`），可直接复用作首评清单，末尾附固定免责声明。
7. **平台发布文案**：抖音 / 小红书 / 视频号 / YouTube Shorts 三件套 + 首评；标题长度符合上限；标签 3–6 个；正文末尾附固定免责声明。
8. **素材需求**：需要用户录制 / 提供的真实素材写进批注块「素材需求」摘要（镜头号、画面内容、录什么动作与起止秒 / 时长 / 画幅，或图片内容 / 尺寸 / 用途），交付时提醒用户；写入页面脚本时同步登记 `assetSummary`（图片）/ `recordingPlan` + `recordingCue`（录屏），状态 `planned`，不得占位或擅自生成。
9. **动效检索顺序（分镜时）**：HyperFrames 目录（`.agents/skills/hyperframes-registry/`，`npx -y hyperframes@0.10.60 catalog --query "<English>" --json`）→ RemotionUI 市场（`npx remotion-ui search`）→ 都没有才手写；检索词与结论记入 `visual-script.json` → `registryReview`。

## 3. 自检（交付前）

先用本地规则跑一遍：

```powershell
node scripts/review-script.mjs ai-video-tutorial <episode-id> --local-only
```

（脚本是新稿时，可把草稿写进临时文件后传路径：`node scripts/review-script.mjs <script.md 路径> --local-only`；完整双模型审稿去掉 `--local-only`，需要 `OPENCODE_API_KEY`。）

逐项核对 `SKILL.md` 第 2.3 节，常见退回项：

| 退回项 | 修正 |
| --- | --- |
| 钩子首句带阿拉伯数字 / 金额 | 改成定性反差或处境句（首句不堆数字） |
| 钩子层无问号也无「你」 | 末句改成反问，或加一处对「你」的提问 |
| 钩子 / 筹备层出现「他」「她」或人名（含「其他」「他们」） | 换成「我 / 你 / 大家」或删除该词 |
| 筹备层首句没有门槛词 | 首句用「就 / 只剩 / 只要 / 只要求 / 只需」给限制（成长开篇含「下班」） |
| 筹备层重复钩子卖点 / 常规期没有「四步」预告 | 换新信息；末句补一句四步地图 |
| 转场句不是第一步第一句，或「正片开始」出现多次 | 只保留第一步首句一处 |
| 某一步没有悬念 / 互动 | 在步骤中间补一个反问或选择题（结论之后、描述之前） |
| 段落先铺垫后给结论 / 通篇平铺直叙 | 按 W1–W2 改成「结论句 → 互动 → 描述 → 交付」 |
| 钩子句式与上一期相同 | 按 W5 换成另一种（反常识断言 / 处境反差 / 悬念留白 / 结果前置） |
| 缺金句 / 互动句句句都问 | 按 W7 从本期做法提炼 1 句金句；删掉多余的互动句 |
| 收尾缺提问 / 评论区 / 转发 / 收藏 / 免责声明 | 按 3.6 节顺序补齐五项 |
| 自查清单不是 4–6 条或没附免责声明 | 调整条数并原样附上 |
| 平台缺平台小节、标题超长、标签超 3–6 个、正文缺免责声明 | 按 3.7 节补齐；标题上限 抖音 20 / 小红书 20 / 视频号 18 |
| 首评编号不是 4–6 条、缺互动提问、缺免责声明 | 补齐四件 |
| 口播或发布文案出现钩子 / 筹备 / 干货 / 收尾 / 悬念 / 分镜 / 转折 | 换成观众听得懂的说法 |
| 出现 BLOCK 合规表达或未核实数字 | 删改或标 WARN + assumptions；BLOCK 必须清零 |
| 需要真实录屏 / 图片却没写需求摘要、或写成「占位图 / 自动生成」 | 补写素材需求摘要，交给用户录制 / 提供；不得默认 AI 代画 |

## 4. 确认门与落盘

1. 对话里输出：标题候选 → 完整 `script.md`（代码块）→ 自检摘要（PASS / WARN、`assumptions`、待用户确认的事实）。
2. 问用户是否确认；**未确认不写文件**。
3. 用户确认后写入 `accounts/ai-video-tutorial/episodes/<episode-id>/script.md`（`episode-id` 未指定按现有期数顺延并告知；不覆盖既有期）。
4. **改稿**：先改 `script.md` 并经用户确认；只改台词的局部改动仍要同步 `visual-script.json` 对应镜头的 `narration` / `subtitles` / 视情况 `screenText`。

## 5. 下游交接（摘要）

落盘 `script.md` 后交给 `accounts/anti-fraud/skills/matrix-page-script-compiler/SKILL.md`：

1. 生成 / 更新 `visual-script.json`（唯一镜头内容源；`shots[].narration` 拼接 = `script.md` 口播正文，忽略空白）。
2. `node scripts/compile-visual-script.mjs ai-video-tutorial <episode-id>` → `manifest.json`（缺素材会 BLOCK）。
3. `node scripts/generate-voiceover-doubao.mjs ai-video-tutorial <episode-id>`：按镜头文本 hash 缓存，只重生成改动镜头并重算时间轴。
4. 时长变化时重跑 `node scripts/generate-bgm.mjs ...`；`node scripts/sync-manifests.mjs`；`npx tsc --noEmit`；`node scripts/build-episode.mjs ai-video-tutorial <episode-id>` 或 `node scripts/render-episode.mjs`。
5. 封面 / 自查清单 / 平台发布文案不朗读、不进时间轴；`## 附：平台发布文案` 不写入 `visual-script.json` / `manifest.json`。

## 6. 踩坑记录

- 写稿 / 审稿 / 交接过程中踩到的坑（review-script 退回项、模板歧义、素材约定、工具链问题等），在**当次任务结束前**按根 `PITFALLS.md`「记录格式」追加一条：账号专属写 `accounts/ai-video-tutorial/PITFALLS.md`，通用工具链坑写根 `PITFALLS.md`；只增不删，不重复已有条目。
- 下一期开工前先读这两个文件（见第 1 节）。
