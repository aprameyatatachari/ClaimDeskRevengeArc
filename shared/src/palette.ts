/**
 * The ClaimDesk palette as plain values, mirrored from theme.css so its
 * contrast pairs can be tested. Change both together.
 */
export const PALETTE = {
  midnight: '#102331',
  midnightDeep: '#0a1822',
  ivory: '#f7f4ec',
  field: '#fffdf8',
  paper2: '#efeadf',
  aluminium: '#c1c9cb',
  amber: '#f2ad43',
  amberDeep: '#8a5a00',
  graphite: '#4d5c66',
  neutralBg: '#e1e7e9',
  neutralInk: '#1d3442',
  approvalBg: '#dcefe2',
  approvalInk: '#1e6b43',
  errorBg: '#fbe3df',
  errorInk: '#b3261e',
} as const

function channel(value: number): number {
  const srgb = value / 255
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const digits = hex.replace('#', '')
  const [red, green, blue] = [0, 2, 4].map((start) =>
    channel(parseInt(digits.slice(start, start + 2), 16)),
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** WCAG 2 contrast ratio between two hex colours, from 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}
