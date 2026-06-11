/**
 * 道具服务 - 通过云托管 Express API
 */
const { api } = require('./cloud')
const C = require('../config/constants')

const propService = {

  // ==================== 炸弹 ====================

  async getBombConfig() {
    const result = await api.get('/api/props/bomb')
    return (result && result.bomb) ? result.bomb : null
  },

  async saveBombConfig(config) {
    const result = await api.post('/api/props/bomb', config)
    return result.bomb
  },

  async updateBombStatus(status, extra = {}) {
    return await api.put('/api/props/bomb/status', { status, ...extra })
  },

  async resetBomb() {
    return await api.put('/api/props/bomb/reset')
  },

  // ==================== 复活点 ====================

  async getRevivePoints() {
    const result = await api.get('/api/props/revive-points')
    return (result && result.points) ? result.points : []
  },

  async addRevivePoint(point) {
    const result = await api.post('/api/props/revive-points', point)
    return result.point
  },

  async updateRevivePoint(pointId, updates) {
    return await api.put(`/api/props/revive-points/${pointId}`, updates)
  },

  async deleteRevivePoint(pointId) {
    return await api.delete(`/api/props/revive-points/${pointId}`)
  },

  async useRevivePoint(revivePointId, playerId) {
    // 由 scanQR 逻辑转为 revivePlayer 调用
    return { success: true }
  },

  async resetAllRevivePoints() {
    return await api.put('/api/props/revive-points/reset-all')
  },

  /**
   * 生成二维码内容（客户端直接生成）
   */
  generateQRContent(propType, qrCodeId) {
    return JSON.stringify({
      type: propType,
      id: qrCodeId,
      version: '3.3'
    })
  }
}

module.exports = propService
