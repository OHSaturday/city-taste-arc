# 工程与验收

## 环境

从技能目录执行命令。使用 Node.js 22.12 或更高版本和 package.json 中的依赖。优先复用本机依赖，缺失时用 `npm install`。Playwright 可使用已安装的 Chromium 系浏览器，可用 CHROME_PATH 指向其可执行文件。FFmpeg 需支持 libx264 和 AAC，可使用系统路径或 FFMPEG_PATH。原版字体为 Noto Serif SC 和 Impact，单独检查字形可用性。技能包不分发字体或参考影片音乐。

## 编排项目

助手在技能目录之外创建项目。文件名相对 film.json。只处理项目中明确选用的媒体文件。先做无字图片，后由脚本加字。以下三镜菜品简例可扩为任意数量。脚本第一个与最后一个位置固定。

```json
{
  "city": "潮汕",
  "cityEn": "Chaoshan",
  "opening": {"file":"images/feast.png","fx":"steam","cue":"feast"},
  "dishes": [
    {"group":0,"name":"汕头·牛肉丸","en":"SHANTOU · BEEF BALLS","file":"images/beef.png","fx":"steam","cue":"broth"},
    {"group":1,"name":"普宁·炸豆干","en":"PUNING · FRIED TOFU","file":"images/tofu.png","fx":"crisp","cue":"fry"},
    {"group":2,"name":"功夫茶","en":"GONGFU TEA","file":"images/tea.png","fx":"steam","vents":[[1100,605,180,360,1.3]],"cue":"cup"}
  ],
  "ending": {"file":"images/finish.png","name":"有闲来食茶","en":"COME, HAVE SOME TEA","fx":"water","cue":"drop"}
}
```

- 每段内按数组顺序排列。group 取 0 / 1 / 2。浅背景用 `dark: true` 显示深色字。片头自动替换地名。片尾按地方写，避免每座城市都沿用潮汕问候。
- fx 可选 still、steam、boil、crisp、sugar、nut、water。冷菜通常选 still。boil 适用于近景滚汤。water 用在片尾的静水底图。vents 可定义多处蒸汽，每处为基准画幅的底部中心 x、y，宽、高和浓度。基准浓度 1。
- cue 可选 feast、broth、boil、fry、chop、steam、wok、ice、crust、leaves、cup、drop。音效为本地合成的厨房拟音，随镜头起点触发。无 cue 时不加拟音。用户提供需同步的音轨时可用顶层 audio 字段指定项目中的预剪混音。按确认的时长剪辑，检查收尾，调序后重新对齐。无音轨默认只用拟音。
- 自动采样若抓到食物或蒸汽边缘，实测原画后沿再填 rim。它是归一化多项式的升幂系数，横坐标从左到右为 −1 到 1。比如弧顶高 45%、两端 57% 可写 `"rim":[0.45,0,0.12]`。非对称轮廓支持一阶至五阶。图像本身构图错误时重出。可把 bleed 设为 0.85 至 1，让前排略微出画。

## 审片

```sh
node scripts/arc.cjs review /path/to/film.json
```

输出 review-版本号.html，图片、模板与音效内嵌。项目内 .arc- 开头的缓存保存排字后的原尺寸画面，请留到出片完成。预览时关闭参考线检查是否仍有连续弧感。逐张检查标题、可辨识度和画面边缘。勾选或取消卡片，跨段拖动或点省略号选位置，检查总时长。两种模式均为固定帧数。分段时长每镜 23 / 14 / 8 帧，快速剪辑每镜 16 / 10 / 6 帧。

导出的 selection.json 保存 revision、三组编号 groups、未选编号 off 与快速模式 fast。若用户只发文字顺序，在审片页按当前菜名映射，复现分段与勾选后导出。不同版本之间按菜名迁移，遇到同名或歧义先核对。浏览器自动保存只在原浏览器和文件路径下生效。

```sh
node scripts/arc.cjs check /path/to/film.json /path/to/selection.json
```

check 显示逐镜时码和审片编号。编号用于防止误用旧的片单。获得编号不能代替用户同意。

## 用户确认当前版本后

```sh
node scripts/arc.cjs render /path/to/film.json /path/to/selection.json --approved=本次审片编号
```

输出 film-编号.mp4。用 FFmpeg 完整解码检查，核对 3840×2160、25 fps、音轨与时长。分段版总帧数为 85 + 23 × 前段数 + 14 × 中段数 + 8 × 后段数。抽看首帧、每段首尾、热气、酥屑和最后一镜。检查片单中未选的图片没有作为独立镜头出现，视频无参考线、扫光或额外黑边。
