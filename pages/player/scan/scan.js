/**
 * 扫码操作页
 * ============
 * 玩家扫描二维码：安放炸弹 / 拆除炸弹 / 复活
 * 核心交互流程：
 *   扫码 → 解析二维码内容 → 判断操作类型 → 读条 → 完成 / 被打断
 */

const app = getApp()
const playerService = require('../../../services/playerService')
const propService = require('../../../services/propService')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    gameId: '',
    gameMode: '',
    team: '',
    teamLabel: '',
    playerStatus: C.PLAYER_STATUS.ALIVE,
    playerStatusBadge: U.getPlayerStatusBadge(C.PLAYER_STATUS.ALIVE),
    playerStats: { kills: 0, deaths: 0, score: 0 },
    personalRevivesLeft: 0,
    teamRevivesLeft: 0,

    // 扫码
    scanning: false,
    scanResult: null,

    // 操作进度
    actionInProgress: false,
    actionType: '',       // 'plant' | 'defuse' | 'revive'
    actionLabel: '',
    actionProgress: 0,
    actionDuration: 0,
    actionTimer: null
  },

  onLoad(options) {
    this.setData({
      gameId: options.gameId || '',
      team: options.team || '',
      teamLabel: options.team === 'red' ? '🔴 红方' : '🔵 蓝方'
    })
    this.loadPlayerStatus()
  },

  onUnload() {
    this.stopAction()
  },

  async loadPlayerStatus() {
    try {
      const openid = app.globalData.openid
      const status = await playerService.getPlayerStatus(this.data.gameId, openid)
      if (status) {
        this.setData({
          playerStatus: status.status || C.PLAYER_STATUS.ALIVE,
          playerStatusBadge: U.getPlayerStatusBadge(status.status),
          playerStats: {
            kills: status.kills || 0,
            deaths: status.deaths || 0,
            score: status.score || 0
          },
          personalRevivesLeft: status.revivesLeft || 0,
          teamRevivesLeft: status.teamRevivesLeft || 0
        })
      }
    } catch (err) {
      console.error('加载玩家状态失败:', err)
    }
  },

  /**
   * 开始扫码
   */
  startScan() {
    this.setData({ scanning: true, scanResult: null })

    wx.scanCode({
      scanType: ['qrCode'],
      success: (res) => {
        console.log('扫码结果:', res.result)
        this.processQRCode(res.result)
      },
      fail: (err) => {
        console.error('扫码失败:', err)
        this.setData({ scanning: false })
        wx.showToast({ title: '扫码取消或失败', icon: 'none' })
      },
      complete: () => {
        this.setData({ scanning: false })
      }
    })
  },

  /**
   * 解析二维码内容并判断操作
   */
  processQRCode(qrContent) {
    try {
      const data = JSON.parse(qrContent)

      if (!data.type || !data.id) {
        throw new Error('无效的二维码格式')
      }

      const { type, id } = data
      const { gameMode, team } = this.data

      if (type === C.PROP_TYPES.BOMB) {
        this.handleBombQR(type, id)
      } else if (type === C.PROP_TYPES.REVIVE) {
        this.handleReviveQR(type, id)
      } else {
        wx.showToast({ title: '未知二维码类型', icon: 'none' })
      }
    } catch (err) {
      console.error('解析二维码失败:', err)
      wx.showToast({ title: '无效的二维码', icon: 'none' })
    }
  },

  /**
   * 处理炸弹二维码
   */
  async handleBombQR(type, id) {
    const { team, gameMode } = this.data

    if (gameMode !== C.GAME_MODES.BOMB) {
      wx.showToast({ title: '当前非爆破模式', icon: 'none' })
      return
    }

    // 获取炸弹状态
    const bombConfig = await propService.getBombConfig()
    if (!bombConfig || bombConfig.qr_code_id !== id) {
      wx.showToast({ title: '二维码不匹配', icon: 'none' })
      return
    }

    if (team === C.TEAMS.RED) {
      // 红方 = 攻方 → 安放炸弹
      if (bombConfig.status === C.BOMB_STATUS.IDLE) {
        this.setData({
          scanResult: {
            title: '💣 安放炸弹',
            description: '你将在此位置安放炸弹，读条期间不能移动。如果被打断需重新安放。',
            actionRequired: true,
            actionLabel: '⚡ 开始安放',
            actionType: 'plant'
          }
        })
      } else {
        wx.showToast({ title: '炸弹当前不可安放', icon: 'none' })
      }
    } else if (team === C.TEAMS.BLUE) {
      // 蓝方 = 守方 → 拆除炸弹
      if (bombConfig.status === C.BOMB_STATUS.PLANTED) {
        this.setData({
          scanResult: {
            title: '🔧 拆除炸弹',
            description: '你正在拆除炸弹，读条期间不能移动。如果被打断需重新拆除。',
            actionRequired: true,
            actionLabel: '🔧 开始拆除',
            actionType: 'defuse'
          }
        })
      } else {
        wx.showToast({ title: '炸弹当前不可拆除', icon: 'none' })
      }
    }
  },

  /**
   * 处理复活二维码
   */
  handleReviveQR(type, id) {
    const { gameMode, playerStatus } = this.data

    if (gameMode !== C.GAME_MODES.REVIVE) {
      wx.showToast({ title: '当前非复活模式', icon: 'none' })
      return
    }

    if (playerStatus !== C.PLAYER_STATUS.DEAD) {
      wx.showToast({ title: '你当前不需要复活', icon: 'none' })
      return
    }

    this.setData({
      scanResult: {
        title: '🔄 复活',
        description: '扫描复活点二维码，读条完成后即可复活。复活点将进入冷却。',
        actionRequired: true,
        actionLabel: '🔄 开始复活',
        actionType: 'revive',
        revivePointId: id
      }
    })
  },

  /**
   * 开始操作（读条）
   */
  startAction() {
    const { scanResult } = this.data
    if (!scanResult || !scanResult.actionType) return

    this.setData({
      actionInProgress: true,
      actionType: scanResult.actionType,
      actionProgress: 0
    })

    // 根据操作类型设置读条时长
    let duration = 3000 // 默认3秒
    if (scanResult.actionType === 'plant') duration = 5000    // 安放5秒
    if (scanResult.actionType === 'defuse') duration = 8000   // 拆除8秒
    if (scanResult.actionType === 'revive') duration = 3000   // 复活3秒

    this.setData({
      actionDuration: duration,
      actionLabel: {
        plant: '💣 安放中...',
        defuse: '🔧 拆除中...',
        revive: '🔄 复活中...'
      }[scanResult.actionType] || '操作中...'
    })

    this.runProgress(duration, scanResult.actionType)
  },

  /**
   * 运行读条进度
   */
  runProgress(totalMs, actionType) {
    const interval = 100 // 每100ms更新一次
    let elapsed = 0

    this.data.actionTimer = setInterval(async () => {
      elapsed += interval
      const progress = Math.min(100, Math.round((elapsed / totalMs) * 100))
      this.setData({ actionProgress: progress })

      if (elapsed >= totalMs) {
        clearInterval(this.data.actionTimer)
        await this.completeAction(actionType)
      }
    }, interval)
  },

  /**
   * 操作完成
   */
  async completeAction(actionType) {
    this.setData({ actionInProgress: false, scanResult: null })

    try {
      const gameId = this.data.gameId
      const openid = app.globalData.openid

      switch (actionType) {
        case 'plant':
          await gameService.recordEvent({
            gameId,
            type: C.EVENT_TYPES.BOMB_PLANTED,
            playerId: openid,
            data: {}
          })
          wx.showToast({ title: '炸弹已安放！', icon: 'success' })
          break

        case 'defuse':
          await gameService.recordEvent({
            gameId,
            type: C.EVENT_TYPES.BOMB_DEFUSED,
            playerId: openid,
            data: {}
          })
          wx.showToast({ title: '炸弹已拆除！', icon: 'success' })
          break

        case 'revive':
          const revivePointId = this.data.scanResult && this.data.scanResult.revivePointId
          await playerService.revivePlayer(gameId, openid, revivePointId)
          wx.showToast({ title: '已复活！', icon: 'success' })
          break
      }

      this.loadPlayerStatus()
    } catch (err) {
      console.error('操作完成失败:', err)
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  /**
   * 停止操作（被打断）
   */
  stopAction() {
    if (this.data.actionTimer) {
      clearInterval(this.data.actionTimer)
    }
    this.setData({ actionInProgress: false, scanResult: null })
  }
})
