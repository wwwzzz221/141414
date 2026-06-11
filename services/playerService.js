/**
 * 玩家服务 - 通过云托管 Express API
 */
const { api } = require('./cloud')

const playerService = {

  async getOrCreateUser(userInfo) {
    return await api.post('/api/auth/login', { userInfo })
  },

  async setRole(openid, role) {
    return await api.put('/api/auth/role', { role })
  },

  async getPlayerStatus(gameId, openid) {
    const result = await api.get(`/api/players/status/${gameId}`)
    return (result && result.player) ? result.player : null
  },

  async getGamePlayers(gameId) {
    const result = await api.get(`/api/players/game/${gameId}`)
    return (result && result.players) ? result.players : []
  },

  async recordKill(gameId, killerId, victimId) {
    return await api.post('/api/players/kill', { gameId, killerId, victimId })
  },

  async revivePlayer(gameId, openid, revivePointId) {
    return await api.post('/api/players/revive', { gameId, revivePointId })
  },

  async getRankings(filters = {}) {
    const { mode, limit = 50 } = filters
    let path = `/api/rankings?limit=${limit}`
    if (mode) path += `&mode=${mode}`
    const result = await api.get(path)
    return (result && result.rankings) ? result.rankings : []
  }
}

module.exports = playerService
