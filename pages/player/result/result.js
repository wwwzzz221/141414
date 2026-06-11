/**
 * 游戏结算页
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
    game: { mode: '', modeLabel: '', score: { red: 0, blue: 0 }, winner: '', kills: { red: 0, blue: 0 } },
    winnerClass: '',
    winnerIcon: '',
    resultTitle: '',
    resultSubtitle: '',
    myStats: { kills: 0, deaths: 0, score: 0 },
    scoreChange: 0,
    kdRatio: '0.00',
    scoreBreakdown: [],
    events: []
  },

  onLoad(options) {
    this.setData({
      gameId: options.gameId || '',
      team: options.team || ''
    })
    this.loadResultData()
  },

  async loadResultData() {
    wx.showLoading({ title: '结算中...' })
    try {
      const [game, players] = await Promise.all([
        gameService.getGame(this.data.gameId),
        playerService.getGamePlayers(this.data.gameId)
      ])

      const openid = app.globalData.openid
      const myPlayer = players.find(p => p.openid === openid)

      // 判断胜负
      const isWin = game.winner === this.data.team
      const isDraw = game.winner === 'draw'
      const winnerClass = isDraw ? 'draw' : (isWin ? 'win' : 'lose')
      const winnerIcon = isDraw ? '🤝' : (isWin ? '🏆' : '💔')
      const resultTitle = isDraw ? '平局' : (isWin ? '胜利！' : '失败')
      const resultSubtitle = isDraw
        ? '势均力敌，不分伯仲！'
        : (isWin ? '恭喜你们赢得比赛！' : '下次加油，再接再厉！')

      // 积分明细
      const scoreBreakdown = this.calculateScoreBreakdown(myPlayer, game)
      const scoreChange = scoreBreakdown.reduce((sum, item) => sum + item.value, 0)

      // KD比
      const kills = (myPlayer && myPlayer.kills) || 0
      const deaths = (myPlayer && myPlayer.deaths) || 0
      const kdRatio = deaths > 0 ? (kills / deaths).toFixed(2) : kills.toFixed(2)

      // 关键事件
      const events = this.formatEvents(game, myPlayer)

      this.setData({
        game: { ...game, modeLabel: C.GAME_MODE_LABELS[game.mode] || game.mode },
        winnerClass, winnerIcon, resultTitle, resultSubtitle,
        myStats: {
          kills: kills,
          deaths: deaths,
          score: (myPlayer && myPlayer.score) || 0
        },
        scoreChange,
        kdRatio,
        scoreBreakdown,
        events
      })
    } catch (err) {
      console.error('加载结算数据失败:', err)
    } finally {
      wx.hideLoading()
    }
  },

  calculateScoreBreakdown(player, game) {
    const breakdown = []
    if (!player) return breakdown

    const rules = C.SCORE_RULES
    const kills = player.kills || 0
    const deaths = player.deaths || 0

    // 击杀得分
    if (kills > 0) breakdown.push({ label: `击杀 x${kills}`, value: kills * rules.kill })
    // 死亡扣分
    if (deaths > 0) breakdown.push({ label: `死亡 x${deaths}`, value: deaths * rules.death })

    // 胜负奖励
    const isWin = game.winner === this.data.team
    const isDraw = game.winner === 'draw'
    if (isWin) breakdown.push({ label: '胜方奖励', value: rules.win_bonus })
    else if (isDraw) breakdown.push({ label: '平局奖励', value: rules.draw_bonus })
    else breakdown.push({ label: '负方', value: rules.lose_penalty })

    return breakdown
  },

  formatEvents(game, player) {
    return []; // TODO: 从game_events集合获取
  },

  backToLobby() {
    app.globalData.currentGameId = null
    app.globalData.teamId = null
    wx.switchTab({ url: '/pages/player/lobby/lobby' })
  }
})
