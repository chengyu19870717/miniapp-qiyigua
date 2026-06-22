var KEY = 'qyg_error_log'
var MAX = 50

function log(tag, msg, extra) {
  try {
    var entry = {
      t: Date.now(),
      tag: tag,
      msg: String(msg).slice(0, 200),
      extra: extra ? JSON.stringify(extra).slice(0, 200) : '',
    }
    var list = wx.getStorageSync(KEY) || []
    list.unshift(entry)
    if (list.length > MAX) list = list.slice(0, MAX)
    wx.setStorageSync(KEY, list)
  } catch(e) {}
}

function getLogs() {
  return wx.getStorageSync(KEY) || []
}

function clear() {
  wx.removeStorageSync(KEY)
}

module.exports = { log: log, getLogs: getLogs, clear: clear }
