/**
 * MySQL 连接池
 */
const mysql = require('mysql2/promise')

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  port: parseInt(process.env.MYSQL_PORT || '3306'),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || 'kvMYm93r',
  database: process.env.MYSQL_DATABASE || 'battle_program',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
})

// 测试连接
pool.getConnection()
  .then(conn => {
    console.log('✅ MySQL 连接成功')
    conn.release()
  })
  .catch(err => {
    console.error('❌ MySQL 连接失败:', err.message)
  })

module.exports = pool
