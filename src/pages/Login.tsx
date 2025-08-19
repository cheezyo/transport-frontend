import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const nav = useNavigate()
  const { login } = useAuth()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const ok = await login(username, password)
    if (!ok) setError('Feil brukernavn eller passord')
    else nav('/')
  }

  return (
    <div>
      <h1>Logg inn</h1>
      <form onSubmit={submit}>
        <input placeholder="Brukernavn" value={username} onChange={e=>setUsername(e.target.value)} />
        <input placeholder="Passord" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
        {error && <div>{error}</div>}
        <button>Logg inn</button>
      </form>
    </div>
  )
}
