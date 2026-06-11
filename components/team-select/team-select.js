/**
 * 队伍选择组件
 */

Component({
  properties: {
    teamRed: {
      type: Number,
      value: 0
    },
    teamBlue: {
      type: Number,
      value: 0
    },
    selectedTeam: {
      type: String,
      value: ''
    },
    disabled: {
      type: Boolean,
      value: false
    }
  },

  methods: {
    onSelect(e) {
      if (this.properties.disabled) return
      const team = e.currentTarget.dataset.team
      this.triggerEvent('select', { team })
    }
  }
})
