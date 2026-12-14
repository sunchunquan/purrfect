# Purrfect 喵呜屋

![Purrfect 预览](assets/preview.png)

**在线游玩：<https://sunchunquan.github.io/purrfect/>** · 仓库：<https://github.com/sunchunquan/purrfect>

一个纯静态的在线撸猫小站：13 只程序化绘制的猫、三种零食、心情值、每日猫签、找猫小游戏、6 个场景、手账与成就系统。
没有框架、没有构建步骤、没有后端、没有任何第三方资源 —— 直接把仓库挂到 GitHub Pages 就能跑。

> 参考 https://petthecat.io/ 的产品结构与交互思路，界面、文案、猫咪绘制、音效与代码全部重新实现。

---

## 快速开始

### 本地预览

ES Module + Canvas 需要 HTTP 协议，双击 `index.html` 会被浏览器的模块同源策略挡住。任选一种：

```bash
python serve.py          # 推荐：自带正确的 MIME 类型，http://localhost:8080
python serve.py 3000     # 换端口
```

```bash
# 或者用 Node
npx serve .
```

> Windows 上 `python -m http.server` 常把 `.js` 当成 `text/plain`，浏览器会拒绝加载模块 —— 所以这里附带了 `serve.py`。

### 部署到 GitHub Pages

1. 新建仓库并把本目录内容推到根目录：

   ```bash
   git init
   git add .
   git commit -m "Purrfect: browser cat petting"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```

2. 打开仓库 **Settings → Pages → Build and deployment**，Source 选 **GitHub Actions**。
   （`pages.yml` 里的 `configure-pages` 带了 `enablement: true`，仓库已开启时会自动跳过；
   但首次开启仍需要仓库管理员在页面上点一次，`GITHUB_TOKEN` 没有修改仓库设置的权限。）

3. 推送后 `.github/workflows/pages.yml` 会自动构建并发布，地址形如
   `https://<用户名>.github.io/<仓库名>/`。

4. 想用自定义域名，在 Pages 里填 Custom domain 即可，所有路径都是相对路径，不需要改代码。

> 也可以不用 Actions：直接把 Source 设为 `Deploy from a branch` → `main` → `/ (root)`，效果一样。

---

## 目录结构

```
.
├── index.html                 单页结构（header / 舞台 / 手账 / 图鉴 / 场景 / FAQ）
├── css/main.css               设计令牌 + 布局 + 组件，含深色主题
├── js/
│   ├── main.js                启动、事件接线、手账渲染、选猫/选场景、分享
│   ├── stage.js               舞台：指针判定、连击、玩具、粒子、渲染循环
│   ├── state.js               localStorage 存档、亲密度、心情、连签、成就判定
│   ├── minigame.js            「找猫」小游戏：程序化阁楼、藏猫、3 关与提示
│   ├── i18n.js                中英双语词条 + 成就定义
│   ├── cats.js                13 只猫的数据（配色 / 花纹 / 性格 / 叫声基频）
│   ├── audio.js               WebAudio 合成喵叫、呼噜、鸟鸣、脆响
│   └── art/
│       ├── cat.js             程序化猫咪渲染（路径 / 花纹 / 表情 / 配饰）
│       └── scenes.js          6 个场景的矢量绘制
├── assets/                    favicon + og 图（均为 SVG，无位图）
├── manifest.webmanifest       PWA 清单
├── sw.js                      离线缓存
├── serve.py                   本地开发服务器
├── REQUIREMENTS.md            23 条功能的完整需求文档（优先级 / 验收 / 里程碑）
└── .github/workflows/pages.yml
```

## 技术要点

**猫咪是画出来的，不是贴图。** `js/art/cat.js` 用 Path2D 拼出头骨、耳朵、坐姿躯干、四爪与尾巴，
再用裁剪 + 渐变叠出虎斑、三花、燕尾服、玳瑁、重点色等花纹。所以：

- 任意尺寸都清晰，没有精灵图与加载等待；
- 加一只新猫 = 在 `cats.js` 里加一个对象（配色 + 花纹类型 + 毛量 + 性格）；
- 呼吸、眨眼、耳朵抖动、尾巴摆动、呼噜抖动、扑击都是同一套骨骼上的参数动画。

**音效是合成的。** 喵叫用锯齿波 + 带通共振峰 + 颤音，呼噜用低通滤波的布朗噪声 + 低频抖动，
不加载任何音频文件，整站离线可用。

**数据只在本地。** 手感数据写进 `localStorage`（键 `purrfect.save.v1`），不上传、不需要账号。

**无障碍。** 全站键盘可达；舞台可聚焦，空格摸背、`T` 摸尾巴、`P` 拍屁股；
`prefers-reduced-motion` 会关掉多余的抖动与动画。

## 已实现的功能

| 模块 | 内容 |
| --- | --- |
| 猫咪 | 13 种毛色/品种，独立的配色、毛量、眼睛颜色、性格（活跃度 / 话痨度 / 害羞度）与叫声基频 |
| 抚摸 | 头 / 背 / 尾巴 / 屁股四个判定区，慢摸累积连击，手太快会断连击；爱心、星星、光晕粒子 |
| 玩具 | 羽毛棒、激光点（会触发扑击）、小鱼干（落地后猫会过来吃） |
| 零食 | 小鱼干 / 猫薄荷（打滚 + 绿色星屑）/ 猫条（慢舔），各自的心情加成不同 |
| 心情 | 每只猫独立的长期心情（0–100），随抚摸、喂食上升，离线自然衰减；影响瞳孔、尾巴摆速、是否愿意追玩具 |
| 每日猫签 | 同一天所有人抽到同一只猫；领取 +12 亲密度，当日与它互动享 50% 加成；连续天数与最近 7 天点阵 |
| 小游戏 | 「找猫」三关：程序化阁楼里藏 4–6 只猫，40–50 秒限时，提示扣 5 秒、点错扣 3 秒，找到的猫换成小鱼干 |
| 配饰 | 皇冠、蝴蝶结、墨镜、围巾、小花 |
| 场景 | 阳光猫房、月夜猫房、教室、糖果世界、月球、自定义照片 |
| 成长 | 5 级亲密度（害羞→好奇→亲近→好朋友→形影不离），按抚摸次数成长 |
| 手账 | 抚摸数、相处时长、最高连击、喂食、拍屁股、扑击、摸尾巴、耳后按摩、13 只收集、16 个成就 |
| 声音 | 喵叫（每只猫音高不同）、呼噜、扑击鸣叫、喂食脆响、成就音阶；可全局静音 |
| 主题 | 白天 / 月夜双主题，与场景联动 |
| 分享 | 生成明信片 PNG、复制带 `?cat=&scene=` 的深链、系统分享面板 |
| 其他 | 中英双语、PWA 离线、响应式（390px 起）、`prefers-reduced-motion` |

## 可继续扩展的方向

- [REQUIREMENTS.md](REQUIREMENTS.md)：23 条功能的正式需求文档，含优先级、范围、验收标准、里程碑与风险。
- [FEATURES.md](FEATURES.md)：想法清单，从多猫同框、短视频录制，到云存档、多人房间与 AI 生成专属猫。

## License

MIT。猫咪画法与代码可自由使用；文案与插画风格的灵感来源是 petthecat.io，未复制其素材。
