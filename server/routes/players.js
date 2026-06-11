/**
 * 玩家路由 /api/players
 */
const express = require('express')
const router = express.Router()
const pool = require('../db/mysql')
const { authMiddleware } = require('../middleware/auth')

// GET /api/players/game/:gameId - 游戏内所有玩家
router.get('/game/:gameId', async (req, res, next) => {
  try {
    const [players] = await pool.query(
      'SELECT * FROM game_players WHERE game_id = ? ORDER BY score DESC',
      [req.params.gameId]
    )
    res.json({
      players: players.map(p => ({
        _id: p.id,
        gameId: p.game_id,
        openid: p.openid,
        team: p.team,
        status: p.status,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        revivesLeft: p.revives_left,
        joinedAt: p.joined_at
      }))
    })
  } catch (err) {
    next(err)
  }
})

// GET /api/players/status/:gameId - 我的游戏状态
router.get('/status/:gameId', authMiddleware, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM game_players WHERE game_id = ? AND openid = ?',
      [req.params.gameId, req.openid]
    )
    if (rows.length === 0) return res.json({ player: null })
    const p = rows[0]
    res.json({
      player: {
        _id: p.id,
        gameId: p.game_id,
        openid: p.openid,
        team: p.team,
        status: p.status,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        revivesLeft: p.revives_left
      }
    })
  } catch (err) {
    next(err)
  }
})

// POST /api/players/join - 加入游戏
router.post('/join', authMiddleware, async (req, res, next) => {
  try {
    const { gameId, team } = req.body

    // 检查游戏
    const [games] = await pool.query(
      "SELECT * FROM games WHERE id = ? AND status IN ('waiting', 'ready')",
      [gameId]
    )
    if (games.length === 0) return res.status(400).json({ error: '游戏不可加入' })

    // 检查是否已在
    const [existing] = await pool.query(
      'SELECT * FROM game_players WHERE game_id = ? AND openid = ?',
      [gameId, req.openid]
    )

    if (existing.length > 0) {
      await pool.query('UPDATE game_players SET team = ? WHERE id = ?', [team, existing[0].id])
    } else {
      const game = games[0]
      const config = typeof game.config === 'string' ? JSON.parse(game.config) : game.config
      const perPlayerRevives = config.per_player_revives || 3

      await pool.query(
        `INSERT INTO game_players (game_id, openid, team, revives_left)
         VALUES (?, ?, ?, ?)`,
        [gameId, req.openid, team, perPlayerRevives]
      )
    }

    // 更新人数
    const field = team === 'red' ? 'player_count_red' : 'player_count_blue'
    await pool.query(`UPDATE games SET ${field} = ${field} + 1 WHERE id = ?`, [gameId])

    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// POST /api/players/kill - 记录击杀
router.post('/kill', authMiddleware, async (req, res, next) => {
  try {
    const { gameId, killerId, victimId } = req.body

    // 更新击杀者
    await pool.query(
      'UPDATE game_players SET kills = kills + 1 WHERE game_id = ? AND openid = ?',
      [gameId, killerId]
    )

    // 更新被击杀者
    const [victims] = await pool.query(
      'SELECT * FROM game_players WHERE game_id = ? AND openid = ?',
      [gameId, victimId]
    )

    if (victims.length > 0) {
      const v = victims[0]

      // 检查复活次数
      const [games] = await pool.query('SELECT * FROM games WHERE id = ?', [gameId])
      const game = games[0]
      const teamRemaining = v.team === 'red' ? game.revive_remaining_red : game.revive_remaining_blue

      if (v.revives_left > 0 && teamRemaining > 0) {
        await pool.query(
          "UPDATE game_players SET status = 'dead', deaths = deaths + 1 WHERE id = ?",
          [v.id]
        )
      } else {
        await pool.query(
          "UPDATE game_players SET status = 'spectating', deaths = deaths + 1 WHERE id = ?",
          [v.id]
        )
      }
    }

    // 更新队伍击杀数
    const [killer] = await pool.query(
      'SELECT team FROM game_players WHERE game_id = ? AND openid = ?',
      [gameId, killerId]
    )
    if (killer.length > 0) {
      const field = killer[0].team === 'red' ? 'kills_red' : 'kills_blue'
      await pool.query(`UPDATE games SET ${field} = ${field} + 1 WHERE id = ?`, [gameId])
    }

    // 记录事件
    await pool.query(
      'INSERT INTO game_events (game_id, type, player_id, data) VALUES (?, ?, ?, ?)',
      [gameId, 'kill', killerId, JSON.stringify({ targetId: victimId })]
    )

    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// POST /api/players/revive - 复活
router.post('/revive', authMiddleware, async (req, res, next) => {
  try {
    const { gameId, revivePointId } = req.body

    const [players] = await pool.query(
      "SELECT * FROM game_players WHERE game_id = ? AND openid = ? AND status = 'dead'",
      [gameId, req.openid]
    )
    if (players.length === 0) return res.status(400).json({ error: '无需复活' })

    const player = players[0]
    if (player.revives_left <= 0) return res.status(400).json({ error: '复活次数已用尽' })

    // 扣减复活次数
    await pool.query(
      "UPDATE game_players SET status = 'alive', revives_left = revives_left - 1 WHERE id = ?",
      [player.id]
    )

    // 扣减队伍复活次数
    const teamField = player.team === 'red' ? 'revive_remaining_red' : 'revive_remaining_blue'
    await pool.query(`UPDATE games SET ${teamField} = ${teamField} - 1 WHERE id = ?`, [gameId])

    // 复活点冷却
    if (revivePointId) {
      const [points] = await pool.query('SELECT * FROM revive_points WHERE id = ?', [revivePointId])
      if (points.length > 0) {
        const cooldown = points[0].cooldown_seconds || 30
        await pool.query(
          "UPDATE revive_points SET status = 'cooldown', cooldown_until = DATE_ADD(NOW(), INTERVAL ? SECOND) WHERE id = ?",
          [cooldown, revivePointId]
        )
      }
    }

    // 记录事件
    await pool.query(
      'INSERT INTO game_events (game_id, type, player_id, data) VALUES (?, ?, ?, ?)',
      [gameId, 'revive_success', req.openid, JSON.stringify({ revivePointId })]
    )

    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

module.exports = router
