/**
 * 游戏路由 /api/games
 */
const express = require('express')
const router = express.Router()
const pool = require('../db/mysql')
const { authMiddleware, requireAdmin } = require('../middleware/auth')

// 常量
const GAME_STATUS = { WAITING: 'waiting', READY: 'ready', PLAYING: 'playing', PAUSED: 'paused', ENDED: 'ended' }
const BOMB_STATUS = { IDLE: 'idle' }
const REVIVE_STATUS = { ACTIVE: 'active' }

// GET /api/games/active - 进行中的游戏
router.get('/active', async (req, res, next) => {
  try {
    const [games] = await pool.query(
      `SELECT id, mode, status, config, score_red, score_blue,
              kills_red, kills_blue, player_count_red, player_count_blue,
              revive_remaining_red, revive_remaining_blue,
              bomb_status, bomb_planted_by, bomb_planted_at,
              created_at, started_at, winner
       FROM games
       WHERE status IN ('waiting', 'ready', 'playing')
       ORDER BY created_at DESC`
    )
    res.json({ games: games.map(formatGame) })
  } catch (err) {
    next(err)
  }
})

// GET /api/games/history - 历史游戏
router.get('/history', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 20
    const [games] = await pool.query(
      'SELECT * FROM games WHERE status = ? ORDER BY ended_at DESC LIMIT ?',
      [GAME_STATUS.ENDED, limit]
    )
    res.json({ games: games.map(formatGame) })
  } catch (err) {
    next(err)
  }
})

// GET /api/games/:id - 游戏详情
router.get('/:id', async (req, res, next) => {
  try {
    const [games] = await pool.query('SELECT * FROM games WHERE id = ?', [req.params.id])
    if (games.length === 0) return res.status(404).json({ error: '游戏不存在' })
    res.json({ game: formatGame(games[0]) })
  } catch (err) {
    next(err)
  }
})

// POST /api/games - 创建游戏（管理员）
router.post('/', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { mode, config = {} } = req.body

    // 合并默认配置
    const defaultConfigs = {
      bomb: { plant_seconds: 5, bomb_timer_seconds: 30, defuse_seconds: 8 },
      revive: { team_total_revives: 10, per_player_revives: 3, cooldown_seconds: 30, invincible_seconds: 0 },
      deathmatch: { kill_target: 50, time_limit_seconds: 600, respawn_enabled: true, respawn_seconds: 5 }
    }
    const mergedConfig = { ...(defaultConfigs[mode] || {}), ...config }

    const reviveRemaining = mode === 'revive'
      ? mergedConfig.team_total_revives || 10
      : 0

    const [result] = await pool.query(
      `INSERT INTO games (mode, status, config, created_by,
        revive_remaining_red, revive_remaining_blue, bomb_status)
       VALUES (?, 'waiting', ?, ?, ?, ?, 'idle')`,
      [mode, JSON.stringify(mergedConfig), req.openid, reviveRemaining, reviveRemaining]
    )

    // 重置道具状态
    await resetProps(mode)

    const gameId = result.insertId
    res.json({ success: true, gameId })
  } catch (err) {
    next(err)
  }
})

// PUT /api/games/:id/start - 开始游戏
router.put('/:id/start', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    await pool.query(
      'UPDATE games SET status = ?, started_at = NOW() WHERE id = ? AND status = ?',
      [GAME_STATUS.PLAYING, req.params.id, GAME_STATUS.WAITING]
    )

    // 记录事件
    await pool.query(
      'INSERT INTO game_events (game_id, type, data) VALUES (?, ?, ?)',
      [req.params.id, 'game_start', '{}']
    )

    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// PUT /api/games/:id/end - 结束游戏
router.put('/:id/end', authMiddleware, async (req, res, next) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    const gameId = req.params.id
    const { reason = 'normal' } = req.body

    // 获取游戏和玩家数据
    const [games] = await conn.query('SELECT * FROM games WHERE id = ?', [gameId])
    if (games.length === 0) { await conn.rollback(); return res.status(404).json({ error: '游戏不存在' }) }
    const game = games[0]

    const [players] = await conn.query('SELECT * FROM game_players WHERE game_id = ?', [gameId])

    // 计算积分
    const SCORE = { kill: 10, death: -2, win_bonus: 30, lose_penalty: -5, draw_bonus: 10 }
    let redScore = 0, blueScore = 0, redKills = 0, blueKills = 0
    let winner = 'draw'

    for (const p of players) {
      const killScore = p.kills * SCORE.kill
      const deathScore = p.deaths * SCORE.death
      const baseScore = killScore + deathScore

      if (p.team === 'red') { redScore += baseScore; redKills += p.kills }
      else { blueScore += baseScore; blueKills += p.kills }
    }

    // 判定胜负
    if (game.mode === 'bomb') {
      const [events] = await conn.query(
        'SELECT type FROM game_events WHERE game_id = ? AND type IN (?, ?) ORDER BY created_at DESC LIMIT 1',
        [gameId, 'bomb_exploded', 'bomb_defused']
      )
      if (events.length > 0) {
        winner = events[0].type === 'bomb_exploded' ? 'red' : 'blue'
      }
    }
    if (winner === 'draw') {
      if (redScore > blueScore) winner = 'red'
      else if (blueScore > redScore) winner = 'blue'
    }

    // 加胜负奖励
    for (const p of players) {
      let bonus = SCORE.draw_bonus
      if (winner === p.team) bonus = SCORE.win_bonus
      else if (winner !== 'draw') bonus = SCORE.lose_penalty

      const total = (p.kills * SCORE.kill) + (p.deaths * SCORE.death) + bonus

      // 更新玩家本局得分
      await conn.query('UPDATE game_players SET score = ? WHERE id = ?', [total, p.id])

      // 更新用户总数据
      await conn.query(
        `UPDATE users SET total_score = total_score + ?, total_games = total_games + 1,
         wins = wins + ?, losses = losses + ?, kills = kills + ?, deaths = deaths + ?
         WHERE openid = ?`,
        [total, winner === p.team ? 1 : 0, winner !== p.team && winner !== 'draw' ? 1 : 0, p.kills, p.deaths, p.openid]
      )

      // 写入排名
      await conn.query(
        `INSERT INTO rankings (openid, game_id, mode, team, score, kills, deaths, is_win)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.openid, gameId, game.mode, p.team, total, p.kills, p.deaths, winner === p.team ? 1 : 0]
      )
    }

    // 更新游戏
    await conn.query(
      `UPDATE games SET status = 'ended', winner = ?, ended_at = NOW(),
       score_red = ?, score_blue = ?, kills_red = ?, kills_blue = ? WHERE id = ?`,
      [winner, redScore, blueScore, redKills, blueKills, gameId]
    )

    // 记录结束事件
    await conn.query(
      'INSERT INTO game_events (game_id, type, data) VALUES (?, ?, ?)',
      [gameId, 'game_end', JSON.stringify({ reason, winner })]
    )

    await conn.commit()
    res.json({ success: true, winner, score: { red: redScore, blue: blueScore } })
  } catch (err) {
    await conn.rollback()
    next(err)
  } finally {
    conn.release()
  }
})

// PUT /api/games/:id/pause - 暂停/恢复
router.put('/:id/pause', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { action } = req.body
    const status = action === 'pause' ? GAME_STATUS.PAUSED : GAME_STATUS.PLAYING
    await pool.query('UPDATE games SET status = ? WHERE id = ?', [status, req.params.id])

    await pool.query(
      'INSERT INTO game_events (game_id, type, data) VALUES (?, ?, ?)',
      [req.params.id, action === 'pause' ? 'admin_pause' : 'admin_resume', '{}']
    )

    res.json({ success: true, status })
  } catch (err) {
    next(err)
  }
})

// 格式化输出
function formatGame(g) {
  return {
    _id: g.id,
    gameId: g.id,
    mode: g.mode,
    status: g.status,
    config: typeof g.config === 'string' ? JSON.parse(g.config) : g.config,
    createdBy: g.created_by,
    createdAt: g.created_at,
    startedAt: g.started_at,
    endedAt: g.ended_at,
    winner: g.winner,
    score: { red: g.score_red, blue: g.score_blue },
    kills: { red: g.kills_red, blue: g.kills_blue },
    playerCount: { red: g.player_count_red, blue: g.player_count_blue },
    reviveRemaining: { red: g.revive_remaining_red, blue: g.revive_remaining_blue },
    bomb: {
      status: g.bomb_status || 'idle',
      planted_by: g.bomb_planted_by,
      planted_at: g.bomb_planted_at
    }
  }
}

// 重置道具
async function resetProps(mode) {
  if (mode === 'bomb') {
    await pool.query(
      "UPDATE bomb_configs SET status = 'idle', planted_by = NULL, planted_at = NULL, game_id = NULL"
    )
  }
  if (mode === 'revive') {
    await pool.query("UPDATE revive_points SET status = 'active', cooldown_until = NULL")
  }
}

module.exports = router
