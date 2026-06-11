# 真人CS场地管理系统 — 架构设计文档 v3.3

## 一、系统概述

基于微信小程序的真人CS场地管理系统，支持**场地管理员**和**玩家**两种角色，
同一个小程序内通过角色切换区分界面。后端使用**微信云托管 CloudBase Run**（Express + MySQL）。
小程序通过 `wx.cloud.callContainer()` 调用 Express API。

### 核心特性
- 🎮 **三种游戏模式**：爆破模式、可复活团队模式、团队死斗模式
- 📱 **二维码道具机制**：炸弹二维码、复活点二维码（物理固定，状态由系统管理，可跨局重复使用）
- 🔄 **自动状态重置**：每局开始自动重置道具状态、复活次数、玩家状态
- 📊 **积分排名系统**：多维度计分、历史战绩、排行榜

---

## 二、三种游戏模式状态机

### 2.1 游戏全局状态机

```
                 ┌──────────┐
    管理员创建 ──→│ WAITING  │←── 取消开始
                 └────┬─────┘
                      │ 管理员开始
                      ↓
                 ┌──────────┐
                 │  READY   │ (5秒倒计时)
                 └────┬─────┘
                      │ 倒计时结束
                      ↓
                 ┌──────────┐    管理员暂停
                 │ PLAYING  │←──────────→┌─────────┐
                 └────┬─────┘             │ PAUSED  │
                      │                   └────┬────┘
            ┌─────┬───┴───┬─────┐             │ 强制结束
            ↓     ↓       ↓     ↓             ↓
         ┌──────┐ 计时到  击杀  炸弹    ┌──────────┐
         │ENDED │←───────┘   目标  爆炸 │  ENDED   │
         └──────┘              达到   拆除 └──────────┘
```

**状态转移规则**：
| 当前状态 | 允许转移目标 |
|---------|------------|
| waiting | ready, ended |
| ready   | playing, waiting |
| playing | paused, ended |
| paused  | playing, ended |
| ended   | (终态) |

---

### 2.2 爆破模式 (Bomb Defusal)

**规则**：红方(攻方)安放炸弹 → 蓝方(守方)阻止/拆除
**胜利条件**：
- 炸弹爆炸 → 红方胜
- 炸弹被拆除 → 蓝方胜
- 攻方全灭且未安弹 → 蓝方胜
- 守方全灭且炸弹已安放 → 红方胜

**炸弹状态机**：
```
┌─────────┐  攻方扫码    ┌──────────┐  读条完成    ┌─────────┐
│  IDLE   │───────────→│ PLANTING  │────────────→│ PLANTED │
│ (未使用) │←─被打断─────│ (安放中5s)│              │ (倒计时) │
└─────────┘            └──────────┘              └────┬────┘
     ↑ 每局重置              ↑                        │
     │                       │              ┌─────────┴────────┐
     │                       │      守方扫码 ↓                  │ 倒计时到 ↓
     │                       │    ┌──────────┐         ┌──────────┐
     │                       │    │ DEFUSING │         │ EXPLODED │
     │                       │    │ (拆除中8s)│         │ (已爆炸)  │
     │                       │    └────┬─────┘         └──────────┘
     │                       │   读条完成│                  │
     │                       │         ↓                   │
     │                       │    ┌─────────┐              │
     └───────────────────────┴────│ DEFUSED │←─────────────┘
             每局重置             │ (已拆除) │   本局结束
                                 └─────────┘
```

**状态转移规则**：
| 当前状态 | 允许转移 |
|---------|--------|
| idle | planting |
| planting | planted, idle (被打断) |
| planted | defusing, exploded |
| defusing | defused, planted (被打断) |
| exploded | idle (下局) |
| defused | idle (下局) |

**默认配置**：安放5秒 / 倒计时30秒 / 拆除8秒

---

### 2.3 可复活团队模式 (Revivable Team)

**规则**：限次复活制，每队有限复活次数，每人有限复活次数
**胜利条件**：对方全部处于观战状态（无复活次数可用）

**复活次数管理**：
```
每局初始化:
├── 队伍总复活次数 = team_total_revives (默认10次)
├── 每人最大复活次数 = per_player_revives (默认3次)
└── 所有复活点状态 = ACTIVE

玩家阵亡后:
├── 检查个人剩余复活次数 > 0 ?
├── 检查队伍剩余复活次数 > 0 ?
├── 是 → 状态变为 DEAD，可扫码复活
└── 否 → 状态变为 SPECTATING（观战，不可复活）

复活点状态机:
┌────────┐  玩家使用    ┌──────────┐  冷却结束    ┌────────┐
│ ACTIVE │────────────→│ COOLDOWN │────────────→│ ACTIVE │
│ (可用)  │             │ (冷却中)  │             │ (可用)  │
└────────┘             └──────────┘             └────────┘
                        冷却时间=30秒(可配置)
```

**玩家状态机**：
```
┌────────┐  被击杀    ┌──────┐  扫码复活    ┌──────────┐
│ ALIVE  │──────────→│ DEAD │────────────→│ REVIVING │
│ (存活)  │           │(阵亡) │             │ (复活读条) │
└────────┘           └──┬───┘             └────┬─────┘
       ↑                │      用尽复活次数     │ 读条完成
       │                ↓                      ↓
       └──────────  ┌─────────────┐     ┌────────┐
                    │ SPECTATING  │     │ ALIVE  │
                    │  (观战)     │     └────────┘
                    └─────────────┘
```

**默认配置**：队总复活10次 / 人最多复活3次 / 复活点冷却30秒 / 无敌0秒

---

### 2.4 团队死斗模式 (Team Deathmatch)

**规则**：纯击杀计分，达到目标分或时间耗尽结束
**胜利条件**：
- 先达到击杀目标分的队伍获胜
- 时间耗尽时，分高者获胜

**复活机制**：可选择开启/关闭，开启后阵亡等待N秒自动复活

**连杀奖励**：
| 连杀数 | 奖励分 |
|-------|-------|
| 3连杀 | +5 |
| 5连杀 | +10 |
| 10连杀 | +25 |
| 首杀 | +5 |

**默认配置**：击杀目标50 / 时间限制10分钟 / 复活等待5秒

---

## 三、二维码道具交互流程

### 3.1 核心原则
> **二维码物理固定，状态由系统管理，可跨局重复使用**

### 3.2 炸弹二维码流程

```
┌─────────────────────────────────────────────────────┐
│ 场地端(管理员)                  │   玩家端           │
├─────────────────────────────────┼───────────────────┤
│ 生成炸弹二维码(一次性)           │                   │
│ → 打印塑封长期使用              │                   │
│                                 │                   │
│ 创建游戏 → 炸弹状态=idle        │                   │
│                                 │                   │
│ 开始游戏                        │                   │
│       └──→                     │ 攻方扫码          │
│          炸弹状态=planting       │  → 读条(5秒)     │
│          炸弹状态=planted        │  → 完成安放      │
│          炸弹倒计时开始          │                   │
│                                 │ 守方扫码          │
│       └──→                     │  → 读条(8秒)     │
│          炸弹状态=defusing       │  → 完成拆除      │
│          炸弹状态=defused        │                   │
│                                 │                   │
│ 本局结束 → 自动重置为idle       │                   │
│ (下一局可用，无需重新打印)       │                   │
└─────────────────────────────────────────────────────┘
```

### 3.3 复活点二维码流程

```
┌─────────────────────────────────────────────────────┐
│ 场地端(管理员)                  │   玩家端           │
├─────────────────────────────────┼───────────────────┤
│ 添加复活点→生成二维码            │                   │
│ → 打印张贴在复活点(长期使用)      │                   │
│                                 │                   │
│ 创建游戏 → 复活点=active         │                   │
│          复活次数=满额           │                   │
│                                 │                   │
│       └──→                     │ 阵亡玩家扫码      │
│          检查复活次数            │  → 读条(3秒)     │
│          扣减复活次数            │  → 完成复活      │
│          复活点=cooldown         │  → 重返战场      │
│          冷却倒计时              │                   │
│          冷却结束→active         │                   │
│                                 │                   │
│ 本局结束 → 自动重置              │                   │
│ 所有复活点→active               │                   │
│ 复活次数→满额                   │                   │
└─────────────────────────────────────────────────────┘
```

---

## 四、积分排名系统

### 4.1 积分规则

| 事件 | 积分 | 说明 |
|-----|------|-----|
| 击杀 | +10 | 通用 |
| 死亡 | -2 | 通用 |
| 自杀 | -5 | 通用 |
| 胜方奖励 | +30 | 胜方全体 |
| 负方扣分 | -5 | 负方全体 |
| 平局奖励 | +10 | 平局全体 |
| 安放炸弹 | +15 | 爆破模式 |
| 拆除炸弹 | +20 | 爆破模式 |
| 复活队友 | +8 | 复活模式 |
| 阻止复活 | +5 | 复活模式 |
| 三连杀 | +5 | 死斗模式 |
| 五连杀 | +10 | 死斗模式 |
| 十连杀 | +25 | 死斗模式 |
| 首杀 | +5 | 死斗模式 |

### 4.2 排名计算
```
玩家总积分 = Σ 所有场次积分
排行榜 = 按总积分降序排列
可按模式筛选查看
```

### 4.3 排名数据流
```
游戏结束 → endGame云函数:
  1. 统计玩家击杀/死亡/道具操作
  2. 计算个人积分 (含胜负奖励)
  3. 更新 users 表总积分
  4. 写入 rankings 表详细记录
  5. 前端可实时查询排行榜
```

---

## 五、数据库表结构设计

### 集合(表)概览
| 集合名 | 说明 | 关键索引 |
|-------|------|---------|
| users | 用户信息 | openid |
| games | 游戏会话 | _id, status |
| game_players | 游戏玩家 | gameId, openid |
| game_events | 游戏事件 | gameId, type |
| bomb_configs | 炸弹配置 | _id |
| revive_points | 复活点配置 | _id |
| rankings | 排名记录 | openid, mode |

### 5.1 users（用户表）
```json
{
  "_id": "auto",
  "openid": "oXXXX",          // 微信openid
  "role": "admin",            // admin | player
  "nickName": "玩家昵称",
  "avatarUrl": "头像URL",
  "totalScore": 150,          // 总积分
  "totalGames": 5,            // 总场次
  "wins": 3,                  // 胜场
  "losses": 2,                // 负场
  "kills": 45,                // 总击杀
  "deaths": 30,               // 总死亡
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### 5.2 games（游戏会话表）
```json
{
  "_id": "auto",
  "mode": "bomb",             // bomb | revive | deathmatch
  "status": "playing",        // waiting | ready | playing | paused | ended
  "config": {                 // 模式配置（各模式不同）
    "plant_seconds": 5,
    "bomb_timer_seconds": 30,
    "defuse_seconds": 8,
    "team_total_revives": 10,
    "per_player_revives": 3,
    "cooldown_seconds": 30,
    "kill_target": 50,
    "time_limit_seconds": 600
  },
  "createdBy": "openid",
  "createdAt": "Date",
  "startedAt": "Date|null",
  "endedAt": "Date|null",
  "winner": "red|null",       // red | blue | draw
  "score": { "red": 0, "blue": 0 },
  "kills": { "red": 0, "blue": 0 },
  "playerCount": { "red": 0, "blue": 0 },
  "reviveRemaining": { "red": 10, "blue": 10 },
  "bomb": {                   // 爆破模式炸弹状态快照
    "status": "idle",
    "planted_by": null,
    "planted_at": null
  }
}
```

### 5.3 game_players（游戏玩家表）
```json
{
  "_id": "auto",
  "gameId": "游戏ID",
  "openid": "oXXXX",
  "team": "red",              // red | blue
  "status": "alive",          // alive | dead | reviving | spectating
  "kills": 5,
  "deaths": 2,
  "score": 48,                // 本局积分
  "revivesLeft": 2,           // 个人剩余复活次数
  "joinedAt": "Date"
}
```

### 5.4 game_events（游戏事件表）
```json
{
  "_id": "auto",
  "gameId": "游戏ID",
  "type": "kill",             // 事件类型(见 EVENT_TYPES)
  "playerId": "操作者openid",
  "timestamp": "Date",
  "data": {                   // 事件附加数据
    "targetId": "被击杀者openid",
    "revivePointId": "复活点ID"
  }
}
```

### 5.5 bomb_configs（炸弹配置表 - 单条记录）
```json
{
  "_id": "auto",
  "qr_code_id": "bomb_xxx_yyy",  // 二维码唯一ID(固定不变)
  "plant_seconds": 5,
  "bomb_timer_seconds": 30,
  "defuse_seconds": 8,
  "status": "idle",              // idle | planting | planted | defusing | exploded | defused
  "planted_by": null,            // 安放者openid
  "planted_at": null,            // 安放时间
  "game_id": null,               // 当前所在局ID
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### 5.6 revive_points（复活点表）
```json
{
  "_id": "auto",
  "qr_code_id": "revive_xxx_yyy",  // 二维码唯一ID(固定不变)
  "label": "A区掩体后",             // 位置名称
  "cooldown_seconds": 30,           // 冷却时间
  "status": "active",               // active | cooldown
  "cooldown_until": null,           // 冷却到何时
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### 5.7 rankings（排名记录表）
```json
{
  "_id": "auto",
  "openid": "oXXXX",
  "gameId": "游戏ID",
  "mode": "bomb",
  "team": "red",
  "score": 58,
  "kills": 5,
  "deaths": 2,
  "isWin": true,
  "createdAt": "Date"
}
```

---

## 六、项目结构

```
BattleProgram/
├── app.js                          # 小程序入口(云开发初始化/角色管理)
├── app.json                        # 全局配置(页面路由/tabBar/云能力)
├── app.wxss                        # 全局样式(暗色军事主题)
├── project.config.json             # 项目配置(AppID: wxadae0ab08cd8814a)
├── project.private.config.json     # 私有配置
├── sitemap.json                    # 站点地图
├── ARCHITECTURE.md                 # 架构设计文档(本文件)
│
├── config/
│   └── constants.js                # 全局常量(状态枚举/积分规则/默认配置)
│
├── pages/
│   ├── auth/                       # 登录/角色选择
│   │   └── auth.{js,wxml,wxss,json}
│   ├── admin/                      # 场地管理端
│   │   ├── dashboard/              # 仪表盘(概览/快捷操作/游戏列表)
│   │   ├── game-create/            # 创建游戏(模式选择/参数配置)
│   │   ├── game-manage/            # 游戏管理(实时监控/流程控制)
│   │   ├── props/                  # 道具管理(二维码生成/状态查看)
│   │   └── ranking/                # 积分排名(排行榜/积分规则)
│   └── player/                     # 玩家端
│       ├── lobby/                  # 对战大厅(游戏列表/加入/战绩)
│       ├── game/                   # 对战主界面(计分板/扫码入口/击杀确认)
│       ├── scan/                   # 扫码操作(安弹/拆弹/复活读条)
│       └── result/                 # 游戏结算(胜负/积分/战绩明细)
│
├── components/                     # 通用组件
│   ├── countdown/                  # 倒计时组件(炸弹/全局/准备/冷却)
│   ├── scoreboard/                 # 计分板组件(红蓝对比/进度条)
│   ├── team-select/                # 队伍选择组件
│   └── qr-display/                 # 二维码展示组件
│
├── services/                       # API服务层
│   ├── cloud.js                    # 云开发初始化/数据库引用
│   ├── gameService.js              # 游戏生命周期(CURD/监听)
│   ├── playerService.js            # 玩家管理(状态/击杀/复活/排名)
│   └── propService.js              # 道具管理(炸弹/复活点/二维码)
│
├── utils/                          # 工具函数
│   ├── util.js                     # 通用工具(格式化/状态标签/防抖)
│   ├── stateMachine.js             # 状态机引擎(通用/游戏/炸弹)
│   └── validator.js                # 参数校验(游戏/道具/复活点)
│
├── server/                         # Express 后端(部署到云托管)
│   ├── index.js                    # 服务入口
│   ├── package.json                # 依赖
│   ├── Dockerfile                  # 容器构建
│   ├── container.config.json       # 云托管配置
│   ├── db/
│   │   ├── mysql.js                # MySQL连接池
│   │   └── schema.sql              # 数据库建表脚本
│   ├── routes/
│   │   ├── auth.js                 # 认证 API (/api/auth/*)
│   │   ├── games.js                # 游戏 API (/api/games/*)
│   │   ├── players.js              # 玩家 API (/api/players/*)
│   │   ├── props.js                # 道具 API (/api/props/*)
│   │   └── rankings.js             # 排名 API (/api/rankings/*)
│   └── middleware/
│       └── auth.js                 # 认证中间件(解析openid/管理员权限)
│
└── images/                         # 图片资源(tabBar图标等)
```

---

## 七、后端 API 架构

### 云托管环境
- **域名**: `https://express-hmve-269065-8-1442300168.sh.run.tcloudbase.com`
- **环境ID**: `prod-d9glbup11c05b19bd`
- **服务名**: `express-hmve`
- **数据库**: MySQL 8.0 (root / kvMYm93r)

### API 路由表
| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| POST | /api/auth/login | 登录/注册 | 微信鉴权 |
| PUT | /api/auth/role | 设置角色 | 登录即可 |
| GET | /api/games/active | 进行中的游戏 | 公开 |
| GET | /api/games/history | 历史游戏 | 公开 |
| GET | /api/games/:id | 游戏详情 | 公开 |
| POST | /api/games | 创建游戏 | 管理员 |
| PUT | /api/games/:id/start | 开始游戏 | 管理员 |
| PUT | /api/games/:id/end | 结束游戏 | 管理员 |
| PUT | /api/games/:id/pause | 暂停/恢复 | 管理员 |
| GET | /api/players/game/:id | 游戏玩家列表 | 公开 |
| GET | /api/players/status/:id | 我的状态 | 登录 |
| POST | /api/players/join | 加入游戏 | 登录 |
| POST | /api/players/kill | 记录击杀 | 登录 |
| POST | /api/players/revive | 复活玩家 | 登录 |
| GET | /api/props/bomb | 获取炸弹配置 | 公开 |
| POST | /api/props/bomb | 保存炸弹配置 | 管理员 |
| PUT | /api/props/bomb/reset | 重置炸弹 | 管理员 |
| PUT | /api/props/bomb/status | 更新炸弹状态 | 登录 |
| GET | /api/props/revive-points | 复活点列表 | 公开 |
| POST | /api/props/revive-points | 添加复活点 | 管理员 |
| PUT | /api/props/revive-points/:id | 编辑复活点 | 管理员 |
| DELETE | /api/props/revive-points/:id | 删除复活点 | 管理员 |
| PUT | /api/props/revive-points/reset-all | 重置全部 | 管理员 |
| GET | /api/rankings | 排名查询 | 公开 |

### 调用关系
```
小程序前端
    │  wx.cloud.callContainer({ path, method, data })
    │  header: { 'X-WX-SERVICE': 'express-hmve' }
    ↓
Express Server (云托管容器)
    │  中间件: CORS + JSON解析 + 微信认证
    │  认证: 从请求头 X-WX-OPENID 解析用户身份
    ↓
MySQL 数据库 (7张表)
    ├── users
    ├── games
    ├── game_players
    ├── game_events
    ├── bomb_configs
    ├── revive_points
    └── rankings
```

---

## 八、每局游戏初始化流程

```
管理员点击"开始游戏"
    ↓
云函数 createGame / startGame 自动执行:
    ├── 炸弹状态 → 重置为 idle
    ├── 所有复活点状态 → 重置为 active
    ├── 复活次数 → 重置为满额(队伍次数+每人次数)
    ├── 所有玩家状态 → 重置为 alive
    ├── 计分板 → 清零
    ├── 游戏状态 → waiting → ready(5s) → playing
    └── ⚠️ 不重新生成或打印任何二维码
```

---

## 九、部署指南

### 1. MySQL 数据库初始化
在云托管控制台的 MySQL 管理页面，执行 `server/db/schema.sql` 建表脚本。

### 2. 部署 Express 后端
```bash
cd server
npm install
# 通过微信云托管 CLI 或 Git 推送部署
# 环境变量已在 container.config.json 中配置
```

### 3. 小程序端配置
- `app.js` 中已配置环境ID `prod-d9glbup11c05b19bd`
- `services/cloud.js` 中已配置 API 域名和服务名
- 在微信开发者工具中确认已开通云能力

### 4. TabBar图标
需要准备以下图标文件放入 `images/` 目录：
- `tab-admin.png` / `tab-admin-active.png` (场地端图标)
- `tab-player.png` / `tab-player-active.png` (玩家端图标)
