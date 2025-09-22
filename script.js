// Steam自动交易系统前端控制脚本
class SteamTradeUI {
  constructor() {
    this.ws = null
    this.isConnected = false
    this.systemRunning = false
    this.reconnectInterval = null
    this.heartbeatInterval = null
    this.currentBackendUrl = 'http://localhost:3003' // 默认后端地址

    this.initElements()
    this.bindEvents()
    this.loadConfig()
    this.loadConnectionConfig() // 加载连接配置更新默认URL
    this.initTestData()
    this.addLog('系统初始化完成', 'info')
    
    // 添加一些演示错误日志来测试功能
    setTimeout(() => {
      this.addLog('连接A组服务器失败', 'error', 'A')
      this.addLog('B组账号登录异常', 'error', 'B')
      this.addLog('A组网络连接超时', 'error', 'A')
      this.addLog('数据库连接失败', 'error', 'SYSTEM')
      
      // 开始模拟连续日志
      this.startLogSimulation()
    }, 2000)
    
    // 将实例暴露到全局，供onclick事件使用
    window.steamTradeUI = this
  }

  // 初始化DOM元素
  initElements() {
    this.elements = {
      systemStatus: document.getElementById('systemStatus'),
      connectionType: document.getElementById('connectionType'),
      startBtn: document.getElementById('startBtn'),
      pauseBtn: document.getElementById('pauseBtn'),
      configBtn: document.getElementById('configBtn'),
      connectBtn: document.getElementById('connectBtn'),
      uploadBtn: document.getElementById('uploadBtn'),
      aGroupTable: document.getElementById('aGroupTable'),
      bGroupTable: document.getElementById('bGroupTable'),
      // 统一日志系统元素
      unifiedLogContainer: document.getElementById('unifiedLogContainer'),
      errorLogArea: document.getElementById('errorLogArea'),
      errorLogContainer: document.getElementById('errorLogContainer'),
      tabA: document.getElementById('tabA'),
      tabB: document.getElementById('tabB'),
      panelA: document.getElementById('panelA'),
      panelB: document.getElementById('panelB'),
      // 配置表单元素
      aListingAmount: document.getElementById('aListingAmount'),
      bListingAmount: document.getElementById('bListingAmount'),
      proxyUsername: document.getElementById('proxyUsername'),
      proxyPassword: document.getElementById('proxyPassword'),
      proxyPort: document.getElementById('proxyPort'),
      purchaseQuantity: document.getElementById('purchaseQuantity'),
      purchasePrice: document.getElementById('purchasePrice'),
      sortPurchase: document.getElementById('sortPurchase'),
      aAutoListing: document.getElementById('aAutoListing'),
      saveConfigBtn: document.getElementById('saveConfigBtn'),
      resetConfigBtn: document.getElementById('resetConfigBtn'),
      // 连接弹窗元素
      connectionModal: document.getElementById('connectionModal'),
      // 配置弹窗元素
      configModal: document.getElementById('configModal'),
      closeConfigModal: document.getElementById('closeConfigModal'),
      cancelConfigBtn: document.getElementById('cancelConfigBtn'),
      backendHost: document.getElementById('backendHost'),
      backendPort: document.getElementById('backendPort'),
      useHttps: document.getElementById('useHttps'),
      connectToBackend: document.getElementById('connectToBackend'),
      cancelConnection: document.getElementById('cancelConnection'),
      closeModal: document.getElementById('closeModal')
    }
  }

  // 绑定事件
  bindEvents() {
    this.elements.connectBtn.addEventListener('click', () =>
      this.toggleConnection()
    )
    this.elements.uploadBtn.addEventListener('click', () => this.uploadFile())
    this.elements.startBtn.addEventListener('click', () => this.startSystem())
    this.elements.pauseBtn.addEventListener('click', () => this.pauseSystem())
    this.elements.configBtn.addEventListener('click', () => this.openConfigModal())

    // 配置弹窗事件
    this.elements.closeConfigModal.addEventListener('click', () => this.closeConfigModal())
    this.elements.cancelConfigBtn.addEventListener('click', () => this.closeConfigModal())
    
    // 连接弹窗事件
    this.elements.connectToBackend.addEventListener('click', () => this.connectWithConfig())
    this.elements.cancelConnection.addEventListener('click', () => this.closeConnectionModal())
    this.elements.closeModal.addEventListener('click', () => this.closeConnectionModal())
    
    // 点击弹窗外部关闭
    this.elements.connectionModal.addEventListener('click', (e) => {
      if (e.target === this.elements.connectionModal) {
        this.closeConnectionModal()
      }
    })
    
    this.elements.configModal.addEventListener('click', (e) => {
      if (e.target === this.elements.configModal) {
        this.closeConfigModal()
      }
    })

    // 回车键连接
    this.elements.backendHost.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.connectWithConfig()
    })
    this.elements.backendPort.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.connectWithConfig()
    })

    // 标签页切换事件
    this.elements.tabA.addEventListener('click', () => this.switchTab('A'))
    this.elements.tabB.addEventListener('click', () => this.switchTab('B'))

    // 配置表单事件
    this.elements.saveConfigBtn.addEventListener('click', () =>
      this.saveConfig()
    )
    this.elements.resetConfigBtn.addEventListener('click', () =>
      this.resetConfig()
    )

    // 页面关闭时断开连接
    window.addEventListener('beforeunload', () => this.disconnect())
  }

  // 初始化测试数据
  initTestData() {
    this.showTestData(this.elements.aGroupTable, 'A')
    this.showTestData(this.elements.bGroupTable, 'B')
  }

  // 切换标签页
  switchTab(tab) {
    // 移除所有活动状态
    this.elements.tabA.classList.remove('active')
    this.elements.tabB.classList.remove('active')
    this.elements.panelA.classList.remove('active')
    this.elements.panelB.classList.remove('active')

    // 激活选中的标签页
    if (tab === 'A') {
      this.elements.tabA.classList.add('active')
      this.elements.panelA.classList.add('active')
    } else {
      this.elements.tabB.classList.add('active')
      this.elements.panelB.classList.add('active')
    }
  }


  // 获取API URL
  getApiUrl(endpoint) {
    return `${this.currentBackendUrl}${endpoint}`
  }

  // 切换连接状态
  toggleConnection() {
    if (this.isConnected) {
      this.disconnect()
    } else {
      this.showConnectionModal()
    }
  }

  // 显示连接配置弹窗
  showConnectionModal() {
    // 加载保存的配置
    this.loadConnectionConfig()
    this.elements.connectionModal.style.display = 'flex'
  }

  // 关闭连接配置弹窗
  closeConnectionModal() {
    this.elements.connectionModal.style.display = 'none'
  }

  // 使用配置连接
  connectWithConfig() {
    const host = this.elements.backendHost.value.trim()
    const port = this.elements.backendPort.value.trim()
    const useHttps = this.elements.useHttps.checked

    if (!host || !port) {
      this.addLog('请输入有效的后端地址和端口', 'error')
      return
    }

    if (port < 1 || port > 65535) {
      this.addLog('端口号必须在1-65535之间', 'error')
      return
    }

    // 保存配置
    this.saveConnectionConfig(host, port, useHttps)
    
    // 关闭弹窗
    this.closeConnectionModal()
    
    // 连接到指定地址
    this.connectToAddress(host, port, useHttps)
  }

  // 保存连接配置到localStorage
  saveConnectionConfig(host, port, useHttps) {
    const config = {
      host: host,
      port: port,
      useHttps: useHttps
    }
    localStorage.setItem('steamTrade_connectionConfig', JSON.stringify(config))
  }

  // 加载连接配置
  loadConnectionConfig() {
    const saved = localStorage.getItem('steamTrade_connectionConfig')
    if (saved) {
      try {
        const config = JSON.parse(saved)
        const host = config.host || 'localhost'
        const port = config.port || '3003'
        const useHttps = config.useHttps || false
        
        // 更新表单值（如果元素存在）
        if (this.elements && this.elements.backendHost) {
          this.elements.backendHost.value = host
          this.elements.backendPort.value = port
          this.elements.useHttps.checked = useHttps
        }
        
        // 更新当前后端URL
        const protocol = useHttps ? 'https' : 'http'
        this.currentBackendUrl = `${protocol}://${host}:${port}`
      } catch (e) {
        this.addLog('加载连接配置失败，使用默认配置', 'warn')
      }
    }
  }

  // 连接到指定地址
  async connectToAddress(host, port, useHttps = false) {
    if (this.isConnected) {
      return
    }

    const protocol = useHttps ? 'wss' : 'ws'
    const httpProtocol = useHttps ? 'https' : 'http'
    const wsUrl = `${protocol}://${host}:${port}/ws`
    const httpUrl = `${httpProtocol}://${host}:${port}`

    this.addLog(`正在连接后端系统 ${host}:${port}...`, 'info')
    this.elements.connectBtn.textContent = '连接中...'
    this.elements.connectBtn.disabled = true

    try {
      // 尝试建立WebSocket连接
      this.ws = new WebSocket(wsUrl)
      this.currentBackendUrl = httpUrl

      // 设置连接超时
      const connectionTimeout = setTimeout(() => {
        if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.close()
          this.addLog('✗ 连接超时，尝试HTTP API连接', 'warning')
          this.connectViaHTTP()
        }
      }, 5000)

      this.ws.onopen = (event) => {
        clearTimeout(connectionTimeout)
        this.isConnected = true
        this.addLog('✓ WebSocket连接成功', 'success')
        this.updateSystemStatus('online')
        this.updateConnectionType('WebSocket')
        this.elements.connectBtn.textContent = '断开连接'
        this.elements.connectBtn.disabled = false
        this.elements.startBtn.disabled = false

        // 停止HTTP轮询，使用WebSocket实时通信
        this.stopStatusPolling()
      }

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.handleMessage(data)
        } catch (error) {
          this.addLog('解析WebSocket消息失败: ' + error.message, 'error')
        }
      }

      this.ws.onclose = (event) => {
        clearTimeout(connectionTimeout)
        this.isConnected = false
        this.updateSystemStatus('offline')
        this.elements.connectBtn.textContent = '连接后端'
        this.elements.connectBtn.disabled = false
        this.elements.startBtn.disabled = true
        this.elements.pauseBtn.disabled = true

        if (event.code !== 1000) {
          // 非正常关闭
          this.addLog('✗ WebSocket连接断开，尝试重连...', 'warning')
          setTimeout(() => this.autoReconnect(), 3000)
        } else {
          this.addLog('WebSocket连接已关闭', 'info')
        }
      }

      this.ws.onerror = (error) => {
        clearTimeout(connectionTimeout)
        this.addLog('✗ WebSocket连接错误，尝试HTTP API连接', 'error')
        this.connectViaHTTP()
      }
    } catch (error) {
      this.addLog('✗ 创建WebSocket连接失败: ' + error.message, 'error')
      this.connectViaHTTP()
    }
  }

  // 降级到HTTP API连接
  async connectViaHTTP() {
    try {
      // 测试API连接
      const response = await fetch(this.getApiUrl('/api/status'))
      if (response.ok) {
        this.isConnected = true
        this.addLog('✓ HTTP API连接成功', 'success')
        this.updateSystemStatus('online')
        this.updateConnectionType('HTTP API')
        this.elements.connectBtn.textContent = '断开连接'
        this.elements.connectBtn.disabled = false
        this.elements.startBtn.disabled = false

        // 启动定期状态检查
        this.startStatusPolling()

        // 请求初始状态
        this.requestStatus()
      } else {
        throw new Error('API响应错误')
      }
    } catch (error) {
      this.addLog('✗ HTTP API连接失败: ' + error.message, 'error')
      this.elements.connectBtn.textContent = '连接后端'
      this.elements.connectBtn.disabled = false

      // 5秒后尝试重连
      setTimeout(() => this.autoReconnect(), 5000)
    }
  }

  // 断开连接
  disconnect() {
    this.isConnected = false
    this.systemRunning = false
    this.updateSystemStatus('offline')
    this.updateConnectionType('')
    this.elements.connectBtn.textContent = '连接后端'
    this.elements.connectBtn.disabled = false
    this.elements.startBtn.disabled = true
    this.elements.pauseBtn.disabled = true

    // 关闭WebSocket连接
    if (this.ws) {
      this.ws.close(1000, '用户主动断开')
      this.ws = null
    }

    this.stopStatusPolling()
    this.clearGroupStatus()
    this.addLog('手动断开连接', 'info')
  }

  // 自动重连
  autoReconnect() {
    if (!this.isConnected) {
      this.addLog('尝试自动重连...', 'info')
      this.connect()
    }
  }

  // 启动状态轮询
  startStatusPolling() {
    this.statusPollingInterval = setInterval(() => {
      this.requestStatus()
    }, 5000) // 5秒轮询一次
  }

  // 停止状态轮询
  stopStatusPolling() {
    if (this.statusPollingInterval) {
      clearInterval(this.statusPollingInterval)
      this.statusPollingInterval = null
    }
  }

  // 处理WebSocket消息
  handleMessage(data) {
    switch (data.type) {
      case 'connected':
        // WebSocket连接成功消息
        this.addLog(`✓ ${data.message}`, 'success')
        if (data.payload && data.payload.server_info) {
          const serverInfo = data.payload.server_info
          this.addLog(`服务器版本: ${serverInfo.version}`, 'info')
        }
        if (data.payload && data.payload.system_status) {
          this.updateStatus({ payload: data.payload.system_status })
        }
        break

      case 'pong':
        // 心跳响应，不需要处理
        break

      case 'status':
        this.updateStatus(data.payload)
        break

      case 'log':
        this.addLog(data.message, data.level || 'info')
        break

      case 'system_started':
        this.systemRunning = true
        this.updateSystemStatus('running')
        this.elements.startBtn.disabled = true
        this.elements.pauseBtn.disabled = false
        this.addLog('✓ 系统启动成功', 'success')
        break

      case 'system_paused':
        this.systemRunning = false
        this.updateSystemStatus('paused')
        this.elements.startBtn.disabled = false
        this.elements.pauseBtn.disabled = true
        this.addLog('⏸ 系统已暂停', 'warning')
        break

      case 'error':
        this.addLog(`系统错误: ${data.message}`, 'error')
        break

      default:
        this.addLog(`收到未知消息类型: ${data.type}`, 'warning')
    }
  }

  // 启动系统
  async startSystem() {
    if (!this.isConnected) {
      this.addLog('未连接到后端系统', 'error')
      return
    }

    try {
      this.addLog('发送启动命令...', 'info')

      // 优先使用WebSocket发送命令
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const message = {
          type: 'start_system',
          timestamp: Date.now()
        }
        this.ws.send(JSON.stringify(message))
        this.addLog('启动命令已通过WebSocket发送', 'info')
      } else {
        // 降级到HTTP API
        const response = await fetch(this.getApiUrl('/api/start'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })

        const data = await response.json()
        if (response.ok) {
          this.handleMessage(data)
        } else {
          this.addLog('启动系统失败: ' + data.message, 'error')
        }
      }
    } catch (error) {
      this.addLog('启动系统请求失败: ' + error.message, 'error')
    }
  }

  // 暂停系统
  async pauseSystem() {
    if (!this.isConnected) {
      this.addLog('未连接到后端系统', 'error')
      return
    }

    try {
      this.addLog('发送暂停命令...', 'info')

      // 优先使用WebSocket发送命令
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const message = {
          type: 'pause_system',
          timestamp: Date.now()
        }
        this.ws.send(JSON.stringify(message))
        this.addLog('暂停命令已通过WebSocket发送', 'info')
      } else {
        // 降级到HTTP API
        const response = await fetch(this.getApiUrl('/api/pause'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })

        const data = await response.json()
        if (response.ok) {
          this.handleMessage(data)
        } else {
          this.addLog('暂停系统失败: ' + data.message, 'error')
        }
      }
    } catch (error) {
      this.addLog('暂停系统请求失败: ' + error.message, 'error')
    }
  }

  // 刷新状态
  refreshStatus() {
    // 如果使用WebSocket，发送状态请求消息
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const message = {
        type: 'request_status',
        timestamp: Date.now()
      }
      this.ws.send(JSON.stringify(message))
      this.addLog('通过WebSocket请求状态刷新', 'info')
    } else {
      // 降级到HTTP API
      this.requestStatus()
      this.addLog('通过HTTP API请求状态刷新', 'info')
    }
  }

  // 请求系统状态
  async requestStatus() {
    if (!this.isConnected) {
      return
    }

    try {
      const response = await fetch(this.getApiUrl('/api/status'))
      if (response.ok) {
        const data = await response.json()
        this.handleMessage(data)
      } else {
        this.addLog('获取状态失败', 'error')
        this.isConnected = false
        this.updateSystemStatus('offline')
      }
    } catch (error) {
      this.addLog('状态请求失败: ' + error.message, 'error')
      this.isConnected = false
      this.updateSystemStatus('offline')
      // 尝试重连
      setTimeout(() => this.autoReconnect(), 3000)
    }
  }

  // 更新系统状态指示器
  updateSystemStatus(status) {
    this.elements.systemStatus.className = `status-indicator ${status}`
    
    const statusData = {
      offline: { icon: '●', text: '离线' },
      online: { icon: '●', text: '在线' },
      running: { icon: '●', text: '运行中' },
      paused: { icon: '●', text: '暂停' }
    }

    const data = statusData[status] || { icon: '●', text: '未知' }
    
    const statusIcon = this.elements.systemStatus.querySelector('.status-icon')
    const statusText = this.elements.systemStatus.querySelector('.status-text')
    
    if (statusIcon) {
      statusIcon.textContent = data.icon
    }
    
    if (statusText) {
      statusText.textContent = data.text
    }
  }

  // 更新连接类型显示
  updateConnectionType(type) {
    if (type) {
      this.elements.connectionType.textContent = `[${type}]`
      this.elements.connectionType.style.display = 'inline'
      this.elements.connectionType.className = `connection-type ${type
        .toLowerCase()
        .replace(' ', '-')}`
    } else {
      this.elements.connectionType.style.display = 'none'
    }
  }

  // 更新组状态显示
  updateStatus(status) {
    if (!status) return

    // 处理WebSocket消息格式: {type: 'status', payload: statusData}
    let statusData = status
    if (status.payload) {
      statusData = status.payload
    }

    // 检查新的Unit-based数据格式
    if (statusData.system_stats && statusData.groups) {
      // 更新系统状态
      const isRunning = statusData.system_stats.is_running
      this.systemRunning = isRunning
      
      if (this.systemRunning) {
        this.updateSystemStatus('running')
        this.elements.startBtn.disabled = true
        this.elements.pauseBtn.disabled = false
      } else {
        this.updateSystemStatus(this.isConnected ? 'online' : 'offline')
        this.elements.startBtn.disabled = false
        this.elements.pauseBtn.disabled = true
      }

      // 更新A组和B组表格 - 使用新的groups数据结构
      this.updateGroupTableFromUnits(this.elements.aGroupTable, statusData.groups.A, 'A')
      this.updateGroupTableFromUnits(this.elements.bGroupTable, statusData.groups.B, 'B')

      // 添加系统统计日志
      const stats = statusData.system_stats
      this.addLog(
        `状态更新 - 单元: ${stats.running_units}/${stats.total_units}, 账号: ${stats.online_accounts}/${stats.total_accounts}, 上架: ${stats.successful_puts}/${stats.total_puts}, 购买: ${stats.successful_buys}/${stats.total_buys}`,
        'info'
      )
    } else {
      // 兼容旧格式的处理逻辑
      const payload = statusData

      // 获取单元状态数据
      let unitStatuses = null
      if (payload.unit_manager && payload.unit_manager.units) {
        unitStatuses = payload.unit_manager.units
      } else if (
        payload.status_snapshot &&
        payload.status_snapshot.unit_statuses
      ) {
        unitStatuses = payload.status_snapshot.unit_statuses
      }

      if (unitStatuses) {
        // 更新A组状态
        this.updateGroupTable(this.elements.aGroupTable, unitStatuses, 'A')
        // 更新B组状态
        this.updateGroupTable(this.elements.bGroupTable, unitStatuses, 'B')
      }

      // 更新系统整体状态
      if (payload.is_running !== undefined) {
        this.systemRunning = payload.is_running
        if (this.systemRunning) {
          this.updateSystemStatus('running')
          this.elements.startBtn.disabled = true
          this.elements.pauseBtn.disabled = false
        } else {
          this.updateSystemStatus(this.isConnected ? 'online' : 'offline')
          this.elements.startBtn.disabled = false
          this.elements.pauseBtn.disabled = true
        }
      }

      // 显示系统统计信息
      if (payload.status_snapshot && payload.status_snapshot.system_status) {
        const systemStatus = payload.status_snapshot.system_status
        this.addLog(
          `系统统计 - 总单元: ${systemStatus.total_units}, 运行中: ${systemStatus.running_units}, 总上架: ${systemStatus.total_puts}, 总购买: ${systemStatus.total_buys}`,
          'info'
        )
      }
    }
  }

  // 更新单个组的表格显示 - 支持层级展示
  updateGroupTableFromUnits(container, groupData, groupType) {
    if (!groupData || !groupData.units) {
      this.addLog(`${groupType}组数据缺失或格式错误`, 'warn')
      return
    }

    const units = groupData.units
    let html = ''

    units.forEach((unit, index) => {
      const unitId = unit.unit_id || `${groupType}-${index + 1}`
      const isRunning = unit.is_running
      const autoPut = unit.auto_put ? '启用' : '暂停'
      const autoBuy = unit.auto_buy ? '启用' : '暂停'
      const autoOrder = unit.auto_order ? '启用' : '暂停'
      const accountCount = unit.account_count || 0
      const onlineAccounts = unit.online_accounts || 0
      const totalPuts = unit.stats?.total_puts || 0
      const totalBuys = unit.stats?.total_buys || 0
      const statusText = isRunning ? '运行中' : '暂停'
      // 组汇总行
      html += `
        <tr class="group-row" data-group="${unitId}">
          <td class="expand-col">
            <button class="expand-btn" onclick="window.steamTradeUI.toggleGroup('${unitId}')">▶</button>
          </td>
          <td class="group-summary">${unitId} (${onlineAccounts}/${accountCount}账号)</td>
          <td>${totalPuts}</td>
          <td>${totalBuys}</td>
          <td>${autoPut}</td>
          <td>${autoBuy}</td>
          <td>${autoOrder}</td>
          <td><span class="status-badge ${isRunning ? 'running' : 'paused'}">${statusText}</span></td>
        </tr>
      `

      // 账号详情行（默认隐藏）
      if (unit.accounts && unit.accounts.length > 0) {
        unit.accounts.forEach(account => {
          const accountStatus = account.status || '离线'
          const accountPuts = account.stats?.puts || 0
          const accountBuys = account.stats?.buys || 0
          const accountAutoListing = account.auto_listing ? '启用' : '暂停'
          const accountAutoBuy = account.auto_buy ? '启用' : '暂停'
          const accountAutoOrder = account.auto_order ? '启用' : '暂停'

          html += `
            <tr class="account-row hidden" data-parent="${unitId}">
              <td></td>
              <td><span class="account-name">${account.username || account.name || 'Account-' + account.id}</span></td>
              <td>${accountPuts}</td>
              <td>${accountBuys}</td>
              <td>${accountAutoListing}</td>
              <td>${accountAutoBuy}</td>
              <td>${accountAutoOrder}</td>
              <td><span class="status-badge ${accountStatus.toLowerCase()}">${accountStatus}</span></td>
            </tr>
          `
        })
      } else {
        // 如果没有账号数据，显示占位行
        html += `
          <tr class="account-row hidden" data-parent="${unitId}">
            <td></td>
            <td><span class="account-name">暂无账号数据</span></td>
            <td colspan="6" style="text-align: center; color: #6c757d;">等待数据加载...</td>
          </tr>
        `
      }
    })

    container.innerHTML = html
  }

  // 切换组展开/收起
  toggleGroup(groupId) {
    const groupRow = document.querySelector(`tr[data-group="${groupId}"]`)
    const accountRows = document.querySelectorAll(`tr[data-parent="${groupId}"]`)
    const expandBtn = groupRow.querySelector('.expand-btn')
    
    const isExpanded = expandBtn.classList.contains('expanded')
    
    if (isExpanded) {
      // 收起
      expandBtn.classList.remove('expanded')
      accountRows.forEach(row => row.classList.add('hidden'))
    } else {
      // 展开
      expandBtn.classList.add('expanded')
      accountRows.forEach(row => row.classList.remove('hidden'))
    }
  }

  // 打开配置弹窗
  openConfigModal() {
    this.elements.configModal.style.display = 'flex'
  }

  // 关闭配置弹窗
  closeConfigModal() {
    this.elements.configModal.style.display = 'none'
  }

  // 开始日志模拟
  startLogSimulation() {
    let logCount = 0
    
    // 模拟日志消息模板
    const logTemplates = {
      A: [
        'A-{count} 账号登录成功',
        'A-{count} 开始扫描市场物品',
        'A-{count} 发现可购买物品：AK-47 | 红线',
        'A-{count} 购买物品成功，花费￥{price}',
        'A-{count} 物品上架成功，售价￥{price}',
        'A-{count} 检查库存状态',
        'A-{count} 更新交易报告',
        'A-{count} 心跳检测正常'
      ],
      B: [
        'B-{count} 连接交易服务器',
        'B-{count} 同步库存数据',
        'B-{count} 分析价格趋势',
        'B-{count} 自动挂单：M4A4 | 龙王',
        'B-{count} 交易完成，获得￥{price}',
        'B-{count} 更新账户余额',
        'B-{count} 检查网络延迟：{ping}ms',
        'B-{count} 保存交易记录'
      ],
      SYSTEM: [
        '系统监控：CPU使用率 {cpu}%',
        '系统监控：内存使用率 {memory}%',
        '数据库连接池状态正常',
        '缓存清理完成',
        '备份数据库成功',
        '更新汇率信息',
        '检查系统更新',
        '清理临时文件'
      ],
      ERROR: [
        { msg: 'A-{count} 网络连接超时', group: 'A' },
        { msg: 'B-{count} 账号被限制交易', group: 'B' },
        { msg: 'A-{count} 物品价格获取失败', group: 'A' },
        { msg: 'B-{count} 库存同步错误', group: 'B' },
        { msg: '数据库连接异常', group: 'SYSTEM' },
        { msg: '内存不足警告', group: 'SYSTEM' }
      ]
    }

    // 定时发送日志
    const logInterval = setInterval(() => {
      logCount++
      
      // 随机选择日志类型和内容
      const rand = Math.random()
      
      if (rand < 0.1) {
        // 10% 概率发送错误日志
        const errorTemplate = logTemplates.ERROR[Math.floor(Math.random() * logTemplates.ERROR.length)]
        const message = errorTemplate.msg
          .replace('{count}', logCount)
          .replace('{price}', (Math.random() * 100 + 10).toFixed(2))
          .replace('{ping}', Math.floor(Math.random() * 100 + 20))
          .replace('{cpu}', Math.floor(Math.random() * 30 + 30))
          .replace('{memory}', Math.floor(Math.random() * 20 + 40))
        
        this.addLog(message, 'error', errorTemplate.group)
      } else if (rand < 0.4) {
        // 30% 概率发送A组日志
        const template = logTemplates.A[Math.floor(Math.random() * logTemplates.A.length)]
        const message = template
          .replace('{count}', Math.floor(logCount / 3) + 1)
          .replace('{price}', (Math.random() * 50 + 5).toFixed(2))
        
        this.addLog(message, 'info', 'A')
      } else if (rand < 0.7) {
        // 30% 概率发送B组日志  
        const template = logTemplates.B[Math.floor(Math.random() * logTemplates.B.length)]
        const message = template
          .replace('{count}', Math.floor(logCount / 3) + 1)
          .replace('{price}', (Math.random() * 80 + 10).toFixed(2))
          .replace('{ping}', Math.floor(Math.random() * 50 + 10))
        
        this.addLog(message, 'info', 'B')
      } else {
        // 30% 概率发送系统日志
        const template = logTemplates.SYSTEM[Math.floor(Math.random() * logTemplates.SYSTEM.length)]
        const message = template
          .replace('{cpu}', Math.floor(Math.random() * 30 + 30))
          .replace('{memory}', Math.floor(Math.random() * 20 + 40))
        
        this.addLog(message, 'success', 'SYSTEM')
      }
      
      // 5分钟后停止模拟
      if (logCount > 200) {
        clearInterval(logInterval)
        this.addLog('日志模拟已停止', 'warning', 'SYSTEM')
      }
    }, 200) // 每200ms发送一条日志
    
    this.addLog('开始模拟后端日志流...', 'info', 'SYSTEM')
  }

  // 更新单个组的表格显示 - 新格式（Unit-based）- 旧版本兼容
  updateGroupTableFromUnitsOld(container, groupData, groupType) {
    if (!groupData || !groupData.units) {
      this.addLog(`${groupType}组数据缺失或格式错误`, 'warn')
      return
    }

    const units = groupData.units
    const rows = units.map(unit => {
      const unitId = unit.unit_id || `${groupType}-${unit.index}`
      const isRunning = unit.is_running
      const autoPut = unit.auto_put ? '启用' : '暂停'
      const autoBuy = unit.auto_buy ? '启用' : '暂停'
      const accountCount = unit.account_count || 0
      const onlineAccounts = unit.online_accounts || 0
      const totalPuts = unit.stats?.total_puts || 0
      const totalBuys = unit.stats?.total_buys || 0

      // 状态样式
      const statusClass = isRunning ? 'running' : 'stopped'
      const statusText = isRunning ? '运行中' : '已停止'
      const autoListClass = unit.auto_put ? 'active' : 'paused'
      const autoBuyClass = unit.auto_buy ? 'active' : 'paused'

      return `
        <tr>
          <td>${unitId}</td>
          <td>${totalPuts}</td>
          <td>${totalBuys}</td>
          <td><span class="status-badge ${autoListClass}">${autoPut}</span></td>
          <td><span class="status-badge ${autoBuyClass}">${autoBuy}</span></td>
          <td><span class="status-badge active">启用</span></td>
          <td><span class="status-badge ${statusClass}">${statusText}</span></td>
          <td>${onlineAccounts}/${accountCount}</td>
        </tr>
      `
    })

    container.innerHTML = rows.join('')
  }

  // 更新单个组的表格显示 - 旧格式（兼容）
  updateGroupTable(container, unitStatuses, groupType) {
    // 如果没有真实数据，显示测试数据
    if (!unitStatuses) {
      this.showTestData(container, groupType)
      return
    }

    let html = ''
    let unitCount = 0

    // 从 unit_manager.units 中筛选对应组的单元
    Object.values(unitStatuses).forEach((unit) => {
      if (unit.group === groupType) {
        unitCount++
        const unitName = unit.unit_id || `${groupType}-${unit.index}`
        const status = unit.current_status || 'waiting'
        const statusText = this.getStatusText(status)
        const totalPuts = unit.total_puts || 0
        const totalBuys = unit.total_buys || 0

        html += `
                     <tr>
                         <td><span class="group-number">${unitCount}</span></td>
                         <td>${totalPuts}</td>
                         <td>${totalBuys}</td>
                         <td><span class="status-badge paused">暂停</span></td>
                         <td><span class="status-badge paused">暂停</span></td>
                         <td><span class="status-badge closed">关闭</span></td>
                         <td><span class="status-badge stopped">已停止</span></td>
                         <td>8</td>
                     </tr>
                 `
      }
    })

    container.innerHTML =
      html || '<tr><td colspan="8" class="loading">暂无单元</td></tr>'
  }

  // 显示测试数据
  showTestData(container, groupType) {
    const testData = this.getTestData(groupType)
    
    // 使用新的层级数据结构
    const mockGroupData = {
      units: testData.map((data, index) => ({
        unit_id: `${groupType}-${index + 1}`,
        is_running: data.status === '运行中',
        auto_put: data.autoList === '启用',
        auto_buy: data.autoBuy === '启用', 
        auto_order: data.autoOrder === '启用',
        account_count: 3,
        online_accounts: 2,
        stats: {
          total_puts: data.totalPuts,
          total_buys: data.totalBuys
        },
        status_value: data.statusValue,
        accounts: [
          {
            id: 1,
            username: `steam_user_${index * 3 + 1}`,
            status: '在线',
            auto_listing: data.autoList === '启用',
            auto_buy: data.autoBuy === '启用',
            auto_order: data.autoOrder === '启用',
            stats: { puts: Math.floor(data.totalPuts * 0.4), buys: Math.floor(data.totalBuys * 0.4) },
            status_value: Math.floor(data.statusValue * 0.3)
          },
          {
            id: 2,
            username: `steam_user_${index * 3 + 2}`,
            status: '在线',
            auto_listing: data.autoList === '启用',
            auto_buy: data.autoBuy === '启用', 
            auto_order: data.autoOrder === '启用',
            stats: { puts: Math.floor(data.totalPuts * 0.35), buys: Math.floor(data.totalBuys * 0.35) },
            status_value: Math.floor(data.statusValue * 0.4)
          },
          {
            id: 3,
            username: `steam_user_${index * 3 + 3}`,
            status: '离线',
            auto_listing: false,
            auto_buy: false,
            auto_order: false,
            stats: { puts: Math.floor(data.totalPuts * 0.25), buys: Math.floor(data.totalBuys * 0.25) },
            status_value: Math.floor(data.statusValue * 0.3)
          }
        ]
      }))
    }
    
    this.updateGroupTableFromUnits(container, mockGroupData, groupType)
  }

  // 获取测试数据
  getTestData(groupType) {
    if (groupType === 'A') {
      return [
        {
          totalPuts: 22117,
          totalBuys: 23559,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 21417,
          totalBuys: 21439,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 7238,
          totalBuys: 7266,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 18543,
          totalBuys: 19234,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 15678,
          totalBuys: 16345,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        }
      ]
    } else {
      return [
        {
          totalPuts: 19876,
          totalBuys: 20543,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 16789,
          totalBuys: 17234,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 13456,
          totalBuys: 13987,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 11234,
          totalBuys: 11567,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        },
        {
          totalPuts: 9876,
          totalBuys: 10123,
          autoList: '暂停',
          autoListClass: 'paused',
          autoBuy: '暂停',
          autoBuyClass: 'paused',
          autoOrder: '关闭',
          autoOrderClass: 'closed',
          status: '已停止',
          statusClass: 'stopped',
          statusValue: 8
        }
      ]
    }
  }

  // 获取状态样式类
  getStatusClass(status) {
    const classMap = {
      running: 'running',
      trading: 'trading',
      buying: 'trading',
      selling: 'trading',
      waiting: 'waiting',
      idle: 'waiting',
      error: 'error',
      failed: 'error'
    }
    return classMap[status] || 'waiting'
  }

  // 获取状态文本
  getStatusText(status) {
    const textMap = {
      running: '运行中',
      trading: '交易中',
      buying: '购买中',
      selling: '上架中',
      waiting: '等待中',
      idle: '空闲',
      error: '错误',
      failed: '失败'
    }
    return textMap[status] || '未知'
  }

  // 清空组状态
  clearGroupStatus() {
    this.elements.aGroupTable.innerHTML =
      '<tr><td colspan="8" class="loading">等待连接...</td></tr>'
    this.elements.bGroupTable.innerHTML =
      '<tr><td colspan="8" class="loading">等待连接...</td></tr>'
  }

  // 添加日志到统一日志系统
  addLog(message, level = 'info', group = 'SYSTEM') {
    const timestamp = new Date().toLocaleTimeString('zh-CN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })

    // 确定日志组别
    let logGroup = group
    if (group === 'SYSTEM' && (message.includes('A组') || message.includes('A-'))) {
      logGroup = 'A'
    } else if (group === 'SYSTEM' && (message.includes('B组') || message.includes('B-'))) {
      logGroup = 'B'
    }

    // 如果是错误日志，添加到对应组的错误区域
    if (level === 'error') {
      if (logGroup === 'A') {
        this.addToErrorContainer('aErrorContainer', message, timestamp)
      } else if (logGroup === 'B') {
        this.addToErrorContainer('bErrorContainer', message, timestamp)
      }
    }

    // 只有A组和B组的日志才显示，不显示系统日志
    if (logGroup === 'A' || logGroup === 'B') {
      const logEntry = document.createElement('div')
      logEntry.className = `log-entry level-${level}`
      logEntry.innerHTML = `<span class="log-timestamp">[${timestamp}]</span> <span class="log-message">${message}</span>`

      if (logGroup === 'A') {
        this.addLogToContainer('aLogContainer', logEntry)
      } else {
        this.addLogToContainer('bLogContainer', logEntry)
      }
    }
  }

  // 添加到指定组的错误容器
  addToErrorContainer(containerId, message, timestamp) {
    const container = document.getElementById(containerId)
    if (!container) return
    
    const errorEntry = document.createElement('div')
    errorEntry.className = 'error-entry'
    errorEntry.innerHTML = `[${timestamp}] ${message}`
    
    container.appendChild(errorEntry)
    container.style.display = 'block'
    
    // 保持错误日志数量限制
    const errorLogs = container.children
    while (errorLogs.length > 5) {
      container.removeChild(errorLogs[0])
    }
    
    // 自动滚动到底部
    container.scrollTop = container.scrollHeight
  }

  // 添加到统一日志容器
  // 添加日志到指定容器
  addLogToContainer(containerId, logEntry) {
    const container = document.getElementById(containerId)
    if (!container) return
    
    container.appendChild(logEntry)
    
    // 自动滚动到底部
    container.scrollTop = container.scrollHeight
    
    // 保持日志数量限制
    const logs = container.children
    while (logs.length > 200) {
      container.removeChild(logs[0])
    }
  }

  // 兼容旧的统一日志容器方法
  addLogToUnifiedContainer(logEntry) {
    if (this.elements.unifiedLogContainer) {
      this.elements.unifiedLogContainer.appendChild(logEntry)
      
      // 自动滚动到底部
      this.elements.unifiedLogContainer.scrollTop = this.elements.unifiedLogContainer.scrollHeight
      
      // 保持日志数量限制
      const logs = this.elements.unifiedLogContainer.children
      while (logs.length > 500) {
        this.elements.unifiedLogContainer.removeChild(logs[0])
      }
    }
  }


  // 清空日志
  clearLog() {
    // 清空A组日志和错误
    const aLogContainer = document.getElementById('aLogContainer')
    const aErrorContainer = document.getElementById('aErrorContainer')
    const bLogContainer = document.getElementById('bLogContainer')
    const bErrorContainer = document.getElementById('bErrorContainer')
    
    if (aLogContainer) aLogContainer.innerHTML = ''
    if (aErrorContainer) {
      aErrorContainer.innerHTML = ''
      aErrorContainer.style.display = 'none'
    }
    
    if (bLogContainer) bLogContainer.innerHTML = ''
    if (bErrorContainer) {
      bErrorContainer.innerHTML = ''
      bErrorContainer.style.display = 'none'
    }
  }

  // 上传文件
  uploadFile() {
    // 创建文件输入元素
    const fileInput = document.createElement('input')
    fileInput.type = 'file'
    fileInput.accept = '.json,.txt,.csv'
    fileInput.style.display = 'none'

    // 添加到页面并触发点击
    document.body.appendChild(fileInput)
    fileInput.click()

    // 监听文件选择
    fileInput.addEventListener('change', (event) => {
      const file = event.target.files[0]
      if (file) {
        this.handleFileUpload(file)
      }
      // 清理临时元素
      document.body.removeChild(fileInput)
    })
  }

  // 处理文件上传
  async handleFileUpload(file) {
    this.addLog(`开始上传文件: ${file.name}`, 'info')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(this.getApiUrl('/api/upload'), {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        const result = await response.json()
        this.addLog(`✓ 文件上传成功: ${file.name}`, 'success')
        this.addLog(`文件大小: ${(file.size / 1024).toFixed(2)} KB`, 'info')

        // 如果上传的是配置文件，自动加载
        if (file.name.endsWith('.json') && result.config) {
          this.loadUploadedConfig(result.config)
        }
      } else {
        this.addLog(`文件上传失败: ${response.statusText}`, 'error')
      }
    } catch (error) {
      this.addLog(`文件上传错误: ${error.message}`, 'error')
    }
  }

  // 加载上传的配置文件
  loadUploadedConfig(config) {
    try {
      if (config.aListingAmount !== undefined) {
        this.elements.aListingAmount.value = config.aListingAmount
      }
      if (config.bListingAmount !== undefined) {
        this.elements.bListingAmount.value = config.bListingAmount
      }
      if (config.proxyUsername !== undefined) {
        this.elements.proxyUsername.value = config.proxyUsername
      }
      if (config.proxyPassword !== undefined) {
        this.elements.proxyPassword.value = config.proxyPassword
      }
      if (config.proxyPort !== undefined) {
        this.elements.proxyPort.value = config.proxyPort
      }
      if (config.purchaseQuantity !== undefined) {
        this.elements.purchaseQuantity.value = config.purchaseQuantity
      }
      if (config.purchasePrice !== undefined) {
        this.elements.purchasePrice.value = config.purchasePrice
      }
      if (config.sortPurchase !== undefined) {
        this.elements.sortPurchase.value = config.sortPurchase
      }
      if (config.aAutoListing !== undefined) {
        this.elements.aAutoListing.checked = config.aAutoListing
      }

      this.addLog('✓ 配置文件已自动加载', 'success')
    } catch (error) {
      this.addLog(`加载配置文件失败: ${error.message}`, 'error')
    }
  }

  // 保存配置
  saveConfig() {
    const config = {
      aListingAmount: parseFloat(this.elements.aListingAmount.value),
      bListingAmount: parseFloat(this.elements.bListingAmount.value),
      proxyUsername: this.elements.proxyUsername.value,
      proxyPassword: this.elements.proxyPassword.value,
      proxyPort: parseInt(this.elements.proxyPort.value),
      purchaseQuantity: parseInt(this.elements.purchaseQuantity.value),
      purchasePrice: parseFloat(this.elements.purchasePrice.value),
      sortPurchase: this.elements.sortPurchase.value,
      aAutoListing: this.elements.aAutoListing.checked
    }

    // 验证必填字段
    if (!this.validateConfig(config)) {
      return
    }

    // 保存到本地存储
    localStorage.setItem('steamTradeConfig', JSON.stringify(config))

    this.addLog('✓ 配置保存成功', 'success')

    // 如果已连接后端，发送配置到服务器
    if (this.isConnected) {
      this.sendConfigToServer(config)
    }
  }

  // 重置配置
  resetConfig() {
    if (confirm('确定要重置所有配置到默认值吗？')) {
      this.elements.aListingAmount.value = '0.06'
      this.elements.bListingAmount.value = '0.35'
      this.elements.proxyUsername.value = 'your_username'
      this.elements.proxyPassword.value = 'your_password'
      this.elements.proxyPort.value = '8080'
      this.elements.purchaseQuantity.value = '200'
      this.elements.purchasePrice.value = '0.08'
      this.elements.sortPurchase.value = 'quantity'
      this.elements.aAutoListing.checked = true

      this.addLog('配置已重置为默认值', 'info')
    }
  }

  // 验证配置
  validateConfig(config) {
    const errors = []

    if (!config.aListingAmount || config.aListingAmount <= 0) {
      errors.push('A上架金额必须大于0')
    }

    if (!config.bListingAmount || config.bListingAmount <= 0) {
      errors.push('B上架金额必须大于0')
    }

    if (!config.proxyUsername || config.proxyUsername.trim() === '') {
      errors.push('代理用户名不能为空')
    }

    if (!config.proxyPassword || config.proxyPassword.trim() === '') {
      errors.push('代理密码不能为空')
    }

    if (!config.proxyPort || config.proxyPort < 1 || config.proxyPort > 65535) {
      errors.push('代理端口必须在1-65535之间')
    }

    if (!config.purchaseQuantity || config.purchaseQuantity <= 0) {
      errors.push('购买数量必须大于0')
    }

    if (!config.purchasePrice || config.purchasePrice <= 0) {
      errors.push('购买价格必须大于0')
    }

    if (errors.length > 0) {
      this.addLog('配置验证失败: ' + errors.join(', '), 'error')
      return false
    }

    return true
  }

  // 发送配置到服务器
  async sendConfigToServer(config) {
    try {
      const response = await fetch(this.getApiUrl('/api/config'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      })

      if (response.ok) {
        this.addLog('✓ 配置已同步到服务器', 'success')
      } else {
        this.addLog('配置同步到服务器失败', 'error')
      }
    } catch (error) {
      this.addLog('配置同步请求失败: ' + error.message, 'error')
    }
  }

  // 加载配置
  loadConfig() {
    const savedConfig = localStorage.getItem('steamTradeConfig')
    if (savedConfig) {
      try {
        const config = JSON.parse(savedConfig)
        this.elements.aListingAmount.value = config.aListingAmount || '0.06'
        this.elements.bListingAmount.value = config.bListingAmount || '0.35'
        this.elements.proxyUsername.value =
          config.proxyUsername || 'your_username'
        this.elements.proxyPassword.value =
          config.proxyPassword || 'your_password'
        this.elements.proxyPort.value = config.proxyPort || '8080'
        this.elements.purchaseQuantity.value = config.purchaseQuantity || '200'
        this.elements.purchasePrice.value = config.purchasePrice || '0.08'
        this.elements.sortPurchase.value = config.sortPurchase || 'quantity'
        this.elements.aAutoListing.checked = config.aAutoListing !== false

        this.addLog('配置已从本地存储加载', 'info')
      } catch (error) {
        this.addLog('加载配置失败: ' + error.message, 'error')
      }
    }
  }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  window.steamTradeUI = new SteamTradeUI()
})
