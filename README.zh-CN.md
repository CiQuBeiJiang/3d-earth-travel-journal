# 寰迹 Huanji

[English](README.md) · [在线体验](https://ciqubeijiang.cn/3d-earth-travel-journal/)

写在 3D 地球上的旅行日志。去过的每个地方都是地球上的一点光，点开就能看到那里的照片和文字。

![地球和底部的时间轴](./screenshots/home.jpg)

## 能做什么

- **写实的地球。** 8K 卫星影像，昼夜在同一个地球上，有城市灯光、云、银河和月球。打开一个地方，地标会从地面升起。
- **像写日记一样写。** 排版边写边看到，时间和地点从照片里读出，草稿自动保存。
- **批量放照片。** 按拍摄的时间和地点归成旅程，你确认之后才会保存。
- **回看。** 沿时间轴播放旅程，或者把一次旅行当成短片全屏回看。偶尔还会提醒你往年的今天在哪里。
- **搜索、想去清单和分享图。** 支持中文和英文，电脑和手机都能用。
- **数据是你的。** 不做任何设置时，内容只存在你的浏览器里。要不要存到云端，由你决定。

| 一段记忆 | 写作 |
| --- | --- |
| ![东京的照片和文字](./screenshots/memory.jpg) | ![写作面板](./screenshots/writing.jpg) |

## 在本机运行

需要 [Node.js](https://nodejs.org/) 20.19 以上（或 22.12 以上）。

```bash
git clone https://github.com/CiQuBeiJiang/3d-earth-travel-journal.git
cd 3d-earth-travel-journal
npm install
npm run dev
```

然后打开 http://localhost:5173/ ，一开始会有几条示例记忆。

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 把网站打包到 `dist/` |
| `npm run lint` | 检查代码 |
| `npm run dev:electron` | 运行桌面版 |
| `npm run build:electron` | 把桌面版打包到 `release/` |

## 部署一个自己的

Fork 这个仓库，在 **Settings > Pages > Source** 里选 **GitHub Actions**，再到 **Actions** 页启用工作流。之后每次推送到 `main`，网站都会自动更新。

到这一步，每个浏览器各存各的。如果想让所有人看到你的记忆，并且能在不同设备上写，就再接一个 [Supabase](https://supabase.com/) 项目：

1. 在 Supabase 后台的 **Authentication > Users** 里给自己建一个用户，然后关闭注册。
2. 在 SQL 编辑器里运行 [`supabase/schema.sql`](supabase/schema.sql)。它让所有人可以看，只有你能改。
3. 在仓库的 **Settings > Secrets and variables > Actions > Variables** 里添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`，填项目的网址和 publishable key。在本机运行时，把 `.env.example` 复制成 `.env.local` 再填。
4. 重新部署，然后在网站的“设置”里登录。

不要填 secret key 或 `service_role` key，因为这两个值会出现在网站里。[`supabase/backup/`](supabase/backup/) 里有脚本，可以把项目备份到私有仓库，也可以恢复回来。

## 数据存在哪里

- **网站，没有接 Supabase：** 记忆和照片存在浏览器里，清除网站数据就会丢失。Safari 可能在 7 天没有访问后自动清除，所以请不时在“设置”里导出备份。
- **网站，接了 Supabase：** 所有人都能看到你的记忆。草稿和想去清单只有你能看到，访客拿到的坐标只精确到约 1 公里，照片上传前会去掉拍摄信息。
- **桌面版：** 记忆和照片是应用数据文件夹里的文件。
- **地名** 来自 OpenStreetMap 的 Nominatim 服务。它会收到你输入的地名，或照片精确到约 100 米的位置，不会收到照片。

## 代码

```text
src/components/   界面，地球和着色器在 earth/ 里
src/storage/      浏览器存储、和 Supabase 同步
src/utils/        照片、地点、旅程、搜索
src/locales/      中英文文案
electron/         桌面版
supabase/         数据库设置和备份脚本
public/           地图、国旗和示例照片
```

用到了 React、Vite、[react-globe.gl](https://github.com/vasturiano/react-globe.gl)、three.js 和 Tiptap。

遇到问题或有想法，欢迎提 [issue](https://github.com/CiQuBeiJiang/3d-earth-travel-journal/issues)。提交 PR 之前，请先运行 `npm run lint` 和 `npm run build`。

## 许可证

代码使用 [MIT 许可证](LICENSE)。地图、示例照片、字体和国旗各有自己的许可，见 [CREDITS.md](CREDITS.md)。
