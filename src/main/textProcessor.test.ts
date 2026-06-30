import { TextProcessor } from './textProcessor'

describe('TextProcessor', () => {
  let processor: TextProcessor

  beforeEach(() => {
    processor = new TextProcessor()
  })

  test('should remove filler words', () => {
    const input = '嗯 我觉得这个方案不错 那个 可以试试'
    const result = processor.process(input)
    expect(result).not.toContain('嗯')
    expect(result).not.toContain('那个')
  })

  test('should add punctuation', () => {
    const input = '这是测试文本'
    const result = processor.process(input)
    expect(result).toMatch(/[.!?。！？]$/)
  })

  test('should handle IM mode', () => {
    const input = '你好 世界'
    const result = processor.process(input, 'im')
    expect(result).toBeTruthy()
  })

  test('should handle writing mode', () => {
    const input = '这是第一句话。这是第二句话。'
    const result = processor.process(input, 'writing')
    expect(result).toContain('\n')
  })

  test('should handle coding mode', () => {
    const input = 'console.log("hello")'
    const result = processor.process(input, 'coding')
    expect(result).toBe('console.log("hello")。')
  })
})
