/**
 * 状态机工具
 * ==========================================
 * 通用状态机，支持状态转移校验、回调触发
 */

class StateMachine {
  /**
   * @param {object} config
   * @param {string} config.initial - 初始状态
   * @param {object} config.transitions - 状态转移规则 { state: [allowedNextStates] }
   * @param {object} config.onTransition - 状态转移回调 { nextState: (from, to, data) => {} }
   */
  constructor(config) {
    this.current = config.initial
    this.transitions = config.transitions || {}
    this.onTransition = config.onTransition || {}
    this.history = [{ state: config.initial, timestamp: Date.now() }]
  }

  /**
   * 获取当前状态
   */
  getState() {
    return this.current
  }

  /**
   * 尝试转移到新状态
   * @param {string} newState
   * @param {*} data - 传递给回调的数据
   * @returns {boolean} 是否转移成功
   */
  transitionTo(newState, data = null) {
    const allowed = this.transitions[this.current] || []

    if (!allowed.includes(newState)) {
      console.error(
        `状态转移不允许: ${this.current} → ${newState}`,
        `允许的目标状态: [${allowed.join(', ')}]`
      )
      return false
    }

    const from = this.current
    this.current = newState
    this.history.push({ state: newState, timestamp: Date.now(), data })

    // 触发转移回调
    const callback = this.onTransition[newState]
    if (typeof callback === 'function') {
      callback(from, newState, data)
    }

    // 触发通用回调
    const anyCallback = this.onTransition['*']
    if (typeof anyCallback === 'function') {
      anyCallback(from, newState, data)
    }

    return true
  }

  /**
   * 检查是否可以转移到目标状态
   * @param {string} targetState
   */
  canTransitionTo(targetState) {
    const allowed = this.transitions[this.current] || []
    return allowed.includes(targetState)
  }

  /**
   * 强制设置状态（跳过转移规则校验）
   * @param {string} state
   */
  forceState(state) {
    this.history.push({
      state,
      timestamp: Date.now(),
      forced: true,
      from: this.current
    })
    this.current = state
  }

  /**
   * 获取历史记录
   */
  getHistory() {
    return [...this.history]
  }

  /**
   * 重置状态机
   * @param {string} state
   */
  reset(state) {
    this.current = state
    this.history = [{ state, timestamp: Date.now() }]
  }
}

/**
 * 创建游戏状态机
 */
function createGameStateMachine(onChange) {
  const C = require('../config/constants')
  return new StateMachine({
    initial: C.GAME_STATUS.WAITING,
    transitions: C.GAME_TRANSITIONS,
    onTransition: {
      [C.GAME_STATUS.READY]: (from, to) => {
        if (onChange) onChange('ready', { from, to })
      },
      [C.GAME_STATUS.PLAYING]: (from, to) => {
        if (onChange) onChange('playing', { from, to })
      },
      [C.GAME_STATUS.PAUSED]: (from, to) => {
        if (onChange) onChange('paused', { from, to })
      },
      [C.GAME_STATUS.ENDED]: (from, to) => {
        if (onChange) onChange('ended', { from, to })
      }
    }
  })
}

/**
 * 创建炸弹状态机
 */
function createBombStateMachine(onChange) {
  const C = require('../config/constants')
  return new StateMachine({
    initial: C.BOMB_STATUS.IDLE,
    transitions: C.BOMB_TRANSITIONS,
    onTransition: {
      [C.BOMB_STATUS.PLANTING]: (from, to, data) => {
        if (onChange) onChange('planting', { from, to, data })
      },
      [C.BOMB_STATUS.PLANTED]: (from, to, data) => {
        if (onChange) onChange('planted', { from, to, data })
      },
      [C.BOMB_STATUS.DEFUSING]: (from, to, data) => {
        if (onChange) onChange('defusing', { from, to, data })
      },
      [C.BOMB_STATUS.EXPLODED]: (from, to, data) => {
        if (onChange) onChange('exploded', { from, to, data })
      },
      [C.BOMB_STATUS.DEFUSED]: (from, to, data) => {
        if (onChange) onChange('defused', { from, to, data })
      }
    }
  })
}

module.exports = {
  StateMachine,
  createGameStateMachine,
  createBombStateMachine
}
