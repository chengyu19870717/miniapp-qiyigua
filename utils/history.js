var KEY = 'qyg_history'
var MAX = 30
var EXPIRE_MS = 7 * 24 * 60 * 60 * 1000

function save(entry) {
  var list = wx.getStorageSync(KEY) || []
  list.unshift({
    guaId: entry.guaId,
    yaoIndex: entry.yaoIndex,
    dirId: entry.dirId,
    dirName: entry.dirName,
    fortune: entry.fortune,
    guaName: entry.guaName,
    guaSymbol: entry.guaSymbol,
    luckyColorName: entry.luckyColorName || '',
    luckyColorHex: entry.luckyColorHex || '',
    luckyNum: entry.luckyNum || '',
    time: Date.now(),
  })
  if (list.length > MAX) list = list.slice(0, MAX)
  wx.setStorageSync(KEY, list)
}

function getList() {
  var list = wx.getStorageSync(KEY) || []
  var cutoff = Date.now() - EXPIRE_MS
  return list.filter(function(item) { return item.time > cutoff })
}

function formatTime(ts) {
  var d = new Date(ts)
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
    String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

module.exports = { save: save, getList: getList, formatTime: formatTime }
