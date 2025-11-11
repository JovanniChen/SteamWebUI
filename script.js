// Steam自动交易系统前端控制脚本
class SteamTradeUI {
    constructor() {
        this.ws = null
        this.isConnected = false
        this.systemRunning = false
        this.currentSystemStatus = null // 当前系统状态信息
        this.reconnectInterval = null
        this.heartbeatInterval = null
        this.currentBackendUrl = 'http://localhost:8090' // 默认后端地址

        // 账号数据临时存储（用于UI渲染，数据来源于服务器）
        this.tempAccounts = {
            A: {}, // A组账号列表，按组号索引 {0: [...], 1: [...]}
            B: {}, // B组账号列表，按组号索引 {0: [...], 1: [...]}
        }

        // 代理暂存
        this.proxyEntries = []
        this.pendingProxyContext = null

        // 组配置缓存（自动上架/购买/挂单）
        this.groupConfigs = {
            A: {},
            B: {},
        }

        // 新增组弹窗的暂存信息
        this.pendingNewGroup = null

        // 配置加载状态标记
        this.configLoaded = false // 标记是否已从后端加载过配置

        // 文件上传相关
        this.selectedFiles = [] // 选中的文件列表
        this.uploadProgress = 0 // 上传进度

        // 右键菜单相关
        this.contextMenu = null
        this.currentContextGroup = null
        this.currentContextGroupType = null
        this.pendingProxyContext = null
        this.lastProxyUnitId = null

        // 缓存组数据，用于右键菜单显示
        this.cachedGroupsData = {
            A: {},
            B: {},
        }

        // 最大账号数缓存，用于等高显示
        this.maxAccountCounts = {}

        // 重连相关
        this.reconnectAttempts = 0 // 重连尝试次数
        this.maxReconnectAttempts = 5 // 最大重连次数

        // 日志队列机制，确保日志逐条显示
        this.logQueue = {
            A: [],
            B: [],
        }
        this.logQueueProcessing = {
            A: false,
            B: false,
        }
        this.logQueueInterval = 100 // 每条日志之间的最小间隔（毫秒）

        // 日志计数器，用于优化性能（避免频繁检查children.length）
        this.logCount = {
            aLogContainer: 0,
            bLogContainer: 0,
        }

        // 日志容器自动滚动状态（用户是否在底部，如果在底部则自动滚动）
        this.logAutoScroll = {
            aLogContainer: true,
            bLogContainer: true,
        }

        // 页面可见性相关：防止后台积压日志导致前台快速刷新
        this.isPageVisible = !document.hidden
        this.justBecameVisible = false // 页面刚回到前台标志

        // Status更新相关：防止积压和重复处理
        this.isUpdatingStatus = false // 是否正在更新status
        this.pendingStatusData = null // 待处理的status数据（只保留最新的）
        this.statusUpdateTimer = null // status更新定时器（用于防抖）
        this.lastStatusUpdateTime = 0 // 上次status更新时间
        this.statusUpdateMinInterval = 150 // status最小更新间隔（毫秒）

        this.initElements()
        this.bindEvents()
        this.loadConfig()
        this.loadConnectionConfig() // 加载连接配置更新默认URL

        // 初始化按钮状态（未连接时禁用）
        this.elements.proxyStatusBtn.disabled = true
        this.elements.configBtn.disabled = true
        this.elements.startBtn.disabled = true
        this.elements.pauseBtn.disabled = true

        // 添加调试信息
        console.log('当前后端URL:', this.currentBackendUrl)
        console.log('连接状态:', this.isConnected)

        this.addLog('系统初始化完成', 'info')
        this.addLog(`后端配置: ${this.currentBackendUrl}`, 'info')

        // 将实例暴露到全局，供onclick事件使用
        window.steamTradeUI = this
    }

    // 初始化DOM元素
    initElements() {
        this.elements = {
            systemStatus: document.getElementById('systemStatus'),
            startBtn: document.getElementById('startBtn'),
            pauseBtn: document.getElementById('pauseBtn'),
            configBtn: document.getElementById('configBtn'),
            connectBtn: document.getElementById('connectBtn'),
            aGroupTable: document.getElementById('aGroupTable'),
            bGroupTable: document.getElementById('bGroupTable'),
            // 统一日志系统元素
            unifiedLogContainer: document.getElementById('unifiedLogContainer'),
            errorLogArea: document.getElementById('errorLogArea'),
            errorLogContainer: document.getElementById('errorLogContainer'),
            // 配置表单元素
            aListingAmount: document.getElementById('aListingAmount'),
            bListingAmount: document.getElementById('bListingAmount'),
            proxyUsername: document.getElementById('proxyUsername'),
            proxyPassword: document.getElementById('proxyPassword'),
            proxyPort: document.getElementById('proxyPort'),
            purchaseQuantity: document.getElementById('purchaseQuantity'),
            purchasePrice: document.getElementById('purchasePrice'),
            sortPurchase: document.getElementById('sortPurchase'),
            putIntervalSec: document.getElementById('putIntervalSec'),
            buyIntervalSec: document.getElementById('buyIntervalSec'),
            gameId: document.getElementById('gameId'),
            contextId: document.getElementById('contextId'),
            systemMode: document.getElementById('systemMode'),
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
            connectToBackend: document.getElementById('connectToBackend'),
            cancelConnection: document.getElementById('cancelConnection'),
            closeModal: document.getElementById('closeModal'),
            // 添加账号弹窗元素
            addAccountModal: document.getElementById('addAccountModal'),
            addAccountModalTitle: document.getElementById('addAccountModalTitle'),
            closeAddAccountModal: document.getElementById('closeAddAccountModal'),
            accountCredentials: document.getElementById('accountCredentials'),
            accountGroup: document.getElementById('accountGroup'),
            accountGroupIndex: document.getElementById('accountGroupIndex'),
            confirmAddAccountBtn: document.getElementById('confirmAddAccountBtn'),
            cancelAddAccountBtn: document.getElementById('cancelAddAccountBtn'),
            // 新增组弹窗元素
            addGroupModal: document.getElementById('addGroupModal'),
            addGroupModalTitle: document.getElementById('addGroupModalTitle'),
            addGroupModalInfo: document.getElementById('addGroupModalInfo'),
            closeAddGroupModal: document.getElementById('closeAddGroupModal'),
            groupAutoListing: document.getElementById('groupAutoListing'),
            groupAutoPurchase: document.getElementById('groupAutoPurchase'),
            groupAutoOrder: document.getElementById('groupAutoOrder'),
            confirmAddGroupBtn: document.getElementById('confirmAddGroupBtn'),
            cancelAddGroupBtn: document.getElementById('cancelAddGroupBtn'),
            // 代理状态弹窗元素
            proxyStatusBtn: document.getElementById('proxyStatusBtn'),
            proxyStatusModal: document.getElementById('proxyStatusModal'),
            closeProxyStatusModal: document.getElementById('closeProxyStatusModal'),
            proxyStatusContainer: document.getElementById('proxyStatusContainer'),
            refreshProxyStatusBtn: document.getElementById('refreshProxyStatusBtn'),
            closeProxyStatusBtn: document.getElementById('closeProxyStatusBtn'),
            uploadProxyModal: document.getElementById('uploadProxyModal'),
            closeUploadProxyModal: document.getElementById('closeUploadProxyModal'),
            confirmUploadProxyBtn: document.getElementById('confirmUploadProxyBtn'),
            cancelUploadProxyBtn: document.getElementById('cancelUploadProxyBtn'),
            proxyContent: document.getElementById('proxyContent'),
            proxyListContainer: document.getElementById('proxyListContainer'),
            proxyListSummary: document.getElementById('proxyListSummary'),
            // 右键菜单元素
            contextMenu: document.getElementById('contextMenu'),
            addGroupItem: document.getElementById('addGroupItem'),
            addAccountItem: document.getElementById('addAccountItem'),
            toggleAutoListingItem: document.getElementById('toggleAutoListingItem'),
            toggleAutoListingText: document.getElementById('toggleAutoListingText'),
            toggleAutoPurchaseItem: document.getElementById('toggleAutoPurchaseItem'),
            toggleAutoPurchaseText: document.getElementById('toggleAutoPurchaseText'),
            toggleAutoOrderItem: document.getElementById('toggleAutoOrderItem'),
            toggleAutoOrderText: document.getElementById('toggleAutoOrderText'),
            uploadProxyItem: document.getElementById('uploadProxyItem'),
            deleteGroupItem: document.getElementById('deleteGroupItem'),
            // 确认对话框元素
            confirmModal: document.getElementById('confirmModal'),
            confirmModalTitle: document.getElementById('confirmModalTitle'),
            confirmModalMessage: document.getElementById('confirmModalMessage'),
            confirmModalConfirmBtn: document.getElementById('confirmModalConfirmBtn'),
            confirmModalCancelBtn: document.getElementById('confirmModalCancelBtn'),
        }
    }

    // 绑定事件
    bindEvents() {
        this.elements.connectBtn.addEventListener('click', () => this.toggleConnection())
        this.elements.startBtn.addEventListener('click', () => {
            console.log('启动按钮点击事件触发')
            this.startSystem()
        })
        this.elements.pauseBtn.addEventListener('click', () => this.pauseSystem())
        this.elements.configBtn.addEventListener('click', () => this.openConfigModal())

        // 配置弹窗事件
        this.elements.closeConfigModal.addEventListener('click', () => this.closeConfigModal())
        this.elements.cancelConfigBtn.addEventListener('click', () => this.closeConfigModal())

        // 连接弹窗事件
        this.elements.connectToBackend.addEventListener('click', () => this.connectWithConfig())
        this.elements.cancelConnection.addEventListener('click', () => this.closeConnectionModal())
        this.elements.closeModal.addEventListener('click', () => this.closeConnectionModal())

        // 回车键连接
        this.elements.backendHost.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.connectWithConfig()
        })
        this.elements.backendPort.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.connectWithConfig()
        })

        // 配置表单事件
        this.elements.saveConfigBtn.addEventListener('click', () => this.saveConfig())
        this.elements.resetConfigBtn.addEventListener('click', () => this.resetConfig())

        // 为所有配置表单字段添加输入事件，输入时清除错误状态
        const configFields = [
            'systemMode',
            'aListingAmount',
            'bListingAmount',
            'proxyUsername',
            'proxyPassword',
            'proxyPort',
            'purchaseQuantity',
            'purchasePrice',
            'sortPurchase',
            'putIntervalSec',
            'buyIntervalSec',
            'gameId',
            'contextId',
        ]
        configFields.forEach((fieldId) => {
            const field = this.elements[fieldId]
            if (field) {
                // select元素使用change事件，input元素使用input事件
                const eventType = field.tagName === 'SELECT' ? 'change' : 'input'
                field.addEventListener(eventType, () => {
                    // 清除该字段的错误状态
                    field.classList.remove('error')
                    const formGroup = field.closest('.form-group')
                    if (formGroup) {
                        formGroup.classList.remove('has-error')
                        const errorMsg = formGroup.querySelector('.form-error-message')
                        if (errorMsg) {
                            errorMsg.classList.remove('show')
                            errorMsg.textContent = ''
                        }
                    }
                })
            }
        })

        // 添加账号弹窗事件
        if (this.elements.closeAddAccountModal) {
            this.elements.closeAddAccountModal.addEventListener('click', () => this.closeAddAccountModal())
        }
        if (this.elements.cancelAddAccountBtn) {
            this.elements.cancelAddAccountBtn.addEventListener('click', () => this.closeAddAccountModal())
        }
        if (this.elements.confirmAddAccountBtn) {
            this.elements.confirmAddAccountBtn.addEventListener('click', async () => {
                console.log('确认添加账号按钮被点击')
                // 禁用按钮防止重复点击
                this.elements.confirmAddAccountBtn.disabled = true
                try {
                    await this.addAccount()
                } finally {
                    // 恢复按钮状态
                    this.elements.confirmAddAccountBtn.disabled = false
                }
            })
        } else {
            console.error('confirmAddAccountBtn元素未找到')
        }

        // 新增组弹窗事件
        if (this.elements.closeAddGroupModal) {
            this.elements.closeAddGroupModal.addEventListener('click', () => this.closeAddGroupModal())
        }
        if (this.elements.cancelAddGroupBtn) {
            this.elements.cancelAddGroupBtn.addEventListener('click', () => this.closeAddGroupModal())
        }
        if (this.elements.confirmAddGroupBtn) {
            this.elements.confirmAddGroupBtn.addEventListener('click', () => this.confirmAddGroup())
        }

        // 上传文件相关事件
        // 代理状态相关事件
        if (this.elements.proxyStatusBtn) {
            this.elements.proxyStatusBtn.addEventListener('click', () => this.openProxyStatusModal())
        }

        if (this.elements.closeProxyStatusModal) {
            this.elements.closeProxyStatusModal.addEventListener('click', () => this.closeProxyStatusModal())
        }

        if (this.elements.closeProxyStatusBtn) {
            this.elements.closeProxyStatusBtn.addEventListener('click', () => this.closeProxyStatusModal())
        }

        if (this.elements.refreshProxyStatusBtn) {
            this.elements.refreshProxyStatusBtn.addEventListener('click', () => this.loadProxyStatus())
        }

        // 上传代理弹窗事件
        if (this.elements.closeUploadProxyModal) {
            this.elements.closeUploadProxyModal.addEventListener('click', () => this.closeUploadProxyModal())
        }
        if (this.elements.cancelUploadProxyBtn) {
            this.elements.cancelUploadProxyBtn.addEventListener('click', () => this.closeUploadProxyModal())
        }
        if (this.elements.confirmUploadProxyBtn) {
            this.elements.confirmUploadProxyBtn.addEventListener('click', () => this.confirmUploadProxy())
        } else {
            console.error('confirmUploadProxyBtn元素未找到')
        }
        // 页面关闭时断开连接
        window.addEventListener('beforeunload', () => this.disconnect())

        // 监听页面可见性变化，处理后台积压的日志
        document.addEventListener('visibilitychange', () => {
            const wasVisible = this.isPageVisible
            this.isPageVisible = !document.hidden

            if (!wasVisible && this.isPageVisible) {
                // 页面从后台回到前台
                this.handlePageVisible()
            } else if (wasVisible && !this.isPageVisible) {
                // 页面进入后台
                this.handlePageHidden()
            }
        })

        // 监听日志容器滚动事件，检测用户是否手动滚动
        this.setupLogContainerScrollListeners()

        // 右键菜单事件绑定
        this.bindContextMenuEvents()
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

        if (!host || !port) {
            this.addLog('请输入有效的后端地址和端口', 'error')
            return
        }

        if (port < 1 || port > 65535) {
            this.addLog('端口号必须在1-65535之间', 'error')
            return
        }

        // 保存配置
        this.saveConnectionConfig(host, port)

        // 关闭弹窗
        this.closeConnectionModal()

        // 连接到指定地址
        this.connectToAddress(host, port)
    }

    // 保存连接配置到localStorage
    saveConnectionConfig(host, port) {
        const config = {
            host: host,
            port: port,
        }
        localStorage.setItem('steamTrade_connectionConfig', JSON.stringify(config))
    }

    // 重置连接配置
    resetConnectionConfig() {
        localStorage.removeItem('steamTrade_connectionConfig')

        // 重置为默认值
        this.elements.backendHost.value = 'localhost'
        this.elements.backendPort.value = '8080'
        this.currentBackendUrl = 'http://localhost:8080'

        this.addLog('✓ 连接配置已重置为默认值 (localhost:8080)', 'success')
        this.showSuccessToast('配置重置', '连接配置已重置为默认值')
    }

    // 自动连接到后端
    async autoConnectToBackend() {
        if (this.isConnected) {
            return
        }

        this.addLog('正在自动连接到后端...', 'info')

        try {
            // 从当前URL提取host和port
            const url = new URL(this.currentBackendUrl)
            const host = url.hostname
            const port = url.port

            console.log('自动连接参数:', { host, port, url: this.currentBackendUrl })

            // 延迟500ms以确保页面完全加载
            setTimeout(() => {
                this.connectToAddress(host, port)
            }, 500)
        } catch (error) {
            this.addLog(`自动连接失败: ${error.message}`, 'error')
            console.error('自动连接错误:', error)
        }
    }

    // 加载连接配置
    loadConnectionConfig() {
        const saved = localStorage.getItem('steamTrade_connectionConfig')
        let host = 'localhost'
        let port = '8080'

        if (saved) {
            try {
                const config = JSON.parse(saved)
                host = config.host || 'localhost'
                port = config.port || '8080'
            } catch (e) {
                this.addLog('加载连接配置失败，使用默认配置', 'warn')
            }
        }

        // 更新表单值（如果元素存在）
        if (this.elements && this.elements.backendHost) {
            this.elements.backendHost.value = host
            this.elements.backendPort.value = port
        }

        // 更新当前后端URL（始终使用HTTP）
        this.currentBackendUrl = `http://${host}:${port}`
    }

    // 连接到指定地址
    async connectToAddress(host, port) {
        if (this.isConnected) {
            return
        }

        const wsUrl = `ws://${host}:${port}/ws`
        const httpUrl = `http://${host}:${port}`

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
                this.reconnectAttempts = 0 // 重置重连次数
                this.addLog('✓ WebSocket连接成功', 'success')
                this.updateSystemStatus('online')
                this.updateAllModalButtons()
                // this.updateConnectionType('WebSocket')
                this.elements.connectBtn.textContent = '断开连接'
                this.elements.connectBtn.disabled = false
                this.elements.startBtn.disabled = false
                this.elements.proxyStatusBtn.disabled = false
                this.elements.configBtn.disabled = false

                // 连接成功后标记需要重新加载配置
                this.forceReloadConfig()

                // 主动加载后端已保存的账号数据
                this.loadAccountList()

                // 加载系统状态（包含组的配置状态）
                this.requestSystemStatus()

                // 停止HTTP轮询，使用WebSocket实时通信
                this.stopStatusPolling()
            }

            this.ws.onmessage = (event) => {
                // 立即记录消息接收时间，避免异步处理导致时间戳不准确
                const receiveTime = new Date().toLocaleTimeString('zh-CN')
                const receiveTimeMs = Date.now() // 添加毫秒级时间戳

                try {
                    const data = JSON.parse(event.data)

                    // 根据消息类型分发到不同的处理模块
                    if (data.type === 'status') {
                        // 立即打印接收时间，确定后端是否正常发送
                        console.log(`[Status接收] 时间: ${receiveTime} (${receiveTimeMs}ms)`)
                        // status消息立即处理，不进入setTimeout队列，避免被log消息阻塞
                        this.handleStatusMessage(data, receiveTime)
                    } else if (data.type === 'log') {
                        // log消息异步处理，使用setTimeout排队
                        setTimeout(() => {
                            this.handleLogMessage(data, receiveTime)
                        }, 0)
                    } else {
                        // 其他消息类型（connected, system_started等）继续使用原有处理方式
                        setTimeout(() => {
                            this.handleMessage(data, receiveTime)
                        }, 0)
                    }
                } catch (error) {
                    this.addLog('解析WebSocket消息失败: ' + error.message, 'error')
                }
            }

            this.ws.onclose = (event) => {
                clearTimeout(connectionTimeout)
                this.isConnected = false
                this.updateSystemStatus('offline')
                this.updateAllModalButtons()
                this.elements.connectBtn.textContent = '连接后端'
                this.elements.connectBtn.disabled = false
                this.elements.startBtn.disabled = true
                this.elements.pauseBtn.disabled = true
                this.elements.proxyStatusBtn.disabled = true
                this.elements.configBtn.disabled = true

                // 停止轮询，避免在重连过程中继续发送请求
                this.stopStatusPolling()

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
                this.reconnectAttempts = 0 // 重置重连次数
                this.addLog('✓ HTTP API连接成功', 'success')
                this.updateSystemStatus('online')
                this.updateAllModalButtons()
                // this.updateConnectionType('HTTP API')
                this.elements.connectBtn.textContent = '断开连接'
                this.elements.connectBtn.disabled = false
                this.elements.startBtn.disabled = false
                this.elements.proxyStatusBtn.disabled = false
                this.elements.configBtn.disabled = false

                // 主动加载后端已保存的账号数据
                this.loadAccountList()

                // 加载系统状态（包含组的配置状态）
                this.requestSystemStatus()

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
            this.elements.proxyStatusBtn.disabled = true
            this.elements.configBtn.disabled = true

            // 停止轮询，避免持续发送请求
            this.stopStatusPolling()

            // 5秒后尝试重连
            setTimeout(() => this.autoReconnect(), 5000)
        }
    }

    // 断开连接
    disconnect() {
        this.isConnected = false
        this.systemRunning = false
        this.updateSystemStatus('offline')
        this.updateAllModalButtons()
        this.updateConnectionType('')
        this.elements.connectBtn.textContent = '连接后端'
        this.elements.connectBtn.disabled = false
        this.elements.startBtn.disabled = true
        this.elements.pauseBtn.disabled = true
        this.elements.proxyStatusBtn.disabled = true
        this.elements.configBtn.disabled = true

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
        if (this.isConnected) {
            return
        }

        // 检查重连次数限制
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            this.addLog(`已达到最大重连次数 (${this.maxReconnectAttempts})，停止重连`, 'error')
            this.stopStatusPolling()
            return
        }

        // 避免在已有连接或正在连接时重复触发
        if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
            return
        }

        this.reconnectAttempts++
        this.addLog(`尝试自动重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`, 'info')

        try {
            const url = new URL(this.currentBackendUrl || 'http://localhost:8090')
            const host = url.hostname || 'localhost'
            const port = url.port || '8090'

            this.connectToAddress(host, port)
        } catch (error) {
            this.addLog(`自动重连失败: ${error.message}`, 'error')
            // 重连失败时停止轮询，避免持续发送请求
            this.stopStatusPolling()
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

    // Status消息处理模块 - 独立处理status更新，不受log消息阻塞
    handleStatusMessage(data, receiveTime = null) {
        // 立即打印接收时间，使用毫秒级精度
        const handleTimeMs = Date.now()
        const receiveTimeStr = receiveTime || new Date().toLocaleTimeString('zh-CN')
        console.log(`[Status处理] 进入处理函数时间: ${receiveTimeStr} (${handleTimeMs}ms)`)

        // 使用传入的接收时间，如果没有则使用当前时间（兼容HTTP API调用）
        const statusReceiveTime = receiveTime || new Date().toLocaleTimeString('zh-CN')
        const payload = data.payload || {}
        const groups = payload.groups || {}
        const systemStats = payload.system_stats || {}

        // 打印状态更新摘要日志
        const summary = {
            时间: statusReceiveTime,
            A组单元数: groups.A?.units?.length || 0,
            B组单元数: groups.B?.units?.length || 0,
            系统状态: systemStats.status || '未知',
            状态码: systemStats.status_code !== undefined ? systemStats.status_code : 'N/A',
            运行中单元: systemStats.running_units !== undefined ? `${systemStats.running_units}/${systemStats.total_units}` : 'N/A',
            在线账号: systemStats.online_accounts !== undefined ? `${systemStats.online_accounts}/${systemStats.total_accounts}` : 'N/A',
        }

        console.log('[Status更新]', summary)

        // 保存最新的status数据（覆盖之前的待处理数据）
        this.pendingStatusData = payload

        // 如果正在更新，只保存数据，等待当前更新完成后再处理
        if (this.isUpdatingStatus) {
            console.log('[Status更新] 检测到正在更新，暂存待处理')
            return
        }

        // 使用防抖机制：如果定时器存在，取消它，重新设置
        if (this.statusUpdateTimer) {
            clearTimeout(this.statusUpdateTimer)
        }

        // 计算距离上次更新的时间，确保最小更新间隔
        const now = Date.now()
        const timeSinceLastUpdate = now - this.lastStatusUpdateTime
        const delay = Math.max(0, this.statusUpdateMinInterval - timeSinceLastUpdate)

        // 延迟处理，确保不会积压
        this.statusUpdateTimer = setTimeout(() => {
            const latestData = this.pendingStatusData
            this.pendingStatusData = null
            this.statusUpdateTimer = null
            this.lastStatusUpdateTime = Date.now()
            this.processStatusUpdate(latestData)
        }, delay)
    }

    // Log消息处理模块 - 独立处理log更新，使用队列机制
    handleLogMessage(data, receiveTime = null) {
        // 优先使用后端发送的时间戳（如果存在），否则使用前端生成的时间戳
        const backendTimestamp = data.timestamp || null

        // 调试：打印接收到的日志消息结构（可选，如果不需要可以注释掉）
        // console.log('收到的日志消息:', {
        //     type: data.type,
        //     message: data.message,
        //     timestamp: data.timestamp,
        //     level: data.level,
        //     group: data.group,
        //     hasTimestamp: !!data.timestamp,
        //     messageStartsWithTimestamp: /^\[\d{2}:\d{2}:\d{2}\]/.test(data.message || ''),
        // })

        // 调用addLog方法，它会自动加入队列并处理
        this.addLog(data.message, data.level || 'info', data.group || 'SYSTEM', backendTimestamp)
    }

    // 处理WebSocket消息（用于status和log之外的其他消息类型）
    handleMessage(data, receiveTime = null) {
        switch (data.type) {
            case 'connected':
                // WebSocket连接成功消息
                this.addLog(`✓ ${data.message}`, 'success')
                if (data.payload && data.payload.server_info) {
                    const serverInfo = data.payload.server_info
                    this.addLog(`服务器版本: ${serverInfo.version}`, 'info')
                }
                if (data.payload && data.payload.system_status) {
                    this.processStatusUpdate(data.payload.system_status)
                }
                break

            case 'pong':
                // 心跳响应，不需要处理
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

            case 'system_resumed':
                this.systemRunning = true
                this.updateSystemStatus('running')
                this.elements.startBtn.disabled = true
                this.elements.pauseBtn.disabled = false
                this.addLog('▶️ 系统已恢复运行', 'success')
                break

            case 'system_stopping':
                this.systemRunning = false
                this.updateSystemStatus('stopping')
                this.elements.startBtn.disabled = true
                this.elements.pauseBtn.disabled = true
                this.addLog('⏹ 系统正在停止...', 'info')
                break

            case 'system_stopped':
                this.systemRunning = false
                this.updateSystemStatus('offline')
                this.elements.startBtn.disabled = false
                this.elements.pauseBtn.disabled = true
                this.addLog('⏹ 系统已停止', 'info')
                break

            case 'error':
                this.addLog(`系统错误: ${data.message}`, 'error')
                break

            default:
                this.addLog(`收到未知消息类型: ${data.type}`, 'warning')
        }
    }

    // 启动系统 (或恢复系统)
    async startSystem() {
        console.log('startSystem() 被调用')
        console.log('连接状态:', this.isConnected)
        console.log('WebSocket状态:', this.ws ? this.ws.readyState : 'null')
        this.addLog('启动系统方法被调用', 'debug')
        this.addLog(`连接状态检查: isConnected=${this.isConnected}`, 'debug')

        if (!this.isConnected) {
            console.log('连接检查失败，显示错误信息')
            this.addLog('未连接到后端系统', 'error')
            this.showErrorToast('连接错误', '未连接到后端系统')
            return
        }

        try {
            // 检查当前按钮文本来决定操作类型
            const isResume = this.elements.startBtn.textContent.includes('恢复')
            const operation = isResume ? '恢复' : '启动'

            this.addLog(`发送${operation}命令...`, 'info')

            // 对于控制操作，始终使用HTTP API（WebSocket只用于状态广播）
            console.log('发送HTTP API请求')
            const action = isResume ? 'resume' : 'start'
            const response = await fetch(this.getApiUrl('/api/system/control'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: action }),
            })

            console.log('HTTP响应状态:', response.status)
            const data = await response.json()
            console.log('HTTP响应数据:', data)

            if (response.ok) {
                this.addLog(`${operation}系统成功: ` + data.message, 'success')
                this.showSuccessToast(`${operation}系统成功`, data.message)
            } else {
                this.addLog(`${operation}系统失败: ` + (data.error || data.message), 'error')
                this.showErrorToast(`${operation}系统失败`, data.error || data.message)
            }
        } catch (error) {
            this.addLog('系统操作请求失败: ' + error.message, 'error')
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

            // 对于控制操作，始终使用HTTP API（WebSocket只用于状态广播）
            const response = await fetch(this.getApiUrl('/api/system/control'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'pause' }),
            })

            const data = await response.json()
            if (response.ok) {
                this.addLog('暂停系统成功: ' + data.message, 'success')
            } else {
                this.addLog('暂停系统失败: ' + (data.error || data.message), 'error')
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
                timestamp: Date.now(),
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
                this.updateAllModalButtons()
                // 停止轮询，避免持续发送请求
                this.stopStatusPolling()
            }
        } catch (error) {
            this.addLog('状态请求失败: ' + error.message, 'error')
            this.isConnected = false
            this.updateSystemStatus('offline')
            this.updateAllModalButtons()
            // 停止轮询，避免持续发送请求
            this.stopStatusPolling()
            // 尝试重连
            setTimeout(() => this.autoReconnect(), 3000)
        }
    }

    // 请求系统状态更新（用于更新A/B组账号数据）
    async requestSystemStatus() {
        if (!this.isConnected) {
            return
        }

        try {
            const response = await fetch(this.getApiUrl('/api/system/status'))
            if (response.ok) {
                const result = await response.json()
                if (result.success && result.data) {
                    // 更新系统状态
                    if (result.data.system_stats) {
                        this.currentSystemStatus = result.data.system_stats
                        this.updateSystemStatus('online', result.data.system_stats)
                    }

                    // 更新A/B组状态表格 - 使用status处理模块
                    // 构造一个status消息格式的数据结构
                    this.handleStatusMessage(
                        {
                            type: 'status',
                            payload: result.data,
                        },
                        null
                    )

                    this.addLog('✓ 系统状态已更新', 'success')
                }
            } else {
                this.addLog('获取系统状态失败', 'error')
            }
        } catch (error) {
            this.addLog('系统状态请求失败: ' + error.message, 'error')
        }
    }

    // 更新系统状态指示器
    updateSystemStatus(status, statusData = null) {
        this.elements.systemStatus.className = `status-indicator ${status}`

        // 支持新的状态数据格式
        let displayText, displayIcon

        if (statusData && statusData.status) {
            // 使用后端返回的详细状态信息
            displayText = statusData.status
            displayIcon = this.getStatusIcon(statusData.status_code || 0)
        } else {
            // 兼容旧的状态格式
            const defaultStatusData = {
                offline: { icon: '●', text: '离线' },
                online: { icon: '●', text: '在线' },
                running: { icon: '●', text: '运行中' },
                paused: { icon: '●', text: '暂停' },
                starting: { icon: '●', text: '启动中' },
                stopping: { icon: '●', text: '停止中' },
                error: { icon: '●', text: '错误状态' },
                maintenance: { icon: '●', text: '维护模式' },
            }

            const data = defaultStatusData[status] || { icon: '●', text: '未知' }
            displayText = data.text
            displayIcon = data.icon
        }

        const statusIcon = this.elements.systemStatus.querySelector('.status-icon')
        const statusText = this.elements.systemStatus.querySelector('.status-text')

        if (statusIcon) {
            statusIcon.textContent = displayIcon
        }

        if (statusText) {
            statusText.textContent = displayText
        }
    }

    // 根据状态码获取对应图标
    getStatusIcon(statusCode) {
        const iconMap = {
            0: '⏹', // SystemStopped - 已停止
            1: '🔄', // SystemStarting - 启动中
            2: '▶️', // SystemRunning - 运行中
            3: '⏸', // SystemPausing - 暂停中
            4: '⏸', // SystemPaused - 已暂停
            5: '🔄', // SystemResuming - 恢复中
            6: '⏹', // SystemStopping - 停止中
            7: '❌', // SystemError - 错误状态
            8: '🔧', // SystemMaintenance - 维护模式
        }
        return iconMap[statusCode] || '●'
    }

    // 更新连接类型显示 (已禁用)
    updateConnectionType(type) {
        // 连接类型显示已移除，不再需要
        return
    }

    // 处理status更新（带防抖和积压保护）
    processStatusUpdate(statusData) {
        // 如果正在更新，跳过
        if (this.isUpdatingStatus) {
            // 保存最新的数据
            this.pendingStatusData = statusData
            return
        }

        // 记录开始时间
        const processStartTime = Date.now()

        // 标记正在更新
        this.isUpdatingStatus = true

        // 使用requestAnimationFrame优化DOM更新
        requestAnimationFrame(() => {
            const rafStartTime = Date.now()
            const rafWaitTime = rafStartTime - processStartTime
            if (rafWaitTime > 50) {
                console.warn(`[Status性能] requestAnimationFrame等待时间过长: ${rafWaitTime}ms`)
            }

            try {
                const updateStartTime = Date.now()
                // 执行实际的status更新
                this.updateStatus(statusData)
                const updateDuration = Date.now() - updateStartTime
                const totalDuration = Date.now() - processStartTime

                // 记录性能日志
                if (updateDuration > 100) {
                    console.warn(`[Status性能] DOM更新耗时: ${updateDuration}ms，总耗时: ${totalDuration}ms`)
                } else {
                    console.log(`[Status性能] DOM更新耗时: ${updateDuration}ms，总耗时: ${totalDuration}ms`)
                }
            } finally {
                // 更新完成，重置标志
                this.isUpdatingStatus = false

                // 检查是否有待处理的数据
                if (this.pendingStatusData) {
                    const pendingData = this.pendingStatusData
                    this.pendingStatusData = null
                    // 递归处理待处理的数据
                    setTimeout(() => {
                        this.processStatusUpdate(pendingData)
                    }, 0)
                }
            }
        })
    }

    // 更新组状态显示
    updateStatus(status) {
        if (!status) return

        const updateStatusStartTime = Date.now()

        // 处理WebSocket消息格式: {type: 'status', payload: statusData}
        let statusData = status
        if (status.payload) {
            statusData = status.payload
        }

        // 检查新的Unit-based数据格式
        if (statusData.system_stats && statusData.groups) {
            // 更新系统状态 - 使用新的多状态系统
            const systemStats = statusData.system_stats
            this.systemRunning = systemStats.is_running

            // 使用详细的状态信息更新UI
            if (systemStats.status && systemStats.status_code !== undefined) {
                // 保存当前系统状态
                this.currentSystemStatus = systemStats
                this.updateSystemStatus('system', systemStats)

                // 根据状态更新按钮状态
                const canAcceptCommands = systemStats.can_accept_commands
                const isOperational = systemStats.is_running

                // 启动按钮：只有在停止或暂停状态下才能启动
                const canStart = systemStats.status_code === 0 || systemStats.status_code === 4 // SystemStopped or SystemPaused
                this.elements.startBtn.disabled = !canStart
                console.log(`按钮状态更新: status_code=${systemStats.status_code}, canStart=${canStart}, disabled=${!canStart}`)
                this.addLog(`启动按钮状态: ${canStart ? '启用' : '禁用'} (状态码: ${systemStats.status_code})`, 'debug')

                // 根据状态更新启动按钮文本
                if (systemStats.status_code === 4) {
                    // SystemPaused
                    this.elements.startBtn.textContent = '恢复系统'
                } else {
                    this.elements.startBtn.textContent = '启动系统'
                }

                // 暂停按钮：只有在运行状态下才能暂停
                this.elements.pauseBtn.disabled = systemStats.status_code !== 2 // SystemRunning

                // 配置按钮：始终允许打开配置弹窗，让用户可以查看当前配置
                // 保存功能会根据系统状态在弹窗内控制
            } else {
                // 兼容旧的状态格式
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

            // 计算每对对应单元的最大账号数，用于等高显示
            this.calculateMaxAccountCounts(statusData.groups)

            // 记录DOM更新开始时间
            const domUpdateStartTime = Date.now()

            // 更新A组和B组表格 - 使用新的groups数据结构（不立即同步高度）
            this.updateGroupTableFromUnits(this.elements.aGroupTable, statusData.groups.A, 'A', false)
            this.updateGroupTableFromUnits(this.elements.bGroupTable, statusData.groups.B, 'B', false)

            // 两组都更新完成后，统一同步高度（避免中间状态的闪烁）
            this.syncCorrespondingGroupHeights()

            const domUpdateDuration = Date.now() - domUpdateStartTime
            if (domUpdateDuration > 50) {
                console.warn(`[Status性能] DOM更新耗时: ${domUpdateDuration}ms (A组+B组表格更新)`)
            }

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
            } else if (payload.status_snapshot && payload.status_snapshot.unit_statuses) {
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

    // 计算每对对应单元的最大账号数，用于等高显示
    calculateMaxAccountCounts(groups) {
        this.maxAccountCounts = {}

        const aUnits = groups.A?.units || []
        const bUnits = groups.B?.units || []

        // 将单元按unit_id中的数字索引化
        const aUnitMap = {}
        const bUnitMap = {}

        aUnits.forEach((unit) => {
            const match = unit.unit_id?.match(/^A-(\d+)$/)
            if (match) {
                const index = parseInt(match[1])
                aUnitMap[index] = unit
            }
        })

        bUnits.forEach((unit) => {
            const match = unit.unit_id?.match(/^B-(\d+)$/)
            if (match) {
                const index = parseInt(match[1])
                bUnitMap[index] = unit
            }
        })

        // 获取所有单元编号
        const allIndices = new Set([...Object.keys(aUnitMap), ...Object.keys(bUnitMap)].map(Number))

        // 为每对对应单元计算最大账号数
        allIndices.forEach((index) => {
            const aUnit = aUnitMap[index]
            const bUnit = bUnitMap[index]

            const aAccountCount = aUnit?.accounts?.length || 0
            const bAccountCount = bUnit?.accounts?.length || 0
            const maxCount = Math.max(aAccountCount, bAccountCount)

            // 存储每个单元ID对应的最大账号数
            if (aUnit) {
                this.maxAccountCounts[aUnit.unit_id] = maxCount
            }
            if (bUnit) {
                this.maxAccountCounts[bUnit.unit_id] = maxCount
            }
        })
    }

    // 更新单个组的表格显示 - 支持层级展示
    updateGroupTableFromUnits(container, groupData, groupType, syncHeight = true) {
        if (!groupData || !groupData.units) {
            this.addLog(`${groupType}组数据缺失或格式错误`, 'warn')
            return
        }

        // 保存当前展开状态和高度
        const expandedGroups = new Set()
        const savedHeights = {}
        container.querySelectorAll('.expand-btn.expanded').forEach((btn) => {
            const groupRow = btn.closest('tr')
            const groupId = groupRow.getAttribute('data-group')
            if (groupId) {
                expandedGroups.add(groupId)
                // 保存当前高度
                const accountTableRow = container.querySelector(`tr.account-table-row[data-parent="${groupId}"]`)
                if (accountTableRow) {
                    const nestedContainer = accountTableRow.querySelector('.nested-table-container')
                    if (nestedContainer && nestedContainer.style.minHeight) {
                        savedHeights[groupId] = nestedContainer.style.minHeight
                    }
                }
            }
        })

        const units = groupData.units

        // 缓存组数据，用于右键菜单
        this.cachedGroupsData[groupType] = {}
        units.forEach((unit) => {
            const unitId = unit.unit_id
            this.cachedGroupsData[groupType][unitId] = {
                auto_put: unit.auto_put,
                auto_buy: unit.auto_buy,
                auto_order: unit.auto_order,
            }
        })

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
            // 创建用户友好的显示名称（从unitId中提取索引并+1）
            const groupIndex = unitId.includes('-') ? parseInt(unitId.split('-')[1]) : index
            const displayName = `第${groupIndex + 1}组`
            // 组汇总行
            html += `
        <tr class="group-row" data-group="${unitId}" data-group-type="${groupType}">
          <td class="expand-col">
            <button class="expand-btn expanded" onclick="window.steamTradeUI.toggleGroup('${unitId}')">▼</button>
          </td>
          <td class="group-summary">${displayName} (${onlineAccounts}/${accountCount}账号)</td>
          <td>${totalPuts}</td>
          <td>${totalBuys}</td>
          <td>${autoPut}</td>
          <td>${autoBuy}</td>
          <td>${autoOrder}</td>
          <td><span class="status-badge ${isRunning ? 'running' : 'paused'}">${statusText}</span></td>
        </tr>
      `

            // 账号详情行 - 嵌套表格（默认隐藏）
            html += `
        <tr class="account-table-row" data-parent="${unitId}">
          <td colspan="8">
            <div class="nested-table-container">
              <table class="account-details-table">
                <thead>
                  <tr>
                    <th>账号</th>
                    <th>余额</th>
                    <th>待处理</th>
                    <th>库存</th>
                    <th>上架中</th>
                    <th>累计上架</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
      `

            if (unit.accounts && unit.accounts.length > 0) {
                // 从 unitId 中提取 groupType 和 groupNumber
                const match = unitId.match(/^([AB])-(\d+)$/)
                const extractedGroupType = match ? match[1] : groupType
                const extractedGroupNumber = match ? parseInt(match[2]) : index

                unit.accounts.forEach((account, accountIndex) => {
                    const accountStatus = account.status || '离线'
                    const balanceValue = this.formatCurrency(account.balance ?? 0, { fromCents: true })
                    const waitBalanceValue = this.formatCurrency(account.wait_balance ?? account.pending_balance ?? 0, {
                        fromCents: true,
                    })
                    const inventory = account.inventory ?? account.inventory_count ?? 0
                    const listings = account.stats?.listings ?? account.listings ?? 0
                    const listed = account.stats?.puts ?? account.listed_count ?? 0
                    const accountName = account.username || account.name || `Account-${account.id || ''}`
                    const canDelete = this.canDeleteAccount()
                    const deleteBtnDisabled = canDelete ? '' : 'disabled'
                    const deleteBtnTitle = canDelete ? '删除账号' : '系统运行中，无法删除账号'

                    html += `
                  <tr>
                    <td>${accountName}</td>
                    <td>${balanceValue}</td>
                    <td>${waitBalanceValue}</td>
                    <td>${inventory}</td>
                    <td>${listings}</td>
                    <td>${listed}</td>
                    <td><span class="status-badge ${accountStatus.toLowerCase()}">${accountStatus}</span></td>
                    <td>
                      <button class="btn-delete-account" ${deleteBtnDisabled} onclick="window.steamTradeUI.deleteAccount('${extractedGroupType}', ${extractedGroupNumber}, ${accountIndex}, '${accountName}')" title="${deleteBtnTitle}">
                        🗑️
                      </button>
                    </td>
                  </tr>
                  `
                })
            } else {
                // 如果没有账号数据，显示占位行
                html += `
                  <tr>
                    <td colspan="8" style="text-align: center; color: #6c757d;">暂无账号数据</td>
                  </tr>
                `
            }

            html += `
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      `
        })

        container.innerHTML = html

        // 恢复展开状态和高度
        expandedGroups.forEach((groupId) => {
            const groupRow = container.querySelector(`tr[data-group="${groupId}"]`)
            if (groupRow) {
                const expandBtn = groupRow.querySelector('.expand-btn')
                const accountTableRow = container.querySelector(`tr.account-table-row[data-parent="${groupId}"]`)

                if (expandBtn) {
                    expandBtn.classList.add('expanded')
                    expandBtn.textContent = '▼'
                    if (accountTableRow) {
                        accountTableRow.classList.remove('hidden')

                        // 立即恢复之前保存的高度，避免闪烁
                        const savedHeight = savedHeights[groupId]
                        if (savedHeight) {
                            const nestedContainer = accountTableRow.querySelector('.nested-table-container')
                            if (nestedContainer) {
                                nestedContainer.style.minHeight = savedHeight
                            }
                        }
                    }
                }
            }
        })

        // 只有在需要时才同步高度（避免A/B组分别更新时的中间状态）
        if (syncHeight) {
            this.syncCorrespondingGroupHeights()
        }
    }

    // 同步对应单元的账号表格高度，使其等高
    syncCorrespondingGroupHeights() {
        // 获取所有已展开的单元
        const allExpandedGroups = document.querySelectorAll('.account-table-row:not(.hidden)')

        // 按单元编号分组
        const groupPairs = {}

        allExpandedGroups.forEach((row) => {
            const unitId = row.getAttribute('data-parent')
            const match = unitId?.match(/^([AB])-(\d+)$/)
            if (match) {
                const groupType = match[1]
                const groupNumber = match[2]

                if (!groupPairs[groupNumber]) {
                    groupPairs[groupNumber] = {}
                }
                groupPairs[groupNumber][groupType] = row
            }
        })

        // 为每对对应单元设置等高
        Object.keys(groupPairs).forEach((groupNumber) => {
            const pair = groupPairs[groupNumber]
            const aRow = pair.A
            const bRow = pair.B

            if (aRow && bRow) {
                const aContainer = aRow.querySelector('.nested-table-container')
                const bContainer = bRow.querySelector('.nested-table-container')

                if (aContainer && bContainer) {
                    // 等待DOM更新后获取实际高度
                    requestAnimationFrame(() => {
                        // 使用scrollHeight获取内容的真实高度（不受min-height影响）
                        const aHeight = aContainer.scrollHeight
                        const bHeight = bContainer.scrollHeight
                        const maxHeight = Math.max(aHeight, bHeight)

                        // 设置为最大高度
                        aContainer.style.minHeight = `${maxHeight}px`
                        bContainer.style.minHeight = `${maxHeight}px`
                    })
                }
            }
        })
    }

    // 切换组展开/收起
    toggleGroup(groupId) {
        const groupRow = document.querySelector(`tr[data-group="${groupId}"]`)
        const accountTableRow = document.querySelector(`tr.account-table-row[data-parent="${groupId}"]`)
        const expandBtn = groupRow.querySelector('.expand-btn')

        const isExpanded = expandBtn.classList.contains('expanded')

        // 提取组类型和组号，计算对应组ID
        const match = groupId.match(/^([AB])-(\d+)$/)
        let correspondingGroupId = null
        if (match) {
            const groupType = match[1]
            const groupNumber = match[2]
            correspondingGroupId = (groupType === 'A' ? 'B' : 'A') + '-' + groupNumber
        }

        // 同时操作当前组和对应组
        const groupsToToggle = [groupId]
        if (correspondingGroupId) {
            groupsToToggle.push(correspondingGroupId)
        }

        groupsToToggle.forEach((gId) => {
            const gRow = document.querySelector(`tr[data-group="${gId}"]`)
            const gAccountTableRow = document.querySelector(`tr.account-table-row[data-parent="${gId}"]`)
            const gExpandBtn = gRow?.querySelector('.expand-btn')

            if (!gRow || !gExpandBtn) return

            if (isExpanded) {
                // 收起
                gExpandBtn.classList.remove('expanded')
                gExpandBtn.textContent = '▶'
                if (gAccountTableRow) gAccountTableRow.classList.add('hidden')
            } else {
                // 展开
                gExpandBtn.classList.add('expanded')
                gExpandBtn.textContent = '▼'
                if (gAccountTableRow) gAccountTableRow.classList.remove('hidden')
            }
        })

        // 展开后同步高度
        if (!isExpanded) {
            this.syncCorrespondingGroupHeights()
        }
    }

    // 智能切换指定组别的所有子项展开/折叠状态
    toggleAllGroups(groupType) {
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const table = document.getElementById(tableId)
        if (!table) return

        // 找到所有组行的展开按钮
        const expandBtns = table.querySelectorAll('.expand-btn')
        if (expandBtns.length === 0) return

        // 检查当前状态：如果有任何一个是折叠的，就全部展开；如果全部都展开了，就全部折叠
        const hasCollapsed = Array.from(expandBtns).some((btn) => !btn.classList.contains('expanded'))

        // 获取控制按钮
        const controlBtn = document.querySelector(`.group-${groupType.toLowerCase()}-section .expand-control-btn span`)

        if (hasCollapsed) {
            // 有折叠的，全部展开
            expandBtns.forEach((btn) => {
                const groupRow = btn.closest('tr')
                const groupId = groupRow.getAttribute('data-group')
                const accountTableRow = document.querySelector(`tr.account-table-row[data-parent="${groupId}"]`)

                btn.classList.add('expanded')
                btn.textContent = '▼'
                if (accountTableRow) accountTableRow.classList.remove('hidden')
            })

            // 更新控制按钮图标为已展开状态
            if (controlBtn) controlBtn.textContent = '📂'
        } else {
            // 全部都展开了，全部折叠
            expandBtns.forEach((btn) => {
                const groupRow = btn.closest('tr')
                const groupId = groupRow.getAttribute('data-group')
                const accountTableRow = document.querySelector(`tr.account-table-row[data-parent="${groupId}"]`)

                btn.classList.remove('expanded')
                btn.textContent = '▶'
                if (accountTableRow) accountTableRow.classList.add('hidden')
            })

            // 更新控制按钮图标为已折叠状态
            if (controlBtn) controlBtn.textContent = '📁'
        }
    }

    // 打开配置弹窗
    async openConfigModal() {
        // 始终允许打开配置弹窗，让用户可以查看当前配置
        this.addLog('📝 打开系统配置弹窗', 'info')

        // 清除之前的错误状态
        this.clearFieldErrors()

        // 每次打开都从后端加载最新配置
        if (this.isConnected) {
            await this.loadSystemConfig()
            // 账号管理已移动到上传账号弹窗，这里不再加载账号列表
        } else {
            // 离线模式下只加载本地配置
            this.addLog('离线模式：加载本地配置', 'info')
        }

        // 更新配置保存按钮状态
        this.updateConfigModalButtons()

        this.elements.configModal.style.display = 'flex'
    }

    // 关闭配置弹窗
    closeConfigModal() {
        this.elements.configModal.style.display = 'none'
    }

    // 更新单个组的表格显示 - 新格式（Unit-based）- 旧版本兼容
    updateGroupTableFromUnitsOld(container, groupData, groupType) {
        if (!groupData || !groupData.units) {
            this.addLog(`${groupType}组数据缺失或格式错误`, 'warn')
            return
        }

        const units = groupData.units
        const rows = units.map((unit) => {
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
        // 如果没有真实数据，显示等待连接
        if (!unitStatuses) {
            container.innerHTML = '<tr><td colspan="8" class="loading">等待连接...</td></tr>'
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

        container.innerHTML = html || '<tr><td colspan="8" class="loading">暂无单元</td></tr>'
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
            failed: 'error',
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
            failed: '失败',
        }
        return textMap[status] || '未知'
    }

    // 清空组状态
    clearGroupStatus() {
        this.elements.aGroupTable.innerHTML = '<tr><td colspan="8" class="loading">等待连接...</td></tr>'
        this.elements.bGroupTable.innerHTML = '<tr><td colspan="8" class="loading">等待连接...</td></tr>'
    }

    // 添加日志到统一日志系统
    addLog(message, level = 'info', group = 'SYSTEM', backendTimestamp = null) {
        // 如果后端提供了时间戳，使用后端的时间戳；否则在前端生成时间戳
        let timestamp
        if (backendTimestamp) {
            // 后端时间戳可能是时间戳（毫秒）或时间字符串
            if (typeof backendTimestamp === 'number') {
                timestamp = new Date(backendTimestamp).toLocaleTimeString('zh-CN', {
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                })
            } else {
                // 如果后端发送的是格式化的时间字符串，直接使用
                timestamp = backendTimestamp
            }
        } else {
            // 检查消息本身是否已经包含时间戳格式 [HH:mm:ss]
            const timestampMatch = message.match(/^\[(\d{2}:\d{2}:\d{2})\]\s*/)
            if (timestampMatch) {
                // 消息已包含时间戳，提取并使用
                timestamp = timestampMatch[1]
                // 从消息中移除时间戳，避免重复显示
                message = message.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, '')
            } else {
                // 前端生成时间戳
                timestamp = new Date().toLocaleTimeString('zh-CN', {
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                })
            }
        }

        // 确定日志组别
        let logGroup = group

        // 系统级别的启动/暂停操作不应该被自动归类到A组或B组
        const isSystemOperation = message.includes('启动系统') || message.includes('暂停系统') || message.includes('恢复系统')

        if (group === 'SYSTEM' && !isSystemOperation && (message.includes('A组') || message.includes('A-'))) {
            logGroup = 'A'
        } else if (group === 'SYSTEM' && !isSystemOperation && (message.includes('B组') || message.includes('B-'))) {
            logGroup = 'B'
        }

        // 如果是错误日志，立即添加到对应组的错误区域（错误日志需要立即显示）
        if (level === 'error') {
            if (logGroup === 'A') {
                this.addToErrorContainer('aErrorContainer', message, timestamp)
            } else if (logGroup === 'B') {
                this.addToErrorContainer('bErrorContainer', message, timestamp)
            }
        }

        // 只有A组和B组的日志才显示，不显示系统日志
        if (logGroup === 'A' || logGroup === 'B') {
            // 将日志加入队列，确保逐条显示
            this.logQueue[logGroup].push({
                message,
                level,
                timestamp,
                logGroup,
            })

            // 启动队列处理（如果还未启动）
            this.processLogQueue(logGroup)
        }
    }

    // 创建日志条目元素（使用 textContent 提高安全性和性能）
    createLogEntry(timestamp, message, level) {
        const logEntry = document.createElement('div')
        logEntry.className = `log-entry level-${level}`

        // 创建时间戳元素
        const timestampSpan = document.createElement('span')
        timestampSpan.className = 'log-timestamp'
        timestampSpan.textContent = `[${timestamp}]`

        // 创建消息元素
        const messageSpan = document.createElement('span')
        messageSpan.className = 'log-message'
        messageSpan.textContent = message

        // 组装日志条目
        logEntry.appendChild(timestampSpan)
        logEntry.appendChild(document.createTextNode(' ')) // 添加空格分隔
        logEntry.appendChild(messageSpan)

        return logEntry
    }

    // 处理日志队列，确保日志逐条显示
    processLogQueue(logGroup) {
        // 如果该组的队列正在处理中，则不重复启动
        if (this.logQueueProcessing[logGroup]) {
            return
        }

        this.logQueueProcessing[logGroup] = true

        const processNext = () => {
            if (this.logQueue[logGroup].length === 0) {
                this.logQueueProcessing[logGroup] = false
                return
            }

            // 如果页面在后台且队列积压过多，只保留最新的日志
            if (!this.isPageVisible && this.logQueue[logGroup].length > 100) {
                // 保留最新的50条，丢弃旧的
                const keepCount = 50
                const logsToKeep = this.logQueue[logGroup].slice(-keepCount)
                this.logQueue[logGroup] = logsToKeep
            }

            // 取出队列中的第一条日志
            const logItem = this.logQueue[logGroup].shift()

            // 创建日志元素（使用安全的 textContent）
            const logEntry = this.createLogEntry(logItem.timestamp, logItem.message, logItem.level)

            // 添加到容器
            const containerId = logGroup === 'A' ? 'aLogContainer' : 'bLogContainer'
            this.addLogToContainer(containerId, logEntry)

            // 根据页面状态调整处理间隔
            let interval = this.logQueueInterval
            let processedCount = 1 // 已处理的日志数量（当前这条）

            if (!this.isPageVisible) {
                // 页面在后台时，使用更长的间隔，减少CPU占用
                interval = 100
            } else if (this.justBecameVisible && this.logQueue[logGroup].length > 10) {
                // 页面刚回到前台且积压较多时，使用 DocumentFragment 批量处理
                // 每次最多处理10条，然后等待一段时间
                const maxProcessAtOnce = 10
                const batchEntries = []

                while (this.logQueue[logGroup].length > 0 && processedCount < maxProcessAtOnce) {
                    const nextItem = this.logQueue[logGroup].shift()
                    const nextEntry = this.createLogEntry(nextItem.timestamp, nextItem.message, nextItem.level)
                    batchEntries.push(nextEntry)
                    processedCount++
                }

                // 使用 DocumentFragment 批量添加，减少 DOM 重排
                if (batchEntries.length > 0) {
                    this.addLogsToContainerBatch(containerId, batchEntries)
                }

                // 处理完一批后，等待更长时间再处理下一批
                interval = 100
            }

            // 等待一小段时间后处理下一条日志，确保逐条显示
            setTimeout(() => {
                processNext()
            }, interval)
        }

        // 立即处理第一条日志
        processNext()
    }

    // 页面回到前台时的处理
    handlePageVisible() {
        // 标记页面刚回到前台
        this.justBecameVisible = true[
            // 如果队列积压过多，只保留最新的日志
            ('A', 'B')
        ].forEach((group) => {
            if (this.logQueue[group].length > 50) {
                // 只保留最新的50条
                const keepCount = 50
                const logsToKeep = this.logQueue[group].slice(-keepCount)
                this.logQueue[group] = logsToKeep
            }
        })

        // 确保错误日志容器可见并滚动到最新
        const aErrorContainer = document.getElementById('aErrorContainer')
        const bErrorContainer = document.getElementById('bErrorContainer')

        if (aErrorContainer && aErrorContainer.children.length > 0) {
            aErrorContainer.style.display = 'block'
            aErrorContainer.scrollTop = aErrorContainer.scrollHeight
        }

        if (bErrorContainer && bErrorContainer.children.length > 0) {
            bErrorContainer.style.display = 'block'
            bErrorContainer.scrollTop = bErrorContainer.scrollHeight
        }

        // 10秒后恢复正常处理速度
        setTimeout(() => {
            this.justBecameVisible = false
        }, 10000)
    }

    // 页面进入后台时的处理
    handlePageHidden() {
        // 页面进入后台时的处理（可选）
        // 可以在这里做一些清理工作
    }

    // 添加到指定组的错误容器
    addToErrorContainer(containerId, message, timestamp) {
        const container = document.getElementById(containerId)
        if (!container) return

        const errorEntry = document.createElement('div')
        errorEntry.className = 'error-entry'

        // 创建删除按钮
        const deleteBtn = document.createElement('button')
        deleteBtn.className = 'error-entry-delete'
        deleteBtn.textContent = '×'
        deleteBtn.title = '删除此错误日志'
        deleteBtn.onclick = (e) => {
            e.stopPropagation()
            errorEntry.remove()
            // 如果删除后没有错误日志了，隐藏容器
            if (container.children.length === 0) {
                container.style.display = 'none'
            }
        }

        // 创建错误消息内容
        const errorContent = document.createElement('span')
        errorContent.className = 'error-entry-content'
        errorContent.textContent = `[${timestamp}] ${message}`

        // 组装错误条目
        errorEntry.appendChild(errorContent)
        errorEntry.appendChild(deleteBtn)

        // 立即添加到DOM
        container.appendChild(errorEntry)
        container.style.display = 'block'

        // 立即执行滚动，确保错误日志立即显示
        container.scrollTop = container.scrollHeight

        // 保持错误日志数量限制（从5条增加到20条）
        const errorLogs = container.children
        while (errorLogs.length > 20) {
            container.removeChild(errorLogs[0])
        }

        // 使用requestAnimationFrame确保浏览器立即重绘
        requestAnimationFrame(() => {
            container.scrollTop = container.scrollHeight
        })
    }

    // 设置日志容器滚动监听器
    setupLogContainerScrollListeners() {
        const containerIds = ['aLogContainer', 'bLogContainer']
        containerIds.forEach((containerId) => {
            const container = document.getElementById(containerId)
            if (!container) return

            // 监听滚动事件，检测用户是否在底部
            container.addEventListener('scroll', () => {
                const scrollThreshold = 50 // 距离底部50px以内认为在底部
                const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < scrollThreshold
                // 如果用户滚动到底部，恢复自动滚动
                this.logAutoScroll[containerId] = isNearBottom
            })
        })
    }

    // 批量添加日志到容器（使用 DocumentFragment 优化性能）
    addLogsToContainerBatch(containerId, logEntries) {
        if (!logEntries || logEntries.length === 0) return

        const container = document.getElementById(containerId)
        if (!container) return

        // 使用 DocumentFragment 批量添加，减少 DOM 重排
        const fragment = document.createDocumentFragment()
        logEntries.forEach((logEntry) => {
            fragment.appendChild(logEntry)
        })

        // 一次性添加到 DOM（只触发一次重排）
        container.appendChild(fragment)

        // 更新日志计数器
        const addedCount = logEntries.length
        this.logCount[containerId] = (this.logCount[containerId] || 0) + addedCount

        // 保持日志数量限制（批量删除，减少 DOM 操作）
        if (this.logCount[containerId] > 200) {
            const removeCount = this.logCount[containerId] - 200
            for (let i = 0; i < removeCount; i++) {
                const firstChild = container.firstElementChild
                if (firstChild) {
                    container.removeChild(firstChild)
                    this.logCount[containerId]--
                } else {
                    break
                }
            }
        }

        // 如果启用了自动滚动（用户在底部），则自动滚动到底部
        if (this.logAutoScroll[containerId]) {
            container.scrollTop = container.scrollHeight
        }
    }

    // 添加到统一日志容器
    // 添加单条日志到指定容器
    addLogToContainer(containerId, logEntry) {
        const container = document.getElementById(containerId)
        if (!container) return

        // 立即添加到DOM
        container.appendChild(logEntry)

        // 更新日志计数器
        this.logCount[containerId] = (this.logCount[containerId] || 0) + 1

        // 保持日志数量限制（使用计数器优化性能）
        if (this.logCount[containerId] > 200) {
            const firstChild = container.firstElementChild
            if (firstChild) {
                container.removeChild(firstChild)
                this.logCount[containerId]--
            }
        }

        // 如果启用了自动滚动（用户在底部），则自动滚动到底部
        if (this.logAutoScroll[containerId]) {
            container.scrollTop = container.scrollHeight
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

        if (aLogContainer) {
            aLogContainer.innerHTML = ''
            this.logCount.aLogContainer = 0
            this.logAutoScroll.aLogContainer = true // 清空后恢复自动滚动
        }
        if (aErrorContainer) {
            aErrorContainer.innerHTML = ''
            aErrorContainer.style.display = 'none'
        }

        if (bLogContainer) {
            bLogContainer.innerHTML = ''
            this.logCount.bLogContainer = 0
            this.logAutoScroll.bLogContainer = true // 清空后恢复自动滚动
        }
        if (bErrorContainer) {
            bErrorContainer.innerHTML = ''
            bErrorContainer.style.display = 'none'
        }
    }

    // 保存配置
    async saveConfig() {
        // 检查连接状态
        if (!this.isConnected) {
            this.addLog('❌ 未连接到后端系统，无法保存系统配置', 'error')
            this.showErrorToast('无法保存', '请先连接到后端系统才能保存系统配置！')
            return
        }

        this.addLog('开始保存配置...', 'info')

        // 收集系统配置
        const systemConfig = {
            pairing_mode: this.elements.systemMode.value,
            a_price: parseFloat(this.elements.aListingAmount.value),
            b_price: parseFloat(this.elements.bListingAmount.value),
            proxy_username: this.elements.proxyUsername.value,
            proxy_password: this.elements.proxyPassword.value,
            proxy_port: parseInt(this.elements.proxyPort.value),
            buy_count: parseInt(this.elements.purchaseQuantity.value),
            buy_price: parseFloat(this.elements.purchasePrice.value),
            buy_order: this.elements.sortPurchase.value === 'quantity' ? 1 : 2,
            put_interval_sec: parseInt(this.elements.putIntervalSec.value),
            buy_interval_sec: parseInt(this.elements.buyIntervalSec.value),
            game_id: this.elements.gameId.value.trim() ? parseInt(this.elements.gameId.value) : 0,
            context_id: this.elements.contextId.value.trim() ? parseInt(this.elements.contextId.value) : 0,
        }

        this.addLog('系统配置收集完成', 'info')

        // 验证系统配置
        if (!this.validateSystemConfig(systemConfig)) {
            this.addLog('系统配置验证失败', 'error')
            return
        }

        this.addLog('系统配置验证成功', 'info')

        const confirmationMessage = this.buildSystemConfigConfirmationMessage(systemConfig)
        const confirmed = await this.showConfirm('确认保存系统配置', confirmationMessage, {
            confirmText: '确认保存',
            cancelText: '返回修改',
            confirmClass: 'btn-primary',
            type: 'info',
            allowHtml: true,
        })

        if (!confirmed) {
            this.addLog('用户取消了系统配置保存', 'warning')
            return
        }

        // 只保存系统配置，账号管理已移动到上传账号弹窗
        const systemConfigOnly = {
            system_config: systemConfig,
        }

        // 保存系统配置到本地存储（使用前端字段名）
        const localConfig = {
            systemMode: this.elements.systemMode.value,
            aListingAmount: systemConfig.a_price,
            bListingAmount: systemConfig.b_price,
            proxyUsername: systemConfig.proxy_username,
            proxyPassword: systemConfig.proxy_password,
            proxyPort: systemConfig.proxy_port,
            purchaseQuantity: systemConfig.buy_count,
            purchasePrice: systemConfig.buy_price,
            sortPurchase: this.elements.sortPurchase.value,
            putIntervalSec: systemConfig.put_interval_sec,
            buyIntervalSec: systemConfig.buy_interval_sec,
            gameId: systemConfig.game_id,
            contextId: systemConfig.context_id,
        }
        localStorage.setItem('steamTradeConfig', JSON.stringify(localConfig))

        // 如果已连接后端，发送系统配置到服务器
        if (this.isConnected) {
            this.addLog('连接状态: 已连接，准备发送系统配置到服务器', 'info')
            await this.sendSystemConfigToServer(systemConfig)
        } else {
            this.addLog('连接状态: 未连接，仅保存到本地', 'warning')
            this.addLog('✓ 系统配置已保存到本地，连接后端后可同步到服务器', 'success')
        }
    }

    /**
     * 构建系统配置二次确认提示内容
     * @param {object} systemConfig - 已验证的系统配置
     * @returns {string} - HTML字符串用于确认对话框
     */
    buildSystemConfigConfirmationMessage(systemConfig) {
        const systemModeSelect = this.elements.systemMode
        let modeLabel = this.getSystemModeLabel(systemConfig.pairing_mode)

        if (systemModeSelect && systemModeSelect.selectedIndex >= 0) {
            const selectedOption = systemModeSelect.options[systemModeSelect.selectedIndex]
            modeLabel = selectedOption ? selectedOption.textContent.trim() : modeLabel
        }

        const getInputDisplay = (element) => {
            if (!element) return '未填写'
            const value = (element.value ?? '').toString().trim()
            return value === '' ? '未填写' : value
        }

        const summaryItems = [
            { label: '运行模式', value: modeLabel },
            { label: 'GAME-ID', value: getInputDisplay(this.elements.gameId) },
            { label: 'CONTEXT-ID', value: getInputDisplay(this.elements.contextId) },
            { label: 'A上架金额', value: getInputDisplay(this.elements.aListingAmount) },
            { label: 'B上架金额', value: getInputDisplay(this.elements.bListingAmount) },
        ]

        const itemsHtml = summaryItems
            .map(
                (item) =>
                    `<div class="confirm-summary-item"><span class="confirm-summary-label">${this.escapeHtml(
                        item.label
                    )}</span><span class="confirm-summary-value">${this.escapeHtml(item.value)}</span></div>`
            )
            .join('')

        return `<div class="confirm-summary"><div class="confirm-summary-title">请确认以下系统配置信息</div>${itemsHtml}</div>`
    }

    /**
     * 根据运行模式值获取描述
     * @param {string} modeValue
     * @returns {string}
     */
    getSystemModeLabel(modeValue) {
        const modeMap = {
            one_to_one: '面基模式',
            chain: '开火车模式',
        }
        return modeMap[modeValue] || modeValue || '未知模式'
    }

    /**
     * 转义HTML字符串，避免自定义确认内容破坏界面
     * @param {string} value
     * @returns {string}
     */
    escapeHtml(value) {
        if (value === undefined || value === null) return ''
        return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
    }

    // 重置配置
    async resetConfig() {
        const confirmed = await this.showConfirm('重置系统配置', '确定要重置系统配置到默认值吗？', {
            confirmText: '重置',
            confirmClass: 'btn-warning',
        })

        if (confirmed) {
            // 重置系统配置
            this.elements.systemMode.value = 'one_to_one'
            this.elements.aListingAmount.value = '0.06'
            this.elements.bListingAmount.value = '0.35'
            this.elements.proxyUsername.value = 'your_username'
            this.elements.proxyPassword.value = 'your_password'
            this.elements.proxyPort.value = '8080'
            this.elements.purchaseQuantity.value = '200'
            this.elements.purchasePrice.value = '0.08'
            this.elements.sortPurchase.value = 'quantity'
            this.elements.putIntervalSec.value = '0'
            this.elements.buyIntervalSec.value = '0'
            this.elements.gameId.value = ''
            this.elements.contextId.value = ''

            // 清除所有错误状态
            this.clearFieldErrors()

            // 标记需要重新加载配置
            this.configLoaded = false

            this.addLog('系统配置已重置为默认值', 'info')
        }
    }

    // 验证系统配置
    validateSystemConfig(config) {
        const errors = []
        const fieldErrors = {} // 存储字段级别的错误

        if (!config.a_price || config.a_price <= 0) {
            errors.push('A价格必须大于0')
            fieldErrors['aListingAmount'] = 'A价格必须大于0'
        }

        if (!config.b_price || config.b_price <= 0) {
            errors.push('B价格必须大于0')
            fieldErrors['bListingAmount'] = 'B价格必须大于0'
        }

        if (!config.proxy_username || config.proxy_username.trim() === '') {
            errors.push('代理用户名不能为空')
            fieldErrors['proxyUsername'] = '代理用户名不能为空'
        }

        if (!config.proxy_password || config.proxy_password.trim() === '') {
            errors.push('代理密码不能为空')
            fieldErrors['proxyPassword'] = '代理密码不能为空'
        }

        if (!config.proxy_port || config.proxy_port < 1 || config.proxy_port > 65535) {
            errors.push('代理端口必须在1-65535之间')
            fieldErrors['proxyPort'] = '代理端口必须在1-65535之间'
        }

        if (!config.buy_count || config.buy_count <= 0) {
            errors.push('购买数量必须大于0')
            fieldErrors['purchaseQuantity'] = '购买数量必须大于0'
        }

        if (!config.buy_price || config.buy_price <= 0) {
            errors.push('购买价格必须大于0')
            fieldErrors['purchasePrice'] = '购买价格必须大于0'
        }

        if (!config.game_id || config.game_id <= 0 || isNaN(config.game_id)) {
            errors.push('GAME-ID必须大于0')
            fieldErrors['gameId'] = 'GAME-ID必须大于0'
        }

        if (!config.context_id || config.context_id <= 0 || isNaN(config.context_id)) {
            errors.push('CONTEXT-ID必须大于0')
            fieldErrors['contextId'] = 'CONTEXT-ID必须大于0'
        }

        if (errors.length > 0) {
            this.addLog('配置验证失败: ' + errors.join(', '), 'error')
            // 标记错误字段
            this.markFieldErrors(fieldErrors)
            return false
        }

        // 清除所有错误标记
        this.clearFieldErrors()
        return true
    }

    // 标记字段错误
    markFieldErrors(fieldErrors) {
        // 先清除所有错误
        this.clearFieldErrors()

        // 标记错误字段
        let firstErrorField = null
        Object.keys(fieldErrors).forEach((fieldId) => {
            const element = this.elements[fieldId]
            if (element) {
                element.classList.add('error')
                // 记录第一个错误字段用于滚动
                if (!firstErrorField) {
                    firstErrorField = element
                }
                // 添加错误消息
                const formGroup = element.closest('.form-group')
                if (formGroup) {
                    formGroup.classList.add('has-error')
                    // 检查是否已有错误消息元素
                    let errorMsg = formGroup.querySelector('.form-error-message')
                    if (!errorMsg) {
                        errorMsg = document.createElement('div')
                        errorMsg.className = 'form-error-message'
                        formGroup.appendChild(errorMsg)
                    }
                    errorMsg.textContent = fieldErrors[fieldId]
                    errorMsg.classList.add('show')
                }
            }
        })

        // 滚动到第一个错误字段
        if (firstErrorField) {
            setTimeout(() => {
                firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' })
                firstErrorField.focus()
            }, 100)
        }
    }

    // 清除所有字段错误标记
    clearFieldErrors() {
        const errorFields = document.querySelectorAll('.form-group input.error, .form-group select.error')
        errorFields.forEach((field) => {
            field.classList.remove('error')
            const formGroup = field.closest('.form-group')
            if (formGroup) {
                formGroup.classList.remove('has-error')
                const errorMsg = formGroup.querySelector('.form-error-message')
                if (errorMsg) {
                    errorMsg.classList.remove('show')
                    errorMsg.textContent = ''
                }
            }
        })
    }

    // 验证配置（保留旧方法兼容性）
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

    // 加载系统配置
    async loadSystemConfig() {
        if (!this.isConnected) {
            this.addLog('未连接到后端系统，无法加载配置', 'warn')
            return
        }

        try {
            const response = await fetch(this.getApiUrl('/api/system/config'))
            if (response.ok) {
                const result = await response.json()
                if (result.success && result.data) {
                    const config = result.data
                    // 将后端配置映射到前端表单
                    this.elements.systemMode.value = config.pairing_mode || 'one_to_one'
                    this.elements.aListingAmount.value = config.a_price || 5
                    this.elements.bListingAmount.value = config.b_price || 10
                    this.elements.proxyUsername.value = config.proxy_username || 'your_username'
                    this.elements.proxyPassword.value = config.proxy_password || 'your_password'
                    this.elements.proxyPort.value = config.proxy_port || 8080
                    this.elements.purchaseQuantity.value = config.buy_count || 200
                    this.elements.purchasePrice.value = config.buy_price || 0.08
                    this.elements.sortPurchase.value = config.buy_order === 1 ? 'quantity' : 'price'
                    this.elements.putIntervalSec.value = config.put_interval_sec || 0
                    this.elements.buyIntervalSec.value = config.buy_interval_sec || 0
                    this.elements.gameId.value = config.game_id || ''
                    this.elements.contextId.value = config.context_id || ''

                    this.addLog('✓ 系统配置加载成功', 'success')
                } else {
                    this.addLog('系统配置加载失败: ' + result.message, 'error')
                }
            } else {
                this.addLog('获取系统配置失败', 'error')
            }
        } catch (error) {
            this.addLog('加载系统配置请求失败: ' + error.message, 'error')
        }
    }

    // 发送系统配置到服务器
    async sendSystemConfigToServer(config) {
        try {
            const response = await fetch(this.getApiUrl('/api/system/config'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config),
            })

            const result = await response.json()
            if (response.ok && result.success) {
                this.addLog('✓ 系统配置已保存到服务器', 'success')

                // 显示成功Toast通知
                this.showSuccessToast('保存成功', '系统配置已保存到服务器')

                // 保存成功后关闭弹窗
                this.closeConfigModal()

                // 主动请求更新A组和B组的账号数据
                this.requestSystemStatus()
            } else {
                this.addLog('保存系统配置失败: ' + (result.error || result.message), 'error')
            }
        } catch (error) {
            this.addLog('保存系统配置请求失败: ' + error.message, 'error')
        }
    }

    // 发送完整配置到服务器（包含系统配置和账号配置）
    async sendCompleteConfigToServer(completeConfig) {
        try {
            this.addLog('准备发送配置到服务器...', 'info')
            console.log('发送的配置:', completeConfig)

            const response = await fetch(this.getApiUrl('/api/config/complete'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(completeConfig),
            })

            this.addLog(`服务器响应状态: ${response.status}`, 'info')

            const result = await response.json()
            console.log('服务器响应:', result)

            if (response.ok && result.success) {
                this.addLog('✓ 配置已保存到服务器', 'success')

                // 计算账号总数
                let aAccountCount = 0
                let bAccountCount = 0
                for (const accounts of Object.values(this.tempAccounts.A)) {
                    if (Array.isArray(accounts)) {
                        aAccountCount += accounts.length
                    }
                }
                for (const accounts of Object.values(this.tempAccounts.B)) {
                    if (Array.isArray(accounts)) {
                        bAccountCount += accounts.length
                    }
                }

                this.addLog(`✓ 系统配置和账号配置已更新 (A组:${aAccountCount}个账号, B组:${bAccountCount}个账号)`, 'success')

                // 更新临时账号状态为已保存
                for (const accounts of Object.values(this.tempAccounts.A)) {
                    if (Array.isArray(accounts)) {
                        accounts.forEach((account) => {
                            if (account.status === '待提交') {
                                account.status = '在线'
                            }
                        })
                    }
                }

                for (const accounts of Object.values(this.tempAccounts.B)) {
                    if (Array.isArray(accounts)) {
                        accounts.forEach((account) => {
                            if (account.status === '待提交') {
                                account.status = '在线'
                            }
                        })
                    }
                }

                // 刷新显示
                this.renderTempAccountList()

                // 保存成功后关闭弹窗
                this.closeConfigModal()

                // 主动请求更新A组和B组的账号数据
                this.requestSystemStatus()
            } else {
                this.addLog('保存完整配置失败: ' + (result.error || result.message), 'error')
            }
        } catch (error) {
            this.addLog('保存完整配置请求失败: ' + error.message, 'error')
        }
    }

    // 强制重新加载配置（用于连接后端后的首次加载）
    forceReloadConfig() {
        this.configLoaded = false
    }

    // 加载配置
    loadConfig() {
        const savedConfig = localStorage.getItem('steamTradeConfig')
        if (savedConfig) {
            try {
                const config = JSON.parse(savedConfig)
                this.elements.systemMode.value = config.systemMode || 'one_to_one'
                this.elements.aListingAmount.value = config.aListingAmount || '0.06'
                this.elements.bListingAmount.value = config.bListingAmount || '0.35'
                this.elements.proxyUsername.value = config.proxyUsername || 'your_username'
                this.elements.proxyPassword.value = config.proxyPassword || 'your_password'
                this.elements.proxyPort.value = config.proxyPort || '8080'
                this.elements.purchaseQuantity.value = config.purchaseQuantity || '200'
                this.elements.purchasePrice.value = config.purchasePrice || '0.08'
                this.elements.sortPurchase.value = config.sortPurchase || 'quantity'
                this.elements.putIntervalSec.value = config.putIntervalSec || '0'
                this.elements.buyIntervalSec.value = config.buyIntervalSec || '0'
                this.elements.gameId.value = config.gameId || ''
                this.elements.contextId.value = config.contextId || ''

                this.addLog('配置已从本地存储加载', 'info')
            } catch (error) {
                this.addLog('加载配置失败: ' + error.message, 'error')
            }
        }
    }

    // === 账号管理相关方法 ===

    // 打开添加账号弹窗
    openAddAccountModal(group) {
        console.log(`打开添加${group}组账号弹窗`)

        // 检查必要元素是否存在
        if (!this.elements.addAccountModal) {
            console.error('addAccountModal元素未找到')
            return
        }

        // 设置目标组
        if (this.elements.accountGroup) {
            this.elements.accountGroup.value = group
        }
        if (this.elements.addAccountModalTitle) {
            this.elements.addAccountModalTitle.textContent = `添加${group}组账号`
        }

        // 清空表单
        if (this.elements.accountCredentials) {
            this.elements.accountCredentials.value = ''
        }
        if (this.elements.accountGroupIndex) {
            this.elements.accountGroupIndex.value = ''
        }

        // 显示弹窗
        this.elements.addAccountModal.style.display = 'flex'
        console.log('添加账号弹窗已显示')
    }

    // 关闭添加账号弹窗
    closeAddAccountModal() {
        this.elements.addAccountModal.style.display = 'none'

        // 重置字段状态
        if (this.elements.accountGroup) {
            this.elements.accountGroup.disabled = false
        }
        if (this.elements.accountGroupIndex) {
            this.elements.accountGroupIndex.disabled = false
            // 恢复默认选项
            this.elements.accountGroupIndex.innerHTML = '<option value="">请选择组号</option>'
        }
    }

    // 添加账号
    async addAccount() {
        console.log('addAccount方法被调用')
        console.log('elements:', this.elements)

        // 检查元素是否存在
        if (!this.elements.accountCredentials) {
            console.error('accountCredentials元素未找到')
            this.addLog('账号信息输入框未找到，请刷新页面重试', 'error')
            return
        }

        const credentialsText = this.elements.accountCredentials.value.trim()
        const group = this.elements.accountGroup.value
        const groupNumber = parseInt(this.elements.accountGroupIndex.value)

        console.log('credentialsText:', credentialsText)
        console.log('group:', group)
        console.log('groupNumber:', groupNumber)

        // 验证必填项
        if (!credentialsText) {
            this.addLog('请输入Steam账号信息', 'error')
            return
        }

        if (isNaN(groupNumber) || groupNumber < 0) {
            this.addLog('请输入有效的组号', 'error')
            return
        }

        try {
            // 解析账号信息
            const accounts = this.parseCredentials(credentialsText)
            console.log('解析完成，账号数量:', accounts.length)

            if (accounts.length === 0) {
                this.addLog('未找到有效的账号信息，请检查格式', 'error')
                console.log('解析结果为空，退出addAccount')
                return
            }

            // 确保组号存在
            console.log('确保组号存在...')
            if (!this.tempAccounts[group][groupNumber]) {
                this.tempAccounts[group][groupNumber] = []
                console.log(`创建新组: ${group}[${groupNumber}]`)
            }

            // 批量添加账号到临时数组
            console.log('开始批量添加账号...')
            const newAccounts = []
            for (const accountInfo of accounts) {
                const account = {
                    username: accountInfo.username,
                    password: accountInfo.password,
                    ma_file: '', // 不再使用MA文件
                    groupNumber,
                    status: '待提交',
                }
                newAccounts.push(account)
                console.log(`准备添加账号 ${newAccounts.length}:`, account.username)
            }

            console.log(`准备添加 ${newAccounts.length} 个账号到${group}组第${groupNumber + 1}组`)

            // 先上传到后端，成功后再添加到本地
            console.log('准备上传到后端...')
            const saveSuccess = await this.saveGroupToServerWithAccounts(group, groupNumber, newAccounts)

            // 只有保存成功后才从服务器重新加载数据并关闭弹窗
            if (saveSuccess) {
                this.addLog(`✓ 已成功添加${group}组第${groupNumber + 1}组 ${newAccounts.length} 个账号`, 'success')

                // 从服务器重新加载完整的账号数据，确保前后端一致
                console.log('从服务器重新加载账号数据...')
                await this.loadAccountList()

                // 关闭弹窗
                this.closeAddAccountModal()
            } else {
                this.addLog('保存失败，请修改后重试', 'warning')
            }
        } catch (error) {
            this.addLog(`添加账号错误: ${error.message}`, 'error')
        }
    }

    // 保存单个组到服务器（使用传入的账号数据）
    async saveGroupToServerWithAccounts(groupType, groupNumber, newAccounts) {
        console.log('saveGroupToServerWithAccounts 调用', { groupType, groupNumber, accountCount: newAccounts.length })
        console.log('this.currentBackendUrl:', this.currentBackendUrl)

        try {
            // 合并现有账号和新账号
            const existingAccounts = this.tempAccounts[groupType][groupNumber] || []
            const allAccounts = [...existingAccounts, ...newAccounts]
            console.log(`现有账号: ${existingAccounts.length}, 新增账号: ${newAccounts.length}, 总计: ${allAccounts.length}`)

            const groupConfig = this.normalizeGroupConfig(this.getGroupConfig(groupType, groupNumber) || {})
            console.log(`${groupType}组第${groupNumber}组配置:`, groupConfig)

            if (newAccounts.length === 0) {
                this.addLog(`${groupType}组第${groupNumber + 1}组无新增账号`, 'warning')
                return true
            }

            // 使用新API：直接添加新账号（不创建新Unit）
            this.addLog(`开始向${groupType}组第${groupNumber + 1}组添加${newAccounts.length}个账号...`, 'info')

            // 只添加新账号
            const addResult = await this.addAccountsToUnit(groupType, groupNumber, newAccounts)
            if (!addResult) {
                this.showErrorToast('保存失败', '添加账号失败')
                return false
            }

            this.addLog(`✓ ${groupType}组第${groupNumber + 1}组账号已保存到服务器 (新增${newAccounts.length}个)`, 'success')
            this.showSuccessToast('保存成功', `${groupType}组第${groupNumber + 1}组新增${newAccounts.length}个账号`)
            return true
        } catch (error) {
            this.addLog(`保存${groupType}组第${groupNumber + 1}组请求失败: ${error.message}`, 'error')
            this.showErrorToast('保存失败', '网络请求失败: ' + error.message)
            return false
        }
    }

    // 保存单个组到服务器（从tempAccounts读取）
    async saveGroupToServer(groupType, groupNumber) {
        console.log('saveGroupToServer 调用', { groupType, groupNumber })
        console.log('this.currentBackendUrl:', this.currentBackendUrl)

        try {
            // 获取指定组的账号数据
            const accounts = this.tempAccounts[groupType][groupNumber] || []
            const groupConfig = this.normalizeGroupConfig(this.getGroupConfig(groupType, groupNumber) || {})
            console.log(`${groupType}组第${groupNumber}组账号数据:`, accounts)
            console.log(`${groupType}组第${groupNumber}组配置:`, groupConfig)

            if (accounts.length === 0) {
                this.addLog(`${groupType}组第${groupNumber + 1}组暂无账号，将仅创建Unit配置`, 'info')
            }

            // 使用新API：先创建Unit，再添加账号
            this.addLog(`开始同步${groupType}组第${groupNumber + 1}组到服务器...`, 'info')

            // 1. 创建空Unit（如果后端已存在，可能会报错或更新配置）
            const unitCreated = await this.createEmptyUnit(groupType, groupConfig)

            if (unitCreated === null && accounts.length > 0) {
                // 如果创建失败但有账号，尝试直接添加账号（可能Unit已存在）
                this.addLog(`Unit可能已存在，尝试直接添加账号...`, 'warning')
            }

            // 2. 如果有账号，添加账号到Unit
            if (accounts.length > 0) {
                const addResult = await this.addAccountsToUnit(groupType, groupNumber, accounts)
                if (!addResult) {
                    this.showErrorToast('保存失败', '添加账号失败')
                    return false
                }
            }

            // 更新账号状态为已保存
            accounts.forEach((account) => {
                if (account.status === '待提交') {
                    account.status = '已提交'
                }
            })

            this.addLog(`✓ ${groupType}组第${groupNumber + 1}组已同步到服务器`, 'success')
            this.showSuccessToast('保存成功', `${groupType}组第${groupNumber + 1}组已保存 (${accounts.length}个账号)`)
            return true
        } catch (error) {
            this.addLog(`保存${groupType}组第${groupNumber + 1}组请求失败: ${error.message}`, 'error')
            this.showErrorToast('保存失败', '网络请求失败: ' + error.message)
            return false
        }
    }

    // ===== 新的API方法（使用重构后的后端API）=====

    /**
     * 创建空Unit（使用新API）
     * @param {string} groupType - 组类型 'A' 或 'B'
     * @param {object} groupConfig - 组配置 {auto_put, auto_buy, auto_order}
     * @returns {Promise<number|null>} - 成功返回分配的组号，失败返回null
     */
    async createEmptyUnit(groupType, groupConfig) {
        try {
            const normalizedConfig = this.normalizeGroupConfig(groupConfig)

            this.addLog(
                `创建${groupType}组空Unit，配置: 上架-${normalizedConfig.auto_put ? '启用' : '暂停'}，购买-${normalizedConfig.auto_buy ? '启用' : '暂停'}，挂单-${
                    normalizedConfig.auto_order ? '启用' : '暂停'
                }`,
                'info'
            )

            const response = await fetch(this.getApiUrl('/api/unit'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    group_type: groupType,
                    auto_put: normalizedConfig.auto_put,
                    auto_buy: normalizedConfig.auto_buy,
                    auto_order: normalizedConfig.auto_order,
                }),
            })

            const result = await response.json()

            if (response.ok && result.success) {
                const assignedNumber = result.data?.group_number
                if (typeof assignedNumber === 'number' && !Number.isNaN(assignedNumber)) {
                    this.addLog(`✓ 已创建${groupType}组第${assignedNumber + 1}组 (空Unit)`, 'success')
                    return assignedNumber
                } else {
                    this.addLog('服务器未返回有效的组号', 'error')
                    return null
                }
            } else {
                const errorMessage = result.message || result.error || '未知错误'
                this.addLog(`创建${groupType}组空Unit失败: ${errorMessage}`, 'error')
                return null
            }
        } catch (error) {
            this.addLog(`创建${groupType}组空Unit请求失败: ${error.message}`, 'error')
            return null
        }
    }

    /**
     * 添加账号到已存在的Unit（使用新API）
     * @param {string} groupType - 组类型 'A' 或 'B'
     * @param {number} groupNumber - 组号（0-based）
     * @param {Array} accounts - 账号数组 [{username, password}]
     * @returns {Promise<boolean>} - 成功返回true，失败返回false
     */
    async addAccountsToUnit(groupType, groupNumber, accounts) {
        try {
            if (!accounts || accounts.length === 0) {
                this.addLog(`${groupType}组第${groupNumber + 1}组无账号可添加`, 'warning')
                return true // 无账号时视为成功
            }

            this.addLog(`向${groupType}组第${groupNumber + 1}组添加${accounts.length}个账号...`, 'info')

            const response = await fetch(this.getApiUrl('/api/account/member'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    group_type: groupType,
                    group_number: groupNumber,
                    users: accounts.map((account) => ({
                        username: account.username,
                        password: account.password,
                    })),
                }),
            })

            const result = await response.json()

            if (response.ok && result.success) {
                const addedCount = result.data?.added_count || accounts.length
                this.addLog(`✓ 已向${groupType}组第${groupNumber + 1}组添加${addedCount}个账号`, 'success')
                return true
            } else {
                const errorMessage = result.message || result.error || '未知错误'
                this.addLog(`添加账号失败: ${errorMessage}`, 'error')
                this.showErrorToast('添加账号失败', errorMessage)
                return false
            }
        } catch (error) {
            this.addLog(`添加账号请求失败: ${error.message}`, 'error')
            this.showErrorToast('添加账号失败', error.message)
            return false
        }
    }

    /**
     * 更新Unit配置（使用新API）
     * @param {string} unitId - Unit ID（格式: "A-0"）
     * @param {object} config - 配置对象 {auto_put, auto_buy, auto_order}
     * @returns {Promise<boolean>} - 成功返回true，失败返回false
     */
    async updateUnitConfig(unitId, config) {
        try {
            const normalizedConfig = this.normalizeGroupConfig(config)

            this.addLog(`更新${unitId}配置...`, 'info')

            const response = await fetch(this.getApiUrl('/api/unit/config'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    unit_id: unitId,
                    auto_put: normalizedConfig.auto_put,
                    auto_buy: normalizedConfig.auto_buy,
                    auto_order: normalizedConfig.auto_order,
                }),
            })

            const result = await response.json()

            if (response.ok && result.success) {
                this.addLog(`✓ ${unitId}配置已更新`, 'success')
                return true
            } else {
                const errorMessage = result.message || result.error || '未知错误'
                this.addLog(`更新配置失败: ${errorMessage}`, 'error')
                return false
            }
        } catch (error) {
            this.addLog(`更新配置请求失败: ${error.message}`, 'error')
            return false
        }
    }

    // ===== 结束新API方法 =====

    // 保存账号配置到服务器 (批量上传所有组 - 备用方法)
    async saveAccountConfigToServer() {
        // 调试信息
        console.log('saveAccountConfigToServer 调用')
        console.log('this.currentBackendUrl:', this.currentBackendUrl)

        // 直接通过HTTP发送请求，不需要检查连接状态

        try {
            this.addLog('开始保存账号配置到服务器...', 'info')

            // 构造账号配置数据
            const aGroups = []
            const bGroups = []

            // 处理A组数据
            for (const [groupNumber, accounts] of Object.entries(this.tempAccounts.A)) {
                if (accounts && Array.isArray(accounts) && accounts.length > 0) {
                    aGroups.push({
                        id: groupNumber,
                        name: `第${groupNumber}组`,
                        users: accounts.map((account) => ({
                            username: account.username,
                            password: account.password,
                            ma_file: account.ma_file || '',
                        })),
                    })
                }
            }

            // 处理B组数据
            for (const [groupNumber, accounts] of Object.entries(this.tempAccounts.B)) {
                if (accounts && Array.isArray(accounts) && accounts.length > 0) {
                    bGroups.push({
                        id: groupNumber,
                        name: `第${groupNumber}组`,
                        users: accounts.map((account) => ({
                            username: account.username,
                            password: account.password,
                            ma_file: account.ma_file || '',
                        })),
                    })
                }
            }

            // 确保至少有一个空组，如果没有账号的话
            if (aGroups.length === 0) {
                aGroups.push({ users: [] })
            }
            if (bGroups.length === 0) {
                bGroups.push({ users: [] })
            }

            const accountConfig = {
                a_groups: aGroups,
                b_groups: bGroups,
            }

            console.log('发送的账号配置:', accountConfig)

            const response = await fetch(this.getApiUrl('/api/account/config'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(accountConfig),
            })

            this.addLog(`服务器响应状态: ${response.status}`, 'info')

            const result = await response.json()
            console.log('服务器响应:', result)

            if (response.ok && result.success) {
                this.addLog('✓ 账号配置已保存到服务器', 'success')

                // 计算账号总数
                let aAccountCount = 0
                let bAccountCount = 0
                for (const accounts of Object.values(this.tempAccounts.A)) {
                    if (Array.isArray(accounts)) {
                        aAccountCount += accounts.length
                    }
                }
                for (const accounts of Object.values(this.tempAccounts.B)) {
                    if (Array.isArray(accounts)) {
                        bAccountCount += accounts.length
                    }
                }

                // 显示成功Toast通知
                this.showSuccessToast('保存成功', `账号配置已保存到服务器 (A组:${aAccountCount}个, B组:${bAccountCount}个)`)

                // 更新临时账号状态为已保存
                for (const accounts of Object.values(this.tempAccounts.A)) {
                    if (Array.isArray(accounts)) {
                        accounts.forEach((account) => {
                            if (account.status === '待提交') {
                                account.status = '在线'
                            }
                        })
                    }
                }

                for (const accounts of Object.values(this.tempAccounts.B)) {
                    if (Array.isArray(accounts)) {
                        accounts.forEach((account) => {
                            if (account.status === '待提交') {
                                account.status = '在线'
                            }
                        })
                    }
                }

                // 刷新显示
                this.renderTempAccountList()

                // 主动请求更新A组和B组的账号数据
                this.requestSystemStatus()

                return true
            } else {
                this.addLog('保存账号配置失败: ' + (result.error || result.message), 'error')
                this.showErrorToast('保存失败', result.error || result.message || '未知错误')
                return false
            }
        } catch (error) {
            this.addLog('保存账号配置请求失败: ' + error.message, 'error')
            this.showErrorToast('保存失败', '网络请求失败: ' + error.message)
            return false
        }
    }

    // 解析账号信息
    parseCredentials(credentialsText) {
        console.log('parseCredentials 被调用，输入:', credentialsText)
        const lines = credentialsText.split('\n')
        const accounts = []

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim()
            if (!line) continue // 跳过空行

            // 支持制表符或空格分隔
            const parts = line.split(/\s+/)
            if (parts.length < 2) {
                this.addLog(`第${i + 1}行格式错误: ${line}`, 'warning')
                continue
            }

            const username = parts[0].trim()
            const password = parts.slice(1).join(' ').trim() // 密码可能包含空格

            if (!username || !password) {
                this.addLog(`第${i + 1}行用户名或密码为空: ${line}`, 'warning')
                continue
            }

            accounts.push({ username, password })
            console.log(`解析账号 ${i + 1}:`, { username, password })
        }

        console.log('parseCredentials 解析结果:', accounts)
        return accounts
    }

    // 删除账号（旧版本，从本地tempAccounts中删除）
    async deleteAccount(group, username, groupNumber = null) {
        const confirmed = await this.showConfirm('确认删除账号', `确定要删除${group}组账号"${username}"吗？`, {
            confirmText: '删除',
            confirmClass: 'btn-danger',
        })

        if (!confirmed) {
            return
        }

        // 从临时存储中删除
        let found = false

        // 遍历所有组号查找账号
        for (const [groupNum, accounts] of Object.entries(this.tempAccounts[group])) {
            if (accounts && Array.isArray(accounts)) {
                const accountIndex = accounts.findIndex((account) => account.username === username)
                if (accountIndex !== -1) {
                    const removedAccount = accounts.splice(accountIndex, 1)[0]

                    this.addLog(`✓ 已从${group}组第${groupNum}组删除账号: ${username} (待保存)`, 'info')
                    found = true
                    break
                }
            }
        }

        if (!found) {
            this.addLog(`在${group}组中未找到账号: ${username}`, 'error')
        } else {
            // 刷新显示
            this.renderTempAccountList()
        }
    }

    // 加载账号列表和系统状态
    async loadAccountList() {
        if (!this.isConnected) return

        try {
            // 1. 加载账号列表
            const response = await fetch(this.getApiUrl('/api/account/list'))
            const result = await response.json()

            if (result.success) {
                // 重置临时存储
                this.tempAccounts.A = {}
                this.tempAccounts.B = {}
                this.groupConfigs.A = {}
                this.groupConfigs.B = {}

                // 将后端账号数据按小组加载到临时存储中
                if (result.data.a_groups) {
                    result.data.a_groups.forEach((account) => {
                        const groupIndex = account.groupIndex || 0
                        if (!this.tempAccounts.A[groupIndex]) {
                            this.tempAccounts.A[groupIndex] = []
                        }
                        this.tempAccounts.A[groupIndex].push({
                            ...account,
                            status: account.status || '在线',
                        })
                    })
                }

                if (result.data.b_groups) {
                    result.data.b_groups.forEach((account) => {
                        const groupIndex = account.groupIndex || 0
                        if (!this.tempAccounts.B[groupIndex]) {
                            this.tempAccounts.B[groupIndex] = []
                        }
                        this.tempAccounts.B[groupIndex].push({
                            ...account,
                            status: account.status || '在线',
                        })
                    })
                }

                // 渲染临时账号列表
                this.renderTempAccountList()
            } else {
                this.addLog(`加载账号列表失败: ${result.error}`, 'error')
            }

            // 2. 加载系统状态（包含组的实时状态、账号状态等）
            await this.requestSystemStatus()
        } catch (error) {
            this.addLog(`加载账号列表错误: ${error.message}`, 'error')
        }
    }

    // 渲染账号列表（基于从服务器加载的数据）
    renderTempAccountList() {
        console.log('renderTempAccountList 被调用')
        try {
            this.renderTempAccountGroup('A')
            this.renderTempAccountGroup('B')

            // 注意：不再调用 updateMainTableDisplay()
            // 因为它会完全重新渲染表格，导致通过 addGroupRowToTable 添加的空组消失
            // 各个操作会通过 updateGroupRowInfo 单独更新自己的组行
            console.log('renderTempAccountList 完成')
        } catch (error) {
            console.error('renderTempAccountList 错误:', error)
        }
    }

    // 渲染指定组的账号列表（统计账号数量，实际显示通过主表格更新）
    renderTempAccountGroup(group) {
        console.log(`renderTempAccountGroup(${group}) 被调用`)
        // 注意：aAccountList 和 bAccountList 元素在当前HTML中不存在
        // 这个方法主要用于统计账号数量，实际显示通过主表格更新
        const groupAccounts = this.tempAccounts[group]
        console.log(`${group}组账号数据:`, groupAccounts)

        // 计算总账号数
        let totalAccounts = 0
        for (const accounts of Object.values(groupAccounts)) {
            if (Array.isArray(accounts)) {
                totalAccounts += accounts.length
            }
        }

        console.log(`${group}组总账号数: ${totalAccounts}`)

        // 由于当前界面设计没有独立的账号列表容器，这里暂时跳过DOM操作
        // 实际的账号显示会通过 updateMainTableDisplay() 来处理
        return totalAccounts
    }

    // 检查是否允许删除账号（只有在系统停止或暂停时才能删除）
    canDeleteAccount() {
        if (!this.currentSystemStatus) {
            // 如果没有系统状态信息，默认不允许删除（安全起见）
            return false
        }
        const statusCode = this.currentSystemStatus.status_code
        // status_code === 0: SystemStopped (停止)
        // status_code === 4: SystemPaused (暂停)
        // status_code === 2: SystemRunning (运行中) - 不允许删除
        return statusCode === 0 || statusCode === 4
    }

    // 删除单个账号
    async deleteAccount(groupType, groupNumber, accountIndex, username) {
        // 检查系统状态，只有在停止或暂停时才能删除账号
        if (!this.canDeleteAccount()) {
            const statusText = this.currentSystemStatus?.status || '未知状态'
            this.addLog('删除账号失败：系统正在运行中，请先停止或暂停系统', 'error')
            this.showErrorToast('删除失败', `系统当前状态为"${statusText}"，删除账号操作只能在系统停止或暂停时进行。`)
            return
        }

        // 使用自定义确认对话框
        const confirmed = await this.showConfirm('确认删除账号', `确定要删除账号 "${username}" 吗？\n\n此操作将从本地和服务器同时删除该账号。`, {
            confirmText: '删除',
            cancelText: '取消',
            type: 'danger',
        })

        if (!confirmed) {
            return
        }

        try {
            // 检查账号是否存在
            if (!this.tempAccounts[groupType] || !this.tempAccounts[groupType][groupNumber]) {
                this.addLog('未找到指定的组', 'error')
                this.showErrorToast('删除失败', '未找到指定的组')
                return
            }

            const accounts = this.tempAccounts[groupType][groupNumber]
            if (accountIndex < 0 || accountIndex >= accounts.length) {
                this.addLog('账号索引无效', 'error')
                this.showErrorToast('删除失败', '账号索引无效')
                return
            }

            const accountToDelete = accounts[accountIndex]
            this.addLog(`正在删除账号: ${accountToDelete.username}...`, 'info')

            // 调用后端API删除账号
            const response = await fetch(this.getApiUrl('/api/account/member'), {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    group_type: groupType,
                    group_number: groupNumber,
                    usernames: [accountToDelete.username],
                }),
            })

            const result = await response.json()

            if (response.ok && result.success) {
                // 服务器删除成功，从本地也删除
                accounts.splice(accountIndex, 1)
                console.log('已从本地和服务器删除账号:', accountToDelete.username)

                this.addLog(`✓ 已删除账号 ${accountToDelete.username}`, 'success')
                this.showSuccessToast('删除成功', `已删除账号 ${accountToDelete.username}`)

                // 从服务器重新加载完整的账号数据，确保前后端一致
                await this.loadAccountList()
                this.requestSystemStatus()
            } else {
                const errorMessage = result.message || result.error || '未知错误'
                this.addLog(`删除账号失败: ${errorMessage}`, 'error')
                this.showErrorToast('删除失败', errorMessage)
            }
        } catch (error) {
            this.addLog(`删除账号错误: ${error.message}`, 'error')
            this.showErrorToast('删除失败', error.message)
        }
    }

    // === 代理上传相关方法 ===

    openUploadProxyModal() {
        if (!this.elements.uploadProxyModal) {
            console.error('uploadProxyModal元素未找到')
            return
        }

        this.resetProxyModalState()

        this.elements.uploadProxyModal.style.display = 'flex'
        if (this.elements.proxyContent) {
            this.elements.proxyContent.focus()
        }

        const unitId = this.getActiveProxyUnitId()
        if (unitId) {
            this.loadProxiesForUnit(unitId)
        } else {
            this.addLog('未指定单元，将在本次会话内暂存代理', 'warning')
        }

        this.renderProxyList()
        this.addLog('打开代理上传窗口', 'info')
    }

    closeUploadProxyModal() {
        if (this.elements.uploadProxyModal) {
            this.elements.uploadProxyModal.style.display = 'none'
        }
        this.pendingProxyContext = null
        this.resetProxyModalState()
        this.renderProxyList()
    }

    async confirmUploadProxy() {
        if (!this.elements.proxyContent) {
            this.addLog('代理输入框未找到，请刷新页面重试', 'error')
            return
        }

        const proxyText = this.elements.proxyContent.value.trim()
        const proxies = this.parseProxyEntries(proxyText)

        if (proxies.length === 0) {
            this.addLog('没有识别到有效的代理条目，请检查格式', 'warning')
            this.showWarningToast('保存失败', '请输入至少一条有效的代理信息')
            return
        }

        this.proxyEntries = proxies.map((entry) => ({ ...entry, status: 'pending' }))

        const proxyIps = proxies.map((entry) => entry.ip || entry.raw).filter((ip) => !!ip)
        const unitId = this.getActiveProxyUnitId()
        let synced = false
        if (proxyIps.length > 0 && unitId) {
            synced = await this.syncProxiesToServer(proxyIps)
            if (synced) {
                await this.loadProxiesForUnit(unitId, { silent: true })
            }
        }

        if (this.pendingProxyContext) {
            const { groupType, groupNumber } = this.pendingProxyContext
            const logLevel = synced ? 'success' : 'warning'
            const suffix = synced ? '并同步至服务器' : '等待同步'
            this.addLog(`✓ 已为 ${groupType}-${groupNumber + 1} 组保存 ${proxies.length} 条代理（${suffix}）`, logLevel)
        } else if (synced) {
            this.addLog('✓ 代理列表已同步至服务器', 'success')
        }

        if (!unitId) {
            this.addLog('未能识别目标单元，本次代理仅临时保存于会话', 'warning')
        }

        this.addLog(`✓ 已保存 ${proxies.length} 条代理配置`, 'success')
        this.showSuccessToast('保存成功', `已保存 ${proxies.length} 条代理`)
        this.renderProxyList()

        // 上传成功后自动关闭弹窗
        this.closeUploadProxyModal()
    }

    async syncProxiesToServer(proxyIps) {
        const unitId = this.getActiveProxyUnitId()
        if (!unitId) {
            this.addLog('未指定单元，无法将代理同步至服务器', 'warning')
            return false
        }

        try {
            const response = await fetch(this.getApiUrl('/api/unit/proxy'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    unit_id: unitId,
                    proxies: proxyIps,
                }),
            })

            const result = await response.json()
            if (!response.ok || !result.success) {
                const message = result.error || result.message || '未知错误'
                this.addLog(`同步代理到服务器失败: ${message}`, 'error')
                this.showErrorToast('同步失败', message)
                return false
            }

            this.lastProxyUnitId = unitId
            // this.addLog(`已同步 ${proxyIps.length} 条代理到单元 ${unitId}`, 'success')
            return true
        } catch (error) {
            this.addLog('同步代理失败: ' + error.message, 'error')
            this.showErrorToast('同步失败', error.message)
            return false
        }
    }

    getActiveProxyUnitId() {
        if (this.pendingProxyContext && this.pendingProxyContext.groupType) {
            const { groupType } = this.pendingProxyContext
            let groupNumber = this.pendingProxyContext.groupNumber
            if (groupNumber === null || groupNumber === undefined) {
                groupNumber = this.parseGroupNumber(this.pendingProxyContext.groupId)
            }
            if (groupNumber !== null && groupNumber !== undefined) {
                return `${groupType}-${groupNumber}`
            }
        }

        if (this.lastProxyUnitId) {
            return this.lastProxyUnitId
        }

        return null
    }

    parseProxyEntries(proxyText) {
        if (!proxyText) {
            return []
        }

        const lines = proxyText.split('\n')
        const proxies = []

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i].trim()
            if (!rawLine) {
                continue
            }

            const parsed = this.normalizeProxyLine(rawLine, i + 1)
            if (parsed) {
                proxies.push(parsed)
            }
        }

        return proxies
    }

    normalizeProxyLine(line, lineNumber) {
        const cleanLine = line.trim()
        if (!cleanLine) {
            return null
        }

        if (this.isValidIPv4(cleanLine) || this.isValidIPv6(cleanLine)) {
            return {
                raw: cleanLine,
                ip: cleanLine,
            }
        }

        this.addLog(`代理第${lineNumber}行IP格式不正确: ${line}`, 'warning')
        return null
    }

    isValidIPv4(ip) {
        const parts = ip.split('.')
        if (parts.length !== 4) return false
        return parts.every((segment) => {
            if (!/^[0-9]+$/.test(segment)) return false
            if (segment.length > 1 && segment.startsWith('0')) return false
            const value = Number(segment)
            return Number.isInteger(value) && value >= 0 && value <= 255
        })
    }

    isValidIPv6(ip) {
        // 简单IPv6校验（八组或压缩形式）
        if (!ip.includes(':')) return false
        const doubleColonCount = (ip.match(/::/g) || []).length
        if (doubleColonCount > 1) return false

        const parts = ip.split(':')
        if (doubleColonCount === 0 && parts.length !== 8) return false
        if (parts.some((segment) => segment.length > 4)) return false
        return parts.every((segment) => segment === '' || /^[0-9a-fA-F]{0,4}$/.test(segment))
    }

    resetProxyModalState() {
        this.proxyEntries = []
        if (this.elements.proxyContent) {
            this.elements.proxyContent.value = ''
        }
        this.renderProxyList()
    }

    async loadProxiesForUnit(unitId, options = {}) {
        if (!unitId) {
            return
        }

        const { silent = false } = options
        // if (!silent) {
        //     this.addLog(`正在加载单元 ${unitId} 的代理`, 'info')
        // }

        try {
            const url = this.getApiUrl(`/api/unit/proxy?unit_id=${encodeURIComponent(unitId)}`)
            const response = await fetch(url, { method: 'GET' })
            const result = await response.json()

            if (!response.ok || !result.success) {
                const message = result.error || result.message || '获取代理失败'
                this.addLog(`拉取代理失败: ${message}`, 'error')
                if (!silent) {
                    this.showErrorToast('获取代理失败', message)
                }
                return
            }

            const proxies = Array.isArray(result.data?.proxies) ? result.data.proxies : []
            this.applyProxyDataFromServer(unitId, proxies)
            // if (!silent) {
            //     this.addLog(`已加载单元 ${unitId} 的代理 ${proxies.length} 条`, 'success')
            // }
        } catch (error) {
            this.addLog(`获取代理异常: ${error.message}`, 'error')
            if (!silent) {
                this.showErrorToast('获取代理失败', error.message)
            }
        }
    }

    applyProxyDataFromServer(unitId, proxies) {
        if (!Array.isArray(proxies)) {
            proxies = []
        }

        this.lastProxyUnitId = unitId
        this.proxyEntries = proxies
            .map((proxy) => {
                const ip = proxy.ip || proxy.IP || ''
                if (!ip) {
                    return null
                }
                return {
                    raw: ip,
                    ip,
                    status: this.normalizeProxyStatus(proxy.status),
                }
            })
            .filter((entry) => entry !== null)

        if (this.elements.proxyContent) {
            this.elements.proxyContent.value = this.proxyEntries.map((entry) => entry.ip).join('\n')
        }

        this.renderProxyList()
    }

    normalizeProxyStatus(status) {
        if (typeof status === 'string') {
            const lower = status.toLowerCase()
            if (lower === 'available' || lower === 'success') {
                return 'available'
            }
            if (lower === 'unavailable' || lower === 'failed') {
                return 'unavailable'
            }
            return 'unknown'
        }
        if (status === 1) {
            return 'available'
        }
        if (status === 0) {
            return 'unavailable'
        }
        return 'unknown'
    }

    renderProxyList() {
        if (!this.elements.proxyListContainer || !this.elements.proxyListSummary) {
            return
        }

        if (this.proxyEntries.length === 0) {
            this.elements.proxyListContainer.innerHTML = '<div class="proxy-list-empty">暂无代理记录</div>'
            this.elements.proxyListSummary.textContent = '尚未录入代理'
            return
        }

        const counts = {
            available: 0,
            unavailable: 0,
            pending: 0,
            unknown: 0,
        }

        const rows = this.proxyEntries.map((entry) => {
            const statusKey = entry.status || 'unknown'
            if (counts[statusKey] !== undefined) {
                counts[statusKey] += 1
            } else {
                counts.unknown += 1
            }
            const badge = this.getProxyStatusBadge(statusKey)
            return `
        <div class="proxy-list-item">
          <span class="proxy-list-ip">${entry.ip}</span>
          <span class="proxy-list-status">
            <span class="proxy-status-badge ${badge.className}">${badge.text}</span>
          </span>
        </div>`
        })

        this.elements.proxyListContainer.innerHTML = rows.join('')
        const summaryParts = []
        if (counts.available) summaryParts.push(`可用 ${counts.available}`)
        if (counts.unavailable) summaryParts.push(`不可用 ${counts.unavailable}`)
        if (counts.pending) summaryParts.push(`待同步 ${counts.pending}`)
        if (counts.unknown) summaryParts.push(`未知 ${counts.unknown}`)
        this.elements.proxyListSummary.textContent = summaryParts.length > 0 ? summaryParts.join(' · ') : '共0条'
    }

    getProxyStatusBadge(status) {
        const mapping = {
            available: { className: 'proxy-status-success', text: '可用' },
            unavailable: { className: 'proxy-status-error', text: '不可用' },
            pending: { className: 'proxy-status-pending', text: '待同步' },
            unknown: { className: 'proxy-status-unknown', text: '未知' },
        }
        return mapping[status] || mapping.unknown
    }

    // === 文件上传相关方法 ===

    // 打开上传文件弹窗
    openUploadFileModal() {
        this.addLog('打开文件上传界面', 'info')

        // 重置文件选择和进度
        this.selectedFiles = []
        this.uploadProgress = 0

        // 重置UI状态
        this.updateFileList()
        this.resetUploadProgress()

        // 更新上传按钮状态
        this.updateUploadFileModalButtons()

        // 显示弹窗
        if (this.elements.uploadFileModal) {
            this.elements.uploadFileModal.style.display = 'flex'
        }
    }

    // 关闭上传文件弹窗
    closeUploadFileModal() {
        if (this.elements.uploadFileModal) {
            this.elements.uploadFileModal.style.display = 'none'
        }

        // 清理文件选择
        this.selectedFiles = []
        if (this.elements.fileInput) {
            this.elements.fileInput.value = ''
        }
    }

    // 处理文件选择
    handleFileSelect(files) {
        if (!files || files.length === 0) return

        // 将FileList转换为数组并添加到selectedFiles
        const newFiles = Array.from(files).map((file) => ({
            file: file,
            id: Date.now() + Math.random(), // 生成唯一ID
            name: file.name,
            size: file.size,
            type: file.type,
            status: 'selected', // selected, uploading, completed, error
        }))

        // 添加新文件到选中列表
        this.selectedFiles.push(...newFiles)

        this.addLog(`选择了 ${newFiles.length} 个文件`, 'info')
        this.updateFileList()
    }

    // 更新文件列表显示
    updateFileList() {
        if (!this.elements.fileList || !this.elements.fileCount) return

        const fileCount = this.selectedFiles.length
        this.elements.fileCount.textContent = fileCount

        if (fileCount === 0) {
            this.elements.fileList.innerHTML = '<div class="no-files">尚未选择任何文件</div>'
            // 更新按钮状态
            this.updateUploadFileModalButtons()
            return
        }

        // 生成文件列表HTML
        const filesHtml = this.selectedFiles
            .map(
                (fileInfo) => `
      <div class="file-item" data-file-id="${fileInfo.id}">
        <div class="file-info">
          <div class="file-icon">${this.getFileIcon(fileInfo.type)}</div>
          <div class="file-details">
            <div class="file-name">${fileInfo.name}</div>
            <div class="file-size">${this.formatFileSize(fileInfo.size)}</div>
          </div>
        </div>
        <div class="file-actions">
          <button class="btn-remove-file" onclick="window.steamTradeUI.removeFile('${fileInfo.id}')">删除</button>
        </div>
      </div>
    `
            )
            .join('')

        this.elements.fileList.innerHTML = filesHtml

        // 更新按钮状态
        this.updateUploadFileModalButtons()
    }

    // 移除文件
    removeFile(fileId) {
        this.selectedFiles = this.selectedFiles.filter((file) => file.id !== fileId)
        this.addLog('已移除文件', 'info')
        this.updateFileList()
    }

    // 清空所有文件
    async clearSelectedFiles() {
        if (this.selectedFiles.length === 0) {
            this.addLog('没有需要清空的文件', 'info')
            return
        }

        const confirmed = await this.showConfirm('清空所有文件', `确定要清空所有 ${this.selectedFiles.length} 个文件吗？`, {
            confirmText: '清空',
            confirmClass: 'btn-warning',
        })

        if (confirmed) {
            this.selectedFiles = []
            if (this.elements.fileInput) {
                this.elements.fileInput.value = ''
            }
            this.updateFileList()
            this.addLog('已清空所有文件', 'success')
        }
    }

    // 开始文件上传
    async startFileUpload() {
        // 在点击事件处理中已经验证过了，这里只需要再次确认
        if (this.selectedFiles.length === 0 || !this.isConnected) {
            return
        }

        this.addLog(`开始上传 ${this.selectedFiles.length} 个文件...`, 'info')

        // 显示进度区域
        if (this.elements.uploadProgressSection) {
            this.elements.uploadProgressSection.style.display = 'block'
        }

        // 禁用相关按钮
        if (this.elements.startUploadBtn) this.elements.startUploadBtn.disabled = true
        if (this.elements.clearFilesBtn) this.elements.clearFilesBtn.disabled = true

        try {
            let uploadedCount = 0
            const totalFiles = this.selectedFiles.length

            for (let i = 0; i < this.selectedFiles.length; i++) {
                const fileInfo = this.selectedFiles[i]
                this.addLog(`正在上传: ${fileInfo.name}`, 'info')

                // 更新文件状态
                fileInfo.status = 'uploading'

                try {
                    await this.uploadSingleFile(fileInfo)
                    fileInfo.status = 'completed'
                    uploadedCount++
                    this.addLog(`✓ 上传成功: ${fileInfo.name}`, 'success')
                } catch (error) {
                    fileInfo.status = 'error'
                    this.addLog(`✗ 上传失败: ${fileInfo.name} - ${error.message}`, 'error')
                }

                // 更新总进度
                const progress = Math.round(((i + 1) / totalFiles) * 100)
                this.updateUploadProgress(progress)
            }

            this.addLog(`文件上传完成！成功: ${uploadedCount}/${totalFiles}`, 'success')

            if (uploadedCount === totalFiles) {
                // 显示成功Toast通知
                this.showSuccessToast('上传完成', `所有文件上传成功 (${totalFiles}个文件)`)

                // 全部成功，延迟关闭弹窗
                setTimeout(() => {
                    this.closeUploadFileModal()
                }, 2000)
            } else {
                // 部分成功
                this.showWarningToast('上传完成', `${uploadedCount}/${totalFiles} 个文件上传成功`)
            }
        } catch (error) {
            this.addLog('文件上传过程中发生错误: ' + error.message, 'error')
        } finally {
            // 重新启用按钮
            if (this.elements.startUploadBtn) this.elements.startUploadBtn.disabled = false
            if (this.elements.clearFilesBtn) this.elements.clearFilesBtn.disabled = false
        }
    }

    // 上传单个文件
    async uploadSingleFile(fileInfo) {
        const formData = new FormData()
        formData.append('file', fileInfo.file)
        formData.append('filename', fileInfo.name)

        const response = await fetch(this.getApiUrl('/api/upload'), {
            method: 'POST',
            body: formData,
        })

        if (!response.ok) {
            const error = await response.text()
            throw new Error(error || `HTTP ${response.status}`)
        }

        const result = await response.json()
        if (!result.success) {
            throw new Error(result.error || result.message || '上传失败')
        }

        return result
    }

    // 更新上传进度
    updateUploadProgress(progress) {
        this.uploadProgress = progress

        if (this.elements.progressFill) {
            this.elements.progressFill.style.width = `${progress}%`
        }

        if (this.elements.progressText) {
            this.elements.progressText.textContent = `${progress}%`
        }
    }

    // 重置上传进度
    resetUploadProgress() {
        this.updateUploadProgress(0)

        if (this.elements.uploadProgressSection) {
            this.elements.uploadProgressSection.style.display = 'none'
        }
    }

    // 获取文件图标
    getFileIcon(fileType) {
        if (fileType.startsWith('image/')) return '🖼️'
        if (fileType.startsWith('video/')) return '🎥'
        if (fileType.startsWith('audio/')) return '🎵'
        if (fileType.includes('pdf')) return '📄'
        if (fileType.includes('word')) return '📝'
        if (fileType.includes('excel') || fileType.includes('spreadsheet')) return '📊'
        if (fileType.includes('zip') || fileType.includes('rar')) return '🗜️'
        if (fileType.includes('text')) return '📄'
        return '📁'
    }

    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes'

        const k = 1024
        const sizes = ['Bytes', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))

        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    // 格式化货币数值（默认单位为分）
    formatCurrency(amount, { fromCents = true, prefix = '¥' } = {}) {
        if (amount === undefined || amount === null || amount === '') {
            return `${prefix}0.00`
        }

        const numeric = Number(amount)
        if (Number.isNaN(numeric)) {
            return `${prefix}0.00`
        }

        let treatAsCents = fromCents

        if (fromCents) {
            const originalIsDecimalString = typeof amount === 'string' && amount.includes('.')
            if (originalIsDecimalString || !Number.isInteger(numeric)) {
                treatAsCents = false
            }
        }

        const value = treatAsCents ? numeric / 100 : numeric
        return `${prefix}${value.toFixed(2)}`
    }

    // === 按钮状态控制方法 ===

    // 更新上传账号弹窗中的按钮状态
    updateUploadAccountModalButtons() {
        const saveBtn = document.getElementById('saveUploadAccountBtn')
        if (saveBtn) {
            // 不禁用按钮，只改变样式提示用户
            if (!this.isConnected) {
                saveBtn.title = '需要连接后端才能保存账号配置'
                saveBtn.style.opacity = '0.7'
                saveBtn.style.cursor = 'not-allowed'
            } else {
                saveBtn.title = ''
                saveBtn.style.opacity = '1'
                saveBtn.style.cursor = 'pointer'
            }
        }
    }

    // 更新上传文件弹窗中的按钮状态
    updateUploadFileModalButtons() {
        if (this.elements.startUploadBtn) {
            const hasFiles = this.selectedFiles.length > 0

            // 不禁用按钮，只改变视觉样式
            if (!this.isConnected) {
                this.elements.startUploadBtn.title = '点击查看详情：需要连接后端才能上传文件'
                this.elements.startUploadBtn.style.opacity = '0.6'
                this.elements.startUploadBtn.style.cursor = 'pointer'
            } else if (!hasFiles) {
                this.elements.startUploadBtn.title = '点击查看详情：请先选择要上传的文件'
                this.elements.startUploadBtn.style.opacity = '0.6'
                this.elements.startUploadBtn.style.cursor = 'pointer'
            } else {
                this.elements.startUploadBtn.title = ''
                this.elements.startUploadBtn.style.opacity = '1'
                this.elements.startUploadBtn.style.cursor = 'pointer'
            }
        }
    }

    // 更新系统配置弹窗中的按钮状态
    updateConfigModalButtons() {
        const saveBtn = document.getElementById('saveConfigBtn')
        if (saveBtn) {
            let canSave = false
            let tooltipText = ''

            // 检查连接状态
            if (!this.isConnected) {
                tooltipText = '需要连接后端才能保存系统配置'
                saveBtn.style.opacity = '0.5'
                saveBtn.style.cursor = 'not-allowed'
            } else {
                // 已连接后端，可以保存配置（不限制系统状态）
                canSave = true
                tooltipText = '保存系统配置'
                saveBtn.style.opacity = '1'
                saveBtn.style.cursor = 'pointer'
            }

            // 设置按钮的禁用状态和提示文本
            saveBtn.disabled = !canSave
            saveBtn.title = tooltipText

            // 更新按钮文本以反映状态
            if (canSave) {
                saveBtn.textContent = '保存配置'
            } else {
                saveBtn.textContent = '保存配置 (不可用)'
            }
        }
    }

    // 连接状态变化时更新所有相关按钮状态
    updateAllModalButtons() {
        this.updateUploadAccountModalButtons()
        this.updateUploadFileModalButtons()
        this.updateConfigModalButtons()
    }

    // === Toast通知系统 ===

    // 显示Toast通知
    showToast(title, message, type = 'info', duration = 2500) {
        const container = document.getElementById('toastContainer')
        if (!container) return

        // 创建Toast元素
        const toast = document.createElement('div')
        toast.className = `toast ${type}`

        // 获取图标
        const icon = this.getToastIcon(type)

        // 创建Toast内容
        toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close">&times;</button>
      <div class="toast-progress" style="width: 100%"></div>
    `

        // 添加到容器
        container.appendChild(toast)

        // 获取进度条元素
        const progressBar = toast.querySelector('.toast-progress')
        const closeBtn = toast.querySelector('.toast-close')

        // 关闭按钮事件
        closeBtn.addEventListener('click', () => {
            this.hideToast(toast)
        })

        // 显示动画
        requestAnimationFrame(() => {
            toast.classList.add('show')
        })

        // 进度条动画
        if (duration > 0) {
            progressBar.style.transition = `width ${duration}ms linear`
            requestAnimationFrame(() => {
                progressBar.style.width = '0%'
            })

            // 自动关闭
            setTimeout(() => {
                this.hideToast(toast)
            }, duration)
        }

        return toast
    }

    // 隐藏Toast
    hideToast(toast) {
        toast.classList.remove('show')
        toast.classList.add('hide')

        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast)
            }
        }, 300)
    }

    // 获取Toast图标
    getToastIcon(type) {
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ',
        }
        return icons[type] || icons.info
    }

    // 便捷方法
    showSuccessToast(title, message, duration = 2000) {
        return this.showToast(title, message, 'success', duration)
    }

    showErrorToast(title, message, duration = 3000) {
        return this.showToast(title, message, 'error', duration)
    }

    showWarningToast(title, message, duration = 2500) {
        return this.showToast(title, message, 'warning', duration)
    }

    showInfoToast(title, message, duration = 2500) {
        return this.showToast(title, message, 'info', duration)
    }

    // === 确认对话框相关方法 ===

    /**
     * 显示确认对话框
     * @param {string} title - 对话框标题
     * @param {string} message - 对话框消息（支持换行符\n）
     * @param {object} options - 配置选项
     * @param {string} options.confirmText - 确认按钮文本（默认：确认）
     * @param {string} options.cancelText - 取消按钮文本（默认：取消）
     * @param {string} options.confirmClass - 确认按钮样式类（默认：btn-danger）
     * @param {boolean} options.allowHtml - 是否允许HTML内容（默认：false）
     * @returns {Promise<boolean>} - 用户点击确认返回true，取消返回false
     */
    showConfirm(title, message, options = {}) {
        return new Promise((resolve) => {
            const {
                confirmText = '确认',
                cancelText = '取消',
                confirmClass = 'btn-danger', // btn-primary, btn-danger, btn-warning
                type = 'danger', // danger, warning, info
                allowHtml = false,
            } = options

            // 设置标题和消息
            this.elements.confirmModalTitle.textContent = title
            // 根据配置渲染消息
            const formattedMessage = typeof message === 'string' ? message : ''
            if (allowHtml) {
                this.elements.confirmModalMessage.innerHTML = formattedMessage
            } else {
                this.elements.confirmModalMessage.innerHTML = formattedMessage.replace(/\n/g, '<br>')
            }

            // 设置按钮文本
            this.elements.confirmModalConfirmBtn.textContent = confirmText
            this.elements.confirmModalCancelBtn.textContent = cancelText

            // 根据类型设置图标和样式
            const modalContent = this.elements.confirmModal.querySelector('.confirm-modal-content')
            const iconElement = this.elements.confirmModal.querySelector('#confirmModalIcon')

            // 移除所有类型类
            modalContent.classList.remove('danger', 'warning', 'info')

            // 设置类型和图标
            let icon = '⚠️'
            if (type === 'danger' || confirmClass === 'btn-danger') {
                modalContent.classList.add('danger')
                icon = '🗑️'
            } else if (type === 'warning' || confirmClass === 'btn-warning') {
                modalContent.classList.add('warning')
                icon = '⚠️'
            } else if (type === 'info' || confirmClass === 'btn-primary') {
                modalContent.classList.add('info')
                icon = 'ℹ️'
            }

            if (iconElement) {
                iconElement.textContent = icon
            }

            // 重置按钮样式为确认框专用样式
            this.elements.confirmModalConfirmBtn.className = 'btn btn-confirm-primary'

            // 显示对话框
            this.elements.confirmModal.style.display = 'flex'

            // 点击确认
            const handleConfirm = () => {
                this.closeConfirmModal()
                cleanup()
                resolve(true)
            }

            // 点击取消或关闭
            const handleCancel = () => {
                this.closeConfirmModal()
                cleanup()
                resolve(false)
            }

            // 点击遮罩层关闭
            const handleBackdropClick = (e) => {
                if (e.target === this.elements.confirmModal) {
                    handleCancel()
                }
            }

            // ESC键关闭
            const handleEscape = (e) => {
                if (e.key === 'Escape') {
                    handleCancel()
                }
            }

            // 绑定事件
            this.elements.confirmModalConfirmBtn.addEventListener('click', handleConfirm)
            this.elements.confirmModalCancelBtn.addEventListener('click', handleCancel)
            this.elements.confirmModal.addEventListener('click', handleBackdropClick)
            document.addEventListener('keydown', handleEscape)

            // 清理事件监听器
            const cleanup = () => {
                this.elements.confirmModalConfirmBtn.removeEventListener('click', handleConfirm)
                this.elements.confirmModalCancelBtn.removeEventListener('click', handleCancel)
                this.elements.confirmModal.removeEventListener('click', handleBackdropClick)
                document.removeEventListener('keydown', handleEscape)
            }
        })
    }

    /**
     * 关闭确认对话框
     */
    closeConfirmModal() {
        if (this.elements.confirmModal) {
            this.elements.confirmModal.style.display = 'none'
        }
    }

    // === 右键菜单相关方法 ===

    // 绑定右键菜单事件
    bindContextMenuEvents() {
        // 为A组和B组的表格容器绑定右键事件
        const aTableContainer = document.querySelector('[data-group-type="A"]')
        const bTableContainer = document.querySelector('[data-group-type="B"]')

        if (aTableContainer) {
            aTableContainer.addEventListener('contextmenu', (e) => this.handleTableContextMenu(e, 'A'))
        } else {
            console.error('A组表格容器未找到')
        }

        if (bTableContainer) {
            bTableContainer.addEventListener('contextmenu', (e) => this.handleTableContextMenu(e, 'B'))
        } else {
            console.error('B组表格容器未找到')
        }

        // 右键菜单项点击事件
        if (this.elements.addGroupItem) {
            this.elements.addGroupItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleAddGroup()
            })
        } else {
            console.error('addGroupItem元素未找到')
        }

        if (this.elements.addAccountItem) {
            this.elements.addAccountItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleAddAccount()
            })
        } else {
            console.error('addAccountItem元素未找到')
        }

        if (this.elements.deleteGroupItem) {
            this.elements.deleteGroupItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleDeleteGroup()
            })
        } else {
            console.error('deleteGroupItem元素未找到')
        }

        if (this.elements.uploadProxyItem) {
            this.elements.uploadProxyItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleUploadProxy()
            })
        } else {
            console.error('uploadProxyItem元素未找到')
        }

        // 三个新的切换菜单项
        if (this.elements.toggleAutoListingItem) {
            this.elements.toggleAutoListingItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleToggleAutoListing()
            })
        }

        if (this.elements.toggleAutoPurchaseItem) {
            this.elements.toggleAutoPurchaseItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleToggleAutoPurchase()
            })
        }

        if (this.elements.toggleAutoOrderItem) {
            this.elements.toggleAutoOrderItem.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                this.handleToggleAutoOrder()
            })
        }

        // 点击其他地方隐藏右键菜单
        document.addEventListener('click', () => this.hideContextMenu())
        document.addEventListener('contextmenu', (e) => {
            // 如果右键点击的不是表格容器或组行，隐藏菜单
            if (!e.target.closest('.table-container') && !e.target.closest('.group-row')) {
                this.hideContextMenu()
            }
        })
    }

    // 检查当前系统状态是否允许展示右键菜单（仅暂停或停止）
    canShowContextMenu() {
        const statusCode = this.currentSystemStatus?.status_code
        if (typeof statusCode === 'number') {
            return statusCode === 0 || statusCode === 4
        }
        // 回退逻辑：如果没有明确状态码，仅在系统未运行时允许
        return !this.systemRunning
    }

    // 处理表格容器的右键菜单
    handleTableContextMenu(e, groupType) {
        e.preventDefault()

        // 检查是否点击在组行上
        const groupRow = e.target.closest('.group-row')

        if (groupRow) {
            // 点击在组行上，显示组相关菜单
            const groupId = groupRow.getAttribute('data-group')
            this.showContextMenu(e, groupType, groupId, 'group')
        } else {
            // 点击在空白区域，显示新增组菜单
            // 只在非运行状态下显示新增组菜单
            if (!this.canShowContextMenu()) {
                this.hideContextMenu()
                this.addLog('系统运行中无法新增组，请先暂停或停止系统', 'warning')
                return
            }
            this.showContextMenu(e, groupType, null, 'empty')
        }
    }

    // 显示右键菜单
    showContextMenu(e, groupType, groupId, contextType) {
        this.currentContextGroupType = groupType
        this.currentContextGroup = groupId

        // 检查右键菜单元素是否存在
        if (!this.elements.contextMenu) {
            console.error('右键菜单元素未找到')
            return
        }

        // 隐藏所有菜单项
        this.elements.addGroupItem.style.display = 'none'
        this.elements.addAccountItem.style.display = 'none'
        this.elements.toggleAutoListingItem.style.display = 'none'
        this.elements.toggleAutoPurchaseItem.style.display = 'none'
        this.elements.toggleAutoOrderItem.style.display = 'none'
        this.elements.uploadProxyItem.style.display = 'none'
        this.elements.deleteGroupItem.style.display = 'none'

        // 根据上下文类型显示相应菜单项
        if (contextType === 'empty') {
            // 空白区域：只显示新增组（仅在非运行状态下）
            if (this.canShowContextMenu()) {
                this.elements.addGroupItem.style.display = 'flex'
                this.elements.uploadProxyItem.style.display = 'flex'
            }
        } else if (contextType === 'group') {
            // 组行：根据系统状态显示不同菜单项
            const canEdit = this.canShowContextMenu() // 是否允许编辑（新增/删除）

            // 自动上架/购买/挂单：始终可用（包括运行状态下）
            const groupData = this.cachedGroupsData[groupType]?.[groupId]
            if (groupData) {
                // 根据当前状态设置菜单文本
                this.elements.toggleAutoListingText.textContent = groupData.auto_put ? '暂停自动上架' : '开启自动上架'
                this.elements.toggleAutoPurchaseText.textContent = groupData.auto_buy ? '暂停自动购买' : '开启自动购买'
                this.elements.toggleAutoOrderText.textContent = groupData.auto_order ? '暂停自动挂单' : '开启自动挂单'

                // 显示三个切换菜单项（运行状态下也可用）
                this.elements.toggleAutoListingItem.style.display = 'flex'
                this.elements.toggleAutoPurchaseItem.style.display = 'flex'
                this.elements.toggleAutoOrderItem.style.display = 'flex'
            }

            // 新增账号和删除组：只在非运行状态下可用
            if (canEdit) {
                this.elements.addAccountItem.style.display = 'flex'
                this.elements.deleteGroupItem.style.display = 'flex'
                this.elements.uploadProxyItem.style.display = 'flex'
            }
        }

        // 定位菜单
        const menu = this.elements.contextMenu
        const x = e.clientX
        const y = e.clientY

        // 确保菜单不会超出屏幕边界
        const menuWidth = 150
        const menuHeight = 100
        const screenWidth = window.innerWidth
        const screenHeight = window.innerHeight

        let finalX = x
        let finalY = y

        if (x + menuWidth > screenWidth) {
            finalX = x - menuWidth
        }
        if (y + menuHeight > screenHeight) {
            finalY = y - menuHeight
        }

        menu.style.left = finalX + 'px'
        menu.style.top = finalY + 'px'
        menu.style.display = 'block'
    }

    // 隐藏右键菜单
    hideContextMenu() {
        if (this.elements.contextMenu) {
            this.elements.contextMenu.style.display = 'none'
        }
        this.currentContextGroup = null
        this.currentContextGroupType = null
    }

    // 处理新增组
    handleAddGroup() {
        // 先保存当前上下文，再隐藏菜单
        const groupType = this.currentContextGroupType
        this.hideContextMenu()

        if (!groupType) {
            this.addLog('无法确定组类型', 'error')
            return
        }

        this.pendingNewGroup = { groupType }

        // this.addLog(`准备为${groupType}组创建新单元，打开配置弹窗`, 'info')

        // 打开新增组弹窗
        this.openAddGroupModal(groupType)
    }

    // 处理新增账号
    handleAddAccount() {
        // 先保存当前上下文，再隐藏菜单
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup
        this.hideContextMenu()

        if (!groupType || !groupId) {
            this.addLog('无法确定组信息', 'error')
            return
        }

        // this.addLog(`准备为${groupType}组${groupId}添加账号`, 'info')

        // 打开添加账号弹窗
        this.openAddAccountModal(groupType, groupId)
    }

    // 处理上传代理
    handleUploadProxy() {
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup

        this.hideContextMenu()

        if (!this.canShowContextMenu()) {
            this.addLog('系统运行中无法上传代理，请先暂停或停止系统', 'warning')
            return
        }

        const groupNumber = this.parseGroupNumber(groupId)
        if (groupType && groupNumber !== null) {
            this.pendingProxyContext = { groupType, groupId, groupNumber }
            this.lastProxyUnitId = `${groupType}-${groupNumber}`
        } else {
            this.pendingProxyContext = null
        }

        // if (groupType && groupId) {
        //     this.addLog(`准备为${groupType}组${groupId + 1}上传代理`, 'info')
        // } else {
        //     this.addLog('准备上传代理配置', 'info')
        // }

        this.openUploadProxyModal()
    }

    // 处理删除组
    async handleDeleteGroup() {
        // 先保存当前上下文，再隐藏菜单
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup
        this.hideContextMenu()

        if (!groupType || !groupId) {
            this.addLog('无法确定组信息', 'error')
            return
        }

        const confirmed = await this.showConfirm('确认删除组', `确定要删除${groupType}组${groupId}吗？\n\n这将删除该组下的所有账号！`, {
            confirmText: '删除',
            cancelText: '取消',
            confirmClass: 'btn-danger',
        })

        if (!confirmed) {
            this.addLog('用户取消删除操作', 'info')
            return
        }

        this.addLog(`删除${groupType}组${groupId}`, 'info')

        // 删除组
        await this.deleteGroup(groupType, groupId)
    }

    // 处理切换自动上架
    async handleToggleAutoListing() {
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup
        this.hideContextMenu()

        if (!groupType || !groupId) {
            this.addLog('无法确定组信息', 'error')
            return
        }

        // 获取当前状态
        const groupData = this.cachedGroupsData[groupType]?.[groupId]
        if (!groupData) {
            this.addLog('无法获取组状态', 'error')
            return
        }

        const newState = !groupData.auto_put
        const actionText = newState ? '开启' : '暂停'

        this.addLog(`正在${actionText}${groupType}组${groupId}的自动上架...`, 'info')

        // 调用后端API切换状态
        // 注意：此API端点需要后端实现：PUT /api/unit/toggle
        // 请求格式: { "unit_id": "A-0", "field": "auto_put", "value": true/false }
        try {
            const response = await fetch(this.getApiUrl('/api/unit/toggle'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    unit_id: groupId,
                    field: 'auto_put',
                    value: newState,
                }),
            })

            const result = await response.json()
            if (response.ok && result.success) {
                this.addLog(`✓ 已${actionText}${groupType}组${groupId}的自动上架`, 'success')
                this.showSuccessToast('操作成功', `已${actionText}自动上架`)

                // 立即请求后端状态以确保数据一致性
                this.requestSystemStatus()
            } else {
                this.addLog(`${actionText}自动上架失败: ${result.message || result.error}`, 'error')
                this.showErrorToast('操作失败', result.message || result.error || '未知错误')
            }
        } catch (error) {
            this.addLog(`${actionText}自动上架请求失败: ${error.message}`, 'error')
            this.showErrorToast('请求失败', error.message)
        }
    }

    // 处理切换自动购买
    async handleToggleAutoPurchase() {
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup
        this.hideContextMenu()

        if (!groupType || !groupId) {
            this.addLog('无法确定组信息', 'error')
            return
        }

        // 获取当前状态
        const groupData = this.cachedGroupsData[groupType]?.[groupId]
        if (!groupData) {
            this.addLog('无法获取组状态', 'error')
            return
        }

        const newState = !groupData.auto_buy
        const actionText = newState ? '开启' : '暂停'

        this.addLog(`正在${actionText}${groupType}组${groupId}的自动购买...`, 'info')

        // 调用后端API切换状态
        // 注意：此API端点需要后端实现：PUT /api/unit/toggle
        // 请求格式: { "unit_id": "A-0", "field": "auto_buy", "value": true/false }
        try {
            const response = await fetch(this.getApiUrl('/api/unit/toggle'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    unit_id: groupId,
                    field: 'auto_buy',
                    value: newState,
                }),
            })

            const result = await response.json()
            if (response.ok && result.success) {
                this.addLog(`✓ 已${actionText}${groupType}组${groupId}的自动购买`, 'success')
                this.showSuccessToast('操作成功', `已${actionText}自动购买`)

                // 立即请求后端状态以确保数据一致性
                this.requestSystemStatus()
            } else {
                this.addLog(`${actionText}自动购买失败: ${result.message || result.error}`, 'error')
                this.showErrorToast('操作失败', result.message || result.error || '未知错误')
            }
        } catch (error) {
            this.addLog(`${actionText}自动购买请求失败: ${error.message}`, 'error')
            this.showErrorToast('请求失败', error.message)
        }
    }

    // 处理切换自动挂单
    async handleToggleAutoOrder() {
        const groupType = this.currentContextGroupType
        const groupId = this.currentContextGroup
        this.hideContextMenu()

        if (!groupType || !groupId) {
            this.addLog('无法确定组信息', 'error')
            return
        }

        // 获取当前状态
        const groupData = this.cachedGroupsData[groupType]?.[groupId]
        if (!groupData) {
            this.addLog('无法获取组状态', 'error')
            return
        }

        const newState = !groupData.auto_order
        const actionText = newState ? '开启' : '暂停'

        this.addLog(`正在${actionText}${groupType}组${groupId}的自动挂单...`, 'info')

        // 调用后端API切换状态
        // 注意：此API端点需要后端实现：PUT /api/unit/toggle
        // 请求格式: { "unit_id": "A-0", "field": "auto_order", "value": true/false }
        try {
            const response = await fetch(this.getApiUrl('/api/unit/toggle'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    unit_id: groupId,
                    field: 'auto_order',
                    value: newState,
                }),
            })

            const result = await response.json()
            if (response.ok && result.success) {
                this.addLog(`✓ 已${actionText}${groupType}组${groupId}的自动挂单`, 'success')
                this.showSuccessToast('操作成功', `已${actionText}自动挂单`)

                // 立即请求后端状态以确保数据一致性
                this.requestSystemStatus()
            } else {
                this.addLog(`${actionText}自动挂单失败: ${result.message || result.error}`, 'error')
                this.showErrorToast('操作失败', result.message || result.error || '未知错误')
            }
        } catch (error) {
            this.addLog(`${actionText}自动挂单请求失败: ${error.message}`, 'error')
            this.showErrorToast('请求失败', error.message)
        }
    }

    // 打开新增组弹窗
    openAddGroupModal(groupType, groupNumber = null) {
        if (!this.elements.addGroupModal) {
            this.addLog('新增组弹窗元素未找到', 'error')
            return
        }

        let title = `${groupType}组新单元`
        let info = `即将为${groupType}组创建新的单元`

        if (groupNumber !== null && groupNumber !== undefined) {
            const numeric = parseInt(groupNumber, 10)
            if (!Number.isNaN(numeric)) {
                const displayNumber = numeric + 1
                title = `${groupType}组第${displayNumber}组`
                info = `${groupType}组第${displayNumber}组`
            }
        }

        // 更新标题和提示信息
        if (this.elements.addGroupModalTitle) {
            this.elements.addGroupModalTitle.textContent = `新增${title}`
        }
        if (this.elements.addGroupModalInfo) {
            this.elements.addGroupModalInfo.textContent = info
        }

        // 预设勾选状态（默认关闭）
        const existingConfig = this.getGroupConfig(groupType, groupNumber)
        this.setAddGroupToggle(this.elements.groupAutoListing, existingConfig.auto_put)
        this.setAddGroupToggle(this.elements.groupAutoPurchase, existingConfig.auto_buy)
        this.setAddGroupToggle(this.elements.groupAutoOrder, existingConfig.auto_order)

        // 显示弹窗
        this.elements.addGroupModal.style.display = 'flex'
    }

    // 关闭新增组弹窗
    closeAddGroupModal() {
        if (this.elements.addGroupModal) {
            this.elements.addGroupModal.style.display = 'none'
        }
        this.resetAddGroupModal()
        this.pendingNewGroup = null
    }

    // 重置新增组弹窗状态
    resetAddGroupModal() {
        // 重置为默认值：自动上架和自动购买开启，自动挂单关闭
        this.setAddGroupToggle(this.elements.groupAutoListing, true)
        this.setAddGroupToggle(this.elements.groupAutoPurchase, true)
        this.setAddGroupToggle(this.elements.groupAutoOrder, false)
    }

    // 设置新增组弹窗开关状态
    setAddGroupToggle(toggleElement, value) {
        if (toggleElement) {
            toggleElement.checked = Boolean(value)
        }
    }

    // 确认新增组配置
    async confirmAddGroup() {
        if (!this.pendingNewGroup) {
            this.addLog('未找到待创建的组信息，请重新尝试', 'error')
            return
        }

        const { groupType } = this.pendingNewGroup
        const groupConfig = this.normalizeGroupConfig({
            auto_put: this.elements.groupAutoListing ? this.elements.groupAutoListing.checked : false,
            auto_buy: this.elements.groupAutoPurchase ? this.elements.groupAutoPurchase.checked : false,
            auto_order: this.elements.groupAutoOrder ? this.elements.groupAutoOrder.checked : false,
        })

        // 使用新API创建空Unit
        const assignedNumber = await this.createEmptyUnit(groupType, groupConfig)

        if (assignedNumber !== null) {
            this.showSuccessToast('创建成功', `已创建${groupType}组第${assignedNumber + 1}组`)

            // 从服务器重新加载完整的账号数据，确保前后端一致
            await this.loadAccountList()

            this.closeAddGroupModal()
            this.requestSystemStatus()
        } else {
            this.showErrorToast('创建失败', '创建Unit失败，请查看日志')
        }
    }

    // 归一化组配置
    normalizeGroupConfig(config = {}) {
        return {
            auto_put: Boolean(config.auto_put),
            auto_buy: Boolean(config.auto_buy),
            auto_order: Boolean(config.auto_order),
        }
    }

    // 获取组配置，如果不存在则返回默认值
    getGroupConfig(groupType, groupNumber) {
        const groupConfigs = this.groupConfigs[groupType] || {}
        if (groupConfigs[groupNumber]) {
            return groupConfigs[groupNumber]
        }
        // 默认配置：自动上架和自动购买开启，自动挂单关闭
        return {
            auto_put: true,
            auto_buy: true,
            auto_order: false,
        }
    }

    // 渲染自动配置状态徽标
    renderAutoStatusBadge(isEnabled) {
        const enabled = Boolean(isEnabled)
        const text = enabled ? '启用' : '暂停'
        const statusClass = enabled ? 'running' : 'paused'
        return `<span class="status-badge ${statusClass}">${text}</span>`
    }

    // 从字符串ID中解析组号
    parseGroupNumber(groupId) {
        if (groupId === null || groupId === undefined) return null
        if (typeof groupId === 'number') return groupId
        if (typeof groupId === 'string') {
            const parts = groupId.split('-')
            const numberPart = parts.length > 1 ? parts[1] : parts[0]
            const parsed = parseInt(numberPart, 10)
            return isNaN(parsed) ? null : parsed
        }
        return null
    }

    // 创建新组
    createNewGroup(groupType, groupNumber, config = {}) {
        if (!this.tempAccounts[groupType]) {
            this.tempAccounts[groupType] = {}
        }

        if (!this.groupConfigs[groupType]) {
            this.groupConfigs[groupType] = {}
        }

        const groupConfig = this.normalizeGroupConfig(config)
        this.groupConfigs[groupType][groupNumber] = groupConfig

        // 创建新组
        this.tempAccounts[groupType][groupNumber] = []

        this.addLog(`✓ 已创建${groupType}组第${groupNumber + 1}组 (已同步服务器)`, 'success')

        // 直接在界面上添加新组行
        this.addGroupRowToTable(groupType, groupNumber, groupConfig)

        // 更新显示
        this.updateGroupRowInfo(groupType, groupNumber)

        // 显示成功提示
        this.showSuccessToast('创建成功', `已创建${groupType}组第${groupNumber + 1}组`)
    }

    // 删除组
    async deleteGroup(groupType, groupId) {
        const groupNumber = this.parseGroupNumber(groupId)

        if (groupNumber === null) {
            this.addLog(`无法解析组号: ${groupId}`, 'error')
            return
        }

        if (!this.tempAccounts[groupType]) {
            this.tempAccounts[groupType] = {}
        }

        const unitId = `${groupType}-${groupNumber}`

        if (!Array.isArray(this.tempAccounts[groupType][groupNumber])) {
            this.addLog(`本地未找到${groupType}组${groupId}的账号缓存，视为无账号`, 'warning')
            this.tempAccounts[groupType][groupNumber] = []
        }

        try {
            const response = await fetch(this.getApiUrl('/api/account/group'), {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    group_type: groupType,
                    group_number: groupNumber,
                }),
            })

            const result = await response.json()

            if (response.ok && result.success) {
                const accountCount = this.tempAccounts[groupType][groupNumber]?.length || 0

                this.addLog(`✓ 已删除${groupType}组${groupId} (包含${accountCount}个账号)`, 'success')
                this.showSuccessToast('删除成功', `已删除${groupType}组${groupId}`)

                // 从服务器重新加载完整的账号数据，确保前后端一致
                await this.loadAccountList()

                // 删除成功后刷新系统状态，确保统计信息同步
                this.requestSystemStatus()
            } else {
                const errorMessage = result.message || result.error || '未知错误'
                this.addLog(`删除${groupType}组${groupId}失败: ${errorMessage}`, 'error')
                this.showErrorToast('删除失败', errorMessage)
            }
        } catch (error) {
            this.addLog(`删除${groupType}组${groupId}请求失败: ${error.message}`, 'error')
            this.showErrorToast('删除失败', error.message)
        }
    }

    // 修改打开添加账号弹窗的方法，支持指定组
    openAddAccountModal(group, groupId = null) {
        console.log(`打开添加${group}组账号弹窗，组ID: ${groupId}`)

        // 检查必要元素是否存在
        if (!this.elements.addAccountModal) {
            console.error('addAccountModal元素未找到')
            return
        }

        // 设置目标组
        if (this.elements.accountGroup) {
            this.elements.accountGroup.value = group
            this.elements.accountGroup.disabled = true // 禁用选择，因为已经确定
        }
        if (this.elements.addAccountModalTitle) {
            // 从groupId中提取数字部分用于显示，显示时+1（0->1, 1->2...）
            const groupIndex = groupId && groupId.includes('-') ? groupId.split('-')[1] : groupId
            const displayNumber = parseInt(groupIndex) + 1
            this.elements.addAccountModalTitle.textContent = `添加${group}组第${displayNumber}组账号`
        }

        // 设置组号
        if (groupId && this.elements.accountGroupIndex) {
            // 从groupId中提取数字部分（如 "A-1" -> "1"），内部仍使用0-based索引
            const groupIndex = groupId.includes('-') ? groupId.split('-')[1] : groupId
            const displayNumber = parseInt(groupIndex) + 1
            // 清空并添加新选项，显示从1开始，但value仍为实际索引
            this.elements.accountGroupIndex.innerHTML = `<option value="${groupIndex}">第${displayNumber}组</option>`
            this.elements.accountGroupIndex.value = groupIndex
            this.elements.accountGroupIndex.disabled = true // 禁用选择，因为已经确定
        }

        // 清空账号信息表单
        if (this.elements.accountCredentials) {
            this.elements.accountCredentials.value = ''
            this.elements.accountCredentials.focus() // 聚焦到账号输入框
        }

        // 显示弹窗
        this.elements.addAccountModal.style.display = 'flex'
        console.log('添加账号弹窗已显示')
    }

    // 更新主表格显示（基于临时账号数据）
    updateMainTableDisplay() {
        // 更新A组表格
        this.updateMainTableFromTempAccounts('A')
        // 更新B组表格
        this.updateMainTableFromTempAccounts('B')
    }

    // 根据临时账号数据更新主表格
    updateMainTableFromTempAccounts(groupType) {
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const container = document.getElementById(tableId)
        const groupAccounts = this.tempAccounts[groupType] || {}

        if (!container) return

        // 计算总账号数
        let totalAccounts = 0
        for (const accounts of Object.values(groupAccounts)) {
            if (Array.isArray(accounts)) {
                totalAccounts += accounts.length
            }
        }

        if (totalAccounts === 0) {
            container.innerHTML = '<tr><td colspan="8" class="loading">暂无账号数据</td></tr>'
            return
        }

        let html = ''

        // 按组号排序并显示
        const sortedGroupNumbers = Object.keys(groupAccounts).sort((a, b) => parseInt(a) - parseInt(b))

        for (const groupNumber of sortedGroupNumbers) {
            const accounts = groupAccounts[groupNumber]
            if (!accounts || !Array.isArray(accounts) || accounts.length === 0) {
                continue
            }

            const unitId = `${groupType}-${groupNumber}`
            const onlineAccounts = accounts.filter((acc) => ['在线', '待提交', '已提交'].includes(acc.status)).length
            const accountCount = accounts.length
            // 创建用户友好的显示名称（groupNumber是0-based，显示时+1）
            const displayName = `第${parseInt(groupNumber) + 1}组`

            // 组汇总行
            html += `
        <tr class="group-row" data-group="${unitId}" data-group-type="${groupType}">
          <td class="expand-col">
            <button class="expand-btn expanded" onclick="window.steamTradeUI.toggleGroup('${unitId}')">▼</button>
          </td>
          <td class="group-summary">${displayName} (${onlineAccounts}/${accountCount}账号)</td>
          <td>0</td>
          <td>0</td>
          <td>暂停</td>
          <td>暂停</td>
          <td>暂停</td>
          <td><span class="status-badge paused">已停止</span></td>
        </tr>
      `

            // 账号详情行 - 嵌套表格
            html += `
        <tr class="account-table-row" data-parent="${unitId}">
          <td colspan="8">
            <div class="nested-table-container">
              <table class="account-details-table">
                <thead>
                  <tr>
                    <th>账号名</th>
                    <th>余额</th>
                    <th>待结算金额</th>
                    <th>库存数量</th>
                    <th>上架中</th>
                    <th>累计上架</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
      `

            accounts.forEach((account, index) => {
                const accountStatus = account.status || '离线'
                const balanceValue = this.formatCurrency(account.balance ?? 0, { fromCents: true })
                const waitBalanceValue = this.formatCurrency(account.wait_balance ?? account.pending_balance ?? 0, {
                    fromCents: true,
                })
                const inventory = account.inventory ?? account.inventory_count ?? 0
                const listings = account.stats?.listings ?? account.listings ?? 0
                const listed = account.stats?.puts ?? account.listed_count ?? 0
                const canDelete = this.canDeleteAccount()
                const deleteBtnDisabled = canDelete ? '' : 'disabled'
                const deleteBtnTitle = canDelete ? '删除账号' : '系统运行中，无法删除账号'

                html += `
                  <tr>
                    <td><span class="account-name">${account.username}</span></td>
                    <td>${balanceValue}</td>
                    <td>${waitBalanceValue}</td>
                    <td>${inventory}</td>
                    <td>${listings}</td>
                    <td>${listed}</td>
                    <td><span class="status-badge ${accountStatus.toLowerCase()}">${accountStatus}</span></td>
                    <td>
                      <button class="btn-delete-account" ${deleteBtnDisabled} onclick="window.steamTradeUI.deleteAccount('${groupType}', ${groupNumber}, ${index}, '${
                    account.username
                }')" title="${deleteBtnTitle}">
                        🗑️
                      </button>
                    </td>
                  </tr>
                `
            })

            html += `
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      `
        }

        container.innerHTML = html
    }

    // 直接在界面上添加新组行
    addGroupRowToTable(groupType, groupNumber, config = null) {
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const container = document.getElementById(tableId)

        if (!container) return

        const unitId = `${groupType}-${groupNumber}`
        // 创建用户友好的显示名称（groupNumber是0-based，显示时+1）
        const displayName = `第${parseInt(groupNumber) + 1}组`

        const groupConfig = config || this.getGroupConfig(groupType, groupNumber)
        const autoPutBadge = this.renderAutoStatusBadge(groupConfig.auto_put)
        const autoBuyBadge = this.renderAutoStatusBadge(groupConfig.auto_buy)
        const autoOrderBadge = this.renderAutoStatusBadge(groupConfig.auto_order)

        // 检查是否已经有数据，如果没有则清空loading状态
        const loadingRow = container.querySelector('.loading')
        if (loadingRow) {
            container.innerHTML = ''
        }

        // 创建新组行
        const groupRowHtml = `
      <tr class="group-row" data-group="${unitId}" data-group-type="${groupType}">
        <td class="expand-col">
          <button class="expand-btn expanded" onclick="window.steamTradeUI.toggleGroup('${unitId}')">▼</button>
        </td>
        <td class="group-summary">${displayName} (0/0账号)</td>
        <td>0</td>
        <td>0</td>
        <td>${autoPutBadge}</td>
        <td>${autoBuyBadge}</td>
        <td>${autoOrderBadge}</td>
        <td><span class="status-badge paused">已停止</span></td>
      </tr>
    `

        // 将新组行添加到表格中
        container.insertAdjacentHTML('beforeend', groupRowHtml)

        // 添加动画效果
        const newRow = container.querySelector(`tr[data-group="${unitId}"]`)
        if (newRow) {
            newRow.style.opacity = '0'
            newRow.style.transform = 'translateY(-10px)'

            // 使用requestAnimationFrame确保DOM更新后再执行动画
            requestAnimationFrame(() => {
                newRow.style.transition = 'all 0.3s ease'
                newRow.style.opacity = '1'
                newRow.style.transform = 'translateY(0)'
            })
        }

        this.addLog(`✓ 新组${unitId}已添加到界面`, 'info')
    }

    // 从界面删除组行
    removeGroupRowFromTable(groupType, groupId) {
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const container = document.getElementById(tableId)

        if (!container) return

        // 查找并删除组行和相关的账号行
        const groupRow = container.querySelector(`tr[data-group="${groupId}"]`)
        const accountRows = container.querySelectorAll(`tr[data-parent="${groupId}"]`)

        if (groupRow) {
            // 添加删除动画
            groupRow.style.transition = 'all 0.3s ease'
            groupRow.style.opacity = '0'
            groupRow.style.transform = 'translateX(-20px)'

            // 同时删除账号行
            accountRows.forEach((row) => {
                row.style.transition = 'all 0.3s ease'
                row.style.opacity = '0'
                row.style.transform = 'translateX(-20px)'
            })

            // 延迟删除DOM元素
            setTimeout(() => {
                groupRow.remove()
                accountRows.forEach((row) => row.remove())

                // 如果表格为空，显示loading状态
                if (container.children.length === 0) {
                    container.innerHTML = '<tr><td colspan="8" class="loading">暂无账号数据</td></tr>'
                }
            }, 300)
        }
    }

    // 更新组行信息（账号数量等）
    updateGroupRowInfo(groupType, groupNumber) {
        const unitId = `${groupType}-${groupNumber}`
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const container = document.getElementById(tableId)

        if (!container) return

        const groupRow = container.querySelector(`tr[data-group="${unitId}"]`)
        if (!groupRow) return

        // 获取账号信息
        const accounts = this.tempAccounts[groupType][groupNumber] || []
        const onlineAccounts = accounts.filter((acc) => ['在线', '待提交', '已提交'].includes(acc.status)).length
        const accountCount = accounts.length
        const groupConfig = this.getGroupConfig(groupType, groupNumber)

        // 更新组汇总信息
        const summaryCell = groupRow.querySelector('.group-summary')
        if (summaryCell) {
            const numericIndex = parseInt(groupNumber, 10)
            const displayName = isNaN(numericIndex) ? unitId : `第${numericIndex + 1}组`
            summaryCell.textContent = `${displayName} (${onlineAccounts}/${accountCount}账号)`
        }

        // 更新自动配置显示
        const autoPutCell = groupRow.children[4]
        const autoBuyCell = groupRow.children[5]
        const autoOrderCell = groupRow.children[6]

        if (autoPutCell) autoPutCell.innerHTML = this.renderAutoStatusBadge(groupConfig.auto_put)
        if (autoBuyCell) autoBuyCell.innerHTML = this.renderAutoStatusBadge(groupConfig.auto_buy)
        if (autoOrderCell) autoOrderCell.innerHTML = this.renderAutoStatusBadge(groupConfig.auto_order)

        // 如果有账号，添加账号行
        if (accountCount > 0) {
            this.updateAccountRowsInGroup(groupType, groupNumber, accounts)
        }
    }

    // 更新组内的账号行
    updateAccountRowsInGroup(groupType, groupNumber, accounts) {
        const unitId = `${groupType}-${groupNumber}`
        const tableId = groupType === 'A' ? 'aGroupTable' : 'bGroupTable'
        const container = document.getElementById(tableId)

        if (!container) return

        // 删除现有的账号表格行
        const existingAccountTableRow = container.querySelector(`tr.account-table-row[data-parent="${unitId}"]`)
        if (existingAccountTableRow) {
            existingAccountTableRow.remove()
        }

        // 创建嵌套表格HTML
        let accountTableHtml = `
        <tr class="account-table-row" data-parent="${unitId}">
          <td colspan="8">
            <div class="nested-table-container">
              <table class="account-details-table">
                <thead>
                  <tr>
                    <th>账号名</th>
                    <th>余额</th>
                    <th>待结算金额</th>
                    <th>库存数量</th>
                    <th>上架中</th>
                    <th>累计上架</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
      `

        accounts.forEach((account) => {
            const accountStatus = account.status || '离线'
            const balanceValue = this.formatCurrency(account.balance ?? 0, { fromCents: true })
            const waitBalanceValue = this.formatCurrency(account.wait_balance ?? account.pending_balance ?? 0, {
                fromCents: true,
            })
            const inventory = account.inventory ?? account.inventory_count ?? 0
            const listings = account.stats?.listings ?? account.listings ?? 0
            const listed = account.stats?.puts ?? account.listed_count ?? 0

            accountTableHtml += `
                  <tr>
                    <td><span class="account-name">${account.username}</span></td>
                    <td>${balanceValue}</td>
                    <td>${waitBalanceValue}</td>
                    <td>${inventory}</td>
                    <td>${listings}</td>
                    <td>${listed}</td>
                    <td><span class="status-badge ${accountStatus.toLowerCase()}">${accountStatus}</span></td>
                  </tr>
            `
        })

        accountTableHtml += `
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      `

        // 找到组行，在其后插入账号表格行
        const groupRow = container.querySelector(`tr[data-group="${unitId}"]`)
        if (groupRow) {
            groupRow.insertAdjacentHTML('afterend', accountTableHtml)
        }
    }

    // ========== 代理状态相关方法 ==========

    // 打开代理状态弹窗
    openProxyStatusModal() {
        if (this.elements.proxyStatusModal) {
            this.elements.proxyStatusModal.style.display = 'flex'
            this.loadProxyStatus()
        }
    }

    // 关闭代理状态弹窗
    closeProxyStatusModal() {
        if (this.elements.proxyStatusModal) {
            this.elements.proxyStatusModal.style.display = 'none'
        }
    }

    // 加载代理状态
    async loadProxyStatus() {
        try {
            const container = this.elements.proxyStatusContainer
            if (!container) return

            // 显示加载中
            container.innerHTML = '<div class="loading-indicator">正在加载代理状态...</div>'

            const response = await fetch(this.getApiUrl('/api/system/proxy-status'))
            const data = await response.json()

            if (!data.success) {
                throw new Error(data.message || '获取代理状态失败')
            }

            // 渲染代理状态
            this.renderProxyStatus(data.data)
        } catch (error) {
            console.error('加载代理状态失败:', error)
            if (this.elements.proxyStatusContainer) {
                this.elements.proxyStatusContainer.innerHTML = `
                    <div class="error-message">
                        <p>❌ 加载失败: ${error.message}</p>
                        <button class="btn btn-primary" onclick="window.steamTradeUI.loadProxyStatus()">重试</button>
                    </div>
                `
            }
        }
    }

    // 渲染代理状态
    renderProxyStatus(data) {
        const container = this.elements.proxyStatusContainer
        if (!container || !data || !data.units) return

        if (data.units.length === 0) {
            container.innerHTML = '<div class="empty-message">暂无代理数据</div>'
            return
        }

        let html = '<div class="proxy-status-list">'

        data.units.forEach((unit) => {
            const runningBadge = unit.is_running ? '<span class="badge badge-success">运行中</span>' : '<span class="badge badge-secondary">已停止</span>'

            html += `
                <div class="proxy-status-unit">
                    <div class="unit-header">
                        <h4>${unit.unit_id} ${runningBadge}</h4>
                    </div>
                    <div class="proxy-pools">
                        ${this.renderProxyPool('上架代理池', unit.put_proxies, 'put')}
                        ${this.renderProxyPool('购买代理池', unit.buy_proxies, 'buy')}
                    </div>
                </div>
            `
        })

        html += '</div>'
        container.innerHTML = html
    }

    // 渲染单个代理池
    renderProxyPool(title, poolData, type) {
        if (!poolData || !poolData.proxies || poolData.proxies.length === 0) {
            return `
                <div class="proxy-pool proxy-pool-${type}">
                    <div class="pool-header">
                        <h5>${title}</h5>
                        <span class="badge badge-secondary">无代理</span>
                    </div>
                    <div class="empty-proxy-list">暂无代理配置</div>
                </div>
            `
        }

        const availableCount = poolData.proxies.filter((p) => p.status === 1).length
        const currentProxy = poolData.proxies[poolData.current_index]
        const progressPercent = poolData.use_count * 10 // 10次使用，每次10%

        return `
            <div class="proxy-pool proxy-pool-${type}">
                <div class="pool-header">
                    <h5>${title}</h5>
                    <span class="badge badge-info">${availableCount}/${poolData.proxies.length} 可用</span>
                </div>
                <div class="current-proxy-info">
                    <div class="current-proxy">
                        <strong>当前代理:</strong>
                        <code>${currentProxy ? currentProxy.ip : '无'}</code>
                        <span class="use-count">(${poolData.use_count}/10)</span>
                    </div>
                    <div class="progress-bar-small">
                        <div class="use-progress-bar" style="width: ${progressPercent}%"></div>
                    </div>
                </div>
                <div class="proxy-list">
                    ${poolData.proxies.map((proxy, index) => this.renderProxyItem(proxy, index, poolData.current_index)).join('')}
                </div>
            </div>
        `
    }

    // 渲染单个代理项
    renderProxyItem(proxy, index, currentIndex) {
        const statusClass = proxy.status === 1 ? 'available' : 'unavailable'
        const statusText = proxy.status === 1 ? '✓ 可用' : '✗ 不可用'
        const currentBadge = proxy.is_current ? '<span class="current-badge">使用中</span>' : ''

        return `
            <div class="proxy-item ${statusClass} ${proxy.is_current ? 'is-current' : ''}">
                <div class="proxy-item-left">
                    <span class="proxy-index">#${index + 1}</span>
                    <code class="proxy-ip">${proxy.ip}</code>
                </div>
                <div class="proxy-status">
                    <span class="proxy-status ${statusClass}">${statusText}</span>
                    ${currentBadge}
                </div>
            </div>
        `
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('页面加载完成，开始初始化SteamTradeUI')
    try {
        window.steamTradeUI = new SteamTradeUI()
        console.log('SteamTradeUI初始化成功')
    } catch (error) {
        console.error('SteamTradeUI初始化失败:', error)
    }
})
