/**
 * 云托管 HTTP API 封装
 * ==========================================
 * 使用微信云托管 CloudBase Run
 * 通过 wx.cloud.callContainer() 调用 Express 后端
 *
 * 环境信息:
 *   域名: https://express-hmve-269274-8-1442300168.sh.run.tcloudbase.com
 *   环境ID: battle-d5gk02luyffd78b30
 *   服务名: express-hmve
 *
 * 离线模式:
 *   后端冷启动时自动重试，不会永久锁死
 */

let offlineMode = false

/**
 * 标记为离线模式（首次云调用失败后自动启用）
 */
function enableOfflineMode() {
  if (!offlineMode) {
    offlineMode = true
    console.warn('[Cloud] 已切换到离线模式（后端不可达）')
  }
}

function isOffline() {
  return offlineMode
}

/**
 * 通用 API 请求
 * 后端冷启动可能 8-12 秒，超时设 15 秒
 * 不再永久锁死离线模式，每次请求独立重试
 */
async function apiRequest(path, { method = 'GET', data = null } = {}) {
  try {
    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(function () {
        reject(new Error('TIMEOUT'))
      }, 15000)

      wx.cloud.callContainer({
        config: { env: 'battle-d5gk02luyffd78b30' },
        path: path,
        header: {
          'X-WX-SERVICE': 'express-hmve',
          'Content-Type': 'application/json'
        },
        method: method,
        data: data
      }).then(function (res) {
        clearTimeout(timer)
        resolve(res)
      }).catch(function (err) {
        clearTimeout(timer)
        reject(err)
      })
    })

    var result = res.data
    if (result && result.error) {
      throw new Error(result.error)
    }
    // 成功后清除离线标志
    if (offlineMode) {
      offlineMode = false
      console.log('[Cloud] 后端已恢复，退出离线模式')
    }
    return result
  } catch (err) {
    var errMsg = (err && err.message) || ''
    console.warn('[Cloud] ' + method + ' ' + path + ' 失败: ' + errMsg)
    if (errMsg === 'TIMEOUT') {
      console.warn('[Cloud] 提示: 服务冷启动中，请重试')
    }
    return null
  }
}

/**
 * 快捷方法
 */
var api = {
  get: function (path) { return apiRequest(path, { method: 'GET' }) },
  post: function (path, data) { return apiRequest(path, { method: 'POST', data: data }) },
  put: function (path, data) { return apiRequest(path, { method: 'PUT', data: data }) },
  delete: function (path, data) { return apiRequest(path, { method: 'DELETE', data: data }) }
}

module.exports = { apiRequest: apiRequest, api: api, isOffline: isOffline, enableOfflineMode: enableOfflineMode }
