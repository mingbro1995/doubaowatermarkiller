# 豆包薅图小能手

> 一款用于在 [豆包](https://www.doubao.com) 网页端一键下载 AI 生成的**无水印**图片与视频的 Chrome 扩展。

## ✨ 功能特性

- **图片一键下载**：自动在豆包对话中的每张 AI 生成图片右下角注入「下载原图」按钮，下载无水印高清原图
- **视频一键下载**：在视频卡片上注入「下载视频」按钮，自动获取无水印 MP4 链接并触发下载
- **悬浮统计面板**：右下角悬浮窗实时显示已捕获的图片/视频数量，支持拖拽与最小化
- **扩展弹窗**：点击浏览器工具栏图标查看统计与版本信息
- **自动去重**：同一资源不会重复入库，避免冗余
- **失败回退**：视频下载主链路失败时自动尝试备用 URL

## 📁 项目结构

```
豆包薅图小能手/
├── manifest.json     # Manifest V3 扩展清单
├── background.js     # Service Worker：消息中转、下载、API 调用
├── content.js        # 内容脚本（MAIN world）：拦截 fetch/XHR 抽取媒体数据
├── forwarder.js      # 内容脚本（ISOLATED world）：DOM 注入按钮、悬浮面板、消息桥接
├── popup.html        # 工具栏弹窗结构
├── popup.css         # 弹窗样式
├── popup.js          # 弹窗交互逻辑
└── icon.png          # 扩展图标
```

## 🔧 工作原理

扩展通过三层架构协作完成捕获与下载：

### 1. 数据捕获层（`content.js`，MAIN world）

在豆包页面以 `document_start` 时机注入，**劫持 `window.fetch` 与 `XMLHttpRequest`**：

- 监听 `chat/completion` SSE 流，从 `patch_op` 中提取 `creation_block.creations` 里的图片 `image_ori_raw.url`
- 监听 `chain/single` 响应，从 `messages.content_block` 中提取图片与视频 `vid`
- 也会扫描页面初始化时的 `window._ROUTER_DATA`，覆盖刷新后的历史消息

### 2. 视频无水印链路获取

视频下载需要两步 API 调用：

1. **`share_save`**（由 `background.js` 调用）：通过 `message_id` 申请分享，获得 `share_id`
2. **`get_video_share_info`**：用 `share_id` + `vid` 获取播放信息

随后将返回的 URL 中 `lr=video_gen_watermark[_dyn]` 替换为 `lr=video_gen_no_watermark`，得到无水印 MP4 直链。

### 3. UI 与下载层（`forwarder.js` + `background.js`）

- `forwarder.js` 通过 `MutationObserver` 监听 DOM，发现匹配 `rc_gen_image/...` 的图片或 `block-video` 视频卡片即注入下载按钮
- 用户点击按钮 → 通过 `window.postMessage` / `chrome.runtime.sendMessage` 跨世界通信
- 最终由 `background.js` 调用 `chrome.downloads.download` 落盘，文件名格式：
  - 图片：`media_<宽>x<高>_<keyTail>.png`
  - 视频：`video_<宽>x<高>_<时间戳>.mp4`

### 消息流概览

```
豆包页面 ──fetch/XHR──► content.js (拦截)
              │
              ├─postMessage─► forwarder.js ──sendMessage──► background.js
              │                      │                            │
              │                  注入按钮                      存数据
              │                  浮动面板                      下载文件
              │                                                调用 share_save
              ▼
         _ROUTER_DATA 扫描
```

## 🚀 安装方法

1. 下载或克隆本项目到本地
2. 打开 Chrome / Edge，进入 `chrome://extensions/`
3. 开启右上角的**「开发者模式」**
4. 点击**「加载已解压的扩展程序」**，选择本项目根目录
5. 安装完成，工具栏出现扩展图标

> 也可以将整个目录打包为 `.zip` 后通过「打包扩展程序」生成 `.crx` 分发。

## 📖 使用方法

1. 安装扩展后访问 [https://www.doubao.com](https://www.doubao.com)
2. 在对话中让豆包生成图片或视频
3. 鼠标移到媒体上，右下角会出现下载按钮：
   - 图片：点击 **「下载原图」**
   - 视频：点击 **「下载视频」**（约 1–3 秒获取无水印链接后自动下载）
4. 文件保存到浏览器默认下载目录
5. 右下角悬浮面板可查看本次会话已捕获的总数；也可点击工具栏图标在弹窗中查看

## 🔐 权限说明

| 权限 | 用途 |
|---|---|
| `downloads` | 调用浏览器下载接口保存图片/视频 |
| `storage` | 持久化扩展状态（预留） |
| `tabs` | 向当前豆包标签页转发下载指令 |
| `host_permissions: *.doubao.com` | 注入内容脚本、调用豆包内部 API |

扩展**不会**收集、上传任何用户数据，所有处理均在本地完成。

## ⚠️ 注意事项

- 仅适用于 `https://www.doubao.com/*`，其他子域不会激活
- 图片 URL 通常带 `x-expires` 过期时间戳，过期后链接失效；本扩展会过滤掉一年内不会过期的资源进行展示
- 视频下载依赖豆包 `share_save` / `get_video_share_info` 接口，若官方调整接口可能失效
- 如点击按钮无反应，多数情况下**刷新页面**重新触发数据捕获即可
- 仅供个人学习交流使用，请勿用于侵犯他人版权或违反平台服务条款的行为

## 📦 版本

当前版本：**1.0**（Manifest V3）
