/**
 * 登录/角色选择页
 */

const app = getApp()
const C = require('../../config/constants')

const ADMIN_PASSWORD = '1103'

Page({
  data: {
    userInfo: null,
    userRole: null,
    showPassword: false,
    adminPassword: '',
    adminPasswordError: false
  },

  onLoad() {
    const userInfo = app.globalData.userInfo
    const userRole = app.globalData.userRole
    this.setData({ userInfo, userRole })
  },

  onShow() {
    const userRole = app.globalData.userRole
    if (userRole !== this.data.userRole) {
      this.setData({ userRole })
    }
  },

  /**
   * 选择角色
   */
  selectRole(e) {
    const role = e.currentTarget.dataset.role
    if (role === C.USER_ROLES.ADMIN) {
      // 管理员：显示密码输入
      this.setData({
        userRole: role,
        showPassword: true,
        adminPassword: '',
        adminPasswordError: false
      })
    } else {
      // 玩家：直接跳转
      this.setData({ userRole: role, showPassword: false })
      app.setUserRole(role)
      this.navigateByRole(role)
    }
  },

  /**
   * 密码输入
   */
  onPasswordInput(e) {
    this.setData({
      adminPassword: e.detail.value,
      adminPasswordError: false
    })
  },

  /**
   * 管理员提交密码进入
   */
  submitAdminPassword() {
    const { adminPassword } = this.data
    if (String(adminPassword) !== ADMIN_PASSWORD) {
      this.setData({ adminPasswordError: true, adminPassword: '' })
      wx.showToast({ title: '密码错误', icon: 'none', duration: 1500 })
      return
    }

    app.setUserRole(C.USER_ROLES.ADMIN)
    this.navigateByRole(C.USER_ROLES.ADMIN)
  },

  /**
   * 获取微信用户信息
   */
  onGetUserInfo(e) {
    if (e.detail.userInfo) {
      const userInfo = e.detail.userInfo
      this.setData({ userInfo })
      app.globalData.userInfo = userInfo
      wx.setStorageSync('userInfo', userInfo)
    }
  },

  /**
   * 根据角色跳转
   */
  navigateByRole(role) {
    const url = role === C.USER_ROLES.ADMIN
      ? '/pages/admin/dashboard/dashboard'
      : '/pages/player/lobby/lobby'

    wx.switchTab({
      url,
      fail: (err) => {
        console.error('switchTab 失败:', err)
        wx.showToast({ title: '页面跳转失败', icon: 'none' })
      }
    })
  }
})
