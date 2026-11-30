import { useEffect, useState, type FormEvent } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Clock3, XCircle } from 'lucide-react'
import { Panel } from '@/components/dashboard/Panel'
import { PageHeader } from '@/components/ui/PageHeader'
import { btnPrimary } from '@/components/ui/buttons'
import { useAuth } from '@/app/AuthContext'
import { get, post } from '@/lib/api'
import { formatDateMedium } from '@/lib/format'
import { authErrorMessage, fieldErrors } from '@/features/auth/errors'
import { SelfieCapture } from '@/features/identity/SelfieCapture'

interface DocumentType {
  value: string
  label: string
  requires_back_side: boolean
}

interface IdentityVerificationState {
  status: 'not_submitted' | 'pending' | 'approved' | 'rejected'
  identity_verified_at: string | null
  document_types: DocumentType[]
  latest: {
    id: string
    status: string
    document_label: string
    rejection_reason: string | null
    submitted_at: string
    reviewed_at: string | null
  } | null
}

const QUERY_KEY = ['identity-verification']
const DOCUMENT_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'

export default function IdentityVerificationPage() {
  const queryClient = useQueryClient()
  const { user, refresh } = useAuth()
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: () => get<IdentityVerificationState>('/me/identity-verification'), staleTime: 0 })
  const state = query.data

  useEffect(() => {
    if (state?.status === 'approved' && user && !user.identityVerified) void refresh()
  }, [state?.status, user, refresh])

  const isLegal = user?.personType === 'legal'

  return (
    <>
      <Helmet>
        <title>Vérification d’identité — CECT Togo</title>
      </Helmet>

      <div className="max-w-xl space-y-6">
        <PageHeader
          title="Vérification d’identité"
          description={
            isLegal
              ? 'Envoyez la pièce d’identité du représentant légal et prenez sa photo. La CECT valide votre compte avant toute souscription de pack.'
              : 'Envoyez votre pièce d’identité et prenez une photo de vous. La CECT valide votre compte avant toute souscription de pack.'
          }
        />

        {query.isPending && <div className="h-64 animate-pulse rounded-3xl bg-[var(--chart-track)]" />}

        {query.isError && (
          <p role="alert" className="rounded-2xl border border-[var(--color-border)] p-5 text-sm">
            Impossible de charger votre vérification.{' '}
            <button type="button" onClick={() => void query.refetch()} className="font-semibold text-[var(--color-primary)] underline">
              Réessayer
            </button>
          </p>
        )}

        {state?.status === 'approved' && (
          <Panel title="Identité validée" subtitle={state.identity_verified_at ? `Depuis le ${formatDateMedium(state.identity_verified_at)}` : undefined}>
            <p className="flex items-start gap-3 text-sm text-[var(--color-text)]">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--color-primary)]" aria-hidden />
              Votre compte est vérifié : vous pouvez souscrire les packs ouverts à votre profil.
            </p>
            <Link to="/espace/packs" className={`${btnPrimary} mt-5 w-full`}>
              Voir les packs
            </Link>
          </Panel>
        )}

        {state?.status === 'pending' && state.latest && (
          <Panel title="Documents en cours de vérification" subtitle={`${state.latest.document_label} envoyé le ${formatDateMedium(state.latest.submitted_at)}`}>
            <p className="flex items-start gap-3 text-sm text-[var(--color-text)]">
              <Clock3 size={18} className="mt-0.5 shrink-0 text-[var(--color-primary)]" aria-hidden />
              La CECT examine vos documents. Vous recevrez un e-mail dès qu’une décision sera prise.
            </p>
          </Panel>
        )}

        {state?.status === 'rejected' && state.latest?.rejection_reason && (
          <p role="alert" className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--dash-card)] p-5 text-sm text-[var(--color-text)]">
            <XCircle size={18} className="mt-0.5 shrink-0 text-[var(--color-danger)]" aria-hidden />
            <span>
              Vos documents précédents n’ont pas été acceptés. Motif : <strong>{state.latest.rejection_reason}</strong>
            </span>
          </p>
        )}

        {state && (state.status === 'not_submitted' || state.status === 'rejected') && (
          <SubmissionForm
            documentTypes={state.document_types}
            onSubmitted={() => void queryClient.invalidateQueries({ queryKey: QUERY_KEY })}
          />
        )}
      </div>
    </>
  )
}

function SubmissionForm({ documentTypes, onSubmitted }: { documentTypes: DocumentType[]; onSubmitted: () => void }) {
  const [documentType, setDocumentType] = useState(documentTypes[0]?.value ?? 'cni')
  const [documentNumber, setDocumentNumber] = useState('')
  const [front, setFront] = useState<File | null>(null)
  const [back, setBack] = useState<File | null>(null)
  const [selfie, setSelfie] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const needsBack = documentTypes.find((type) => type.value === documentType)?.requires_back_side ?? true
  const ready = front !== null && selfie !== null && (!needsBack || back !== null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || !front || !selfie) return
    setBusy(true)
    setError(null)
    setErrors({})
    const form = new FormData()
    form.append('document_type', documentType)
    if (documentNumber.trim()) form.append('document_number', documentNumber.trim())
    form.append('front', front)
    if (needsBack && back) form.append('back', back)
    form.append('selfie', selfie, 'selfie.jpg')
    try {
      await post('/me/identity-verification', form)
      onSubmitted()
    } catch (caught) {
      setErrors(fieldErrors(caught))
      setError(authErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-6">
      <Panel title="1. Pièce d’identité" subtitle="Photo nette, les quatre coins visibles. Formats : JPG, PNG, WEBP ou PDF, 5 Mo maximum.">
        <div className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">Type de pièce</legend>
            <div className="grid grid-cols-2 gap-2">
              {documentTypes.map((type) => (
                <label
                  key={type.value}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${documentType === type.value ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5 font-semibold' : 'border-[var(--color-border)]'}`}
                >
                  <input type="radio" name="document_type" value={type.value} checked={documentType === type.value} onChange={() => setDocumentType(type.value)} className="accent-[var(--color-primary)]" />
                  {type.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-[var(--color-text)]">Numéro de la pièce (facultatif)</span>
            <input
              value={documentNumber}
              onChange={(event) => setDocumentNumber(event.target.value)}
              maxLength={60}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-transparent px-3"
            />
          </label>

          <FileField label={needsBack ? 'Recto' : 'Page avec la photo'} error={errors.front} onChange={setFront} />
          {needsBack && <FileField label="Verso" error={errors.back} onChange={setBack} />}
        </div>
      </Panel>

      <Panel title="2. Photo de vous" subtitle="Prise directement avec la caméra de votre appareil.">
        <SelfieCapture value={selfie} onChange={setSelfie} />
        {errors.selfie && <p className="mt-2 text-sm text-[var(--color-danger)]">{errors.selfie}</p>}
      </Panel>

      {error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {error}
        </p>
      )}

      <button type="submit" disabled={!ready || busy} className={`${btnPrimary} w-full`}>
        {busy ? 'Envoi…' : 'Envoyer pour vérification'}
      </button>
    </form>
  )
}

function FileField({ label, error, onChange }: { label: string; error?: string; onChange: (file: File | null) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold text-[var(--color-text)]">{label}</span>
      <input
        type="file"
        accept={DOCUMENT_ACCEPT}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        className="block w-full text-sm file:mr-3 file:min-h-[40px] file:rounded-xl file:border-0 file:bg-[var(--chart-track)] file:px-4 file:font-semibold"
      />
      {error && <span className="mt-1 block text-[var(--color-danger)]">{error}</span>}
    </label>
  )
}
