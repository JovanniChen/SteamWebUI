# Steam自动交易系统Web界面

## 项目概述

这是一个用于管理Steam自动交易系统的Web界面前端，采用纯HTML、CSS和JavaScript实现，无任何前端框架依赖。该界面与Go语言编写的后端系统通信，提供实时监控、控制和配置功能。
请你始终用中文与我对话。

### 主要特性

- 🎮 **Steam交易单元实时状态监控** - 监控A组(2单元)和B组(3单元)的交易单元状态
- 📊 **分组显示** - 清晰展示A组和B组的交易状态
- 🔄 **自动状态轮询** - 每5秒自动更新状态，支持WebSocket实时通信
- 📱 **响应式设计** - 支持桌面端和移动端访问
- 🌏 **完美中文支持** - 界面完全中文化
- 🚀 **零依赖运行** - 不需要服务器，直接在浏览器中运行HTML文件

## 技术架构

- **前端**: HTML5 + CSS3 + JavaScript (ES6+)，原生实现，无框架
- **通信协议**: HTTP RESTful API + WebSocket实时通信
- **跨域支持**: 后端配置支持跨域访问，前端可直接访问后端API
- **数据存储**: 使用localStorage进行本地配置存储

## 项目文件结构

- `index.html` - 主页面文件，包含所有UI组件和布局
- `script.js` - 核心JavaScript逻辑，实现SteamTradeUI类
- `style.css` - 样式文件，包含所有UI组件的样式
- `README.md` - 项目说明文档
- `debug.html` - 调试页面
- `.prettierrc` - 代码格式化配置

## 主要功能模块

### 1. 连接管理
- 后端连接/断开功能
- 连接配置(地址、端口)
- 自动重连机制
- WebSocket/HTTP API双协议支持

### 2. 系统控制
- 启动/暂停/恢复/停止系统
- 状态监控(离线/在线/运行中/暂停等)
- 实时状态更新

### 3. 配置管理
- 系统配置(A/B组上架金额、代理设置、购买参数等)
- 配置保存/加载(本地存储和后端同步)
- 配置验证功能

### 4. 账号管理
- 账号添加/删除
- A/B组账号分配
- 上传账号文件功能
- 本地缓存管理

### 5. 状态展示
- 分组表格展示(A/B组单元状态)
- 展开/收起功能显示详细账号信息
- 实时日志显示(A/B组独立日志)
- 错误日志展示

### 6. 用户界面组件
- Toast通知系统
- 模态弹窗(连接配置、系统配置、账号管理等)
- 右键菜单
- 文件上传拖拽区域

## 核心实现细节

### SteamTradeUI类功能

`script.js`中的SteamTradeUI类包含以下核心功能：

- **WebSocket连接管理**: 自动连接、重连、心跳检测
- **HTTP API通信**: 与后端REST API交互
- **状态轮询**: 定期获取系统状态
- **UI更新**: 动态更新表格、状态指示器、日志等
- **事件绑定**: 按钮点击、表单提交、文件上传等事件处理

### 通信协议

前端与后端通过以下API进行通信：

- `GET /api/status` - 获取系统状态
- `POST /api/start` - 启动交易系统
- `POST /api/pause` - 暂停交易系统
- `POST /api/system/control` - 系统控制(启动、暂停、恢复、停止)
- `GET /api/system/status` - 获取系统详细状态
- `GET /api/system/config` - 获取系统配置
- `PUT /api/system/config` - 保存系统配置
- `POST /api/config/complete` - 保存完整配置(系统配置+账号配置)

WebSocket端点: `ws://host:port/ws`

## 启动和使用

### 启动后端

```bash
cd /Users/jio/codespace/steam/SteamAutoTradeSystem
./steam-trade
```

后端将启动在 `http://localhost:8080`

### 启动前端

在浏览器中打开：
```
/Users/jio/codespace/steam/SteamWebUI/index.html
```

或者使用命令：
```bash
open /Users/jio/codespace/steam/SteamWebUI/index.html
```

### 使用步骤

1. 点击 "连接后端" 按钮，输入后端地址和端口
2. 系统状态显示为 "系统在线" 后，查看A组和B组的单元状态
3. 使用 "启动系统" / "暂停系统" 按钮控制系统运行
4. 通过 "刷新状态" 按钮手动更新状态
5. 查看日志面板了解系统运行情况

## 开发约定

### 代码风格
- 使用ES6+语法
- 采用类(class)组织代码
- 使用localStorage进行本地配置存储
- 遵循JavaScript命名规范

### 样式规范
- 使用CSS Grid和Flexbox实现响应式布局
- 采用模块化CSS组织样式
- 使用CSS变量和渐变效果增强用户体验

### API设计原则
- RESTful API设计
- JSON格式数据传输
- 错误处理和状态反馈

## 故障排除

1. **连接失败**: 确认后端已启动并运行在正确端口
2. **CORS错误**: 后端已配置允许跨域访问
3. **状态不更新**: 检查网络连接，前端会自动重连
4. **端口占用**: 修改后端config.json中的端口设置

## 扩展功能

项目支持以下扩展功能：

- 自定义配置参数
- 账号批量管理
- 多组交易单元管理
- 实时日志监控
- 文件上传功能(账号文件、配置文件等)