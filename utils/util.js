/**
 * 通用工具函数
 */

const C = require('../config/constants')

const formatTime = date => {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = date.getHours()
  const minute = date.getMinutes()
  const second = date.getSeconds()
  return `${[year, month, day].map(formatNumber).join('/')} ${[hour, minute, second].map(formatNumber).join(':')}`
}

const formatNumber = n => {
  n = n.toString()
  return n[1] ? n : `0${n}`
}

/**
 * 格式化倒计时
 */
const formatCountdown = seconds => {
  if (seconds <= 0) return '00:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${formatNumber(m)}:${formatNumber(s)}`
}

/**
 * 格式化时长
 */
const formatDuration = seconds => {
  if (seconds < 60) return `${seconds}秒`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s > 0 ? `${m}分${s}秒` : `${m}分钟`
}

/**
 * 获取状态标签
 */
const getGameStatusBadge = status => {
  const map = {
    [C.GAME_STATUS.WAITING]: { text: '等待中', type: 'info' },
    [C.GAME_STATUS.READY]: { text: '准备中', type: 'warning' },
    [C.GAME_STATUS.PLAYING]: { text: '对战中', type: 'success' },
    [C.GAME_STATUS.PAUSED]: { text: '已暂停', type: 'warning' },
    [C.GAME_STATUS.ENDED]: { text: '已结束', type: 'muted' }
  }
  return map[status] || { text: status, type: 'muted' }
}

const getBombStatusBadge = status => {
  const map = {
    [C.BOMB_STATUS.IDLE]: { text: '未使用', type: 'muted' },
    [C.BOMB_STATUS.PLANTING]: { text: '安放中...', type: 'warning' },
    [C.BOMB_STATUS.PLANTED]: { text: '已安放', type: 'danger' },
    [C.BOMB_STATUS.DEFUSING]: { text: '拆除中...', type: 'info' },
    [C.BOMB_STATUS.EXPLODED]: { text: '已爆炸', type: 'danger' },
    [C.BOMB_STATUS.DEFUSED]: { text: '已拆除', type: 'success' }
  }
  return map[status] || { text: status, type: 'muted' }
}

const getReviveStatusBadge = status => {
  const map = {
    [C.REVIVE_STATUS.ACTIVE]: { text: '可用', type: 'success' },
    [C.REVIVE_STATUS.COOLDOWN]: { text: '冷却中', type: 'warning' }
  }
  return map[status] || { text: status, type: 'muted' }
}

const getPlayerStatusBadge = status => {
  const map = {
    [C.PLAYER_STATUS.ALIVE]: { text: '存活', type: 'success' },
    [C.PLAYER_STATUS.DEAD]: { text: '阵亡', type: 'danger' },
    [C.PLAYER_STATUS.REVIVING]: { text: '复活中', type: 'warning' },
    [C.PLAYER_STATUS.SPECTATING]: { text: '观战', type: 'muted' }
  }
  return map[status] || { text: status, type: 'muted' }
}

const getTeamLabel = team => {
  return team === C.TEAMS.RED ? '🔴 红方' : '🔵 蓝方'
}

const debounce = (fn, delay = 300) => {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

const deepClone = obj => JSON.parse(JSON.stringify(obj))

const generateId = () => {
  return `${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`
}

module.exports = {
  formatTime,
  formatNumber,
  formatCountdown,
  formatDuration,
  getGameStatusBadge,
  getBombStatusBadge,
  getReviveStatusBadge,
  getPlayerStatusBadge,
  getTeamLabel,
  debounce,
  deepClone,
  generateId
}
