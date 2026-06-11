/**
 * 场地管理端 - 仪表盘
 */

const app = getApp()
const gameService = require('../../../services/gameService')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    activeGames: [],
    recentGames: [],
    totalGames: 0,
    totalPlayers: 0
  },

  onShow() {
    // 检查管理员权限
    if (!app.isAdmin()) {
      wx.redirectTo({ url: '/pages/auth/auth' })
      return
    }
    this.loadData()
  },

  async loadData() {
    wx.showLoading({ title: '加载中...' })
    try {
      const [activeGames, recentGames] = await Promise.all([
        gameService.getActiveGames(),
        gameService.getGameHistory(5)
      ])

      const activeList = Array.isArray(activeGames) ? activeGames : []
      const recentList = Array.isArray(recentGames) ? recentGames : []

      this.setData({
        activeGames: activeList.map(this.formatGame),
        recentGames: recentList.map(this.formatGame),
        totalGames: activeList.length + recentList.length
      })

      // 计算总玩家数
      let totalPlayers = 0
      activeList.forEach(g => {
        totalPlayers += ((g.playerCount && g.playerCount.red) || 0) + ((g.playerCount && g.playerCount.blue) || 0)
      })
      this.setData({ totalPlayers })
    } catch (err) {
      console.error('加载数据失败:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },

  formatGame(game) {
    return {
      ...game,
      modeLabel: C.GAME_MODE_LABELS[game.mode] || game.mode,
      statusBadge: U.getGameStatusBadge(game.status),
      timeLabel: game.status === C.GAME_STATUS.PLAYING
        ? '对战中'
        : game.status === C.GAME_STATUS.WAITING
          ? '等待开始'
          : game.status,
      endedAtText: game.endedAt ? U.formatTime(new Date(game.endedAt)) : ''
    }
  },

  goCreateGame() {
    wx.navigateTo({ url: '/pages/admin/game-create/game-create' })
  },

  goGameManage(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/admin/game-manage/game-manage?gameId=${id}` })
  },

  goProps() {
    wx.navigateTo({ url: '/pages/admin/props/props' })
  },

  goRanking() {
    wx.navigateTo({ url: '/pages/admin/ranking/ranking' })
  }
})
