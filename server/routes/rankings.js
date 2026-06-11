/**
 * 排名路由 /api/rankings
 */
const express = require('express')
const router = express.Router()
const pool = require('../db/mysql')

// GET /api/rankings - 获取排名
router.get('/', async (req, res, next) => {
  try {
    const { mode, limit = 50 } = req.query

    if (mode) {
      // 按模式排名
      const [rows] = await pool.query(
        `SELECT openid, SUM(score) as total_score, SUM(kills) as total_kills,
                SUM(deaths) as total_deaths, COUNT(*) as total_games,
                SUM(is_win) as wins, COUNT(*) - SUM(is_win) as losses
         FROM rankings
         WHERE mode = ?
         GROUP BY openid
         ORDER BY total_score DESC
         LIMIT ?`,
        [mode, parseInt(limit)]
      )
      return res.json({ rankings: rows })
    }

    // 总排名
    const [rows] = await pool.query(
      `SELECT openid, nick_name, avatar_url, total_score, total_games,
              wins, losses, kills, deaths
       FROM users
       ORDER BY total_score DESC
       LIMIT ?`,
      [parseInt(limit)]
    )
    res.json({ rankings: rows })
  } catch (err) {
    next(err)
  }
})

module.exports = router
