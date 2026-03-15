/**
 * Moji — renders an OpenMoji color SVG by Unicode hex code.
 *
 * Usage:
 *   <Moji hex="1F916" size={16} label="robot" />
 *
 * Hex codes: https://openmoji.org/library/
 * CDN: https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg/{HEX}.svg
 */

const CDN = 'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg'

export function Moji({
  hex,
  size = 16,
  label = '',
  className = '',
  style,
}: {
  hex: string
  size?: number
  label?: string
  className?: string
  style?: React.CSSProperties
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${CDN}/${hex}.svg`}
      width={size}
      height={size}
      alt={label}
      draggable={false}
      className={className}
      style={{
        display: 'inline-block',
        flexShrink: 0,
        verticalAlign: 'middle',
        userSelect: 'none',
        ...style,
      }}
    />
  )
}

/** Preset tokens used across the dashboard */
export const MOJI = {
  // Status
  check:   '2714',   // ✔️  (thick handwritten checkmark, black)
  cross:   '274C',   // ❌  (large red X)
  warn:    '2753',   // ❓ (bold red question mark — matches ✔ and ✖ weight)
  info:    '2139',   // ℹ️
  pending: '23F3',   // ⏳
  // Nav
  home:     '1F3E0', // 🏠
  citation: '1F3AF', // 🎯
  prompts:  '1F4AC', // 💬
  opps:     '1F4A1', // 💡
  queue:    '1F4CB', // 📋
  articles: '1F4DD', // 📝
  compete:  '1F3C6', // 🏆
  llm:      '1F916', // 🤖
  submit:   '1F4E4', // 📤
  indexing: '1F50D', // 🔍
  aifiles:  '1F4C1', // 📁
  // Arrows
  arrowUp:   '2B06',  // ⬆️
  arrowDown: '2B07',  // ⬇️
  arrowFlat: '27A1',  // ➡️
  // Accents
  rocket:   '1F680', // 🚀
  sparkle:  '2728',  // ✨
  globe:    '1F310', // 🌐
  chart:    '1F4CA', // 📊
} as const
