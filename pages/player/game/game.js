/**
 * 玩家对战主界面
 */

const app = getApp()
const gameService = require('../../../services/gameService')
const playerService = require('../../../services/playerService')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    gameId: '',
    team: '',
    game: { mode: '', modeLabel: '', status: '', score: { red: 0, blue: 0 }, kills: { red: 0, blue: 0 }, playerCount: { red: 0, blue: 0 }, config: {} },
    gameStatusBadge: {},
    players: [],
    myStatus: C.PLAYER_STATUS.ALIVE,
    myStatusBadge: U.getPlayerStatusBadge(C.PLAYER_STATUS.ALIVE),
    myStats: { kills: 0, deaths: 0, score: 0, revivesLeft: 0 },
    bombStatus: C.BOMB_STATUS.IDLE,
    bombTimer: 0,
    gameTimer: 0,
    gameWatcher: null
  },

  onLoad(options) {
    const { gameId, team } = options
    if (!gameId) { wx.showToast({ title: '参数错误', icon: 'none' }); wx.navigateBack(); return }
    this.setData({ gameId, team })
    app.globalData.currentGameId = gameId
    app.globalData.teamId = team
  },

  onShow() { this.loadGameData(); this.startWatching() },
  onHide() { this.stopWatching() },
  onUnload() { this.stopWatching() },

  async loadGameData() {
    try {
      const [game, players] = await Promise.all([
        gameService.getGame(this.data.gameId),
        playerService.getGamePlayers(this.data.gameId)
      ])
      const openid = app.globalData.openid
      const myPlayer = players.find(p => p.openid === openid)
      this.setData({
        game: { ...game, modeLabel: C.GAME_MODE_LABELS[game.mode] || game.mode },
        gameStatusBadge: U.getGameStatusBadge(game && game.status),
        players: players.map(p => ({ ...p, statusBadge: U.getPlayerStatusBadge(p.status) })),
        myStatus: (myPlayer && myPlayer.status) || C.PLAYER_STATUS.ALIVE,
        myStatusBadge: U.getPlayerStatusBadge(myPlayer && myPlayer.status),
        myStats: { kills: (myPlayer && myPlayer.kills) || 0, deaths: (myPlayer && myPlayer.deaths) || 0, score: (myPlayer && myPlayer.score) || 0, revivesLeft: (myPlayer && myPlayer.revivesLeft) || 0 }
      })
      if (game && game.bomb) { this.setData({ bombStatus: game.bomb.status }); this.updateBombTimer(game) }
      if (game && game.mode === C.GAME_MODES.DEATHMATCH && game.startedAt) {
        const elapsed = (Date.now() - new Date(game.startedAt).getTime()) / 1000
        this.setData({ gameTimer: Math.ceil(Math.max(0, (game.config.time_limit_seconds || 600) - elapsed)) })
      }
      if (game && game.status === C.GAME_STATUS.ENDED) this.onGameEnded(game)
    } catch (err) { console.error('加载游戏数据失败:', err) }
  },

  startWatching() {
    this.stopWatching()
    this.data.gameWatcher = gameService.watchGame(this.data.gameId, snapshot => {
      if (snapshot.docs && snapshot.docs.length > 0) {
        const game = snapshot.docs[0]
        this.setData({ game: { ...game, modeLabel: C.GAME_MODE_LABELS[game.mode] || game.mode } })
        if (game.status === C.GAME_STATUS.ENDED) this.onGameEnded(game)
      }
    })
  },

  stopWatching() {
    if (this.data.gameWatcher) { this.data.gameWatcher.close(); this.data.gameWatcher = null }
  },

  updateBombTimer(game) {
    if (!game || !game.bomb) return
    const bomb = game.bomb
    if (bomb.status === C.BOMB_STATUS.PLANTED && bomb.planted_at) {
      const elapsed = (Date.now() - new Date(bomb.planted_at).getTime()) / 1000
      this.setData({ bombTimer: Math.ceil(Math.max(0, (game.config.bomb_timer_seconds || 30) - elapsed)) })
    }
  },

  onGameEnded(game) {
    this.stopWatching()
    wx.showModal({
      title: '游戏结束',
      content: `${game.winner === 'draw' ? '平局！' : (game.winner === 'red' ? '红方获胜！' : '蓝方获胜！')}`,
      showCancel: false,
      success: () => wx.redirectTo({ url: `/pages/player/result/result?gameId=${this.data.gameId}&team=${this.data.team}` })
    })
  },

  goScan() { wx.navigateTo({ url: `/pages/player/scan/scan?gameId=${this.data.gameId}&team=${this.data.team}` }) },

  confirmKill() {
    const targets = this.data.players.filter(p => p.status === C.PLAYER_STATUS.ALIVE && p.team !== this.data.team)
    if (targets.length === 0) { wx.showToast({ title: '无存活敌方玩家', icon: 'none' }); return }
    wx.showActionSheet({
      itemList: targets.map(p => `${p.team === 'red' ? '🔴' : '🔵'} ${p.nickName || '玩家'}`),
      success: async (res) => {
        const target = targets[res.tapIndex]
        if (target) {
          try {
            await playerService.recordKill(this.data.gameId, app.globalData.openid, target.openid)
            wx.showToast({ title: '击杀确认！', icon: 'success' })
            this.loadGameData()
          } catch (err) { wx.showToast({ title: '操作失败', icon: 'none' }) }
        }
      }
    })
  }
})
