/**
 * 计分板组件
 */

Component({
  properties: {
    game: {
      type: Object,
      value: {}
    },
    players: {
      type: Array,
      value: []
    },
    mini: {
      type: Boolean,
      value: false
    },
    showKills: {
      type: Boolean,
      value: true
    }
  },

  data: {
    redPercent: 50,
    bluePercent: 50
  },

  observers: {
    'game.score'() {
      this._updatePercent()
    }
  },

  lifetimes: {
    attached() {
      this._updatePercent()
    }
  },

  methods: {
    _updatePercent() {
      const { game } = this.properties
      const red = (game && game.score && game.score.red) || 0
      const blue = (game && game.score && game.score.blue) || 0
      const total = red + blue

      if (total === 0) {
        this.setData({ redPercent: 50, bluePercent: 50 })
      } else {
        this.setData({
          redPercent: Math.round((red / total) * 100),
          bluePercent: Math.round((blue / total) * 100)
        })
      }
    }
  }
})
