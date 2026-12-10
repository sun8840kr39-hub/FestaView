import { Link, useLocation } from 'react-router'

// Preserve the current query string for anchors inside a page.
export default function AppLink({ href, ...props }) {
  const location = useLocation()
  const to = href?.startsWith('#')
    ? location.pathname + location.search + href
    : href || '#'
  return <Link to={to} {...props} />
}
