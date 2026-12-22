# organic-light-leak（HyperFrames 动效叠加层试点）

来源：HyperFrames 官方目录 block `organic-light-leak-overlay`（Apache-2.0，<https://github.com/heygen-com/hyperframes>，`registry/blocks/organic-light-leak-overlay/organic-light-leak-overlay.html>`）。
仅做两处改动：GSAP 3.14.2 由 CDN 改为本地 `vendor/gsap.min.js`（离线可复现）；文件改为项目根 `index.html`。其余 CSS 与时间线保持原样。

- 画幅 / 时长：1920×1080，4 秒（`data-duration="4"`），透明底。
- 用途：烘焙成带 alpha 的透明视频（WebM VP9 alpha），由 Remotion 以叠加层合成到选定镜头上。

## 重新渲染

```powershell
npx -y hyperframes@0.10.60 render src/hyperframes/organic-light-leak --format webm --fps 30 --quality high --output accounts/ai-video-tutorial/episodes/ep-01/assets/fx/light-leak-warm.webm
```

说明：`--format webm` 输出 VP9 + alpha；`--format mov --prores-profile 4444` 可出 ProRes 4444 带 alpha；`--format png-sequence` 出 RGBA 帧序列用于排查透明。
