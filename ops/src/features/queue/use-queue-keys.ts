import { useEffect } from 'react'

type Handlers = {
  count: number
  onMove: (delta: number) => void
  onOpen: () => void
  onSearch: () => void
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/** Keyboard shortcuts for the queue: "/" search, "j"/"k" move, Enter opens. Ignored while typing. */
export function useQueueKeys({ count, onMove, onOpen, onSearch }: Handlers) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
      if (event.key === '/') {
        event.preventDefault()
        onSearch()
      } else if (count > 0 && (event.key === 'j' || event.key === 'k')) {
        onMove(event.key === 'j' ? 1 : -1)
      } else if (count > 0 && event.key === 'Enter' && document.activeElement === document.body) {
        onOpen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, onMove, onOpen, onSearch])
}
