var guaUtil = require('../../utils/gua')
var historyUtil = require('../../utils/history')
var yijiUtil = require('../../utils/yiji')
var logger = require('../../utils/logger')

var CACHE_PREFIX = 'ai_cache_'
var CACHE_EXPIRE = 7 * 24 * 60 * 60 * 1000

function mockFunText(gua, yaoIndex, dirName) {
  var yao = gua.yaoCi[yaoIndex] || gua.yaoCi[0]
  return '今天的卦是' + gua.name + '，爻辞说：「' + yao.slice(yao.indexOf('：') + 1) + '」\n\n' +
    gua.advice + '\n\n在' + dirName + '这件事上，' + gua.desc.slice(0, 40) + '……顺势而为就好。'
}

var DIR_CONTEXT = {
  love:   '感情/恋爱方面，比如"最近感情进展如何""暗恋的人有没有戏"',
  career: '事业/职场方面，比如"这个项目能不能成""要不要换工作"',
  wealth: '财运/金钱方面，比如"最近适不适合投资""这笔钱能不能赚回来"',
  study:  '学习/考试方面，比如"这次考试能不能过""要不要报这个课"',
  health: '健康/身体方面，比如"最近身体状态怎么样""要不要去检查一下"',
  travel: '出行/旅行方面，比如"这次出行顺不顺""适不适合现在出发"',
  social: '人际/社交方面，比如"这段关系值不值得维护""要不要主动联系对方"',
  today:  '今日整体运势，综合给出今天的状态建议',
}

function buildPrompt(gua, yaoIndex, dirName, dirId) {
  var yao = gua.yaoCi[yaoIndex] || gua.yaoCi[0]
  var ctx = DIR_CONTEXT[dirId] || DIR_CONTEXT['today']
  return '你是一位懂易经、说话接地气的占卜师。用户问的是【' + dirName + '】方向（' + ctx + '）。\n\n' +
    '卦象：' + gua.name + '（' + gua.fortune + ' · ' + gua.nature + '）\n' +
    '卦辞：' + gua.guaCi + '\n' +
    '动爻：' + yao + '\n\n' +
    '请用100字以内的现代白话给出解读，要有针对性、有态度，结尾可以附一句简短建议。不要分段，直接开始说。'
}

Page({
  data: {
    gua: null,
    yaoIndex: 0,
    yaoCiText: '',
    dirId: '',
    dirName: '',
    readonly: false,
    fortuneClass: '',
    fortuneTagClass: '',
    aiText: '',
    aiLoading: true,
    aiFromCache: false,
    aiOffline: false,
    luckyColorName: '',
    luckyColorHex: '',
    luckyNum: '',
    yi: '',
    ji: '',
  },

  onLoad: function(options) {
    var gua = guaUtil.getGuaById(options.guaId)
    var yaoIndex = Number(options.yaoIndex) || 0
    var dirId = options.dirId || 'love'
    var dirName = decodeURIComponent(options.dirName || '感情')
    var readonly = options.readonly === '1'

    var BAD = ['凶', '小凶']
    var fortuneClass = BAD.indexOf(gua.fortune) > -1 ? 'fortune-ji' : ''
    var fortuneTagClass = BAD.indexOf(gua.fortune) > -1 ? 'tag-red' : 'tag-jade'
    var yiJi = yijiUtil.get(gua.wuxing, dirId)
    // 优先用 URL 传入的幸运值（shake→result 路径保证一致性），缺省才重新生成
    var luckyColorName, luckyColorHex, luckyNum
    if (options.lcn) {
      luckyColorName = decodeURIComponent(options.lcn)
      luckyColorHex  = decodeURIComponent(options.lch)
      luckyNum       = decodeURIComponent(options.ln)
    } else {
      var luckyColor = guaUtil.getLuckyColor(gua.wuxing)
      luckyColorName = luckyColor.name
      luckyColorHex  = luckyColor.hex
      luckyNum       = String(guaUtil.getLuckyNumber(gua.wuxing))
    }

    this.setData({
      gua: gua,
      yaoIndex: yaoIndex,
      yaoCiText: gua.yaoCi[yaoIndex] || gua.yaoCi[0],
      dirId: dirId,
      dirName: dirName,
      readonly: readonly,
      fortuneClass: fortuneClass,
      fortuneTagClass: fortuneTagClass,
      luckyColorName: luckyColorName,
      luckyColorHex: luckyColorHex,
      luckyNum: luckyNum,
      yi: yiJi.yi.join('、'),
      ji: yiJi.ji.join('、'),
    })

    // 保存历史（非查看模式）
    if (!readonly) {
      historyUtil.save({
        guaId: gua.id, yaoIndex: yaoIndex,
        dirId: dirId, dirName: dirName,
        fortune: gua.fortune, guaName: gua.name, guaSymbol: gua.symbol,
        luckyColorName: luckyColorName, luckyColorHex: luckyColorHex, luckyNum: luckyNum,
      })
    }

    wx.setNavigationBarTitle({ title: gua.name + ' · ' + dirName })
    this.loadAiText(gua, yaoIndex, dirName)
  },

  loadAiText: function(gua, yaoIndex, dirName) {
    if (this._aiRequesting) return
    this._aiRequesting = true
    var self = this
    var cacheKey = CACHE_PREFIX + gua.id + '_' + yaoIndex + '_' + self.data.dirId

    var cached = wx.getStorageSync(cacheKey)
    if (cached && cached.text && (Date.now() - cached.time < CACHE_EXPIRE)) {
      self._aiRequesting = false
      self.setData({ aiText: cached.text, aiLoading: false, aiFromCache: true })
      return
    }

    // finished 标志：timeout 后如果 success 回来，直接丢弃（不覆盖已降级状态）
    var finished = false
    function done(updates) {
      if (finished) return
      finished = true
      self._aiRequesting = false
      self.setData(updates)
    }

    wx.request({
      url: 'https://billowing-glade-ecf8.chengyu19870717.workers.dev',
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { prompt: buildPrompt(gua, yaoIndex, dirName, self.data.dirId) },
      success: function(res) {
        var text = res.data && res.data.text
        if (text) {
          wx.setStorageSync(cacheKey, { text: text, time: Date.now() })
          done({ aiText: text, aiLoading: false, aiFromCache: false, aiOffline: false })
        } else {
          logger.log('ai', 'worker_empty', { data: res.data })
          done({ aiText: mockFunText(gua, yaoIndex, dirName), aiLoading: false, aiOffline: true })
        }
      },
      fail: function(err) {
        logger.log('ai', 'worker_fail', { errMsg: err && err.errMsg })
        done({ aiText: mockFunText(gua, yaoIndex, dirName), aiLoading: false, aiOffline: true })
      },
    })
  },

  onGoHome: function() {
    var pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack({ delta: pages.length - 1 })
    } else {
      wx.reLaunch({ url: '/pages/index/index' })
    }
  },

  onSave: function() {
    var self = this
    wx.getSetting({
      success: function(res) {
        if (res.authSetting['scope.writePhotosAlbum']) {
          // 已有权限，直接保存
          self._drawAndSave()
        } else if (res.authSetting['scope.writePhotosAlbum'] === false) {
          // 曾经拒绝过，引导去设置
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置页开启相册权限后再保存',
            confirmText: '去设置',
            cancelText: '取消',
            success: function(r) { if (r.confirm) wx.openSetting() },
          })
        } else {
          // 首次请求授权
          wx.authorize({
            scope: 'scope.writePhotosAlbum',
            success: function() { self._drawAndSave() },
            fail: function() { wx.showToast({ title: '需要相册权限才能保存', icon: 'none' }) },
          })
        }
      },
    })
  },

  _drawAndSave: function() {
    var self = this
    var gua = this.data.gua
    var sys = wx.getSystemInfoSync()
    var dpr = sys.pixelRatio
    var W = sys.windowWidth * dpr
    var H = Math.round(W * 1.6)
    var BAD = ['凶', '小凶']
    var isBad = BAD.indexOf(gua.fortune) > -1
    var accentColor = isBad ? '#C75450' : '#D4A843'

    wx.createSelectorQuery().select('#shareCanvas').fields({ node: true, size: true }).exec(function(res) {
      if (!res[0] || !res[0].node) {
        logger.log('canvas', 'node_not_found')
        wx.showToast({ title: '生成图片失败', icon: 'none' })
        return
      }
      var canvas = res[0].node
      canvas.width = W
      canvas.height = H
      var ctx = canvas.getContext('2d')

      // 深色渐变背景
      var bg = ctx.createLinearGradient(0, 0, 0, H)
      bg.addColorStop(0, '#1A1A2E')
      bg.addColorStop(1, '#16213E')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)

      // 顶部装饰光晕
      var halo = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.6)
      halo.addColorStop(0, isBad ? 'rgba(199,84,80,0.2)' : 'rgba(212,168,67,0.18)')
      halo.addColorStop(1, 'transparent')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, W, H * 0.5)

      // 顶部金线
      ctx.fillStyle = accentColor
      ctx.fillRect(0, 0, W, 3 * dpr)

      // 卦象符号
      ctx.font = 'bold ' + Math.round(80 * dpr) + 'px serif'
      ctx.fillStyle = accentColor
      ctx.textAlign = 'center'
      ctx.fillText(gua.symbol, W / 2, Math.round(130 * dpr))

      // 卦名
      ctx.font = 'bold ' + Math.round(30 * dpr) + 'px sans-serif'
      ctx.fillStyle = '#F0EDE5'
      ctx.fillText(gua.name, W / 2, Math.round(178 * dpr))

      // 吉凶 + 方向标签
      ctx.font = Math.round(16 * dpr) + 'px sans-serif'
      ctx.fillStyle = accentColor
      ctx.fillText(gua.fortune + '  ·  ' + self.data.dirName + '运势', W / 2, Math.round(210 * dpr))

      // 分割线
      ctx.strokeStyle = 'rgba(212,168,67,0.25)'
      ctx.lineWidth = dpr
      ctx.beginPath()
      ctx.moveTo(W * 0.15, Math.round(230 * dpr))
      ctx.lineTo(W * 0.85, Math.round(230 * dpr))
      ctx.stroke()

      // 卦辞
      ctx.font = 'italic ' + Math.round(14 * dpr) + 'px serif'
      ctx.fillStyle = '#8B8B9E'
      ctx.fillText(gua.guaCi, W / 2, Math.round(258 * dpr))

      // 爻辞自动换行
      ctx.font = Math.round(14 * dpr) + 'px sans-serif'
      ctx.fillStyle = accentColor
      var maxLineW = W * 0.75
      var yaoCi = self.data.yaoCiText || ''
      var chars = yaoCi.split('')
      var line = '', y = Math.round(295 * dpr)
      for (var i = 0; i < chars.length; i++) {
        var test = line + chars[i]
        if (ctx.measureText(test).width > maxLineW && line) {
          ctx.fillText(line, W / 2, y); line = chars[i]; y += Math.round(22 * dpr)
        } else { line = test }
      }
      if (line) ctx.fillText(line, W / 2, y)

      // AI 解读（如果有）
      if (self.data.aiText && !self.data.aiLoading) {
        y += Math.round(36 * dpr)
        ctx.font = Math.round(13 * dpr) + 'px sans-serif'
        ctx.fillStyle = '#C8C4BA'
        var aiChars = self.data.aiText.replace(/\n/g, ' ').split('')
        var aiLine = ''
        for (var j = 0; j < aiChars.length; j++) {
          var aiTest = aiLine + aiChars[j]
          if (ctx.measureText(aiTest).width > maxLineW && aiLine) {
            ctx.fillText(aiLine, W / 2, y); aiLine = aiChars[j]; y += Math.round(20 * dpr)
          } else { aiLine = aiTest }
          if (y > H - Math.round(80 * dpr)) break
        }
        if (aiLine) ctx.fillText(aiLine, W / 2, y)
      }

      // 彩蛋行
      y = H - Math.round(60 * dpr)
      ctx.font = Math.round(12 * dpr) + 'px sans-serif'
      ctx.fillStyle = '#5BA88F'
      ctx.fillText('幸运色 ' + self.data.luckyColorName + '  |  幸运数 ' + self.data.luckyNum, W / 2, y)

      // 品牌
      y = H - Math.round(24 * dpr)
      ctx.fillStyle = 'rgba(139,139,158,0.4)'
      ctx.font = Math.round(11 * dpr) + 'px sans-serif'
      ctx.fillText('起一卦 · 每日一卦，与天地对谈', W / 2, y)

      // 底部金线
      ctx.fillStyle = accentColor
      ctx.fillRect(0, H - 3 * dpr, W, 3 * dpr)

      wx.canvasToTempFilePath({
        canvas: canvas,
        success: function(r) {
          wx.saveImageToPhotosAlbum({
            filePath: r.tempFilePath,
            success: function() { wx.showToast({ title: '已保存到相册', icon: 'success' }) },
            fail: function() { wx.showToast({ title: '保存失败', icon: 'none' }) },
          })
        },
        fail: function() { wx.showToast({ title: '生成图片失败', icon: 'none' }) },
      })
    })
  },

  onShareAppMessage: function() {
    var gua = this.data.gua
    return {
      title: '我今天问了' + this.data.dirName + '，卦象说：' + gua.name + ' · ' + gua.fortune,
      path: '/pages/index/index',
    }
  },

  onShareTimeline: function() {
    var gua = this.data.gua
    return {
      title: '今日' + this.data.dirName + '运势：' + gua.symbol + ' ' + gua.name + ' —— ' + gua.fortune,
      query: '',
    }
  },
})
