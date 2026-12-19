# 账号固定资产（Account Fixed Assets）

每个账号类型（`accounts/<slug>/`）必须有一组**全期统一复用**的固定资产。同一账号下所有 `episodes/<episode-id>/` 生成脚本、配音、人物画面时一律继承，不允许每期临时更换。

## 1. 必填项（写入 `accounts/<slug>/theme.json` → `fixedAssets`）

| 资产 | 字段 | 用途 | 规则 |
| :--- | :--- | :--- | :--- |
| 人物小人 | `fixedAssets.character` | 该账号所有视频统一的讲解小人 / 吉祥物 / 角色形象 | 全期同一角色设定与素材；不得单期换人设 |
| TTS 音色 | `fixedAssets.tts` | 该账号所有口播的固定配音音色 | 全期同一 provider / voiceId / 语速；不得单期换声 |

已设定时的结构示例（数值仅为占位示例，以实际选定资产为准）：

```json
"fixedAssets": {
  "character": {
    "id": "char-anti-fraud-01",
    "name": "反诈调查员小人",
    "kind": "remotion-ui",
    "source": "src/remotion/scenes/MascotAntiFraud.tsx",
    "sheet": "",
    "status": "set"
  },
  "tts": {
    "provider": "chatcut",
    "voiceId": "voice_xxx",
    "name": "冷静男声",
    "speed": 1.0,
    "status": "set"
  }
}
```

未选定时：其余字段留空，`"status": "unset"`；**禁止编造 id / voiceId / 路径**。`character.sheet` 为可选字段，用于角色三视图 / 参考设定图路径；无则留空。

## 2. 复用与闸门

- **读取时机**：每期生成 voiceover、人物小人图层或 manifest 前，先读 `accounts/<slug>/theme.json` → `fixedAssets`。
- **全期统一**：同一账号下所有 `episodes/*` 共用同一人物小人与 TTS 音色；不同账号相互独立。
- **阻断**：`character.status !== "set"` 或 `tts.status !== "set"`（或字段缺失）→ 禁止生成对应配音 / 角色画面，停下向用户确认选型并回填 `theme.json`；禁止随机挑、默认挑。
- **变更**：只有用户明确要求更换时才改账号级 `theme.json`（并同步更新该账号 `AGENTS.md` 3.6 节记录）；改完对之后的新期数生效，旧期数不追溯。
- **禁止**：在单期 `manifest.json`、`script.md` 或 `.tsx` 组件里写死音色 id、voiceId 或人物小人路径；禁止每期自选。
- **交付核对**：本期 voiceover 与人物画面必须来自当前 `theme.json` → `fixedAssets`。

## 3. 新账号落盘

`matrix-voiceover-compiler` 阶段二落盘 `theme.json` 时必须带 `fixedAssets`（含 `character` 与 `tts`）；未确定就写 `status: "unset"`，不得省略；并在账号 `AGENTS.md` 的 `### 3.6 固定资产（账号级、全期统一）` 写明。
