import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from '../components/ui'

export default function HomeRedirect() {
  const { session, loading } = useAuth()
  if (loading) return <PageLoader />
  return <Navigate to={session ? '/dashboard' : '/signin'} replace />
}
