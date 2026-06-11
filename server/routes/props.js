/**
 * 道具路由 /api/props
 */
const express = require('express')
const router = express.Router()
const pool = require('../db/mysql')
const { authMiddleware, requireAdmin } = require('../middleware/auth')
const { v4: uuidv4 } = require('uuid')

// ==================== 炸弹配置 ====================

// GET /api/props/bomb - 获取炸弹配置
router.get('/bomb', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM bomb_configs LIMIT 1')
    if (rows.length === 0) return res.json({ bomb: null })
    res.json({ bomb: rows[0] })
  } catch (err) {
    next(err)
  }
})

// POST /api/props/bomb - 创建/更新炸弹配置
router.post('/bomb', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { plant_seconds = 5, bomb_timer_seconds = 30, defuse_seconds = 8 } = req.body
    const [existing] = await pool.query('SELECT * FROM bomb_configs LIMIT 1')

    let bomb
    if (existing.length > 0) {
      await pool.query(
        `UPDATE bomb_configs SET plant_seconds = ?, bomb_timer_seconds = ?,
         defuse_seconds = ?, updated_at = NOW() WHERE id = ?`,
        [plant_seconds, bomb_timer_seconds, defuse_seconds, existing[0].id]
      )
      bomb = { ...existing[0], plant_seconds, bomb_timer_seconds, defuse_seconds }
    } else {
      const qrCodeId = `bomb_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`
      const [result] = await pool.query(
        `INSERT INTO bomb_configs (qr_code_id, plant_seconds, bomb_timer_seconds, defuse_seconds)
         VALUES (?, ?, ?, ?)`,
        [qrCodeId, plant_seconds, bomb_timer_seconds, defuse_seconds]
      )
      bomb = { id: result.insertId, qr_code_id: qrCodeId, plant_seconds, bomb_timer_seconds, defuse_seconds, status: 'idle' }
    }

    res.json({ success: true, bomb })
  } catch (err) {
    next(err)
  }
})

// PUT /api/props/bomb/reset - 重置炸弹
router.put('/bomb/reset', authMiddleware, async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE bomb_configs SET status = 'idle', planted_by = NULL, planted_at = NULL, game_id = NULL"
    )
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// PUT /api/props/bomb/status - 更新炸弹状态
router.put('/bomb/status', authMiddleware, async (req, res, next) => {
  try {
    const { status, planted_by, game_id } = req.body
    const updates = { status }
    if (planted_by !== undefined) updates.planted_by = planted_by
    if (game_id !== undefined) updates.game_id = game_id
    if (status === 'planted') updates.planted_at = new Date()

    const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ')
    const values = Object.values(updates)

    await pool.query(`UPDATE bomb_configs SET ${fields} WHERE 1=1 LIMIT 1`, values)
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// ==================== 复活点管理 ====================

// GET /api/props/revive-points - 获取所有复活点
router.get('/revive-points', async (req, res, next) => {
  try {
    const [points] = await pool.query('SELECT * FROM revive_points ORDER BY created_at')
    res.json({ points })
  } catch (err) {
    next(err)
  }
})

// POST /api/props/revive-points - 添加复活点
router.post('/revive-points', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { label = '未命名', cooldown_seconds = 30 } = req.body
    const qrCodeId = `revive_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`

    const [result] = await pool.query(
      `INSERT INTO revive_points (qr_code_id, label, cooldown_seconds) VALUES (?, ?, ?)`,
      [qrCodeId, label, cooldown_seconds]
    )

    res.json({ success: true, point: { id: result.insertId, qr_code_id: qrCodeId, label, cooldown_seconds, status: 'active' } })
  } catch (err) {
    next(err)
  }
})

// PUT /api/props/revive-points/:id - 更新复活点
router.put('/revive-points/:id', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { label, cooldown_seconds } = req.body
    await pool.query(
      'UPDATE revive_points SET label = ?, cooldown_seconds = ?, updated_at = NOW() WHERE id = ?',
      [label, cooldown_seconds, req.params.id]
    )
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/props/revive-points/:id - 删除复活点
router.delete('/revive-points/:id', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM revive_points WHERE id = ?', [req.params.id])
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// PUT /api/props/revive-points/reset-all - 重置所有复活点
router.put('/revive-points/reset-all', authMiddleware, async (req, res, next) => {
  try {
    await pool.query("UPDATE revive_points SET status = 'active', cooldown_until = NULL")
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

module.exports = router
