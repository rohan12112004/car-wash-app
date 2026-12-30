/**
 * @file FranchiseLoginPage.jsx
 * @description Franchise owner login. Uses the same email/password authentication as customers.
 */
import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageWrapper from '../components/layout/PageWrapper';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';

const FranchiseLoginPage = () => {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user?.role === 'franchise_owner') return <Navigate to="/franchise/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await login({ email: form.email.trim(), password: form.password });
      if (data.role !== 'franchise_owner') {
        await logout();
        setError('This account is not a franchise partner account.');
        return;
      }
      toast.success('Welcome back!');
      navigate('/franchise/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageWrapper title="Franchise Partner Login | Premia Carwash" description="Sign in to your franchise dashboard.">
      <div className="bg-bg-light min-h-screen flex items-center justify-center pt-28 pb-20 px-4">
        <form onSubmit={submit} className="w-full max-w-md flex flex-col gap-5 p-8 bg-white rounded-3xl shadow-xl border border-gray-100">
          <div className="text-center">
            <h1 className="text-3xl font-heading font-bold text-primary-dark">Franchise Partner Login</h1>
            <p className="text-gray-500 text-sm mt-2">Manage bookings across your territories</p>
          </div>
          {error && <p role="alert" className="text-sm text-rose-600 text-center">{error}</p>}
          <Input label="Email Address" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Button type="submit" isLoading={busy} className="w-full">Log In</Button>
        </form>
      </div>
    </PageWrapper>
  );
};

export default FranchiseLoginPage;
