/**
 * 道具管理页
 * ============
 * 炸弹二维码 & 复活点二维码的生成、查看、配置、状态管理
 */

const app = getApp()
const propService = require('../../../services/propService')
const validator = require('../../../utils/validator')
const C = require('../../../config/constants')
const U = require('../../../utils/util')

Page({
  data: {
    activeTab: 'bomb',

    // 炸弹
    bombConfig: null,
    bombStatus: C.BOMB_STATUS.IDLE,
    bombStatusBadge: U.getBombStatusBadge(C.BOMB_STATUS.IDLE),
    bombQRContent: '',
    bombForm: { ...C.DEFAULT_BOMB_CONFIG },
    bombErrors: [],

    // 复活点
    revivePoints: [],
    reviveForm: { label: '', cooldown_seconds: C.DEFAULT_REVIVE_CONFIG.cooldown_seconds },
    editingRevivePoint: null,
    reviveErrors: [],
    reviveInvincibleSeconds: C.DEFAULT_REVIVE_CONFIG.invincible_seconds
  },

  onShow() {
    if (!app.isAdmin()) {
      wx.redirectTo({ url: '/pages/auth/auth' })
      return
    }
    this.loadAllProps()
  },

  async loadAllProps() {
    try {
      const [bombConfig, revivePoints] = await Promise.all([
        propService.getBombConfig(),
        propService.getRevivePoints()
      ])

      const bombData = bombConfig || null
      this.setData({
        bombConfig: bombData,
        bombStatus: (bombData && bombData.status) || C.BOMB_STATUS.IDLE,
        bombStatusBadge: U.getBombStatusBadge((bombData && bombData.status) || C.BOMB_STATUS.IDLE),
        bombQRContent: bombData
          ? propService.generateQRContent('bomb', bombData.qr_code_id)
          : '',
        bombForm: bombData
          ? {
              plant_seconds: bombData.plant_seconds,
              bomb_timer_seconds: bombData.bomb_timer_seconds,
              defuse_seconds: bombData.defuse_seconds
            }
          : { ...C.DEFAULT_BOMB_CONFIG },
        revivePoints: revivePoints.map(rp => ({
          ...rp,
          statusBadge: U.getReviveStatusBadge(rp.status),
          qrContent: propService.generateQRContent('revive', rp.qr_code_id)
        }))
      })
    } catch (err) {
      console.error('加载道具数据失败:', err)
    }
  },

  switchTab(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab })
  },

  // ==================== 炸弹操作 ====================

  onBombFormChange(e) {
    const { key } = e.currentTarget.dataset
    const value = parseInt(e.detail.value) || 0
    this.setData({ [`bombForm.${key}`]: value, bombErrors: [] })
  },

  async saveBombConfig() {
    const { bombForm } = this.data
    const validation = validator.validateBombConfig(bombForm)
    if (!validation.valid) {
      this.setData({ bombErrors: validation.errors })
      return
    }

    wx.showLoading({ title: '保存中...' })
    try {
      const result = await propService.saveBombConfig(bombForm)
      this.setData({
        bombConfig: result,
        bombStatus: result.status,
        bombStatusBadge: U.getBombStatusBadge(result.status),
        bombQRContent: propService.generateQRContent('bomb', result.qr_code_id),
        bombErrors: []
      })
      wx.hideLoading()
      wx.showToast({ title: '保存成功！', icon: 'success' })
    } catch (err) {
      wx.hideLoading()
      console.error('保存炸弹配置失败:', err)
      wx.showToast({ title: '保存失败', icon: 'none' })
    }
  },

  async manualResetBomb() {
    wx.showModal({
      title: '强制重置',
      content: '确定要强制重置炸弹状态为"未使用"吗？',
      success: async (res) => {
        if (res.confirm) {
          await propService.resetBomb()
          this.setData({
            bombStatus: C.BOMB_STATUS.IDLE,
            bombStatusBadge: U.getBombStatusBadge(C.BOMB_STATUS.IDLE)
          })
          wx.showToast({ title: '已重置', icon: 'success' })
        }
      }
    })
  },

  // ==================== 复活点操作 ====================

  onReviveFormChange(e) {
    const { key } = e.currentTarget.dataset
    const value = key === 'label' ? e.detail.value : (parseInt(e.detail.value) || 0)
    this.setData({ [`reviveForm.${key}`]: value, reviveErrors: [] })
  },

  onInvincibleChange(e) {
    this.setData({ reviveInvincibleSeconds: parseInt(e.detail.value) || 0 })
  },

  async addRevivePoint() {
    const { reviveForm } = this.data
    const validation = validator.validateRevivePoint(reviveForm)
    if (!validation.valid) {
      this.setData({ reviveErrors: validation.errors })
      return
    }

    wx.showLoading({ title: '生成中...' })
    try {
      await propService.addRevivePoint(reviveForm)
      this.setData({
        reviveForm: { label: '', cooldown_seconds: C.DEFAULT_REVIVE_CONFIG.cooldown_seconds },
        reviveErrors: []
      })
      wx.hideLoading()
      wx.showToast({ title: '复活点已添加！请打印二维码', icon: 'success' })
      this.loadAllProps()
    } catch (err) {
      wx.hideLoading()
      console.error('添加复活点失败:', err)
      wx.showToast({ title: '添加失败', icon: 'none' })
    }
  },

  editRevivePoint(e) {
    const id = e.currentTarget.dataset.id
    const point = this.data.revivePoints.find(p => p._id === id)
    if (point) {
      this.setData({
        editingRevivePoint: id,
        reviveForm: {
          label: point.label,
          cooldown_seconds: point.cooldown_seconds
        }
      })
    }
  },

  async updateRevivePoint() {
    const { editingRevivePoint, reviveForm } = this.data
    const validation = validator.validateRevivePoint(reviveForm)
    if (!validation.valid) {
      this.setData({ reviveErrors: validation.errors })
      return
    }

    try {
      await propService.updateRevivePoint(editingRevivePoint, reviveForm)
      this.setData({
        editingRevivePoint: null,
        reviveForm: { label: '', cooldown_seconds: C.DEFAULT_REVIVE_CONFIG.cooldown_seconds }
      })
      wx.showToast({ title: '已更新', icon: 'success' })
      this.loadAllProps()
    } catch (err) {
      console.error('更新复活点失败:', err)
    }
  },

  cancelEditRevivePoint() {
    this.setData({
      editingRevivePoint: null,
      reviveForm: { label: '', cooldown_seconds: C.DEFAULT_REVIVE_CONFIG.cooldown_seconds }
    })
  },

  async deleteRevivePoint(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除复活点',
      content: '删除后该复活点二维码将失效，确定删除吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await propService.deleteRevivePoint(id)
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadAllProps()
          } catch (err) {
            console.error('删除复活点失败:', err)
          }
        }
      }
    })
  },

  async resetAllRevivePoints() {
    wx.showModal({
      title: '重置所有复活点',
      content: '将所有复活点重置为"可用"状态，确定吗？',
      success: async (res) => {
        if (res.confirm) {
          await propService.resetAllRevivePoints()
          wx.showToast({ title: '已全部重置', icon: 'success' })
          this.loadAllProps()
        }
      }
    })
  }
})
