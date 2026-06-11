/**
 * 校验工具
 * ==========================================
 */

const C = require('../config/constants')

const validator = {

  /**
   * 校验游戏创建参数
   */
  validateGameCreate(params) {
    const errors = []

    if (!params.mode) {
      errors.push('请选择游戏模式')
    } else if (!Object.values(C.GAME_MODES).includes(params.mode)) {
      errors.push('无效的游戏模式')
    }

    if (params.mode === C.GAME_MODES.BOMB) {
      const { plant_seconds, bomb_timer_seconds, defuse_seconds } = params.config || {}
      if (plant_seconds !== undefined && (plant_seconds < 1 || plant_seconds > 30)) {
        errors.push('安放读条时长需在 1-30 秒之间')
      }
      if (bomb_timer_seconds !== undefined && (bomb_timer_seconds < 10 || bomb_timer_seconds > 300)) {
        errors.push('炸弹倒计时需在 10-300 秒之间')
      }
      if (defuse_seconds !== undefined && (defuse_seconds < 1 || defuse_seconds > 30)) {
        errors.push('拆除读条时长需在 1-30 秒之间')
      }
    }

    if (params.mode === C.GAME_MODES.REVIVE) {
      const { team_total_revives, per_player_revives, cooldown_seconds } = params.config || {}
      if (team_total_revives !== undefined && (team_total_revives < 0 || team_total_revives > 100)) {
        errors.push('队伍总复活次数需在 0-100 之间')
      }
      if (per_player_revives !== undefined && (per_player_revives < 0 || per_player_revives > 20)) {
        errors.push('每人复活次数需在 0-20 之间')
      }
      if (cooldown_seconds !== undefined && (cooldown_seconds < 0 || cooldown_seconds > 300)) {
        errors.push('复活点冷却时间需在 0-300 秒之间')
      }
    }

    if (params.mode === C.GAME_MODES.DEATHMATCH) {
      const { kill_target, time_limit_seconds } = params.config || {}
      if (kill_target !== undefined && (kill_target < 5 || kill_target > 500)) {
        errors.push('击杀目标数需在 5-500 之间')
      }
      if (time_limit_seconds !== undefined && (time_limit_seconds < 60 || time_limit_seconds > 3600)) {
        errors.push('时间限制需在 60-3600 秒之间')
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  },

  /**
   * 校验复活点参数
   */
  validateRevivePoint(params) {
    const errors = []

    if (!params.label || params.label.trim().length === 0) {
      errors.push('请输入复活点位置名称')
    }
    if (params.label && params.label.length > 20) {
      errors.push('位置名称不能超过20个字符')
    }
    if (params.cooldown_seconds !== undefined &&
        (params.cooldown_seconds < 0 || params.cooldown_seconds > 600)) {
      errors.push('冷却时间需在 0-600 秒之间')
    }

    return {
      valid: errors.length === 0,
      errors
    }
  },

  /**
   * 校验炸弹配置
   */
  validateBombConfig(params) {
    const errors = []

    if (params.plant_seconds !== undefined &&
        (params.plant_seconds < 1 || params.plant_seconds > 30)) {
      errors.push('安放读条时长需在 1-30 秒之间')
    }
    if (params.bomb_timer_seconds !== undefined &&
        (params.bomb_timer_seconds < 10 || params.bomb_timer_seconds > 600)) {
      errors.push('炸弹倒计时需在 10-600 秒之间')
    }
    if (params.defuse_seconds !== undefined &&
        (params.defuse_seconds < 1 || params.defuse_seconds > 30)) {
      errors.push('拆除读条时长需在 1-30 秒之间')
    }

    return {
      valid: errors.length === 0,
      errors
    }
  },

  /**
   * 通用非空校验
   */
  required(value, fieldName) {
    if (value === undefined || value === null || value === '') {
      return `${fieldName}不能为空`
    }
    return null
  },

  /**
   * 范围校验
   */
  range(value, min, max, fieldName) {
    if (value < min || value > max) {
      return `${fieldName}需在 ${min}-${max} 之间`
    }
    return null
  }
}

module.exports = validator
