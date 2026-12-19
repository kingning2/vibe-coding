> ⚠️ 旧版参考：当前生效规范（1920x1080 双模式 anime-panel / info-board、豆包 TTS、BGM/SFX、封面第 0 帧、build-episode）以 [v12-production-runbook.md](v12-production-runbook.md) 为准；本文仅作旧字段/历史参考。

# 时间轴与字幕规则（timing & captions）

## 1. 先取总时长

### 1.1 有配音音频（优先，实测）

在该期目录内查找 `assets/voiceover.*`（`.mp3` / `.wav` / `.m4a`）。存在则用 `ffprobe` 实测：

```bash
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 accounts/<slug>/episodes/<episode-id>/assets/voiceover.mp3
```

- `totalDurationSec` = 实测秒数，保留 2 位小数。
- `manifest.assets.voiceover` = 期目录内相对路径（如 `"assets/voiceover.mp3"`）。
- 仍需检查 `theme.json` → `fixedAssets.tts.status == "set"`：`sync-manifests.mjs` 发现声明了 voiceover 而 tts 未 set 会 BLOCK。未 set 且音频已存在时停下问用户（不要自己改 theme）。

### 1.2 没有配音音频（估算，必须标注假设）

- 估算语速：`4.8 字/秒 × fixedAssets.tts.speed`（`tts.speed` 未 set 时用 1.0）。
- **有效字数**：只统计口播正文中的汉字、英文字母、数字；剔除 Markdown 标记（`**`、`#`、`>`、`- [ ]`）、空白、标点符号、标题层级字样。
- 只统计**要配音的部分**：`## 1. 钩子层` → `## 4. 收尾层` 正文；`## 附：防骗自查清单` 默认只做结尾图 / 置顶评论，不进入配音与时间轴（如用户明确说清单也要念，把它并入 outro 页并计入字数）。
- `totalDurationSec = round(有效字数 / (4.8 × speed), 1)`。
- 必须写入 `assumptions`：
  `"totalDurationSec 与各页时间按 4.8 字/秒 × TTS 语速估算，配音生成后需按实际音频时长重算"`。
- 页面脚本顶栏照实写「估算依据：N 字 ÷ 4.8 字/秒 × 语速 X」。

## 2. 按页分配时间

固定 7 页：`hook / setup / step-1 / step-2 / step-3 / step-4 / outro`，每页取该段口播的**有效字数** `c_i`，总字数 `C = Σc_i`：

```text
raw_i     = D × c_i / C
start_1   = 0
end_i     = round(start_i + raw_i, 1)   # 累计取整到 0.1s
start_{i+1} = end_i
```

- 末页 `endSec` 强制等于 `totalDurationSec`，消除舍入误差。
- 保证每页 `endSec > startSec`（极短页至少 0.5s，可从相邻页微调并记录）。
- 相邻页首尾相接、无重叠；`sections[0].startSec = 0`。
- 帧换算：`frame = round(sec × fps)`，`fps` 读 `theme.canvas.fps`（30）。

**示例（ep-01 估算，反诈号，speed 1.0）**：7 页有效字数 393 / 253 / 543 / 347 / 452 / 351 / 248，合计 2587 字 → `D ≈ 539.0s`，各页约 81.9 / 52.7 / 113.1 / 72.3 / 94.2 / 73.1 / 51.7 秒。页面脚本中写明「约」和估算依据。

> 如果未来配音是按页分段生成的（多文件），则每页时间直接取对应音频时长累加即可；本 Skill 当前只处理单文件 voiceover。

## 3. 字幕切分（captions[]）

字幕数据源是 `script.md` 口播正文，**逐字保留**（只去掉 `**` 等 Markdown 标记，不改写、不缩写、不丢词）。

### 3.1 切句规则

1. 先按句末标点切：`。！？；…`（含引号收尾），每句一条；单句超长再按逗号 / 顿号 / 冒号切。
2. 单条长度上限 = `theme.captions.maxCharsPerLine × theme.captions.maxLines`（反诈号 14 × 2 = 28 字，含标点按显示宽度算，中文/全角按 1，半角按 0.5–1）；目标 10–22 字，尽量语义完整。
3. 短分句（合计不超上限）可合并为一条，但不要跨页合并。
4. 数字 + 单位、金额、英文名、专有名词、书名引号内容不拆开；不在「的 / 了 / 是」等虚词前硬拆导致歧义。
5. 字幕文本保留原标点（句末标点可留可去，同页统一），去掉 `**` 与换行。

### 3.2 时间分配

- 每条字幕归属于它所在的 page，并在该页 `[startSec, endSec]` 内。
- 页内按每条字数占比分配，累计取整到 0.1s，首尾相接、不重叠；首条从页 `startSec` 开始，末条结束于页 `endSec`。
- 保证 `endSec > startSec`；不跨页。

### 3.3 关键词高亮（emphasis）

- 每条 0–2 个关键词；取数字 / 金额 / 术语 / 金句关键词（对应口播里的 `**加粗**` 与事实锚点）。
- 每个词必须是对应 `text` 的**精确子串**（渲染器用 `split` 匹配高亮）；不在 `text` 里就不写。
- 示例：
  ```json
  { "startSec": 12.4, "endSec": 16.1, "text": "44 小时，78 万欧元到账，1600 万被扣", "emphasis": ["78 万欧元", "1600 万"] }
  ```

### 3.4 渲染器行为备忘（`EpisodeCaptions`）

- 同一时刻只显示命中的一条 cue（`timeSec >= startSec && timeSec < endSec`）；cue 之间留空档时字幕会消失——所以页内 cue 要连续。
- 字幕样式全部取 `theme.captions`（位置、安全底边距、最大行数、每行字数、颜色、高亮色、底色），页面脚本不要另写样式值。
- `maxLines: 2` 时超过 2 行的文本会被截断——长度上限必须守住。

## 4. 快速自检脚本（可选）

落盘前可以用下面思路粗算每页字数占比与总时长（无需写文件）：

```js
// 有效字数：汉字 / 字母 / 数字
const spoken = (s) => (s.replace(/\*\*/g, "").match(/[一-鿿A-Za-z0-9]/g) || []).length;
```

然后把 `D` 设为 `round(C / (4.8 * speed), 1)`（无音频时）或 `ffprobe` 时长（有音频时），按第 2 节公式分页。
