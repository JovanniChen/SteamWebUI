# CLAUDE.md

此文件为 Claude Code (claude.ai/code) 在此代码库中工作时提供指导。
始终用中文与我对话。

## 项目概述

这是一个Steam自动交易系统Web界面，是一个中文语言的Web应用程序，用于监控和控制自动化Steam交易系统。前端通过HTTP API和WebSocket连接与基于Go的后端通信。

## 系统架构

- **前端**: 纯HTML + CSS + JavaScript（无框架依赖）
- **后端**: 基于Go的Steam交易系统，运行在9999端口（可配置）
- **通信方式**: HTTP REST API + WebSocket实时更新
- **结构**: 单页应用，基于模态框交互

## 核心文件

- `index.html` - 主界面，包含Steam交易单元状态表格、控制面板和模态框
- `script.js` - 主要的SteamTradeUI类，处理WebSocket/HTTP通信、UI更新和账号管理
- `style.css` - 完整样式，包含响应式设计和渐变主题
- `README.md` - 中文文档，包含启动说明和API详情

## 主要功能

1. **实时状态监控**: A/B组交易单元，支持展开查看账号详情
2. **系统控制**: 启动/暂停/恢复交易系统，带状态管理
3. **账号管理**: 按组上传和组织Steam账号
4. **系统配置**: 交易参数和代理设置
5. **双重连接**: WebSocket实时更新，HTTP API作为降级方案

## 常用开发任务

### 启动系统
1. 启动后端: `cd /Users/jio/codespace/steam/SteamAutoTradeSystem && ./steam-trade`
2. 打开前端: `open /Users/jio/codespace/steam/SteamWebUI/index.html`

### 后端API接口
- `GET /api/status` - 获取系统状态
- `POST /api/system/control` - 系统控制（启动/暂停/恢复）
- `GET /api/system/status` - 获取详细系统状态和单元信息
- `POST /api/account/config` - 上传账号配置
- `GET /api/account/list` - 获取账号列表
- `PUT /api/system/config` - 更新系统配置
- WebSocket: `ws://host:port/ws` 用于实时更新

### 核心JavaScript类和方法

#### SteamTradeUI类（主控制器）
- `connectToAddress(host, port)` - 建立WebSocket/HTTP连接
- `startSystem()` / `pauseSystem()` - 系统控制操作
- `updateStatus(data)` - 更新A/B组表格的单元/账号数据
- `saveAccountConfig()` - 上传账号数据到后端
- `loadSystemConfig()` - 从后端加载配置

#### 状态管理
- 系统状态跟踪，支持多种状态（离线/在线/运行中/暂停）
- 临时账号存储（`tempAccounts`），同步到服务器前的缓存
- 配置在localStorage中的缓存

### UI组件
- **组表格**: 可展开的层级结构，显示单元 → 账号
- **模态框**: 连接配置、系统配置、账号管理
- **实时日志**: 独立的A/B组日志面板，带错误容器
- **状态指示器**: 带脉冲动画的彩色系统状态

## 编码规范

- **语言**: 中文界面文本和注释
- **API**: RESTful，使用JSON数据格式
- **错误处理**: Try-catch，用户友好的中文错误消息
- **日志记录**: 带时间戳的条目，基于级别的样式
- **响应式**: 移动优先的CSS，使用网格布局

## 重要注意事项

- 后端必须在正确端口运行（默认：9999，可配置为8090）
- 优先使用WebSocket连接，HTTP API作为降级方案
- 账号凭据在同步到服务器前临时存储在内存中
- 系统配置只能在系统停止/暂停状态下编辑
- 所有UI文本和日志记录均为中文

## 文件结构上下文

这是一个纯前端仓库，连接到独立的Go后端。后端仓库位于 `/Users/jio/codespace/steam/SteamAutoTradeSystem`，Web界面正常工作需要后端运行。