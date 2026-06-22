var daily = require('../../utils/daily')

var DIRECTIONS = [
  { id: 'love',   name: '感情', icon: '💕', desc: '恋爱/暧昧/感情', recommended: true },
  { id: 'career', name: '事业', icon: '💼', desc: '求职/项目/职场' },
  { id: 'wealth', name: '财运', icon: '💰', desc: '投资/副业/财务' },
  { id: 'study',  name: '学业', icon: '📚', desc: '考试/考研/学习' },
  { id: 'health', name: '健康', icon: '🏥', desc: '身体/养生/体检' },
  { id: 'travel', name: '出行', icon: '🚗', desc: '旅行/搬家/出门' },
  { id: 'social', name: '人际', icon: '🤝', desc: '合作/社交/人际' },
]

function getMidnightCountdown() {
  var now = new Date()
  var midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  var diff = Math.floor((midnight - now) / 1000)
  var h = Math.floor(diff / 3600)
  var m = Math.floor((diff % 3600) / 60)
  return h + '小时' + m + '分后重置'
}

function getTodayDateKey() {
  var d = new Date()
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
}

Page({
  data: {
    directions: [],
    status: { count: 0, max: 3, remaining: 3 },
    countdown: '',
  },

  _countdownTimer: null,

  onLoad: function() {},

  onShow: function() {
    this._refreshStatus()
    this._startCountdown()
  },

  onHide: function() {
    this._stopCountdown()
  },

  onUnload: function() {
    this._stopCountdown()
  },

  onPullDownRefresh: function() {
    this._refreshStatus()
    wx.stopPullDownRefresh()
  },

  _refreshStatus: function() {
    var status = daily.getStatus()
    var usedMap = {}
    for (var i = 0; i < status.used.length; i++) {
      var u = status.used[i]
      usedMap[u.direction] = {
        guaId: u.guaId, yaoIndex: u.yaoIndex,
        luckyColorName: u.luckyColorName || '',
        luckyColorHex: u.luckyColorHex || '',
        luckyNum: u.luckyNum || '',
      }
    }
    var dirs = DIRECTIONS.map(function(d) {
      var um = usedMap[d.id]
      return Object.assign({}, d, {
        used: !!um,
        guaId:          um ? um.guaId : 0,
        yaoIndex:       um ? um.yaoIndex : 0,
        luckyColorName: um ? um.luckyColorName : '',
        luckyColorHex:  um ? um.luckyColorHex : '',
        luckyNum:       um ? um.luckyNum : '',
      })
    })
    this.setData({ directions: dirs, status: status })
  },

  _startCountdown: function() {
    var self = this
    this._stopCountdown()
    self.setData({ countdown: getMidnightCountdown() })
    var _lastDateKey = getTodayDateKey()
    this._countdownTimer = setInterval(function() {
      // 停留前台跨零点时，自动刷新配额
      var newKey = getTodayDateKey()
      if (newKey !== _lastDateKey) {
        _lastDateKey = newKey
        self._refreshStatus()
      }
      self.setData({ countdown: getMidnightCountdown() })
    }, 60000)
  },

  _stopCountdown: function() {
    if (this._countdownTimer) {
      clearInterval(this._countdownTimer)
      this._countdownTimer = null
    }
  },

  onGoHistory: function() {
    wx.navigateTo({ url: '/pages/history/history' })
  },

  onSelect: function(e) {
    if (this._navigating) return
    this._navigating = true
    var self = this
    setTimeout(function() { self._navigating = false }, 1000)

    var idx = e.currentTarget.dataset.index
    var dir = this.data.directions[idx]
    if (!dir) return

    if (dir.used) {
      wx.navigateTo({
        url: '/pages/result/result?guaId=' + dir.guaId + '&yaoIndex=' + dir.yaoIndex +
          '&dirId=' + dir.id + '&dirName=' + encodeURIComponent(dir.name) + '&readonly=1' +
          '&lcn=' + encodeURIComponent(dir.luckyColorName || '') +
          '&lch=' + encodeURIComponent(dir.luckyColorHex || '') +
          '&ln=' + encodeURIComponent(dir.luckyNum || ''),
      })
      return
    }

    if (this.data.status.remaining <= 0) {
      wx.showToast({ title: '今日三卦已用完，明日再约', icon: 'none' })
      return
    }

    wx.navigateTo({
      url: '/pages/shake/shake?dirId=' + dir.id + '&dirName=' + encodeURIComponent(dir.name),
    })
  },
})
