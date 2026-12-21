# Particle Poetry · 粒子诗学

把圆点作为画面的最小单位，用大小、密度和运动表现光影、空间和力量。这个 Codex Skill 来自《月引 III》，也可以用来创作其他主题。

![月引 · 新月暗潮、上弦、满月失重和下弦](particle-poetry/references/lunar.jpg)

## 在 Codex 中调用

将本仓库的 `particle-poetry` 子目录完整复制到 `~/.codex/skills/` 下。保留 `SKILL.md`、`agents`、`assets`、`references` 和 `scripts` 的相对位置。新开会话，在工作目录中试试以下提示词。

> $particle-poetry 创作《风迹》。风掠过沙丘，金色沙粒沿山脊离开地面，在空中形成层层丝带，再落回沙面。输出全屏可拖动网页和 9:16 无缝循环视频。

![风迹 · 沙丘和风](particle-poetry/references/wind.jpg)

## 本地试跑

在仓库根目录执行。前两条命令会创建两个独立的作品目录，生成的网页可以直接双击打开。为保护已有作品，new 拒绝使用已存在的目录。

```sh
node particle-poetry/scripts/studio.cjs new works/lunar lunar 月引
node particle-poetry/scripts/studio.cjs new works/wind wind 风迹
node particle-poetry/scripts/studio.cjs check works/wind
node particle-poetry/scripts/studio.cjs render works/lunar
```

编辑新作目录中的 `scene.js` 后用 `build` 重新打包。成品均在各作品的 `output/` 下。网页支持拖动、反向播放和空格暂停，无菜单。视频预设为 1080 × 1920、30 fps、32 秒，逐帧编码。

生成网页需要 Node.js 18+。检查和导出还需 Playwright、桌面 Chrome 和可用的 H.264 编码器。《月引》自带音轨。《风迹》默认静音，若希望生成有声版，在 macOS 上用装有 NumPy 的 Python 执行以下命令。

```sh
python3 particle-poetry/scripts/ambient.py works/wind
node particle-poetry/scripts/studio.cjs render works/wind
```

[技能入口](particle-poetry/SKILL.md) · [场景接口与测试](particle-poetry/references/studio.md)
