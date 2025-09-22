# Steam交易系统Web界面

## 启动指南

### 1. 启动后端
```bash
cd /Users/jio/codespace/steam/SteamAutoTradeSystem
./steam-trade
```

后端将启动在 `http://localhost:9999`

### 2. 打开前端页面
在浏览器中打开：
```
/Users/jio/codespace/steam/SteamWebUI/index.html
```

或者使用命令：
```bash
open /Users/jio/codespace/steam/SteamWebUI/index.html
```

### 3. 使用步骤
1. 点击 "连接后端" 按钮
2. 系统状态显示为 "系统在线" 后，查看A组和B组的单元状态
3. 使用 "启动系统" / "暂停系统" 按钮控制系统运行
4. 通过 "刷新状态" 按钮手动更新状态
5. 查看日志面板了解系统运行情况

## 系统架构

- **后端**: Go语言，基于最小单元设计，运行在端口9999
- **前端**: 纯HTML+CSS+JS，无框架依赖，通过HTTP API与后端通信
- **通信**: HTTP RESTful API，支持跨域访问

## API接口

- `GET /api/status` - 获取系统状态
- `POST /api/start` - 启动交易系统
- `POST /api/pause` - 暂停交易系统

## 特性

- 🎮 Steam交易单元实时状态监控
- 📊 A组(2单元)和B组(3单元)分组显示
- 🔄 自动状态轮询，每5秒更新一次
- 📱 响应式设计，支持移动端访问
- 🌏 完美的中文支持
- 🚀 零依赖，开箱即用

## 故障排除

1. **连接失败**: 确认后端已启动并运行在正确端口
2. **CORS错误**: 后端已配置允许跨域访问
3. **状态不更新**: 检查网络连接，前端会自动重连
4. **端口占用**: 修改config.json中的端口设置