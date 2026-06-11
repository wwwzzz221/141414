/**
 * 认证路由 /api/auth
 */
const express = require('express')
const router = express.Router()
const pool = require('../db/mysql')
const { authMiddleware } = require('../middleware/auth')

// POST /api/auth/login - 登录/注册
router.post('/login', authMiddleware, async (req, res, next) => {
  try {
    const openid = req.openid
    if (!openid) {
      return res.status(400).json({ error: '无法获取用户身份' })
    }

    // 查找用户
    const [users] = await pool.query('SELECT * FROM users WHERE openid = ?', [openid])

    let user
    if (users.length === 0) {
      // 新用户注册
      const [result] = await pool.query(
        'INSERT INTO users (openid, role) VALUES (?, ?)',
        [openid, 'player']
      )
      user = {
        id: result.insertId,
        openid,
        role: 'player',
        nick_name: '',
        avatar_url: '',
        total_score: 0,
        total_games: 0
      }
    } else {
      user = users[0]
      // 更新最后登录时间
      await pool.query('UPDATE users SET updated_at = NOW() WHERE id = ?', [user.id])
    }

    res.json({ openid, user })
  } catch (err) {
    next(err)
  }
})

// PUT /api/auth/role - 设置角色
router.put('/role', authMiddleware, async (req, res, next) => {
  try {
    const { role } = req.body
    if (!['admin', 'player'].includes(role)) {
      return res.status(400).json({ error: '无效角色' })
    }

    await pool.query('UPDATE users SET role = ? WHERE openid = ?', [role, req.openid])
    res.json({ success: true, role })
  } catch (err) {
    next(err)
  }
})

module.exports = router
