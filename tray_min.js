const { app, Tray, Menu } = require('electron')
const path = require('path')
const fs = require('fs')

app.whenReady().then(() => {
  const iconPath = path.join(__dirname, 'resources', 'icon_1024.png')
  console.log('iconPath:', iconPath)
  console.log('exists:', fs.existsSync(iconPath))

  const tray = new Tray(iconPath)
  tray.setTitle('SK')
  tray.setToolTip('SoundKey Test')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Quit', click: () => app.quit() }
  ]))
  console.log('Tray created, isDestroyed:', tray.isDestroyed())

  // 防止 GC
  global.tray = tray
})
