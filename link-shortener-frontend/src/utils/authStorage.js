const TOKEN_KEY = 'token'
const REFRESH_KEY = 'refreshToken'

const safeGet = (storage, key) => {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

const safeSet = (storage, key, value) => {
  try {
    storage.setItem(key, value)
  } catch {
  }
}

const safeRemove = (storage, key) => {
  try {
    storage.removeItem(key)
  } catch {
    /* ignored */
  }
}

export const getAccessToken = () =>
  safeGet(sessionStorage, TOKEN_KEY) || safeGet(localStorage, TOKEN_KEY)

export const getRefreshToken = () =>
  safeGet(sessionStorage, REFRESH_KEY) || safeGet(localStorage, REFRESH_KEY)

export const saveTokens = ({ token, refreshToken }) => {
  if (token) {
    safeSet(localStorage, TOKEN_KEY, token)
    safeSet(sessionStorage, TOKEN_KEY, token)
  }
  if (refreshToken) {
    safeSet(localStorage, REFRESH_KEY, refreshToken)
    safeSet(sessionStorage, REFRESH_KEY, refreshToken)
  }
}

export const clearTokens = () => {
  safeRemove(localStorage, TOKEN_KEY)
  safeRemove(localStorage, REFRESH_KEY)
  safeRemove(sessionStorage, TOKEN_KEY)
  safeRemove(sessionStorage, REFRESH_KEY)
}
