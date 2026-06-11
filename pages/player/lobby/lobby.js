/**
 * 玩家对战大厅
 */

const app = getApp()
const gameService = require('../../../services/gameService')
const playerService = require('../../../services/playerService')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    userInfo: null,
    games: [],
    showJoinModal: false,
    selectedGame: null,
    joiningTeam: '',
    myStats: null
  },

  onShow() {
    // if (!app.isPlayer()) {
    //   wx.redirectTo({ url: '/pages/auth/auth' })
    //   return
    // }
    this.setData({ userInfo: app.globalData.userInfo })
    this.loadGames()
  },

  async loadGames() {
    wx.showLoading({ title: '加载中...' })
    try {
      const games = await gameService.getActiveGames()
      const gameList = Array.isArray(games) ? games : []
      this.setData({
        games: gameList
          .filter(g => g.status === C.GAME_STATUS.WAITING)
          .map(g => ({
            ...g,
            modeLabel: C.GAME_MODE_LABELS[g.mode] || g.mode,
            statusBadge: U.getGameStatusBadge(g.status),
            teamScores: `${(g.score && g.score.red) || 0} : ${(g.score && g.score.blue) || 0}`
          }))
      })
    } catch (err) {
      console.error('加载游戏失败:', err)
      this.setData({ games: [] })
    } finally {
      wx.hideLoading()
    }
  },

  refreshGames() {
    this.loadGames()
  },

  showJoinModal(e) {
    const game = e.currentTarget.dataset.game
    this.setData({
      showJoinModal: true,
      selectedGame: game,
      joiningTeam: ''
    })
  },

  hideJoinModal() {
    this.setData({ showJoinModal: false })
  },

  onTeamSelect(e) {
    this.setData({ joiningTeam: e.detail.team })
  },

  async joinGame() {
    const { joiningTeam, selectedGame } = this.data
    if (!joiningTeam || !selectedGame) return

    wx.showLoading({ title: '加入中...' })
    try {
      const openid = app.globalData.openid
      await gameService.joinGame(selectedGame._id, openid, joiningTeam)

      // 记住当前游戏
      app.globalData.currentGameId = selectedGame._id
      app.globalData.teamId = joiningTeam

      wx.hideLoading()
      wx.showToast({ title: '加入成功！', icon: 'success' })

      // 跳转到游戏页
      setTimeout(() => {
        wx.navigateTo({
          url: `/pages/player/game/game?gameId=${selectedGame._id}&team=${joiningTeam}`
        })
      }, 600)
    } catch (err) {
      wx.hideLoading()
      console.error('加入游戏失败:', err)
      wx.showToast({ title: '加入失败，请重试', icon: 'none' })
    }
  }
})
