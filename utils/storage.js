var AI_PREFIX = 'ai_cache_'
var EXPIRE = 7 * 24 * 60 * 60 * 1000
var STORAGE_WARN = 8 * 1024 * 1024  // 8MB 警戒线（上限10MB）

function cleanup() {
  try {
    var info = wx.getStorageInfoSync()
    var now = Date.now()

    // 每次启动都清过期 AI 缓存，不受容量阈值影响
    var keys = info.keys || []
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i]
      if (key.indexOf(AI_PREFIX) === 0) {
        var cached = wx.getStorageSync(key)
        if (!cached || !cached.time || (now - cached.time > EXPIRE)) {
          wx.removeStorageSync(key)
        }
      }
    }

    // 历史记录裁剪仅在超容量时触发
    if (info.currentSize * 1024 >= STORAGE_WARN) {
      var hist = wx.getStorageSync('qyg_history') || []
      if (hist.length > 15) {
        wx.setStorageSync('qyg_history', hist.slice(0, 15))
      }
    }
  } catch(e) {}
}

module.exports = { cleanup: cleanup }
