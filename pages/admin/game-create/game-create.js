/**
 * 创建游戏页面
 */

const app = getApp()
const gameService = require('../../../services/gameService')
const validator = require('../../../utils/validator')
const C = require('../../../config/constants')

Page({
  data: {
    selectedMode: '',
    modeLabel: '',
    config: {},
    validationErrors: []
  },

  /**
   * 选择模式
   */
  selectMode(e) {
    const mode = e.currentTarget.dataset.mode
    const defaultConfigs = {
      bomb: C.DEFAULT_BOMB_CONFIG,
      revive: C.DEFAULT_REVIVE_CONFIG,
      deathmatch: C.DEFAULT_DEATHMATCH_CONFIG
    }

    this.setData({
      selectedMode: mode,
      modeLabel: C.GAME_MODE_LABELS[mode],
      config: { ...defaultConfigs[mode] },
      validationErrors: []
    })
  },

  /**
   * 配置项变更
   */
  onConfigChange(e) {
    const { key } = e.currentTarget.dataset
    const value = parseInt(e.detail.value) || 0
    this.setData({
      [`config.${key}`]: value,
      validationErrors: []
    })
  },

  /**
   * 开关变更
   */
  onSwitchChange(e) {
    const { key } = e.currentTarget.dataset
    this.setData({
      [`config.${key}`]: e.detail.value
    })
  },

  /**
   * 创建游戏
   */
  async createGame() {
    const { selectedMode, config } = this.data

    // 参数校验
    const validation = validator.validateGameCreate({ mode: selectedMode, config })
    if (!validation.valid) {
      this.setData({ validationErrors: validation.errors })
      return
    }

    wx.showLoading({ title: '创建中...' })

    try {
      const openid = app.globalData.openid
      const result = await gameService.createGame({
        mode: selectedMode,
        config,
        createdBy: openid
      })

      wx.hideLoading()

      if (result && result.gameId) {
        wx.showToast({ title: '创建成功！', icon: 'success' })

        // 跳转到游戏管理页
        setTimeout(function () {
          wx.redirectTo({
            url: '/pages/admin/game-manage/game-manage?gameId=' + result.gameId
          })
        }, 800)
      } else {
        wx.showToast({ title: '后端响应超时，请返回重试', icon: 'none' })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('创建游戏失败:', err)
      wx.showToast({ title: '创建失败，请重试', icon: 'none' })
    }
  }
})
