/**
 * 真人CS场地管理系统 - Express 服务入口
 * 部署于微信云托管 CloudBase Run
 */
const express = require('express')
const cors = require('cors')

const authRoutes = require('./routes/auth')
const gameRoutes = require('./routes/games')
const playerRoutes = require('./routes/players')
const propRoutes = require('./routes/props')
const rankingRoutes = require('./routes/rankings')

const app = express()
const PORT = process.env.PORT || 80

// 中间件
app.use(cors())
app.use(express.json())

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ ok: true, version: '3.3.0', timestamp: new Date().toISOString() })
})

// 路由
app.use('/api/auth', authRoutes)
app.use('/api/games', gameRoutes)
app.use('/api/players', playerRoutes)
app.use('/api/props', propRoutes)
app.use('/api/rankings', rankingRoutes)

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('Server error:', err)
  res.status(500).json({ error: err.message || '服务器内部错误' })
})

app.listen(PORT, () => {
  console.log(`✅ BattleProgram Server running on port ${PORT}`)
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`)
})
