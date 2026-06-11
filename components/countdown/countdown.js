/**
 * 倒计时组件
 * ============
 * 属性:
 *   seconds: Number - 剩余秒数
 *   type: String - 显示类型 ('bomb'|'game'|'ready'|'cooldown'|'default')
 *   showLabel: Boolean - 是否显示标签
 */

Component({
  properties: {
    seconds: {
      type: Number,
      value: 0,
      observer: '_onSecondsChange'
    },
    type: {
      type: String,
      value: 'default'
    },
    showLabel: {
      type: Boolean,
      value: false
    }
  },

  data: {
    displayTime: '00:00',
    typeClass: 'default',
    typeLabel: '',
    urgent: false
  },

  lifetimes: {
    attached() {
      this._updateDisplay()
    }
  },

  observers: {
    'seconds, type'() {
      this._updateDisplay()
    }
  },

  methods: {
    _onSecondsChange(newVal) {
      this._updateDisplay()
    },

    _updateDisplay() {
      const { seconds, type } = this.properties
      const sec = Math.max(0, Math.floor(seconds))
      const m = Math.floor(sec / 60)
      const s = sec % 60
      const displayTime = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`

      const typeLabels = {
        bomb: '炸弹倒计时',
        game: '剩余时间',
        ready: '准备开始',
        cooldown: '冷却中',
        default: ''
      }

      this.setData({
        displayTime,
        typeClass: type || 'default',
        typeLabel: typeLabels[type] || '',
        urgent: sec <= 10 && (type === 'bomb' || type === 'game')
      })
    }
  }
})
