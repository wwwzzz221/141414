/**
 * 微信小程序 Canvas 二维码生成器
 * ==========================================
 * 纯本地生成，不依赖外部 API
 * 使用 Canvas 2D 接口渲染
 *
 * 用法:
 *   const { renderQRCode } = require('./qrcode')
 *   renderQRCode(canvas, 'your text', size)  // size 默认 300
 */

// ==================== QR 核心算法（精简版） ====================

// GF(256) 对数/指数表
const EXP_TABLE = new Uint8Array(512)
const LOG_TABLE = new Uint8Array(256)
;(function initGaloisField() {
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x
    EXP_TABLE[i + 255] = x
    LOG_TABLE[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  LOG_TABLE[1] = 0
})()

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0
  return EXP_TABLE[LOG_TABLE[a] + LOG_TABLE[b]]
}

function gfPolyMul(a, b) {
  const res = new Uint8Array(a.length + b.length - 1)
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      res[i + j] ^= gfMul(a[i], b[j])
    }
  }
  return res
}

function gfPolyDiv(dividend, divisor) {
  const res = new Uint8Array(dividend)
  for (let i = 0; i <= dividend.length - divisor.length; i++) {
    if (res[i] !== 0) {
      const factor = LOG_TABLE[res[i]] - LOG_TABLE[divisor[0]]
      for (let j = 0; j < divisor.length; j++) {
        if (divisor[j] !== 0) {
          res[i + j] ^= EXP_TABLE[(LOG_TABLE[divisor[j]] + factor + 255) % 255]
        }
      }
    }
  }
  return res.slice(res.length - divisor.length + 1)
}

// 生成多项式的生成元
function generatorPoly(degree) {
  let gen = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    gen = gfPolyMul(gen, new Uint8Array([1, EXP_TABLE[i]]))
  }
  return gen
}

// ==================== QR 版本/模式配置 ====================

// 对齐图案位置（版本 1-6）
const ALIGNMENT_POS = {
  1: [], 2: [18], 3: [22], 4: [26], 5: [30], 6: [34]
}

// 每个版本的每边模块数
function getModuleCount(version) {
  return version * 4 + 17
}

// ==================== 数据编码 ====================

// Byte 模式编码
function encodeData(text, version) {
  const data = []
  // Mode indicator: 0100 (byte mode)
  // Character count indicator: 8 bits for version 1-9
  const bytes = []
  for (let i = 0; i < text.length; i++) {
    bytes.push(text.charCodeAt(i))
  }

  // Mode: 0100
  const bits = [0, 1, 0, 0]
  // Count (8 bits)
  const count = bytes.length
  for (let i = 7; i >= 0; i--) bits.push((count >> i) & 1)
  // Data
  for (const b of bytes) {
    for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1)
  }

  // Terminator (up to 4 bits of 0)
  const ecInfo = getECInfo(version, 'M')
  const totalBits = ecInfo.totalDataBits
  while (bits.length < totalBits && bits.length % 8 !== 0) bits.push(0)

  // Pad with 11101100 and 00010001 alternating
  const padBytes = [0xec, 0x11]
  let pi = 0
  while (bits.length < totalBits) {
    const pad = padBytes[pi % 2]
    for (let i = 7; i >= 0; i--) bits.push((pad >> i) & 1)
    pi++
  }

  // Convert bits to bytes
  const result = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) {
      if (i + j < bits.length) b = (b << 1) | bits[i + j]
    }
    result.push(b)
  }
  return result
}

// EC 信息 (M level)
function getECInfo(version, ecLevel) {
  // EC codewords per block (M level)
  const EC_TABLE = {
    1: { total: 26, ec: 10, groups: [[1, 26]] },
    2: { total: 44, ec: 16, groups: [[1, 44]] },
    3: { total: 70, ec: 26, groups: [[1, 70]] },
    4: { total: 100, ec: 18, groups: [[2, 50]] },
    5: { total: 134, ec: 24, groups: [[2, 67]] },
    6: { total: 172, ec: 16, groups: [[4, 43]] },
  }
  const info = EC_TABLE[version] || EC_TABLE[3]
  return {
    totalDataBits: info.total * 8,
    ecCodewords: info.ec,
    groups: info.groups
  }
}

// 生成 EC 码字
function computeEC(data, ecCount) {
  const gen = generatorPoly(ecCount)
  const msg = new Uint8Array(data.length + ecCount)
  msg.set(data)
  const remainder = gfPolyDiv(msg, gen)
  return Array.from(remainder)
}

// 交织数据码字和 EC 码字
function interleave(data, version) {
  const ecInfo = getECInfo(version, 'M')
  const groups = ecInfo.groups

  // Split data into groups
  const dataGroups = []
  let offset = 0
  for (const [count, size] of groups) {
    for (let i = 0; i < count; i++) {
      dataGroups.push(data.slice(offset, offset + size))
      offset += size
    }
  }

  // Compute EC for each group
  const ecGroups = dataGroups.map(g => computeEC(g, ecInfo.ecCodewords))

  // Interleave data
  const result = []
  let maxDataLen = Math.max(...dataGroups.map(g => g.length))
  for (let i = 0; i < maxDataLen; i++) {
    for (const g of dataGroups) {
      if (i < g.length) result.push(g[i])
    }
  }
  // Interleave EC
  for (let i = 0; i < ecInfo.ecCodewords; i++) {
    for (const g of ecGroups) {
      if (i < g.length) result.push(g[i])
    }
  }
  return result
}

// ==================== 矩阵生成 ====================

function createMatrix(version) {
  const n = getModuleCount(version)
  const matrix = Array.from({ length: n }, () => new Uint8Array(n))

  // Finder patterns (3 corners)
  function placeFinder(row, col) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r, cc = col + c
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) {
          const val = (r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
                       (r === 0 || r === 6 || c === 0 || c === 6 ||
                        (r >= 2 && r <= 4 && c >= 2 && c <= 4))) ? 1 : 0
          matrix[rr][cc] = val
        }
      }
    }
  }
  placeFinder(0, 0)
  placeFinder(0, n - 7)
  placeFinder(n - 7, 0)

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    matrix[6][i] = matrix[i][6] = (i % 2 === 0) ? 1 : 0
  }

  // Alignment patterns
  const ap = ALIGNMENT_POS[version]
  for (const ar of ap) {
    for (const ac of ap) {
      // Skip if overlaps with finder
      if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= n - 8) || (ar >= n - 8 && ac <= 8)) continue
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          matrix[ar + r][ac + c] = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0
        }
      }
    }
  }

  // Dark module
  matrix[n - 8][8] = 1

  return matrix
}

// 放置数据和 EC 到矩阵
function placeDataBits(matrix, allCodewords) {
  const n = matrix.length
  const bits = []
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1)
  }

  let bitIndex = 0
  let goingUp = true

  for (let col = n - 1; col >= 0; col -= 2) {
    if (col === 6) col = 5 // Skip vertical timing pattern

    for (let row = goingUp ? n - 1 : 0; goingUp ? row >= 0 : row < n; goingUp ? row-- : row++) {
      for (let c = col; c >= col - 1 && c >= 0; c--) {
        if (matrix[row][c] === 0) {
          // Available for data
          const bit = bitIndex < bits.length ? bits[bitIndex] : 0
          matrix[row][c] = bit ^ (row + c) % 2 === 0 ? 1 : 0 // XOR with mask
          bitIndex++
        }
      }
    }
    goingUp = !goingUp
  }
}

// 评估掩码
function evaluateMask(matrix) {
  const n = matrix.length
  let score = 0

  // Adjacent modules in row
  for (let r = 0; r < n; r++) {
    let count = 0
    for (let c = 0; c < n; c++) {
      if (c === 0 || matrix[r][c] === matrix[r][c - 1]) count++
      else { if (count >= 5) score += count - 2; count = 1 }
    }
    if (count >= 5) score += count - 2
  }

  // Adjacent modules in column
  for (let c = 0; c < n; c++) {
    let count = 0
    for (let r = 0; r < n; r++) {
      if (r === 0 || matrix[r][c] === matrix[r - 1][c]) count++
      else { if (count >= 5) score += count - 2; count = 1 }
    }
    if (count >= 5) score += count - 2
  }

  // 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      if (matrix[r][c] === matrix[r + 1][c] &&
          matrix[r][c] === matrix[r][c + 1] &&
          matrix[r][c] === matrix[r + 1][c + 1]) score += 3
    }
  }

  return score
}

// 应用掩码
function applyMask(matrix, maskPattern) {
  const n = matrix.length
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (isDataArea(matrix, r, c)) {
        let invert = false
        switch (maskPattern) {
          case 0: invert = (r + c) % 2 === 0; break
          case 1: invert = r % 2 === 0; break
          case 2: invert = c % 3 === 0; break
          case 3: invert = (r + c) % 3 === 0; break
          case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break
          case 5: invert = ((r * c) % 2) + ((r * c) % 3) === 0; break
          case 6: invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break
          case 7: invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break
        }
        if (invert) matrix[r][c] ^= 1
      }
    }
  }
}

function isDataArea(matrix, r, c) {
  const n = matrix.length
  // Skip finder patterns and separators
  if (r <= 8 && c <= 8) return false
  if (r <= 8 && c >= n - 8) return false
  if (r >= n - 8 && c <= 8) return false
  // Skip timing
  if (r === 6 || c === 6) return false
  return true
}

// ==================== 选择最佳版本 ====================

function chooseVersion(text) {
  const len = text.length
  // Max bytes per version (M level, byte mode)
  if (len <= 10) return 1
  if (len <= 22) return 2
  if (len <= 37) return 3
  if (len <= 63) return 4
  if (len <= 96) return 5
  return 6
}

// ==================== 主入口：生成 QR 矩阵 ====================

function generateQRMatrix(text) {
  const version = chooseVersion(text)
  const data = encodeData(text, version)
  const allCodewords = interleave(data, version)
  const n = getModuleCount(version)
  const matrix = createMatrix(version)

  // Try each mask pattern
  let bestMask = 0, bestScore = Infinity, bestMatrix = null
  for (let mask = 0; mask < 8; mask++) {
    const testMatrix = matrix.map(row => new Uint8Array(row))
    applyMask(testMatrix, mask)
    placeDataBits(testMatrix, allCodewords)
    const score = evaluateMask(testMatrix)
    if (score < bestScore) {
      bestScore = score
      bestMask = mask
      bestMatrix = testMatrix
    }
  }

  return { matrix: bestMatrix, version, mask: bestMask }
}

// ==================== Canvas 渲染 ====================

/**
 * 在 canvas 上渲染二维码
 * @param {object} canvas - canvas 组件上下文（通过 wx.createSelectorQuery 获取）
 * @param {string} text - 要编码的文本
 * @param {number} size - 画布大小（像素），默认 300
 * @returns {Promise<void>}
 */
function renderQRToCanvas(canvas, text, size = 300) {
  const { matrix } = generateQRMatrix(text)
  const n = matrix.length
  const moduleSize = Math.floor(size / (n + 8)) // 留白边
  const offset = Math.floor((size - moduleSize * n) / 2)

  // 清空画布
  canvas.clearRect(0, 0, size, size)

  // 白色背景
  canvas.fillStyle = '#ffffff'
  canvas.fillRect(0, 0, size, size)

  // 黑色模块
  canvas.fillStyle = '#000000'
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        canvas.fillRect(
          offset + c * moduleSize,
          offset + r * moduleSize,
          moduleSize,
          moduleSize
        )
      }
    }
  }
}

/**
 * 在 Canvas 2D 组件上生成二维码
 * @param {string} canvasId - canvas 元素的 id（通过 selectComponent 或 query 获取）
 * @param {string} text - 要编码的文本
 * @param {number} size - 画布大小
 */
function createQRCode(canvasId, text, size = 300) {
  return new Promise((resolve, reject) => {
    const query = wx.createSelectorQuery()
    query.select(canvasId)
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) {
          reject(new Error('Canvas 节点未找到: ' + canvasId))
          return
        }
        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        const dpr = wx.getSystemInfoSync().pixelRatio
        canvas.width = size * dpr
        canvas.height = size * dpr
        ctx.scale(dpr, dpr)

        try {
          renderQRToCanvas(ctx, text, size)
          resolve(canvas)
        } catch (e) {
          reject(e)
        }
      })
  })
}

module.exports = {
  generateQRMatrix,
  renderQRToCanvas,
  createQRCode
}
