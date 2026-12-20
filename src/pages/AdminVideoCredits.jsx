import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../lib/adminApi';
import './AdminDeversh.css';

export default function AdminVideoCredits() {
  const [lookupEmail, setLookupEmail] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [planOption, setPlanOption] = useState('pack');
  const [customValue, setCustomValue] = useState('5');
  const [applying, setApplying] = useState(false);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [settings, setSettings] = useState({ video_price: '', pack_calls: '', whatsapp: '' });
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState({ text: '', type: 'info' });

  const showNotice = (text, type = 'info') => setNotice({ text, type });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminApi('list_call_credits', { search: debouncedSearch, page, pageSize: 20 });
      setRows(res.rows || []);
      setTotal(res.total || 0);
    } catch (err) {
      setLoadError(err.message);
      showNotice(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await adminApi('get_settings');
      setSettings({
        video_price: res.video_price ?? '',
        pack_calls: res.pack_calls ?? '',
        whatsapp: res.whatsapp ?? '',
      });
    } catch (err) {
      showNotice(err.message, 'error');
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadList(), 0);
    return () => window.clearTimeout(t);
  }, [loadList]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadSettings(), 0);
    return () => window.clearTimeout(t);
  }, [loadSettings]);

  const handleLookup = async (e) => {
    e.preventDefault();
    const emailQuery = lookupEmail.trim().toLowerCase();
    if (!emailQuery) return;
    try {
      const res = await adminApi('list_call_credits', { search: emailQuery, page: 1, pageSize: 20 });
      const list = res.rows || [];
      const exact = list.find((r) => (r.email || '').trim().toLowerCase() === emailQuery);
      const found = exact || list[0] || null;
      if (!found) {
        setSelectedUser(null);
        showNotice('No registration found for this email', 'error');
      } else {
        setSelectedUser(found);
        showNotice('', 'info');
      }
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleApplyCredits = async () => {
    if (!selectedUser) return;
    let mode = 'add';
    let value = 0;
    let plan;

    if (planOption === 'pack') {
      mode = 'add';
      value = Number(settings.pack_calls) || 0;
      plan = 'PAID';
    } else if (planOption === 'plus5') {
      mode = 'add';
      value = 5;
    } else if (planOption === 'plus10') {
      mode = 'add';
      value = 10;
    } else if (planOption === 'custom') {
      mode = 'add';
      value = Number(customValue);
    } else if (planOption === 'set_limit') {
      mode = 'set_limit';
      value = Number(customValue);
    } else if (planOption === 'reset_used') {
      mode = 'reset_used';
      value = 0;
    }

    if (mode !== 'reset_used' && (!Number.isFinite(value) || value < 0)) {
      showNotice('Enter a valid non-negative number.', 'error');
      return;
    }

    if (!window.confirm(`Apply "${planOption}" to ${selectedUser.full_name} (${selectedUser.email})?`)) {
      return;
    }

    const targetProfileId = selectedUser.profile_id || selectedUser.id;
    setApplying(true);
    try {
      const res = await adminApi('set_call_credits', {
        profile_id: targetProfileId,
        mode,
        value,
        ...(plan ? { plan } : {}),
      });
      if (res?.credits) {
        setSelectedUser((cur) => (cur ? { ...cur, ...res.credits } : cur));
      }
      showNotice(`Credits updated for ${selectedUser.full_name}.`, 'success');
      await loadList();
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminApi('save_settings', {
        video_price: Number(settings.video_price),
        pack_calls: Number(settings.pack_calls),
        whatsapp: String(settings.whatsapp).trim(),
      });
      showNotice('Pricing settings saved.', 'success');
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <section className="admin-table-card mat-admin-card">
      <div className="mat-admin-top">
        <div>
          <h2 className="admin-form-title">Video Credits</h2>
          <p>Manage doctor video call limits, packs, and paywall pricing.</p>
        </div>
      </div>

      {notice.text && (
        <div
          className="mat-admin-notice"
          role="alert"
          style={notice.type === 'success' ? { background: '#ecfdf5', borderColor: '#a7f3d0', color: '#065f46' } : undefined}
        >
          {notice.text}
        </div>
      )}

      {/* A & B: User Video Credit Manager */}
      <div className="mat-admin-editor" style={{ marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>User Video Credit Manager</h3>
        <form onSubmit={handleLookup} className="mat-admin-controls" style={{ marginBottom: 14 }}>
          <input
            className="admin-text-input"
            placeholder="Lookup user by email"
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
          />
          <button type="submit" className="admin-submit-btn">Lookup User</button>
        </form>

        {selectedUser && (
          <div style={{ display: 'grid', gap: 12, padding: 14, background: '#f8fafc', borderRadius: 10, border: '1px solid #e2e8f0' }}>
            <div>
              <strong>{selectedUser.full_name}</strong> · <span>{selectedUser.email}</span>
              {selectedUser.logged_in === false && (
                <span className="mat-admin-badge pending" style={{ marginLeft: 8 }}>Not logged in yet</span>
              )}
              <div style={{ marginTop: 4, fontSize: 13, color: '#334155' }}>
                Current balance: <strong>{selectedUser.remaining ?? 0} calls ({selectedUser.plan || 'FREE'})</strong> · Used: {selectedUser.calls_used ?? 0} / {selectedUser.call_limit ?? 0}
              </div>
              {selectedUser.logged_in === false && (
                <div style={{ marginTop: 6, fontSize: 12, color: '#9a3412' }}>
                  Credits will apply automatically when this doctor logs in with the same email
                </div>
              )}
            </div>

            <div className="mat-admin-controls" style={{ marginBottom: 0 }}>
              <select
                className="admin-text-input"
                value={planOption}
                onChange={(e) => setPlanOption(e.target.value)}
                aria-label="Select plan to add calls"
              >
                <option value="pack">Video Pack Rs {settings.video_price} (+{settings.pack_calls} calls)</option>
                <option value="plus5">+5 calls</option>
                <option value="plus10">+10 calls</option>
                <option value="custom">Custom amount</option>
                <option value="set_limit">Set exact limit</option>
                <option value="reset_used">Reset used calls to 0</option>
              </select>

              {(planOption === 'custom' || planOption === 'set_limit') && (
                <input
                  type="number"
                  min="0"
                  className="admin-text-input"
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  placeholder="Enter number"
                />
              )}

              <button
                type="button"
                className="admin-submit-btn"
                onClick={handleApplyCredits}
                disabled={applying}
              >
                {applying ? 'Applying…' : 'Apply Plan / Add Credits'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* C: Active User Video Limits */}
      <div className="mat-admin-controls">
        <input
          className="admin-text-input"
          placeholder="Search name, email or mobile"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <button type="button" className="admin-submit-btn" onClick={loadList}>Refresh List</button>
      </div>

      <div className="mat-admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Calls Remaining</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7">Loading video credits…</td></tr>
            ) : loadError ? (
              <tr>
                <td colSpan="7">
                  {loadError}{' '}
                  <button type="button" className="admin-submit-btn" onClick={loadList}>Try again</button>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan="7">No profiles found.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.profile_id || row.id}>
                <td><strong>{row.full_name}</strong></td>
                <td>{row.email}</td>
                <td>
                  <span className={`mat-admin-badge ${(row.remaining ?? 0) > 0 ? 'active' : 'disabled'}`}>
                    {row.remaining ?? 0} left ({row.calls_used ?? 0}/{row.call_limit ?? 0})
                  </span>
                </td>
                <td>{row.plan || 'FREE'}</td>
                <td>
                  {row.logged_in === false ? (
                    <span className="mat-admin-badge pending">Not logged in yet</span>
                  ) : (
                    <span className="mat-admin-badge active">Logged in</span>
                  )}
                </td>
                <td>{row.updated_at ? new Date(row.updated_at).toLocaleString() : '—'}</td>
                <td>
                  <button
                    type="button"
                    className="admin-submit-btn"
                    onClick={() => {
                      setSelectedUser(row);
                      setLookupEmail(row.email || '');
                      showNotice('', 'info');
                    }}
                  >
                    Select
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mat-admin-pagination">
        <span>{total} profiles · Page {page}</span>
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <button disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>

      {/* D: Pricing settings */}
      <div className="mat-admin-editor" style={{ marginTop: 24 }}>
        <h3 style={{ marginTop: 0 }}>Pricing settings</h3>
        <form onSubmit={handleSaveSettings} className="mat-admin-controls" style={{ marginBottom: 0 }}>
          <input
            type="number"
            min="0"
            className="admin-text-input"
            placeholder="Video Price (Rs)"
            value={settings.video_price}
            onChange={(e) => setSettings((s) => ({ ...s, video_price: e.target.value }))}
            required
          />
          <input
            type="number"
            min="1"
            className="admin-text-input"
            placeholder="Pack Calls"
            value={settings.pack_calls}
            onChange={(e) => setSettings((s) => ({ ...s, pack_calls: e.target.value }))}
            required
          />
          <input
            type="text"
            className="admin-text-input"
            placeholder="WhatsApp Number"
            value={settings.whatsapp}
            onChange={(e) => setSettings((s) => ({ ...s, whatsapp: e.target.value }))}
            required
          />
          <button type="submit" className="admin-submit-btn" disabled={savingSettings}>
            {savingSettings ? 'Saving…' : 'Save'}
          </button>
        </form>
      </div>
    </section>
  );
}
