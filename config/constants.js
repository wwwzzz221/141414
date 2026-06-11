/**
 * 真人CS场地管理系统 - 全局常量配置
 * ==========================================
 * 包含：状态枚举、游戏模式定义、积分规则、道具配置等
 */

// ==================== 游戏模式 ====================
const GAME_MODES = {
  BOMB: 'bomb',           // 爆破模式
  REVIVE: 'revive',       // 可复活团队模式
  DEATHMATCH: 'deathmatch' // 团队竞技/死斗模式
}

const GAME_MODE_LABELS = {
  bomb: '爆破模式',
  revive: '可复活团队模式',
  deathmatch: '团队竞技/死斗模式'
}

// ==================== 游戏状态机 ====================
const GAME_STATUS = {
  WAITING: 'waiting',       // 等待玩家加入
  READY: 'ready',           // 准备开始（倒计时）
  PLAYING: 'playing',       // 对战中
  PAUSED: 'paused',         // 暂停（管理员操作）
  ENDED: 'ended'            // 已结束
}

// 游戏状态转移规则
const GAME_TRANSITIONS = {
  waiting: ['ready', 'ended'],     // 管理员开始游戏 或 取消
  ready: ['playing', 'waiting'],   // 倒计时结束 或 取消
  playing: ['paused', 'ended'],    // 管理员暂停 或 游戏结束
  paused: ['playing', 'ended'],    // 恢复 或 强制结束
  ended: []                         // 终态
}

// ==================== 炸弹状态机（爆破模式） ====================
const BOMB_STATUS = {
  IDLE: 'idle',             // 未使用
  PLANTING: 'planting',     // 安放读条中
  PLANTED: 'planted',       // 已安放，倒计时中
  DEFUSING: 'defusing',     // 拆除读条中
  EXPLODED: 'exploded',     // 已爆炸
  DEFUSED: 'defused'        // 已拆除
}

const BOMB_TRANSITIONS = {
  idle: ['planting'],
  planting: ['planted', 'idle'],    // 读条完成 或 被打断
  planted: ['defusing', 'exploded'], // 开始拆除 或 倒计时结束
  defusing: ['defused', 'planted'],  // 拆除成功 或 被打断
  exploded: ['idle'],                // 下局重置
  defused: ['idle']                  // 下局重置
}

// ==================== 复活点状态机 ====================
const REVIVE_STATUS = {
  ACTIVE: 'active',         // 可用
  COOLDOWN: 'cooldown'      // 冷却中
}

// ==================== 玩家状态机 ====================
const PLAYER_STATUS = {
  ALIVE: 'alive',           // 存活
  DEAD: 'dead',             // 阵亡
  REVIVING: 'reviving',     // 复活中
  SPECTATING: 'spectating'  // 观战（用尽复活次数）
}

const PLAYER_TRANSITIONS = {
  alive: ['dead'],
  dead: ['reviving', 'spectating'],
  reviving: ['alive', 'dead'],  // 复活成功 或 被打断
  spectating: []                 // 终态
}

// ==================== 队伍 ====================
const TEAMS = {
  RED: 'red',     // 红方（攻方/队伍A）
  BLUE: 'blue'    // 蓝方（守方/队伍B）
}

// ==================== 用户角色 ====================
const USER_ROLES = {
  ADMIN: 'admin',     // 场地管理员
  PLAYER: 'player'    // 玩家
}

// ==================== 游戏事件类型 ====================
const EVENT_TYPES = {
  // 通用事件
  GAME_START: 'game_start',
  GAME_END: 'game_end',
  PLAYER_JOIN: 'player_join',
  PLAYER_LEAVE: 'player_leave',
  KILL: 'kill',
  SUICIDE: 'suicide',

  // 爆破模式事件
  BOMB_PLANT_START: 'bomb_plant_start',
  BOMB_PLANTED: 'bomb_planted',
  BOMB_PLANT_INTERRUPT: 'bomb_plant_interrupt',
  BOMB_DEFUSE_START: 'bomb_defuse_start',
  BOMB_DEFUSED: 'bomb_defused',
  BOMB_DEFUSE_INTERRUPT: 'bomb_defuse_interrupt',
  BOMB_EXPLODED: 'bomb_exploded',

  // 复活模式事件
  REVIVE_START: 'revive_start',
  REVIVE_SUCCESS: 'revive_success',
  REVIVE_INTERRUPT: 'revive_interrupt',
  REVIVE_EXHAUSTED: 'revive_exhausted',

  // 管理事件
  ADMIN_PAUSE: 'admin_pause',
  ADMIN_RESUME: 'admin_resume',
  ADMIN_FORCE_END: 'admin_force_end'
}

// ==================== 积分规则 ====================
const SCORE_RULES = {
  // 通用
  kill: 10,               // 击杀得分
  death: -2,               // 死亡扣分
  suicide: -5,             // 自杀扣分
  win_bonus: 30,           // 胜方奖励
  lose_penalty: -5,        // 负方扣分
  draw_bonus: 10,          // 平局奖励

  // 爆破模式专属
  bomb_plant: 15,          // 成功安放炸弹
  bomb_defuse: 20,         // 成功拆除炸弹
  bomb_explode_kill: 5,    // 炸弹炸死敌人（每人）

  // 复活模式专属
  revive_teammate: 8,      // 复活队友
  deny_revive: 5,          // 阻止敌方复活

  // 团队竞技专属
  kill_streak_3: 5,        // 三连杀额外加分
  kill_streak_5: 10,       // 五连杀额外加分
  kill_streak_10: 25,      // 十连杀额外加分
  first_blood: 5           // 首杀
}

// ==================== 默认道具配置 ====================
const DEFAULT_BOMB_CONFIG = {
  plant_seconds: 5,        // 安放读条时长（秒）
  bomb_timer_seconds: 30,  // 炸弹倒计时（秒）
  defuse_seconds: 8        // 拆除读条时长（秒）
}

const DEFAULT_REVIVE_CONFIG = {
  cooldown_seconds: 30,    // 复活点冷却时间（秒）
  revive_seconds: 3,       // 复活读条时间（秒）
  invincible_seconds: 0,   // 复活后无敌时间（秒）
  team_total_revives: 10,  // 每队总复活次数
  per_player_revives: 3    // 每人最大复活次数
}

const DEFAULT_DEATHMATCH_CONFIG = {
  kill_target: 50,         // 击杀目标数
  time_limit_seconds: 600, // 时间限制（秒），10分钟
  respawn_enabled: true,   // 是否启用复活
  respawn_seconds: 5       // 复活等待时间（秒）
}

// ==================== 二维码道具类型 ====================
const PROP_TYPES = {
  BOMB: 'bomb',           // 炸弹二维码
  REVIVE: 'revive'        // 复活点二维码
}

module.exports = {
  GAME_MODES,
  GAME_MODE_LABELS,
  GAME_STATUS,
  GAME_TRANSITIONS,
  BOMB_STATUS,
  BOMB_TRANSITIONS,
  REVIVE_STATUS,
  PLAYER_STATUS,
  PLAYER_TRANSITIONS,
  TEAMS,
  USER_ROLES,
  EVENT_TYPES,
  SCORE_RULES,
  DEFAULT_BOMB_CONFIG,
  DEFAULT_REVIVE_CONFIG,
  DEFAULT_DEATHMATCH_CONFIG,
  PROP_TYPES
}
