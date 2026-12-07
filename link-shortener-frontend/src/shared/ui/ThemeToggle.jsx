import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { IconButton } from './primitives'

export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme()
  return (
    <IconButton
      label={isDark ? 'Светлая тема' : 'Тёмная тема'}
      onClick={toggleTheme}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  )
}
