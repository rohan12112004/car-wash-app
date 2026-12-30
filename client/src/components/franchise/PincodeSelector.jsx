/**
 * @file PincodeSelector.jsx
 * @description Territory availability checker; collects the available pincodes an applicant wants.
 */
import React, { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import Button from '../common/Button';
import api from '../../services/api';

const MESSAGES = {
  available: 'Available! This territory has been added to your application.',
  reserved: 'This territory is temporarily unavailable.',
  active: 'This territory is already owned by a franchise partner.',
  suspended: 'This territory is not currently available.',
  inactive: 'This territory is not currently available.',
  unknown: 'This territory is not configured yet. Mention it in your message and our team will check.',
};

const PincodeSelector = ({ value, onChange }) => {
  const [pincode, setPincode] = useState('');
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    if (!/^[1-9]\d{5}$/.test(pincode)) return setResult({ ok: false, text: 'Enter a valid 6-digit pincode.' });
    setChecking(true);
    try {
      const { data } = await api.get(`/pincodes/${pincode}`);
      const { canApply, status } = data.data;
      setResult({ ok: canApply, text: MESSAGES[status] });
      if (canApply && !value.includes(pincode)) onChange([...value, pincode]);
      if (canApply) setPincode('');
    } catch (err) {
      setResult({ ok: false, text: err.response?.data?.message || 'Could not check availability. Please try again.' });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div>
      <label className="text-xs font-semibold text-gray-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <MapPin size={14} className="text-accent" /> Check Territory Pincodes
      </label>
      <div className="flex gap-3">
        <input
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } }}
          inputMode="numeric"
          placeholder="e.g. 400053"
          className="flex-1 min-w-0 px-4 py-3.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-gray-400 focus:outline-none focus:border-accent"
        />
        <Button onClick={check} isLoading={checking}>Check</Button>
      </div>
      {result && <p role="status" className={`mt-2 text-xs ${result.ok ? 'text-accent' : 'text-red-400'}`}>{result.text}</p>}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {value.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange(value.filter((v) => v !== p))}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 border border-accent/40 text-xs text-white cursor-pointer"
              title="Remove"
            >
              {p} <X size={12} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default PincodeSelector;
