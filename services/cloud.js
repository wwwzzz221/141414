/**
 * 云托管 HTTP API 封装
 * ==========================================
 * 使用微信云托管 CloudBase Run
 * 通过 HTTPS 公网域名直接调用 Express 后端
 *
 * 域名: https://express-hmve-269274-8-1442300168.sh.run.tcloudbase.com
 * 环境ID: battle-d5gk02luyffd78b30
 * 服务名: express-hmve
 */

var BASE_URL = 'https://express-hmve-269274-8-1442300168.sh.run.tcloudbase.com'

/**
 * 通用 API 请求
 * 后端冷启动可能 8-12 秒，超时设 20 秒
 */
function apiRequest(path, opts) {
  if (!opts) opts = {}
  var method = opts.method || 'GET'
  var data = opts.data || null

  return new Promise(function (resolve) {
    wx.request({
      url: BASE_URL + path,
      method: method,
      data: data,
      header: {
        'Content-Type': 'application/json'
      },
      timeout: 20000,
      success: function (res) {
        var result = res.data
        if (result && result.error) {
          console.warn('[API] ' + method + ' ' + path + ' 业务错误: ' + result.error)
          resolve(null)
          return
        }
        resolve(result)
      },
      fail: function (err) {
        var errMsg = (err && err.errMsg) || 'unknown'
        console.warn('[API] ' + method + ' ' + path + ' 失败: ' + errMsg)
        resolve(null)
      }
    })
  })
}

var api = {
  get: function (path) { return apiRequest(path, { method: 'GET' }) },
  post: function (path, data) { return apiRequest(path, { method: 'POST', data: data }) },
  put: function (path, data) { return apiRequest(path, { method: 'PUT', data: data }) },
  delete: function (path, data) { return apiRequest(path, { method: 'DELETE', data: data }) }
}

module.exports = { apiRequest: apiRequest, api: api }
