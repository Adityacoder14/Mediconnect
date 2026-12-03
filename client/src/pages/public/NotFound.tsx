import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center dark:bg-night-900">
      <p className="num text-7xl font-extrabold text-brand-700 dark:text-brand-300">404</p>
      <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-slate-500">The link may be old or mistyped. Go back to the home page and try again.</p>
      <Link to="/" className="mt-6">
        <Button>Go to home page</Button>
      </Link>
    </div>
  )
}
