import { NavLink } from 'react-router-dom'

const links = [
  { to: '/app', label: 'Приложение' },
  { to: '/canvas', label: 'Холст' },
  { to: '/dashboard', label: 'Дашборд' },
]

export function VisitorNav() {
  return (
    <nav className="visitor-nav" aria-label="Основные разделы">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            isActive ? 'nav-link nav-link-active' : 'nav-link'
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}
