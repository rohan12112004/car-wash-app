/**
 * @file FranchisePortalPage.jsx
 * @description Franchise owner portal: /franchise/dashboard and /franchise/bookings.
 * The server scopes all data to the logged-in owner.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageWrapper from '../components/layout/PageWrapper';
import Button from '../components/common/Button';
import Loader from '../components/common/Loader';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';

const STATUSES = ['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'];
const SELECT = 'bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm';

const Portal = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const showAll = useLocation().pathname.endsWith('/bookings');
  const [overview, setOverview] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({ pincode: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [o, b] = await Promise.all([
        api.get('/franchise/dashboard', { params: { pincode: filters.pincode } }),
        api.get('/franchise/bookings', { params: filters }),
      ]);
      setOverview(o.data.data);
      setBookings(b.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const changeStatus = async (id, status) => {
    try {
      await api.patch(`/franchise/bookings/${id}/status`, { status });
      toast.success('Booking status updated');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update status');
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/franchise/login');
  };

  const stats = overview && [
    ['Total', overview.stats.total],
    ['Pending', overview.stats.pending],
    ['Confirmed', overview.stats.confirmed],
    ['Completed', overview.stats.completed],
    ['Cancelled', overview.stats.cancelled],
    ['Revenue collected', `₹${overview.stats.revenue.toLocaleString('en-IN')}`],
  ];

  return (
    <div className="bg-bg-light min-h-screen pt-28 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-bg-dark text-white p-6 sm:p-8 rounded-3xl flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
              {overview?.franchise.businessName || 'Franchise Dashboard'}
            </h1>
            {overview && (
              <p className="text-gray-300 text-sm mt-1">
                {overview.franchise.franchiseCode} • {overview.franchise.status}
              </p>
            )}
          </div>
          <div className="flex gap-3 items-center">
            <Button size="sm" onClick={load} isLoading={loading}>Refresh</Button>
            <Button size="sm" variant="secondary" onClick={signOut}>Log Out</Button>
          </div>
        </div>

        <nav className="flex gap-2">
          {[['/franchise/dashboard', 'Overview', !showAll], ['/franchise/bookings', 'Bookings', showAll]].map(([to, label, active]) => (
            <Link key={to} to={to} className={`px-5 py-2.5 rounded-xl text-sm font-medium ${active ? 'bg-primary text-white' : 'bg-white text-gray-600'}`}>
              {label}
            </Link>
          ))}
        </nav>

        {error && <p role="alert" className="bg-rose-50 text-rose-700 p-4 rounded-2xl text-sm">{error}</p>}
        {!overview && loading && <Loader size="lg" />}

        {overview && (
          <>
            {!showAll && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {stats.map(([label, value]) => (
                    <div key={label} className="bg-white p-4 rounded-2xl border border-gray-100">
                      <p className="text-gray-500 text-xs font-semibold uppercase">{label}</p>
                      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="bg-white p-6 rounded-2xl border border-gray-100">
                  <h2 className="font-bold text-gray-900 mb-3">My Pincodes</h2>
                  {overview.pincodes.length === 0 && <p className="text-sm text-gray-500">No pincodes assigned yet.</p>}
                  <div className="flex flex-wrap gap-2">
                    {overview.pincodes.map((p) => (
                      <span key={p.pincode} className="px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium">
                        {p.pincode}{p.city && ` – ${p.city}`}{p.status !== 'active' && ` (${p.status})`}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap gap-3">
              <select aria-label="Filter by pincode" className={SELECT} value={filters.pincode} onChange={(e) => setFilters({ ...filters, pincode: e.target.value })}>
                <option value="">All pincodes</option>
                {overview.filterPincodes.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select aria-label="Filter by status" className={SELECT} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                <option value="">All statuses</option>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    {['Order / Customer', 'Service', 'Address', 'Schedule', 'Amount', 'Status'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(showAll ? bookings : bookings.slice(0, 5)).map((b) => (
                    <tr key={b._id}>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-primary">{b.orderId}</p>
                        <p className="font-semibold text-gray-900">{b.contactName}</p>
                        {b.contactPhone && <a className="text-xs text-primary" href={`tel:${b.contactPhone}`}>{b.contactPhone}</a>}
                      </td>
                      <td className="px-4 py-3">{b.service}</td>
                      <td className="px-4 py-3 text-xs max-w-xs">{b.address}, {b.city} – <strong>{b.pincode || 'N/A'}</strong></td>
                      <td className="px-4 py-3 text-xs">{b.date}<br />{b.timeSlot}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900">₹{b.amount}</p>
                        <p className="text-xs uppercase">{b.paymentStatus}</p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Status of ${b.orderId}`}
                          className={SELECT}
                          value={b.status}
                          disabled={overview.franchise.status !== 'active'}
                          onChange={(e) => changeStatus(b._id, e.target.value)}
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No bookings found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const FranchisePortalPage = () => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader size="lg" /></div>;
  if (user?.role !== 'franchise_owner') return <Navigate to="/franchise/login" replace />;
  return (
    <PageWrapper title="Franchise Dashboard | Premia Carwash" description="Franchise bookings and territories.">
      <Portal />
    </PageWrapper>
  );
};

export default FranchisePortalPage;
