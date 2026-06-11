/**
 * 真人CS场地管理系统 - 小程序入口
 * ==========================================
 * 角色区分：场地管理员 vs 玩家
 * 后端：微信云托管 CloudBase Run (Express + MySQL)
 */

const C = require('./config/constants')
const { api } = require('./services/cloud')

App({
  onLaunch() {
    // 初始化云能力（用于 callContainer）
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }

    wx.cloud.init({
      env: 'battle-d5gk02luyffd78b30',
      traceUser: true
    })

    this.loadLocalUser()
  },

  loadLocalUser() {
    const userInfo = wx.getStorageSync('userInfo')
    const userRole = wx.getStorageSync('userRole')
    const openid = wx.getStorageSync('openid')

    if (userInfo) this.globalData.userInfo = userInfo
    if (userRole) this.globalData.userRole = userRole
    if (openid) this.globalData.openid = openid
  },

  /**
   * 用户登录（调用 Express /api/auth/login）
   */
  async login() {
    try {
      const result = await api.post('/api/auth/login', {})

      if (result && result.openid) {
        this.globalData.openid = result.openid
        wx.setStorageSync('openid', result.openid)
      }
      return result
    } catch (err) {
      console.error('登录失败:', err)
      throw err
    }
  },

  setUserRole(role) {
    if (!Object.values(C.USER_ROLES).includes(role)) {
      console.error('无效的用户角色:', role)
      return false
    }
    this.globalData.userRole = role
    wx.setStorageSync('userRole', role)

    // 同步到后端
    api.put('/api/auth/role', { role }).catch(err => {
      console.error('同步角色失败:', err)
    })

    return true
  },

  isAdmin() {
    return this.globalData.userRole === C.USER_ROLES.ADMIN
  },

  isPlayer() {
    return this.globalData.userRole === C.USER_ROLES.PLAYER
  },

  globalData: {
    userInfo: null,
    userRole: null,
    openid: null,
    currentGameId: null,
    teamId: null,
    systemInfo: null
  }
})
