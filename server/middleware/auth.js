/**
 * 认证中间件
 * 从请求头中解析微信用户身份
 * 小程序端通过 callContainer 会自动携带 X-WX-OPENID 等头部
 */
const pool = require('../db/mysql')

async function authMiddleware(req, res, next) {
  // 云托管会自动注入以下请求头
  const openid = req.headers['x-wx-openid'] || req.headers['x-wx-source'] || ''
  const appid = req.headers['x-wx-appid'] || ''

  if (openid) {
    req.openid = openid
    req.appid = appid
  }

  // 尝试从 body 中获取 openid（兼容非微信环境调用）
  if (!req.openid && req.body && req.body._openid) {
    req.openid = req.body._openid
  }

  // 仍然放行，具体路由可自行校验
  next()
}

/**
 * 要求管理员角色
 */
async function requireAdmin(req, res, next) {
  if (!req.openid) {
    return res.status(401).json({ error: '未登录' })
  }

  try {
    const [rows] = await pool.query(
      'SELECT role FROM users WHERE openid = ?',
      [req.openid]
    )
    if (rows.length === 0 || rows[0].role !== 'admin') {
      return res.status(403).json({ error: '无管理员权限' })
    }
    next()
  } catch (err) {
    next(err)
  }
}

module.exports = { authMiddleware, requireAdmin }
