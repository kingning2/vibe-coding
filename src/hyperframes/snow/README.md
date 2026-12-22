# Snow · 左图飘雪

源自 HyperFrames 目录的 `snow` block，通过 0.10.60 版 CLI 获取。使用本地 GSAP 3.14.2，保留原组件的确定性粒子轨迹与稀疏、慢速默认值。新增首尾渐隐、左图裁切和主体避让，适配 1920 × 1080 的 `anime-panel/editorial`。图框换位或更换画幅后需要重查遮罩。

## 导出透明效果片

在仓库根运行，先将结果输出到临时目录。确认透明通道、144 帧、主体和文字留白后再替换期目录的同名素材。

```powershell
npx -y hyperframes@0.10.60 lint src/hyperframes/snow
npx -y hyperframes@0.10.60 render src/hyperframes/snow --format webm --fps 30 --quality high --output "$env:TEMP/snow-left.webm"
```

本期首次导出时 Chromium 图形进程启动失败，改用本地 GSAP 时间线逐帧读取雪花的位置和透明度，在 CPU 上按遮罩绘制，再由 FFmpeg 编码 VP9 alpha。浏览器版的柔焦和边缘抗锯齿可能略有差异。成片直接使用已验证的 `assets/fx/snow-left.webm`，无需再次生成。
