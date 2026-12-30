/**
 * @file FranchiseManagement.jsx
 * @description Master Admin panel: inquiry conversion, franchises, owner accounts and pincode territories.
 */
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Button from '../common/Button';
import api from '../../services/api';

const FIELD = 'bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary';
const CARD = 'bg-white rounded-2xl shadow-sm border border-gray-100 p-6';
const parsePincodes = (text) => text.split(/[\s,]+/).filter(Boolean);

const PincodeRow = ({ territory: t, franchises, run }) => {
  const patch = (body, question) => {
    if (question && !window.confirm(question)) return;
    run(() => api.patch(`/admin/pincodes/${t.pincode}`, body), `Pincode ${t.pincode} updated`);
  };
  const suspended = ['suspended', 'inactive'].includes(t.status);

  return (
    <div className="flex flex-wrap items-center gap-2 py-2 border-t border-gray-100 text-sm">
      <span className="font-mono font-bold text-gray-900">{t.pincode}</span>
      <span className="text-xs text-gray-500 mr-auto">{t.city} • {t.status}</span>
      <select
        aria-label={`Owner of ${t.pincode}`}
        className={FIELD}
        value={t.franchiseId || ''}
        onChange={(e) => {
          const next = e.target.value || null;
          patch({ franchiseId: next }, next
            ? `Assign ${t.pincode} to this franchise? New bookings will go to them; old bookings stay where they are.`
            : `Release ${t.pincode} from its franchise?`);
        }}
      >
        <option value="">No franchise</option>
        {franchises.filter((f) => f.status === 'active' || f._id === t.franchiseId).map((f) => (
          <option key={f._id} value={f._id}>{f.businessName}</option>
        ))}
      </select>
      <button type="button" className="text-xs font-semibold text-primary cursor-pointer" onClick={() => patch({ status: suspended ? (t.franchiseId ? 'active' : 'available') : 'suspended' })}>
        {suspended ? 'Reactivate' : 'Suspend'}
      </button>
      {!t.franchiseId && !suspended && (
        <button type="button" className="text-xs font-semibold text-primary cursor-pointer" onClick={() => patch({ status: t.status === 'reserved' ? 'available' : 'reserved' })}>
          {t.status === 'reserved' ? 'Unreserve' : 'Reserve'}
        </button>
      )}
      <label className="text-xs flex items-center gap-1">
        <input type="checkbox" checked={t.bookingEnabled} onChange={(e) => patch({ bookingEnabled: e.target.checked })} /> Bookings
      </label>
    </div>
  );
};

const FranchiseCard = ({ franchise: f, franchises, pincodes, run }) => {
  const owner = f.ownerUserId || {};
  const [edit, setEdit] = useState(null);
  const update = (body, message) => run(() => api.patch(`/admin/franchises/${f._id}`, body), message);

  const saveOwner = async (e) => {
    e.preventDefault();
    const { businessName, password, ...rest } = edit;
    if (await update({ businessName, owner: { ...rest, ...(password && { password }) } }, 'Owner account updated')) setEdit(null);
  };

  return (
    <div className={CARD}>
      <div className="flex flex-wrap justify-between gap-3 mb-3">
        <div>
          <h4 className="font-bold text-gray-900">{f.businessName} <span className="text-xs text-gray-400">{f.franchiseCode}</span></h4>
          <p className="text-xs text-gray-500">{owner.name} • {owner.email} • {owner.phone}{owner.isActive === false && ' • login disabled'}</p>
          <p className="text-xs font-semibold text-primary mt-1">{f.bookingCount} bookings • ₹{f.revenue.toLocaleString('en-IN')} collected</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label={`Status of ${f.businessName}`}
            className={FIELD}
            value={f.status}
            onChange={(e) => {
              const status = e.target.value;
              if (status === 'terminated' && !window.confirm('Terminate this franchise and release all its pincodes?')) return;
              update({ status }, `Franchise ${status}`);
            }}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="terminated">Terminated</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => setEdit(edit ? null : { businessName: f.businessName, name: owner.name, phone: owner.phone || '', isActive: owner.isActive !== false, password: '' })}>
            Manage owner
          </Button>
        </div>
      </div>

      {edit && (
        <form onSubmit={saveOwner} className="grid sm:grid-cols-2 gap-3 mb-3">
          {[['businessName', 'Business name'], ['name', 'Owner name'], ['phone', 'Owner phone'], ['password', 'New password (optional)']].map(([key, label]) => (
            <input key={key} aria-label={label} placeholder={label} type={key === 'password' ? 'password' : 'text'} minLength={key === 'password' ? 8 : undefined} autoComplete="off" className={FIELD} value={edit[key]} onChange={(e) => setEdit({ ...edit, [key]: e.target.value })} />
          ))}
          <label className="text-sm flex items-center gap-2">
            <input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} /> Login enabled
          </label>
          <Button size="sm" type="submit">Save</Button>
        </form>
      )}

      {pincodes.length === 0 && <p className="text-xs text-gray-400">No pincodes.</p>}
      {pincodes.map((t) => <PincodeRow key={t.pincode} territory={t} franchises={franchises} run={run} />)}
    </div>
  );
};

const ConvertForm = ({ inquiry, run, onClose }) => {
  const [form, setForm] = useState({ businessName: `${inquiry.name} Franchise`, pincodes: (inquiry.requestedPincodes || []).join(', '), password: '' });
  const [busy, setBusy] = useState(false);
  const field = (key, props) => (
    <input className={FIELD} required aria-label={props.placeholder} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
  );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await run(
      () => api.post(`/admin/inquiries/${inquiry._id}/convert`, { ...form, pincodes: parsePincodes(form.pincodes) }),
      `Franchise created. Share the password with ${inquiry.email} securely.`
    );
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <form onSubmit={submit} className={`${CARD} grid sm:grid-cols-2 gap-3 border-primary`}>
      <h4 className="font-bold text-gray-900 sm:col-span-2">Approve & convert: {inquiry.name} ({inquiry.email})</h4>
      {field('businessName', { placeholder: 'Business name' })}
      {field('pincodes', { placeholder: 'Pincodes, comma separated' })}
      {field('password', { placeholder: 'Owner password (min 8 characters)', type: 'password', minLength: 8, autoComplete: 'new-password' })}
      <p className="text-xs text-gray-500">If this email already has a customer account, it is upgraded and its password replaced.</p>
      <div className="flex gap-3 sm:col-span-2">
        <Button size="sm" type="submit" isLoading={busy}>Create franchise</Button>
        <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
};

const FranchiseManagement = ({ franchises, pincodes, converting, onCloseConvert, onChanged }) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [add, setAdd] = useState({ pincodes: '', city: '', state: '', franchiseId: '' });

  useEffect(() => {
    if (converting) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [converting]);

  const run = async (request, message) => {
    try {
      const res = await request();
      const skipped = res.data?.data?.skipped;
      toast.success(skipped?.length ? `Saved. Skipped (already configured or owned): ${skipped.join(', ')}` : message);
      await onChanged();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Request failed');
      return false;
    }
  };

  const addPincodes = async (e) => {
    e.preventDefault();
    const { franchiseId, ...rest } = add;
    const ok = await run(
      () => api.post('/admin/pincodes', {
        ...rest,
        city: rest.city || undefined,
        state: rest.state || undefined,
        pincodes: parsePincodes(rest.pincodes),
        ...(franchiseId && { franchiseId }),
      }),
      'Pincodes saved'
    );
    if (ok) setAdd({ pincodes: '', city: '', state: '', franchiseId: '' });
  };

  const shown = franchises.filter((f) => statusFilter === 'all' || f.status === statusFilter);

  return (
    <div className="space-y-4 mb-6">
      {converting && <ConvertForm key={converting._id} inquiry={converting} run={run} onClose={onCloseConvert} />}

      <div className="flex justify-between items-center gap-3">
        <h3 className="text-lg font-bold text-gray-900">Franchises ({franchises.length})</h3>
        <select aria-label="Filter franchises" className={FIELD} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="terminated">Terminated</option>
        </select>
      </div>
      {shown.length === 0 && <p className="text-sm text-gray-500">No franchises yet. Convert an inquiry below to create one.</p>}
      {shown.map((f) => (
        <FranchiseCard key={f._id} franchise={f} franchises={franchises} run={run} pincodes={pincodes.filter((p) => p.franchiseId === f._id)} />
      ))}

      <div className={CARD}>
        <h4 className="font-bold text-gray-900 mb-3">Territories without a franchise</h4>
        <form onSubmit={addPincodes} className="flex flex-wrap gap-3 mb-3">
          <input required aria-label="Pincodes" placeholder="Pincodes, comma separated" className={`${FIELD} flex-1 min-w-48`} value={add.pincodes} onChange={(e) => setAdd({ ...add, pincodes: e.target.value })} />
          <input aria-label="City" placeholder="City" className={FIELD} value={add.city} onChange={(e) => setAdd({ ...add, city: e.target.value })} />
          <input aria-label="State" placeholder="State" className={FIELD} value={add.state} onChange={(e) => setAdd({ ...add, state: e.target.value })} />
          <select aria-label="Assign to franchise" className={FIELD} value={add.franchiseId} onChange={(e) => setAdd({ ...add, franchiseId: e.target.value })}>
            <option value="">Central (unassigned)</option>
            {franchises.filter((f) => f.status === 'active').map((f) => <option key={f._id} value={f._id}>{f.businessName}</option>)}
          </select>
          <Button size="sm" type="submit">Add / assign</Button>
        </form>
        {pincodes.filter((p) => !p.franchiseId).map((t) => <PincodeRow key={t.pincode} territory={t} franchises={franchises} run={run} />)}
      </div>
    </div>
  );
};

export default FranchiseManagement;
