/**
 * Where the login token (JWT) is kept.
 * - Normal login: sessionStorage (each browser tab has its own login,
 *   so you can be a patient in one tab and a doctor in another).
 * - "Keep me signed in": localStorage (survives closing the browser).
 */
const KEY = 'mc_token'

export const tokenStorage = {
  get(): string | null {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
  },
  set(token: string, remember: boolean): void {
    if (remember) {
      localStorage.setItem(KEY, token)
      sessionStorage.removeItem(KEY)
    } else {
      sessionStorage.setItem(KEY, token)
    }
  },
  clear(): void {
    const current = this.get()
    sessionStorage.removeItem(KEY)
    if (current && localStorage.getItem(KEY) === current) localStorage.removeItem(KEY)
  },
}
