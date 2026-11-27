import { NavLink } from 'react-router-dom'

const links = [
  { to: '/app', label: 'Главная', end: true },
  { to: '/app/events', label: 'Афиша', end: false },
  { to: '/app/portrait', label: 'Портрет', end: false },
  { to: '/app/favorites', label: 'Избранное', end: false },
]

export function AppNav() {
  return (
    <nav className="app-nav" aria-label="Разделы приложения">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            isActive ? 'app-nav-link app-nav-link-active' : 'app-nav-link'
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}
