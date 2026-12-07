import { useCallback, useState } from 'react'

const STORAGE_KEY = 'clickme.guestLinks'

const readStored = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

export function useGuestLinks() {
  const [links, setLinks] = useState(readStored)

  const persist = useCallback((next) => {
    setLinks(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      return
    }
  }, [])

  const add = useCallback(
    (entry) => persist([entry, ...readStored().filter((item) => item.token !== entry.token)]),
    [persist],
  )

  const remove = useCallback(
    (token) => persist(readStored().filter((item) => item.token !== token)),
    [persist],
  )

  return { links, add, remove }
}
