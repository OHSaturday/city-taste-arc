![舌尖上的「城市」- 弧度版](media/banner.png)

# 舌尖上的「城市」- 弧度版

**A Taste of [City] · Arc Edition**

输入一座城市，让一桌当地风味沿着同一条弧线依次登场。

> 用 `$city-taste-arc` 做一期泉州。

选中想保留的菜，拖动调整出场顺序，试听从舒展到快切的变化。确认后再输出 4K 成片。

[![潮汕示例 · 选图、排序与有声试播](media/review.png)](https://ohsaturday.github.io/city-taste-arc/)

**[打开潮汕示例，试着排一版 →](https://ohsaturday.github.io/city-taste-arc/)**

潮汕示例共 35 道风味，分三段呈现。片头从一桌菜开始，片尾落在一滴茶上。换一座城市，菜名、器具和结尾的地方话也跟着换。

## 先试着剪一版

- 在浏览器里勾选菜品，拖到前段、中段或后段。也可以用卡片上的「…」移动镜头。
- 切换分段时长和快速剪辑，打开参考弧，看片子加速时碗沿有没有跳动。
- 排序保存在当前浏览器。导出 `selection.json` 可在同一版审片页恢复选择。页面约 16 MB，图片和厨房音效均已内嵌，选片操作不会上传。下载 [示例网页](docs/index.html) 后也能离线使用。

## 制作自己的城市

1. 下载项目并解压，将含有 [SKILL.md](SKILL.md) 的目录命名为 `city-taste-arc`，放入 Codex 的 `~/.codex/skills/` 下。重新打开 Codex。
2. 在技能目录使用 Node.js 22.12 或更高版本运行 `npm install` 和 `npx playwright install chromium`。成片需要可用的 FFmpeg。字体、浏览器和编码设置见[工程与验收](references/production.md)。
3. 告诉 Codex 城市名，可以附上必吃清单或照片。技能会核对菜品，使用图像生成工具制作关键帧，并交付本地审片页。生成图片需要相应工具和额度。
4. 将导出的片单交给 Codex，或直接说明修改意见。你明确确认当前版本后，才渲染 3840 × 2160、25 fps 的 MP4。

在线示例用于体验选图和试播。自己的项目在本地制作，默认使用厨房拟音。想调整圆弧位置、双语字幕和切换节奏，可查看[视觉规范](references/art-direction.md)。
