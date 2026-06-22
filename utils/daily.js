var KEY = 'qyg_daily'
var MAX = 3

function today() {
  var d = new Date()
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
}

function getRecord() {
  var r = wx.getStorageSync(KEY) || {}
  if (r.date !== today()) {
    r = { date: today(), used: [], count: 0 }
  }
  return r
}

function canUse(direction) {
  var r = getRecord()
  if (r.count >= MAX) return false
  for (var i = 0; i < r.used.length; i++) {
    if (r.used[i].direction === direction) return false
  }
  return true
}

function recordUse(direction, guaId, yaoIndex, extra) {
  if (!canUse(direction)) return false
  var r = getRecord()
  r.used.push(Object.assign(
    { direction: direction, guaId: guaId, yaoIndex: yaoIndex, time: Date.now() },
    extra || {}
  ))
  r.count = r.used.length
  wx.setStorageSync(KEY, r)
  return true
}

function getStatus() {
  var r = getRecord()
  return { count: r.count, max: MAX, used: r.used, remaining: MAX - r.count }
}

module.exports = { canUse: canUse, recordUse: recordUse, getStatus: getStatus, MAX: MAX }
