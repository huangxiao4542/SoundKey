import { InputMode } from '../shared/types'
import { FILLER_WORDS } from '../shared/constants'

export class TextProcessor {
  private removeFillerWords: boolean
  private autoPunctuation: boolean

  constructor(options?: { removeFillerWords?: boolean; autoPunctuation?: boolean }) {
    this.removeFillerWords = options?.removeFillerWords ?? true
    this.autoPunctuation = options?.autoPunctuation ?? true
  }

  process(text: string, mode: InputMode = 'im'): string {
    let processed = text

    // 1. 去除多余空格
    processed = processed.replace(/\s+/g, ' ').trim()

    // 2. 去除口头语
    if (this.removeFillerWords) {
      processed = this.removeFillerWords_(processed)
    }

    // 3. 标点修复（编程模式跳过，避免在代码中插入中文句号）
    if (this.autoPunctuation && mode !== 'coding') {
      processed = this.fixPunctuation(processed)
    }

    // 4. 根据输入模式进行特殊处理
    processed = this.applyModeSpecificProcessing(processed, mode)

    return processed
  }

  private removeFillerWords_(text: string): string {
    let result = text

    for (const word of FILLER_WORDS) {
      // 使用正则表达式匹配独立的口头语
      const regex = new RegExp(`(^|\\s)${this.escapeRegExp(word)}(?=\\s|$)`, 'g')
      result = result.replace(regex, '$1')
    }

    return result.replace(/\s+/g, ' ').trim()
  }

  private fixPunctuation(text: string): string {
    let result = text

    // 确保句子结尾有标点
    if (result && !/[.!?。！？]$/.test(result)) {
      result += '。'
    }

    // 修复重复标点
    result = result.replace(/([.!?。！？])\1+/g, '$1')

    // 修复标点前的空格
    result = result.replace(/\s+([.!?。！？])/g, '$1')

    return result
  }

  private applyModeSpecificProcessing(text: string, mode: InputMode): string {
    switch (mode) {
      case 'im':
        // IM模式：保持简洁，不做过多处理
        return text

      case 'writing':
        // 写作模式：优化段落和标点
        return this.optimizeForWriting(text)

      case 'coding':
        // 编程模式：保留英文和符号，减少语义改写
        return this.optimizeForCoding(text)

      default:
        return text
    }
  }

  private optimizeForWriting(text: string): string {
    let result = text

    // 在适当位置添加段落分隔
    result = result.replace(/([.!?。！？])\s+/g, '$1\n\n')

    // 优化长句
    if (result.length > 100) {
      // 在逗号、分号等位置添加换行
      result = result.replace(/([,;，；])\s*/g, '$1\n')
    }

    return result
  }

  private optimizeForCoding(text: string): string {
    // 编程模式：保留原始文本，不做过多处理
    return text
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  setRemoveFillerWords(enable: boolean): void {
    this.removeFillerWords = enable
  }

  setAutoPunctuation(enable: boolean): void {
    this.autoPunctuation = enable
  }
}
