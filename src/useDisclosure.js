import { useEffect, useRef, useState } from 'react'

export default function useDisclosure() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return
    function dismissOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }
  const container = {
    ref: root,
    onBlur(event) {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    },
    onKeyDown(event) {
      if (event.key !== 'Escape' || !open) return
      event.stopPropagation()
      close()
    },
  }
  return { open, setOpen, close, container, trigger }
}
