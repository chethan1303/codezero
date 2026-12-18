import { useEffect, useState } from 'react'

import { AdminLayout } from '@/features/admin/components/AdminLayout'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAdminResidenceMembers } from '@/features/admin/services/adminService'

function MemberList({ title, members, emptyMessage }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className="text-sm text-muted-foreground">{members.length}</span>
      </div>
      {members.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {members.map((member) => (
            <li key={member.id} className="rounded-xl border bg-card p-4">
              <p className="font-medium">{member.name}</p>
              <p className="mt-1 break-all text-sm text-muted-foreground">{member.email}</p>
              {member.roomNo && (
                <p className="mt-2 text-sm text-muted-foreground">Room {member.roomNo}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      )}
    </section>
  )
}

export function AdminResidencePage() {
  const { user } = useAuth()
  const residenceCode = user?.residenceCode ?? ''
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const loadedCode = result?.residenceCode || (error ? residenceCode : '')
  const loading = loadedCode !== residenceCode

  useEffect(() => {
    let active = true
    getAdminResidenceMembers(residenceCode)
      .then((response) => {
        if (active) {
          setResult(response)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) {
          setResult(null)
          setError(requestError.message)
        }
      })

    return () => {
      active = false
    }
  }, [residenceCode])

  return (
    <AdminLayout title="Residence members">
      <div className="flex flex-1 flex-col gap-6 p-4 py-6 lg:px-6">
        <header>
          <h2 className="text-2xl font-semibold tracking-tight">Residence members</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Accounts associated with residence code <span className="font-medium text-foreground">{residenceCode || '—'}</span>.
          </p>
        </header>

        {error ? (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading residence members...
          </p>
        ) : result ? (
          <div className="grid gap-8">
            <MemberList
              title="Residents"
              members={result.residents ?? []}
              emptyMessage="No residents are registered with this residence code."
            />
            <MemberList
              title="Admins"
              members={result.admins ?? []}
              emptyMessage="No admins are assigned to this residence code."
            />
          </div>
        ) : null}
      </div>
    </AdminLayout>
  )
}
