var storageUtil = require('./utils/storage')

App({
  globalData: { userInfo: null },

  onLaunch: function() {
    var userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.globalData.userInfo = userInfo
    } else {
      wx.reLaunch({ url: '/pages/welcome/welcome' })
    }
    setTimeout(function() { storageUtil.cleanup() }, 2000)
  },
})
