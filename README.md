# 声键 SoundKey

跨平台系统级语音输入工具

## 功能特性

- 全局快捷键唤起语音输入 (Alt+Space)
- 语音实时转文本
- 自动输入到当前光标位置
- 支持 Windows / macOS
- 本地语音识别 (whisper.cpp)
- 系统级文本注入

## 技术栈

- **框架**: Electron + TypeScript
- **构建**: Vite + electron-vite
- **UI**: React + Tailwind CSS
- **语音识别**: whisper.cpp (本地)
- **文本注入**: robotjs + 剪贴板

## 开发

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建

```bash
npm run build
```

### 类型检查

```bash
npm run typecheck
```

### 代码检查

```bash
npm run lint
```

## 项目结构

```
src/
├── main/           # Electron主进程
│   ├── index.ts    # 入口文件
│   ├── hotkey.ts   # 全局快捷键
│   ├── tray.ts     # 系统托盘
│   ├── recorder.ts # 音频采集
│   ├── vad.ts      # 语音活动检测
│   ├── asr/        # 语音识别引擎
│   ├── textProcessor.ts  # 文本处理
│   └── inputInjector.ts  # 文本注入
├── renderer/       # 渲染进程
│   ├── src/
│   │   ├── components/  # React组件
│   │   ├── hooks/       # 自定义Hook
│   │   └── styles/      # 样式文件
│   └── index.html
└── shared/         # 共享代码
    ├── types.ts    # 类型定义
    ├── constants.ts # 常量
    └── ipc-channels.ts # IPC通道
```

## 使用方法

1. 启动应用后，按 `Alt + Space` 开始语音输入
2. 说话时会显示波形动画
3. 停止说话后自动识别并输入文本
4. 按 `ESC` 取消输入

## 配置

在设置面板中可以配置：

- 全局快捷键
- 输入模式 (IM/写作/编程)
- 语音识别模型 (tiny/base/small)
- 文本处理选项
- 语音活动检测参数

## 许可证

MIT
