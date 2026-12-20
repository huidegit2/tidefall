# 沉潮 · TIDEFALL

<p align="center"><img src="assets/media/titan-storm-deck.webp" width="100%" alt="暴雨中的巨型救援机甲，胸口亮起橙色核心，站在海上平台"><br><strong>风暴逼近海上平台。驾驶机甲，沿栈桥推进六个战区，救回被困船员。</strong></p>

<p align="center"><a href="https://huidegit2.github.io/tidefall/"><img src="https://img.shields.io/badge/立即游玩-GitHub%20Pages-f4a83b?style=for-the-badge" alt="GitHub Pages 在线游戏"></a> <a href="https://github.com/huidegit2/tidefall/blob/main/tidefall.html"><img src="https://img.shields.io/badge/离线单文件-下载-8fd9e9?style=for-the-badge" alt="单文件游戏"></a></p>

**沉潮 · TIDEFALL** 是一款原创中文 3D 科幻机甲 FPS。穿上救援机甲，深入风暴中的海上平台，重新接通电源和通信，击退深海自动机并救回被困船员。游戏支持桌面与手机浏览器，完整战役也可下载为单个离线 HTML 文件。

## 游戏预览

<p align="center"><img src="docs/preview-desktop.png" width="100%" alt="海上登陆区战斗场景、目标雷达、生命值、护盾与武器 HUD"><br><sub>海上服务栈桥 · 沿青色路线推进</sub></p>

<table><tr><td width="48%"><img src="docs/preview-mobile.png" width="100%" alt="泰坦封面与竖屏菜单"></td><td><h3>在深海风暴之上展开救援</h3><p>穿过五段海上服务栈桥和主反应堆，击退海底自动机，为平台恢复供电与通信，带被困船员回到甲板。</p><ul><li>第一人称机甲战斗和六章战役</li><li>五种武器、护盾、冲刺、雷达与首领战</li><li>中文剧情、角色通讯和动态背景音乐</li><li>适配桌面、手机与触控操作</li><li>单文件离线运行，无需登录或安装</li></ul></td></tr></table>

## 开始游戏

- [在线游玩 · GitHub Pages](https://huidegit2.github.io/tidefall/)
- [下载单文件离线游戏](https://github.com/huidegit2/tidefall/raw/refs/heads/main/tidefall.html)
- [查看更新记录](CHANGELOG.md)

在线版需要支持 WebGL 的现代浏览器。浏览器允许时，游戏会在开始行动时请求鼠标锁定。遇到嵌入页面或本地文件限制时，可在游戏窗口内移动鼠标或使用方向键转向。

单文件版将图像、字体、音乐和语音资源全部内嵌，可断网启动。下载 tidefall.html 后，用桌面或手机浏览器打开即可。部分浏览器会因本地文件安全策略禁用 Pointer Lock，此时仍可自由移动鼠标转向。

## 操作方式

| 操作 | 键位 |
| --- | --- |
| 移动 | W A S D |
| 转向 | 鼠标或方向键 |
| 开火 / 瞄准 | 鼠标左键 / 右键 |
| 冲刺 / 跳跃 | Shift / Space |
| 护盾 / 换弹 | Q / R |
| 切换武器 | 鼠标滚轮或数字 1–5 |
| 暂停 / 操作指南 | Esc 或 P / H |

触屏设备可在游戏设置中启用虚拟摇杆和战斗按钮。

## 项目结构

~~~text
tidefall/
├── index.html                   GitHub Pages 项目介绍页
├── tidefall.html                单文件离线游戏
├── assets/                      项目图像与章节插画
├── docs/                        README 预览截图
├── site/                        Pages 游戏介绍网站
├── scripts/                     离线浏览器回归脚本
├── ASSET-NOTES.md               素材许可说明
└── src/                          模块化游戏源码与打包资源
    ├── shell.html               HTML 模板
    ├── *.js、*.css              游戏系统
    ├── dub-fish/                67 段离线剧情语音与时长清单
    └── generated/               天空、封面与战区图片
~~~

### 从源码构建

需要 Python 3 和 Node.js。在仓库根目录运行：

~~~sh
python src/build.py
~~~

可选安装 Playwright Python 包和兼容 Chromium 后执行完整离线回归。

~~~sh
python scripts/check_game.py --seeds 2
~~~

构建命令会重建仓库根目录的 tidefall.html，并检查游戏脚本语法。生成后的游戏内嵌全部模块和资源，适合分享与离线运行。

## 技术与许可

- 3D 渲染：Three.js 与 WebGL
- 背景音乐和音效：Web Audio API
- 中文剧情配音：67 段离线嵌入。艾琳采用 Fish Audio 情绪演绎版本，旁白和塔台通讯采用 Edge 神经语音处理版本
- 字体：Noto Sans CJK SC、Archivo Black、Barlow Condensed

游戏源码采用 MIT License。Three.js 采用 MIT License。Noto Sans CJK SC、Archivo Black 与 Barlow Condensed 使用 SIL Open Font License，对应许可文本随源码保留。游戏图像、音乐与配音为本项目的游戏素材。

## 反馈与致谢

欢迎在 [GitHub Issues](https://github.com/huidegit2/tidefall/issues) 报告错误或提出建议。感谢 Three.js、Google Noto Fonts、Archivo、Barlow Condensed 和 Fish Audio 的作者与维护者。
