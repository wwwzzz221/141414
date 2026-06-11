-- ==========================================
-- 真人CS场地管理系统 - MySQL 数据库初始化
-- 数据库名: battle_program
-- ==========================================

CREATE DATABASE IF NOT EXISTS battle_program DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE battle_program;

-- ==================== 用户表 ====================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  openid VARCHAR(64) NOT NULL UNIQUE COMMENT '微信openid',
  role ENUM('admin', 'player') DEFAULT 'player' COMMENT '角色',
  nick_name VARCHAR(64) DEFAULT '' COMMENT '昵称',
  avatar_url VARCHAR(512) DEFAULT '' COMMENT '头像',
  total_score INT DEFAULT 0 COMMENT '总积分',
  total_games INT DEFAULT 0 COMMENT '总场次',
  wins INT DEFAULT 0 COMMENT '胜场',
  losses INT DEFAULT 0 COMMENT '负场',
  kills INT DEFAULT 0 COMMENT '总击杀',
  deaths INT DEFAULT 0 COMMENT '总死亡',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_openid (openid),
  INDEX idx_total_score (total_score DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- ==================== 游戏会话表 ====================
CREATE TABLE IF NOT EXISTS games (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mode ENUM('bomb', 'revive', 'deathmatch') NOT NULL COMMENT '游戏模式',
  status ENUM('waiting', 'ready', 'playing', 'paused', 'ended') DEFAULT 'waiting' COMMENT '游戏状态',
  config JSON NOT NULL COMMENT '模式配置',
  created_by VARCHAR(64) NOT NULL COMMENT '创建者openid',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  started_at DATETIME NULL COMMENT '开始时间',
  ended_at DATETIME NULL COMMENT '结束时间',
  winner ENUM('red', 'blue', 'draw') NULL COMMENT '胜方',
  score_red INT DEFAULT 0 COMMENT '红方积分',
  score_blue INT DEFAULT 0 COMMENT '蓝方积分',
  kills_red INT DEFAULT 0 COMMENT '红方击杀',
  kills_blue INT DEFAULT 0 COMMENT '蓝方击杀',
  player_count_red INT DEFAULT 0 COMMENT '红方人数',
  player_count_blue INT DEFAULT 0 COMMENT '蓝方人数',
  revive_remaining_red INT DEFAULT 0 COMMENT '红方剩余复活',
  revive_remaining_blue INT DEFAULT 0 COMMENT '蓝方剩余复活',
  bomb_status ENUM('idle','planting','planted','defusing','exploded','defused') DEFAULT 'idle',
  bomb_planted_by VARCHAR(64) NULL,
  bomb_planted_at DATETIME NULL,
  INDEX idx_status (status),
  INDEX idx_mode (mode),
  INDEX idx_created_at (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='游戏会话表';

-- ==================== 游戏玩家表 ====================
CREATE TABLE IF NOT EXISTS game_players (
  id INT AUTO_INCREMENT PRIMARY KEY,
  game_id INT NOT NULL COMMENT '游戏ID',
  openid VARCHAR(64) NOT NULL COMMENT '玩家openid',
  team ENUM('red', 'blue') NOT NULL COMMENT '队伍',
  status ENUM('alive', 'dead', 'reviving', 'spectating') DEFAULT 'alive' COMMENT '状态',
  kills INT DEFAULT 0 COMMENT '击杀数',
  deaths INT DEFAULT 0 COMMENT '死亡数',
  score INT DEFAULT 0 COMMENT '本局得分',
  revives_left INT DEFAULT 0 COMMENT '个人剩余复活',
  joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  UNIQUE KEY uk_game_openid (game_id, openid),
  INDEX idx_game_team (game_id, team)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='游戏玩家表';

-- ==================== 游戏事件表 ====================
CREATE TABLE IF NOT EXISTS game_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  game_id INT NOT NULL COMMENT '游戏ID',
  type VARCHAR(32) NOT NULL COMMENT '事件类型',
  player_id VARCHAR(64) NULL COMMENT '操作者openid',
  data JSON NULL COMMENT '事件数据',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_game_events (game_id, type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='游戏事件表';

-- ==================== 炸弹配置表 ====================
CREATE TABLE IF NOT EXISTS bomb_configs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  qr_code_id VARCHAR(128) NOT NULL UNIQUE COMMENT '二维码唯一ID',
  plant_seconds INT DEFAULT 5 COMMENT '安放读条秒数',
  bomb_timer_seconds INT DEFAULT 30 COMMENT '炸弹倒计时秒数',
  defuse_seconds INT DEFAULT 8 COMMENT '拆除读条秒数',
  status ENUM('idle','planting','planted','defusing','exploded','defused') DEFAULT 'idle',
  planted_by VARCHAR(64) NULL,
  planted_at DATETIME NULL,
  game_id INT NULL COMMENT '当前所在局ID',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='炸弹配置表';

-- ==================== 复活点表 ====================
CREATE TABLE IF NOT EXISTS revive_points (
  id INT AUTO_INCREMENT PRIMARY KEY,
  qr_code_id VARCHAR(128) NOT NULL UNIQUE COMMENT '二维码唯一ID',
  label VARCHAR(32) NOT NULL DEFAULT '未命名' COMMENT '位置名称',
  cooldown_seconds INT DEFAULT 30 COMMENT '冷却时间',
  status ENUM('active', 'cooldown') DEFAULT 'active',
  cooldown_until DATETIME NULL COMMENT '冷却到何时',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='复活点表';

-- ==================== 排名记录表 ====================
CREATE TABLE IF NOT EXISTS rankings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  openid VARCHAR(64) NOT NULL COMMENT '玩家openid',
  game_id INT NOT NULL COMMENT '游戏ID',
  mode ENUM('bomb', 'revive', 'deathmatch') NOT NULL COMMENT '游戏模式',
  team ENUM('red', 'blue') NOT NULL,
  score INT DEFAULT 0 COMMENT '本局积分',
  kills INT DEFAULT 0,
  deaths INT DEFAULT 0,
  is_win TINYINT(1) DEFAULT 0 COMMENT '是否获胜',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
  INDEX idx_openid_mode (openid, mode),
  INDEX idx_mode_score (mode, score DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='排名记录表';
