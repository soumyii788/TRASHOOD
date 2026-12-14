import { useEffect, useState } from 'react'
import { getBalance, getTransactions, requestWithdraw } from '../api/services'
import DenotationPicture from '../components/DenotationPicture'
import './Page.css'

export default function Wallet() {
  const [balance, setBalance] = useState(null)
  const [pending, setPending] = useState(0)
  const [transactions, setTransactions] = useState([])
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawing, setWithdrawing] = useState(false)
  const [withdrawMsg, setWithdrawMsg] = useState('')
  const [withdrawErr, setWithdrawErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadWallet = () =>
    Promise.all([getBalance(), getTransactions()])
      .then(([balRes, txRes]) => {
        setBalance(balRes.data.balance)
        setPending(balRes.data.pending || 0)
        setTransactions(txRes.data.results || txRes.data)
      })
      .catch(() => setError('Failed to load wallet data. Please try again.'))
      .finally(() => setLoading(false))

  useEffect(() => {
    loadWallet()
  }, [])

  const handleWithdraw = async (e) => {
    e.preventDefault()
    setWithdrawErr('')
    setWithdrawMsg('')
    const amt = parseFloat(withdrawAmount)
    if (!amt || amt <= 0) {
      setWithdrawErr('Enter a valid withdrawal amount.')
      return
    }
    setWithdrawing(true)
    try {
      await requestWithdraw(amt.toFixed(2))
      setWithdrawAmount('')
      setWithdrawMsg('Withdrawal request submitted.')
      await loadWallet()
    } catch (err) {
      const d = err?.response?.data
      setWithdrawErr(d?.amount?.[0] || d?.detail || 'Withdrawal request failed.')
    } finally {
      setWithdrawing(false)
    }
  }

  return (
    <div className="page">
      <div className="page-header-row">
        <DenotationPicture name="wallet" className="page-header-pic" />
        <div>
          <h2 className="page-heading">Wallet</h2>
          <p className="page-subtitle">Your earnings and payout ledger from scrap pickups.</p>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="state-box">
          <div className="spinner" />
          <span>Loading wallet…</span>
        </div>
      )}

      {/* Error */}
      {!loading && error && <div className="error-banner">{error}</div>}

      {!loading && !error && (
        <>
          <div className="balance-card">
            <DenotationPicture name="wallet" className="balance-pic" />
            <span>Available Balance</span>
            <h1>₹{parseFloat(balance || 0).toFixed(2)}</h1>
            <p style={{ opacity: 0.85, fontSize: '0.82rem', marginTop: '0.5rem' }}>
              Pending withdrawals: ₹{parseFloat(pending || 0).toFixed(2)}
            </p>
          </div>

          <form onSubmit={handleWithdraw} className="pickup-card" style={{ marginTop: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <label htmlFor="withdraw-amount" className="text-brand" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Request Payout (INR)
            </label>
            <input
              id="withdraw-amount"
              type="number"
              step="0.01"
              min="1"
              placeholder="Amount"
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              className="themed-input"
              style={{ padding: '0.5rem 0.75rem', width: 140 }}
            />
            <button type="submit" className="schedule-cta-btn" disabled={withdrawing}>
              {withdrawing ? 'Submitting…' : 'Withdraw'}
            </button>
            {withdrawErr && <span className="text-error" style={{ fontSize: '0.85rem' }}>{withdrawErr}</span>}
            {withdrawMsg && <span className="text-brand" style={{ fontSize: '0.85rem', fontWeight: 600 }}>{withdrawMsg}</span>}
          </form>

          <h3 style={{ marginTop: '2rem', marginBottom: '1rem', fontSize: '1.1rem' }}>
            Transaction History
          </h3>

          {transactions.length === 0 ? (
            <div className="state-box" style={{ padding: '3rem 1rem' }}>
              <DenotationPicture name="pricelist" className="state-pic" />
              <span>No transactions yet.</span>
              <p className="text-muted" style={{ fontSize: '0.85rem', margin: 0 }}>
                Complete a scrap pickup to earn wallet credits.
              </p>
            </div>
          ) : (
            <table className="txn-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td>{new Date(t.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</td>
                    <td><span className={`badge ${t.txn_type.toLowerCase()}`}>{t.txn_type}</span></td>
                    <td><strong>₹{parseFloat(t.amount).toFixed(2)}</strong></td>
                    <td><span className={`badge ${t.status.toLowerCase()}`}>{t.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  )
}
