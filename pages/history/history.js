var historyUtil = require('../../utils/history')

function groupByDate(list) {
  var today = new Date()
  var todayStr = today.getFullYear() + '/' + (today.getMonth()+1) + '/' + today.getDate()
  var yd = new Date(today); yd.setDate(yd.getDate()-1)
  var yestStr = yd.getFullYear() + '/' + (yd.getMonth()+1) + '/' + yd.getDate()

  var map = {}
  var order = []
  list.forEach(function(item) {
    var d = new Date(item.time)
    var key = d.getFullYear() + '/' + (d.getMonth()+1) + '/' + d.getDate()
    var label = key === todayStr ? '今天' : key === yestStr ? '昨天' : (d.getMonth()+1) + '月' + d.getDate() + '日'
    if (!map[key]) { map[key] = { label: label, items: [] }; order.push(key) }
    map[key].items.push(item)
  })
  return order.map(function(k) { return map[k] })
}

Page({
  data: { groups: [], empty: false },

  onShow: function() {
    var BAD = ['凶', '小凶']
    var raw = historyUtil.getList().map(function(item) {
      var fc = BAD.indexOf(item.fortune) > -1 ? 'bad' : item.fortune === '大吉' ? 'great' : ''
      return Object.assign({}, item, {
        timeStr: historyUtil.formatTime(item.time),
        fortuneClass: fc,
      })
    })
    var groups = groupByDate(raw)
    this.setData({ groups: groups, empty: raw.length === 0 })
  },

  onGoIndex: function() {
    wx.navigateBack({ delta: 1 })
  },

  onTap: function(e) {
    var ds = e.currentTarget.dataset
    var item = this.data.groups[ds.gi].items[ds.ii]
    wx.navigateTo({
      url: '/pages/result/result?guaId=' + item.guaId + '&yaoIndex=' + item.yaoIndex +
        '&dirId=' + item.dirId + '&dirName=' + encodeURIComponent(item.dirName) + '&readonly=1' +
        '&lcn=' + encodeURIComponent(item.luckyColorName || '') +
        '&lch=' + encodeURIComponent(item.luckyColorHex || '') +
        '&ln='  + encodeURIComponent(item.luckyNum || ''),
    })
  },
})
