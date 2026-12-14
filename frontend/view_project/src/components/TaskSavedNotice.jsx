import { useEffect, useState } from 'react'

export default function TaskSavedNotice({ message, onClose }) {
  const [fading, setFading] = useState(false)
  useEffect(() => {
    setFading(false)
    const fadeTimer = window.setTimeout(() => setFading(true), 3000)
    const closeTimer = window.setTimeout(() => onClose(''), 3300)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(closeTimer)
    }
  }, [message, onClose])
  return <div className={`task-saved-notice${fading ? ' is-fading' : ''}`} role="status">
    {message}
    <button type="button" aria-label="과제 저장 알림 닫기" onClick={() => onClose('')}>×</button>
  </div>
}
