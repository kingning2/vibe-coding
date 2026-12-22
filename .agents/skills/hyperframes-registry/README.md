# hyperframes-registry（本仓库只保留「查动画」用途）

来源：HyperFrames 官方 skill `hyperframes-registry`（Apache-2.0，<https://github.com/heygen-com/hyperframes>），由 `npx hyperframes skills update` 拉取后只保留这一个查询用 skill；其余 5 个（`hyperframes` / `hyperframes-cli` / `media-use` / `reverse-any-video` / `style-sampling`）已移除。

## 在本仓库怎么用

只用来**检索 HyperFrames 目录里的现成动画**（约 450 个 block / component：转场、叠层、光效、标题、图表、地图、3D、运镜等）：

```powershell
npx -y hyperframes@0.10.60 catalog --query "<用英文描述你要的动画效果>" --json
npx -y hyperframes@0.10.60 catalog --type block|component --tag <tag> --json
```

- 检索词用英文（目录按英文索引）。
- 命中后：把该动画作为 `overlay` 透明叠层使用——在 `src/hyperframes/<name>/` 建工程（参考 `src/hyperframes/organic-light-leak/`），用 `npx -y hyperframes@0.10.60 add <name> --dir src/hyperframes/<name>` 或直接复制官方 HTML，再渲染为带 alpha 的 WebM 放进期目录 `assets/fx/`，在 `visual-script.json` 的镜头 `overlay` 字段引用（见根 `AGENTS.md`、`SCENE-MAP.md`、`v12-production-runbook.md` 2.1）。
- 也可用 `npx -y hyperframes@0.10.60 add <name> --dir <dir> --json` 拉取可编辑源码，把参数 / 关键帧移植进 Remotion 帧驱动原语（需遵守纯帧驱动约束）。

## 说明

- 本仓库**不安装** `hyperframes` / `hyperframes-cli` 等其它 skill；`SKILL.md` 顶部提到的 `node <SKILLS>/hyperframes/scripts/plugin-cli.mjs` 在本仓库不可用，请直接用上面的 `npx -y hyperframes@0.10.60 …` 命令。
- 仅查目录时不需要运行 SKILL.md 里提到的 usage beacon / events 命令。
- 动效检索顺序（根 `AGENTS.md` 硬约束）：① HyperFrames 目录（本 skill）→ ② RemotionUI 市场（`.agents/skills/remotionui-agent/`，`npx remotion-ui search`）→ ③ 都没有匹配项才手写帧驱动原语 / 定制场景。检索词与结论记入 `visual-script.json` → `registryReview`。
