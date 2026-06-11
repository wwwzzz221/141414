/**
 * 积分排名页
 */

const app = getApp()
const playerService = require('../../../services/playerService')
const C = require('../../../config/constants')

Page({
  data: {
    filterMode: 'all',
    filterModeLabel: '全部',
    rankings: []
  },

  onShow() {
    if (!app.isAdmin()) {
      wx.redirectTo({ url: '/pages/auth/auth' })
      return
    }
    this.loadRankings()
  },

  async loadRankings() {
    wx.showLoading({ title: '加载中...' })
    try {
      const { filterMode } = this.data
      const filters = {}
      if (filterMode !== 'all') {
        filters.mode = filterMode
      }

      const rankings = await playerService.getRankings(filters)
      this.setData({ rankings })
    } catch (err) {
      console.error('加载排名失败:', err)
    } finally {
      wx.hideLoading()
    }
  },

  setFilter(e) {
    const mode = e.currentTarget.dataset.mode
    const labels = { all: '全部', bomb: '爆破模式', revive: '复活模式', deathmatch: '死斗模式' }
    this.setData({
      filterMode: mode,
      filterModeLabel: labels[mode] || '全部'
    })
    this.loadRankings()
  }
})
