const locks = new Set()
let previousOverflow = ''
export function lockBodyScroll() {
  const token = Symbol('modal-scroll')
  if (!locks.size) previousOverflow = document.body.style.overflow
  locks.add(token)
  document.body.style.overflow = 'hidden'
  return () => {
    if (!locks.delete(token)) return
    if (!locks.size) document.body.style.overflow = previousOverflow
  }
}
