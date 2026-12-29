# 沉潮 · TIDEFALL

<p align="center"><img src="assets/media/titan-storm-deck.webp" width="100%" alt="暴雨中的巨型救援机甲，胸口亮起橙色核心，站在海上平台"><br><strong>风暴逼近海上平台。驾驶机甲，穿越六个战区，救回被困船员。</strong></p>

<p align="center"><a href="https://huidegit2.github.io/tidefall/"><img src="https://img.shields.io/badge/立即游玩-GitHub%20Pages-f4a83b?style=for-the-badge" alt="GitHub Pages 在线游戏"></a> <a href="https://github.com/huidegit2/tidefall/blob/main/tidefall.html"><img src="https://img.shields.io/badge/离线单文件-下载-8fd9e9?style=for-the-badge" alt="单文件游戏"></a></p>

**沉潮 · TIDEFALL** 是一款原创中文 3D 科幻机甲 FPS。穿上救援机甲，深入风暴中的海上平台，重新接通电源和通信，击退深海自动机并救回被困船员。游戏支持桌面与手机浏览器，完整战役也可下载为单个离线 HTML 文件。

## 六章战役

战役约 30 分钟，共 30 个阶段。六章使用同一片海上甲板作为战斗场地，并轮换不同设施布景和任务目标。完成当前目标后会进入下一阶段，关卡进度会自动保存。

| 章节 | 区域 | 主要任务 |
| --- | --- | --- |
| 01 | 海上登陆区 | 清理先遣机群、接通甲板电源、拦截低空突袭、突破外围封锁 |
| 02 | 货运枢纽 | 护送能源车、清理装卸区、穿过集装箱区、转接备用电池、送达冷却泵站 |
| 03 | 冷却泵站 | 启动冷却泵、阻断维修机群、平衡压力、疏通回流管线、守住总闸 |
| 04 | 雷达阵列 | 校准南侧天线、击退蜂群、接通北侧阵列、清除干扰机、完成三角定位 |
| 05 | 涡轮机库 | 击破防线、关闭双侧涡轮、拦截装甲纵队、运送过载电池、肃清核心通道 |
| 06 | 主反应堆 | 解除泰坦外盾、破坏装甲与动力、标定暴走核心并击败泰坦 |

每章交替安排清敌、占领设备和护送目标，最后在主反应堆迎战泰坦。

## 游戏预览

<p align="center"><img src="docs/preview-desktop.png" width="100%" alt="新版舰载战术终端大厅、机甲展示和章节预览"><br><sub>舰载战术终端 · 桌面大厅</sub></p>

<table><tr><td width="48%"><img src="docs/preview-mobile.png" width="100%" alt="新版舰载战术终端大厅和六章战区预览"></td><td><h3>在深海风暴之上展开救援</h3><p>在六个战区清除敌军、守住设施并推进救援行动，击退海底自动机，为平台恢复供电与通信，带被困船员回到甲板。</p><ul><li>第一人称机甲战斗和六章战役</li><li>六种武器、护盾、冲刺、雷达与首领战</li><li>中文剧情、角色通讯和动态背景音乐</li><li>适配桌面、手机与触控操作</li><li>单文件离线运行，无需登录或安装</li></ul></td></tr></table>

## 开始游戏

- [在线游玩 · GitHub Pages](https://huidegit2.github.io/tidefall/)
- [直接进入游戏](https://huidegit2.github.io/tidefall/game.html)
- [下载单文件离线游戏](https://github.com/huidegit2/tidefall/raw/refs/heads/main/tidefall.html)
- [查看更新记录](CHANGELOG.md)

在线版需要支持 WebGL 的现代浏览器。浏览器允许时，游戏会在开始行动时请求鼠标锁定。遇到嵌入页面或本地文件限制时，可在游戏窗口内移动鼠标或使用方向键转向。

单文件版将图像、字体、音乐和语音资源全部内嵌，可断网启动。下载 tidefall.html 后，用桌面或手机浏览器打开即可。部分浏览器会因本地文件安全策略禁用 Pointer Lock，此时仍可自由移动鼠标转向。

在线版由 GitHub Pages 托管。若刚更新后仍看到旧页面，可强制刷新或通过上面的“直接进入游戏”链接重新打开。

## 操作方式

| 操作 | 键位 |
| --- | --- |
| 移动 | W A S D |
| 转向 | 鼠标或方向键 |
| 开火 / 瞄准 | 鼠标左键或 J / 鼠标右键或 Z |
| 检视枪械 | K |
| 冲刺 / 跳跃 | Shift / Space |
| 护盾 / 换弹 | Q / R |
| 切换武器 | 鼠标滚轮或数字 1–6 |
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
