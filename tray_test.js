const { app, Tray, Menu, nativeImage } = require('electron')
const path = require('path')

// 必须在 ready 前调用
if (process.platform === 'darwin') {
  app.dock.hide()
}

app.whenReady().then(() => {
  console.log('App ready')
  console.log('resourcesPath:', process.resourcesPath)
  console.log('__dirname:', __dirname)

  // 用内嵌的1x1红色像素测试 tray 是否能显示
  const redPixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg=='
  let icon = nativeImage.createFromDataURL(redPixel).resize({ width: 16, height: 16 })

  console.log('icon empty?', icon.isEmpty())

  const tray = new Tray(icon)
  tray.setTitle('TEST声键')
  tray.setToolTip('TEST')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Quit', click: () => app.quit() }
  ]))
  console.log('Tray created! You should see TEST声键 in menu bar')
})
