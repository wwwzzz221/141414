/**
 * 游戏管理页（场地端核心）
 * ============================
 * 实时监控和控制游戏进程
 * 状态机驱动的游戏生命周期管理
 */

const app = getApp()
const gameService = require('../../../services/gameService')
const playerService = require('../../../services/playerService')
const propService = require('../../../services/propService')
const { createGameStateMachine, createBombStateMachine } = require('../../../utils/stateMachine')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    gameId: '',
    game: {
      mode: '',
      modeLabel: '',
      status: C.GAME_STATUS.WAITING,
      statusBadge: {},
      config: {},
      score: { red: 0, blue: 0 },
      kills: { red: 0, blue: 0 },
      playerCount: { red: 0, blue: 0 },
      reviveRemaining: { red: 0, blue: 0 }
    },
    players: [],
    revivePoints: [],
    events: [],

    // 炸弹相关
    bombStatus: C.BOMB_STATUS.IDLE,
    bombStatusBadge: {},
    bombTimer: 0,
    bombTimerType: 'bomb',

    // 倒计时
    readyCountdown: 5,

    // 实时监听器
    gameWatcher: null
  },

  // 状态机
  gameStateMachine: null,
  bombStateMachine: null,

  onLoad(options) {
    const gameId = options.gameId
    if (!gameId) {
      wx.showToast({ title: '游戏ID无效', icon: 'none' })
      wx.navigateBack()
      return
    }
    this.setData({ gameId })
    this.initStateMachines()
  },

  onShow() {
    if (!app.isAdmin()) {
      wx.redirectTo({ url: '/pages/auth/auth' })
      return
    }
    this.loadGameData()
    this.startWatching()
  },

  onHide() {
    this.stopWatching()
  },

  onUnload() {
    this.stopWatching()
  },

  /**
   * 初始化状态机
   */
  initStateMachines() {
    this.gameStateMachine = createGameStateMachine((event, data) => {
      console.log('游戏状态变更:', event, data)
      this.onGameStateChange(event, data)
    })

    this.bombStateMachine = createBombStateMachine((event, data) => {
      console.log('炸弹状态变更:', event, data)
      this.onBombStateChange(event, data)
    })
  },

  /**
   * 加载游戏数据
   */
  async loadGameData() {
    try {
      const [game, players, revivePoints] = await Promise.all([
        gameService.getGame(this.data.gameId),
        playerService.getGamePlayers(this.data.gameId),
        propService.getRevivePoints()
      ])

      // 同步状态机
      if (game && this.gameStateMachine.getState() !== game.status) {
        this.gameStateMachine.forceState(game.status)
      }

      this.setData({
        game: this.formatGame(game),
        players: players.map(this.formatPlayer),
        revivePoints: revivePoints.map(this.formatRevivePoint),
        bombStatus: (game.bomb && game.bomb.status) || C.BOMB_STATUS.IDLE,
        bombStatusBadge: U.getBombStatusBadge((game.bomb && game.bomb.status) || C.BOMB_STATUS.IDLE)
      })

      this.updateBombTimer(game)
    } catch (err) {
      console.error('加载游戏数据失败:', err)
    }
  },

  /**
   * 开始实时监听
   */
  startWatching() {
    this.stopWatching()
    this.data.gameWatcher = gameService.watchGame(this.data.gameId, snapshot => {
      if (snapshot.docs && snapshot.docs.length > 0) {
        const game = snapshot.docs[0]
        this.setData({
          game: this.formatGame(game)
        })
        this.updateBombTimer(game)
      }
    })
  },

  stopWatching() {
    if (this.data.gameWatcher) {
      this.data.gameWatcher.close()
      this.data.gameWatcher = null
    }
  },

  /**
   * 开始游戏
   */
  async startGame() {
    // 状态机校验
    if (!this.gameStateMachine.canTransitionTo(C.GAME_STATUS.READY)) {
      wx.showToast({ title: '当前状态不允许开始', icon: 'none' })
      return
    }

    wx.showModal({
      title: '开始游戏',
      content: '确定开始吗？将进入准备倒计时。',
      success: async (res) => {
        if (res.confirm) {
          try {
            this.gameStateMachine.transitionTo(C.GAME_STATUS.READY)
            this.setData({ readyCountdown: 5 })
            this.startReadyCountdown()
          } catch (err) {
            console.error('开始失败:', err)
          }
        }
      }
    })
  },

  /**
   * 准备倒计时
   */
  startReadyCountdown() {
    let count = 5
    this.setData({ readyCountdown: count })

    this._readyTimer = setInterval(async () => {
      count--
      this.setData({ readyCountdown: count })

      if (count <= 0) {
        clearInterval(this._readyTimer)
        try {
          this.gameStateMachine.transitionTo(C.GAME_STATUS.PLAYING)
          await gameService.startGame(this.data.gameId)
          wx.showToast({ title: '游戏开始！', icon: 'success' })
          this.loadGameData()
        } catch (err) {
          console.error('启动游戏失败:', err)
        }
      }
    }, 1000)
  },

  /**
   * 取消开始
   */
  cancelStart() {
    if (this._readyTimer) {
      clearInterval(this._readyTimer)
    }
    this.gameStateMachine.transitionTo(C.GAME_STATUS.WAITING)
  },

  /**
   * 暂停游戏
   */
  async pauseGame() {
    if (!this.gameStateMachine.canTransitionTo(C.GAME_STATUS.PAUSED)) return

    try {
      await gameService.togglePause(this.data.gameId, 'pause')
      this.gameStateMachine.transitionTo(C.GAME_STATUS.PAUSED)
      wx.showToast({ title: '游戏已暂停', icon: 'none' })
    } catch (err) {
      console.error('暂停失败:', err)
    }
  },

  /**
   * 恢复游戏
   */
  async resumeGame() {
    if (!this.gameStateMachine.canTransitionTo(C.GAME_STATUS.PLAYING)) return

    try {
      await gameService.togglePause(this.data.gameId, 'resume')
      this.gameStateMachine.transitionTo(C.GAME_STATUS.PLAYING)
      wx.showToast({ title: '游戏已恢复', icon: 'success' })
    } catch (err) {
      console.error('恢复失败:', err)
    }
  },

  /**
   * 结束游戏
   */
  async endGame() {
    wx.showModal({
      title: '结束游戏',
      content: '确定要结束当前游戏吗？将计算最终积分。',
      success: async (res) => {
        if (res.confirm) {
          try {
            await gameService.endGame(this.data.gameId, 'normal')
            this.gameStateMachine.transitionTo(C.GAME_STATUS.ENDED)
            wx.showToast({ title: '游戏已结束', icon: 'success' })
            this.loadGameData()
          } catch (err) {
            console.error('结束失败:', err)
          }
        }
      }
    })
  },

  /**
   * 强制结束
   */
  async forceEndGame() {
    try {
      await gameService.endGame(this.data.gameId, 'force')
      this.gameStateMachine.transitionTo(C.GAME_STATUS.ENDED)
      wx.showToast({ title: '已强制结束', icon: 'none' })
      this.loadGameData()
    } catch (err) {
      console.error('强制结束失败:', err)
    }
  },

  /**
   * 强制重置炸弹
   */
  async resetBomb() {
    try {
      await propService.resetBomb()
      this.bombStateMachine.reset(C.BOMB_STATUS.IDLE)
      this.setData({
        bombStatus: C.BOMB_STATUS.IDLE,
        bombStatusBadge: U.getBombStatusBadge(C.BOMB_STATUS.IDLE),
        bombTimer: 0
      })
      wx.showToast({ title: '炸弹已重置', icon: 'success' })
    } catch (err) {
      console.error('重置炸弹失败:', err)
    }
  },

  /**
   * 游戏状态变更回调
   */
  onGameStateChange(event) {
    console.log('游戏状态事件:', event)
    this.loadGameData()
  },

  /**
   * 炸弹状态变更回调
   */
  onBombStateChange(event, data) {
    console.log('炸弹状态事件:', event, data)
    this.setData({
      bombStatus: this.bombStateMachine.getState(),
      bombStatusBadge: U.getBombStatusBadge(this.bombStateMachine.getState())
    })
  },

  /**
   * 更新炸弹倒计时
   */
  updateBombTimer(game) {
    if (!game.bomb) return

    const bomb = game.bomb
    if (bomb.status === C.BOMB_STATUS.PLANTED && bomb.planted_at) {
      const elapsed = (Date.now() - new Date(bomb.planted_at).getTime()) / 1000
      const remaining = Math.max(0, (game.config.bomb_timer_seconds || 30) - elapsed)
      this.setData({
        bombTimer: Math.ceil(remaining),
        bombTimerType: 'bomb'
      })
    }
  },

  /**
   * 格式化游戏数据
   */
  formatGame(game) {
    if (!game) return this.data.game
    return {
      ...game,
      modeLabel: C.GAME_MODE_LABELS[game.mode] || game.mode,
      statusBadge: U.getGameStatusBadge(game.status)
    }
  },

  formatPlayer(p) {
    return {
      ...p,
      statusBadge: U.getPlayerStatusBadge(p.status)
    }
  },

  formatRevivePoint(rp) {
    const cooldownRemaining = rp.cooldown_until
      ? Math.max(0, Math.ceil((new Date(rp.cooldown_until).getTime() - Date.now()) / 1000))
      : 0

    return {
      ...rp,
      statusBadge: U.getReviveStatusBadge(rp.status),
      cooldownRemaining
    }
  }
})
