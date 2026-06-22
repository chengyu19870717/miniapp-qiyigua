var _bell = null
var _tick = null

function getBell() {
  if (!_bell) {
    _bell = wx.createInnerAudioContext()
    _bell.src = '/audio/bell.wav'
    _bell.volume = 0.8
  }
  return _bell
}

function getTick() {
  if (!_tick) {
    _tick = wx.createInnerAudioContext()
    _tick.src = '/audio/tick.wav'
    _tick.volume = 0.6
  }
  return _tick
}

function playBell() {
  try { var a = getBell(); a.stop(); a.play() } catch(e) {}
}

function playTick() {
  try { var a = getTick(); a.stop(); a.play() } catch(e) {}
}

module.exports = { playBell: playBell, playTick: playTick }
