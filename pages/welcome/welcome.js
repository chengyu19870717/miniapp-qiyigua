Page({
  onLoad: function() {},

  onStart: function() {
    if (!wx.getStorageSync('userInfo')) {
      wx.setStorageSync('userInfo', { nickName: '易友' })
    }
    wx.reLaunch({ url: '/pages/index/index' })
  },
})
