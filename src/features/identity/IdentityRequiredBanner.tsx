import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/app/AuthContext'
import { btnPrimary } from '@/components/ui/buttons'

/**
 * Reminds an unverified member that the CECT must validate their identity before any pack subscription.
 */
export function IdentityRequiredBanner() {
  const { user } = useAuth()
  if (!user || user.identityVerified) return null

  return (
    <div role="status" className="mb-6 flex flex-col gap-3 rounded-[18px] border border-[var(--color-border)] bg-[var(--dash-card)] p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-3 text-sm text-[var(--color-text)]">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-[var(--color-primary)]" aria-hidden />
        Votre identité doit être validée par la CECT avant de souscrire un pack.
      </p>
      <Link to="/espace/verification" className={btnPrimary}>
        Vérifier mon identité
      </Link>
    </div>
  )
}
