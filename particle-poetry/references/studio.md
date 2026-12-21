# 制作与验证

需要 Node.js 18+。new 和 build 只依赖内置模块。check 和 render 还需要桌面 Chrome 和 Playwright。脚本依次查找当前目录、新作目录和本机 Codex 默认运行时的 Playwright。缺少依赖时可在新作目录安装 playwright。

## 场景接口

- new 会复制静态源码到全新目录。每次构建都从该目录生成 output/index.html，后续编辑 scene.js、points.js、touch.js、title.txt 或 page.html。保留原作时使用新目录，重复构建会更新同名输出。
- scene.js 提供 Scene 对象。renderer(canvas) 创建一次缓冲并返回 draw(seconds)。center 是主体纵坐标，radius(aspect) 返回热区半径。中心横坐标为零，纵坐标向下，单位为视口高度，横向范围为 ±aspect/2。
- 调用 pointRenderer(canvas) 获得绘制函数。Float32Array 每七个数表示 x、y、直径、形状、R、G、B。形状 0 实心、1 圆环、2 环心点，RGB 为 0 到 255。先写远景，再写近景。传入浮点数总数而非粒子个数。
- 调用 paint(data, count, lift, burst, light, horizon, cy, radius)。lift、burst、light 范围为 0 到 1。无天体时将背景光中心 cy 移出屏幕。换色需同时调整 points.js 的 WebGL 天空、Canvas 降级背景、页面底色和 scene.js 粒子色。
- 使用 t = ((seconds % 32) + 32) % 32，角度为 2πt/32。使用整数谐波，跨越 0 秒的事件用带符号的周期距离。随机属性只在初始化时生成。首帧与周期终点相同，编码只取 [0,32)。
- lunar 中的月面纹理以地球视角轻微摆动，光照单独推进。巨浪与悬浮是艺术表现，不能作为真实潮高或月球引力的模拟。

## 音画交付

wind 从静音开始。macOS 下用带 NumPy 的 Python 执行 `python3 "$S/scripts/ambient.py" "$P"` 生成风声和低音，依赖 afconvert，拒绝覆盖已有声音。其他主题可复制脚本后改写音色、声像、包络。lunar 自带《月引 III》音轨，换题材时另做声音。仅需静音时可直接交付 silent.mp4。

render 先执行检查，再使用 WebCodecs 和内置 MP4 封装器逐帧编码，生成 output/silent.mp4。项目根目录有 sound.aac 时额外输出 sound.mp4。输入须为 48 kHz 立体声 AAC-LC ADTS，1500 包，每包 1024 采样。脚本只验证读回的时长与宽高。音轨需另行试听或解码检查。

固定预设使用 960 帧。若用户指定其他时长、比例或帧率，需同步修改新作的场景周期、交互步长、音频、export.js 的采样时间与轨道时长、检查脚本的预期值。可以改用独立的逐帧渲染与编码流程。

## 画面验收

check 生成 0、8、12、16、19、24 秒和末帧，比较 0 与 32 秒画面，并对比横屏拖动前后截图。肉眼复查关键帧，尤其是最后一帧回到首帧的移动幅度。静态截图不能证明过渡流畅。交互交付再用触控模拟或设备检查反向拖动、恢复播放和横竖屏重排。
