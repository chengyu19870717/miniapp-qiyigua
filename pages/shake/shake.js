var guaUtil = require('../../utils/gua')
var daily = require('../../utils/daily')
var audio = require('../../utils/audio')

var GUIDE_KEY = 'qyg_shake_guided'

Page({
  data: {
    dirId: '',
    dirName: '',
    phase: 'idle',
    yaoCast: [],
    result: null,
    showGuide: false,
  },

  _lastX: 0, _lastY: 0, _lastZ: 0, _lastTime: 0, _shook: false,

  onLoad: function(options) {
    var showGuide = !wx.getStorageSync(GUIDE_KEY)
    this.setData({
      dirId: options.dirId || 'love',
      dirName: decodeURIComponent(options.dirName || '感情'),
      showGuide: showGuide,
    })
  },

  onReady: function() {
    var self = this
    wx.startAccelerometer({ interval: 'ui' })
    wx.onAccelerometerChange(function(res) {
      if (self.data.phase !== 'idle' || self._shook || self.data.showGuide) return
      var now = Date.now()
      if (now - self._lastTime < 80) return
      self._lastTime = now
      var dx = Math.abs(res.x - self._lastX)
      var dy = Math.abs(res.y - self._lastY)
      var dz = Math.abs(res.z - self._lastZ)
      self._lastX = res.x; self._lastY = res.y; self._lastZ = res.z
      if (dx + dy + dz > 1.8) {
        self._shook = true
        self.startCasting()
      }
    })
  },

  onUnload: function() {
    wx.stopAccelerometer()
    wx.offAccelerometerChange()
  },

  onDismissGuide: function() {
    wx.setStorageSync(GUIDE_KEY, true)
    this.setData({ showGuide: false })
  },

  startCasting: function() {
    var self = this
    wx.vibrateShort({ type: 'medium' })
    this.setData({ phase: 'casting', yaoCast: [{},{},{},{},{},{}] })

    var result = guaUtil.castGua()
    var yaos = []
    for (var i = 0; i < 6; i++) {
      yaos.push({ type: Math.random() > 0.5 ? 'yang' : 'yin', lit: false })
    }
    this.setData({ yaoCast: yaos })

    var i = 0
    var timer = setInterval(function() {
      if (i >= 6) {
        clearInterval(timer)
        setTimeout(function() { self.showResult(result) }, 300)
        return
      }
      var updated = self.data.yaoCast.slice()
      updated[i].type = result.yaoIndex === i ? 'yang' : (Math.random() > 0.45 ? 'yang' : 'yin')
      updated[i].lit = true
      self.setData({ yaoCast: updated })
      wx.vibrateShort({ type: 'light' })
      audio.playTick()
      i++
    }, 350)
  },

  showResult: function(result) {
    var lc = guaUtil.getLuckyColor(result.gua.wuxing)
    var ln = String(guaUtil.getLuckyNumber(result.gua.wuxing))
    var ok = daily.recordUse(this.data.dirId, result.gua.id, result.yaoIndex, {
      luckyColorName: lc.name, luckyColorHex: lc.hex, luckyNum: ln,
    })
    if (!ok) {
      wx.showToast({ title: '今日该方向已算过', icon: 'none' })
      wx.navigateBack({ delta: 1 })
      return
    }
    this._luckyColor = lc
    this._luckyNum = ln
    this.setData({ phase: 'done', result: result })
    audio.playBell()
    wx.vibrateShort({ type: 'medium' })
  },

  onViewResult: function() {
    var r = this.data.result
    var lc = this._luckyColor || { name: '', hex: '' }
    var ln = this._luckyNum || ''
    wx.redirectTo({
      url: '/pages/result/result?guaId=' + r.gua.id + '&yaoIndex=' + r.yaoIndex +
        '&dirId=' + this.data.dirId + '&dirName=' + encodeURIComponent(this.data.dirName) +
        '&lcn=' + encodeURIComponent(lc.name) +
        '&lch=' + encodeURIComponent(lc.hex) +
        '&ln='  + encodeURIComponent(ln),
    })
  },

  onTapShake: function() {
    if (this.data.phase !== 'idle' || this._shook || this.data.showGuide) return
    this._shook = true
    this.startCasting()
  },
})
