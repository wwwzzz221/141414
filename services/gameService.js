/**
 * 游戏服务 - 通过云托管 Express API
 */
const { api } = require('./cloud')
const C = require('../config/constants')

const gameService = {

  async createGame(params) {
    const { mode, config = {} } = params
    const result = await api.post('/api/games', { mode, config })
    return result
  },

  async joinGame(gameId, openid, team) {
    return await api.post('/api/players/join', { gameId, openid, team })
  },

  async startGame(gameId) {
    return await api.put(`/api/games/${gameId}/start`)
  },

  async endGame(gameId, reason = 'normal') {
    return await api.put(`/api/games/${gameId}/end`, { reason })
  },

  async getGame(gameId) {
    const result = await api.get(`/api/games/${gameId}`)
    return (result && result.game) ? result.game : null
  },

  watchGame(gameId, callback) {
    // 使用轮询模拟实时监听（每2秒拉一次）
    let active = true
    const poll = async () => {
      if (!active) return
      try {
        const game = await gameService.getGame(gameId)
        if (game && active) {
          callback({ docs: [game] })
        }
      } catch (err) { /* ignore */ }
      if (active) setTimeout(poll, 2000)
    }
    poll()
    return { close: () => { active = false } }
  },

  async getActiveGames() {
    const result = await api.get('/api/games/active')
    return (result && result.games) ? result.games : []
  },

  async getGameHistory(limit = 20) {
    const result = await api.get(`/api/games/history?limit=${limit}`)
    return (result && result.games) ? result.games : []
  },

  async togglePause(gameId, action) {
    return await api.put(`/api/games/${gameId}/pause`, { action })
  },

  async recordEvent(eventData) {
    const { gameId, type, playerId, data = {} } = eventData
    if (type === C.EVENT_TYPES.KILL || type === 'kill') {
      return await api.post('/api/players/kill', {
        gameId, killerId: playerId, victimId: data.targetId
      })
    }
    if (type === C.EVENT_TYPES.BOMB_PLANTED || type === 'bomb_planted') {
      return await api.put('/api/props/bomb/status', {
        status: 'planted', planted_by: playerId, game_id: gameId
      })
    }
    if (type === C.EVENT_TYPES.BOMB_DEFUSED || type === 'bomb_defused') {
      return await api.put('/api/props/bomb/status', { status: 'defused' })
    }
    return { success: false, message: '未知事件类型' }
  }
}

module.exports = gameService
