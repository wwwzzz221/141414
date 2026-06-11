/**
 * 二维码展示组件
 * ================
 * 使用本地 Canvas 2D 生成二维码，无需外部API
 * 属性：
 *   content: 二维码内容（JSON字符串）
 *   label: 标签文本
 *   size: 'normal' | 'small'
 */
const { renderQRToCanvas } = require('../../utils/qrcode')

Component({
  properties: {
    content: {
      type: String,
      value: ''
    },
    label: {
      type: String,
      value: ''
    },
    size: {
      type: String,
      value: 'normal'
    }
  },

  data: {
    qrReady: false,
    qrIdText: '',
    canvasSize: 300
  },

  lifetimes: {
    attached() {
      const isSmall = this.properties.size === 'small'
      this.setData({ canvasSize: isSmall ? 150 : 300 })
      if (this.properties.content) {
        this._drawQR()
      }
    }
  },

  observers: {
    'content'(newVal) {
      if (newVal) {
        this._extractId()
        // 延迟确保 canvas 节点已挂载
        setTimeout(() => this._drawQR(), 200)
      } else {
        this.setData({ qrReady: false, qrIdText: '' })
      }
    }
  },

  methods: {
    _extractId() {
      try {
        const data = JSON.parse(this.properties.content)
        this.setData({ qrIdText: `ID: ${data.id || ''}` })
      } catch (e) {
        this.setData({ qrIdText: '' })
      }
    },

    _drawQR() {
      const { content, size } = this.properties
      const canvasSize = size === 'small' ? 150 : 300

      const query = this.createSelectorQuery()
      query.select('#qrCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res[0] || !res[0].node) {
            console.error('QR Canvas 节点未找到')
            return
          }
          const canvas = res[0].node
          const ctx = canvas.getContext('2d')
          const dpr = wx.getSystemInfoSync().pixelRatio
          canvas.width = canvasSize * dpr
          canvas.height = canvasSize * dpr
          ctx.scale(dpr, dpr)

          try {
            renderQRToCanvas(ctx, content, canvasSize)
            this.setData({ qrReady: true })
          } catch (e) {
            console.error('QR 渲染失败:', e)
            this.setData({ qrReady: false })
          }
        })
    }
  }
})
