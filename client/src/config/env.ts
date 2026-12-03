/**
 * Reads settings from the .env file.
 * Only variables that start with VITE_ are visible to frontend code.
 */
export const env = {
  /** true = answer API calls from the built-in mock backend (no server needed) */
  useMock: import.meta.env.VITE_USE_MOCK !== 'false',
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  socketUrl: import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000',
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  /** Show the one-click demo logins on the sign-in page (turn off for a real clinic) */
  showDemoLogins: import.meta.env.VITE_SHOW_DEMO_LOGINS !== 'false',
}
