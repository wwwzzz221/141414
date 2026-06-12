/**
 * 云托管 HTTP API 封装
 * ==========================================
 * 使用微信云托管 CloudBase Run
 * 通过 wx.cloud.callContainer() 调用 Express 后端
 *
 * 环境信息:
 *   域名: https://express-hmve-269274-8-1442300168.sh.run.tcloudbase.com
 *   环境ID: prod-d9glbup11c05b19bd
 *   服务名: express-hmve
 *
 * 离线模式:
 *   后端未部署时自动降级，返回空数据不阻塞界面
 */

// 设为 true 可强制跳过所有云调用（开发/演示用）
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
 * 后端不可达时自动降级返回 null
 */
async function apiRequest(path, { method = 'GET', data = null } = {}) {
  // 已进入离线模式，直接返回空
  if (offlineMode) {
    console.log(`[Cloud:离线] ${method} ${path} → null`)
    return null
  }

  try {
    // 同时启动请求和超时竞速
    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('TIMEOUT'))
      }, 4000)

      wx.cloud.callContainer({
        config: { env: 'battle-d5gk02luyffd78b30' },
        path,
        header: {
          'X-WX-SERVICE': 'express-hmve',
          'Content-Type': 'application/json'
        },
        method,
        data
      }).then(res => {
        clearTimeout(timer)
        resolve(res)
      }).catch(err => {
        clearTimeout(timer)
        reject(err)
      })
    })

    const result = res.data
    if (result && result.error) {
      throw new Error(result.error)
    }
    return result
  } catch (err) {
    const errMsg = (err && err.message) || ''
    if (errMsg === 'TIMEOUT' || errMsg.includes('fail') || errMsg.includes('error')) {
      enableOfflineMode()
    }
    console.warn(`[Cloud] ${method} ${path} → 离线（${errMsg}）`)
    return null
  }
}

/**
 * 快捷方法
 */
const api = {
  get: (path) => apiRequest(path, { method: 'GET' }),
  post: (path, data) => apiRequest(path, { method: 'POST', data }),
  put: (path, data) => apiRequest(path, { method: 'PUT', data }),
  delete: (path, data) => apiRequest(path, { method: 'DELETE', data })
}

module.exports = { apiRequest, api, isOffline, enableOfflineMode }
