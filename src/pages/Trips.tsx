import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthProvider'

type Customer = { id: number; name: string }
type Trip = { id:number; date:string; start_time:string; pax:number; price:number|null; status:string }

export default function TripsPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [trips, setTrips] = useState<Trip[]>([])
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [pax, setPax] = useState(1)
  const [customer, setCustomer] = useState('')
  const { logout } = useAuth()

  useEffect(()=>{ load() },[])
  async function load() {
    try {
      const [cs, ts] = await Promise.all([
        api<Customer[]>('/api/customers/'),
        api<Trip[]>('/api/trips/')
      ])
      setCustomers(cs); setTrips(ts)
    } catch(e:any){ if(e.message.includes('401')) logout() }
  }

  async function createTrip() {
    await api<Trip>('/api/trips/', {
      method:'POST',
      body: JSON.stringify({ date, start_time:time, pax, customer: customer?Number(customer):null })
    })
    load()
  }

  return (
    <div>
      <h1>Turer</h1>
      <div>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} />
        <input type="time" value={time} onChange={e=>setTime(e.target.value)} />
        <select value={customer} onChange={e=>setCustomer(e.target.value)}>
          <option value="">--</option>
          {customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="number" value={pax} onChange={e=>setPax(Number(e.target.value))} />
        <button onClick={createTrip}>Opprett tur</button>
      </div>
      <ul>
        {trips.map(t=>(<li key={t.id}>{t.date} {t.start_time} – {t.pax} pax – {t.price ?? '—'} kr – {t.status}</li>))}
      </ul>
    </div>
  )
}
