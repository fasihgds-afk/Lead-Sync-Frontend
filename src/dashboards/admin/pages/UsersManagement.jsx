import React, { useState, useEffect, useCallback } from 'react';
import { adminAPI } from '../../../api/admin.api';
import SharedLoader from '../../../components/SharedLoader';
import {
  FiUsers, FiSearch, FiRefreshCw, FiAlertTriangle, FiXCircle,
  FiLock, FiUnlock, FiShield, FiFilter,
} from 'react-icons/fi';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_MAP = {
  APPROVED: { label: 'Active',   cls: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' },
  BLOCKED:  { label: 'Blocked',  cls: 'bg-rose-500/10    text-rose-500    border border-rose-500/20'    },
  PENDING:  { label: 'Pending',  cls: 'bg-amber-500/10   text-amber-500   border border-amber-500/20'   },
};

const ROLE_GRADIENT = {
  'Super Admin':     'from-purple-500 to-violet-500',
  'Admin':           'from-blue-500   to-indigo-500',
  'Manager':         'from-teal-500   to-cyan-500',
  'Lead Qualifiers': 'from-orange-500 to-amber-500',
  'Data Minors':     'from-pink-500   to-rose-500',
  'Verifier':        'from-sky-500    to-blue-400',
  'Writer':          'from-lime-500   to-green-500',
};

function StatusBadge({ status }) {
  const { label, cls } = STATUS_MAP[status] ?? { label: status, cls: 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border border-[var(--border-primary)]' };
  return (
    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${cls}`}>
      {label}
    </span>
  );
}

// ─── Confirm Modal ─────────────────────────────────────────────────────────────
function ConfirmModal({ isOpen, onClose, onConfirm, loading, action, user }) {
  if (!isOpen || !user) return null;
  const isBlock = action === 'block';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={onClose} />
      <div className="relative z-10 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-modalIn">

        <div className="flex items-center gap-4 mb-5">
          <div className={`p-3 rounded-2xl ${isBlock ? 'bg-rose-500/10' : 'bg-emerald-500/10'}`}>
            {isBlock
              ? <FiLock className="w-6 h-6 text-rose-500" />
              : <FiUnlock className="w-6 h-6 text-emerald-500" />}
          </div>
          <div>
            <h3 className="text-base font-black text-[var(--text-primary)]">
              {isBlock ? 'Block User' : 'Unblock User'}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              {isBlock ? 'This will revoke system access.' : 'This will restore system access.'}
            </p>
          </div>
        </div>

        <div className={`rounded-xl p-4 mb-6 border ${isBlock ? 'bg-rose-500/5 border-rose-500/20' : 'bg-emerald-500/5 border-emerald-500/20'}`}>
          <p className="text-sm font-black text-[var(--text-primary)]">{user.name}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{user.email}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1">
            Role: <span className="font-bold">{user.role || user.department || '—'}</span>
          </p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-primary)] text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider hover:bg-[var(--bg-tertiary)] transition-all"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 px-4 py-2.5 rounded-xl text-white text-xs font-bold uppercase tracking-wider shadow-lg transition-all
              hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
              ${isBlock
                ? 'bg-gradient-to-r from-rose-500 to-red-600 shadow-rose-500/20'
                : 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/20'}`}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing…
              </span>
            ) : isBlock ? 'Block User' : 'Unblock User'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
const ALL_ROLES    = ['All Roles',    'Super Admin', 'Admin', 'Manager', 'Lead Qualifiers', 'Data Minors', 'Verifier', 'Writer'];
const ALL_STATUSES = ['All Statuses', 'APPROVED',    'BLOCKED', 'PENDING'];

export default function UsersManagement() {
  const [users,         setUsers]         = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [error,         setError]         = useState(null);
  const [lastUpdated,   setLastUpdated]   = useState(new Date());

  // Filters
  const [search,        setSearch]        = useState('');
  const [roleFilter,    setRoleFilter]    = useState('All Roles');
  const [statusFilter,  setStatusFilter]  = useState('All Statuses');

  // Modal
  const [modal,         setModal]         = useState({ isOpen: false, action: null, user: null });
  const [actionLoading, setActionLoading] = useState(false);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchUsers = useCallback(async (isBackground = false) => {
    try {
      if (isBackground) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await adminAPI.getAllUsers();
      setUsers(data.users || []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setError(err?.message || 'Failed to load users. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── Derived data ───────────────────────────────────────────────────────────
  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q) ||
      u.department?.toLowerCase().includes(q);
    const matchRole   = roleFilter   === 'All Roles'    || u.role === roleFilter   || u.department === roleFilter;
    const matchStatus = statusFilter === 'All Statuses' || u.status === statusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  const totalActive  = users.filter(u => u.status === 'APPROVED').length;
  const totalBlocked = users.filter(u => u.status === 'BLOCKED').length;
  const totalPending = users.filter(u => u.status === 'PENDING').length;

  // ── Block / Unblock ────────────────────────────────────────────────────────
  const openModal  = (action, user) => setModal({ isOpen: true, action, user });
  const closeModal = () => { if (!actionLoading) setModal({ isOpen: false, action: null, user: null }); };

  const handleConfirm = async () => {
    const { action, user } = modal;
    setActionLoading(true);
    try {
      if (action === 'block') {
        await adminAPI.blockUser(user._id);
        setUsers(prev => prev.map(u => u._id === user._id ? { ...u, status: 'BLOCKED' } : u));
      } else {
        await adminAPI.unblockUser(user._id);
        setUsers(prev => prev.map(u => u._id === user._id ? { ...u, status: 'APPROVED' } : u));
      }
      setError(null);
      closeModal();
    } catch (err) {
      console.error(`Failed to ${action} user:`, err);
      setError(err?.message || `Failed to ${action} user. Please try again.`);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <SharedLoader />;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-[1400px] mx-auto animate-fadeIn min-h-screen">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--accent-primary)]/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />

        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-10">

          {/* Left — icon + title + sync */}
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-violet-500 rounded-2xl shadow-lg shadow-blue-500/25">
                <FiShield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-[var(--text-primary)]">Users Management</h1>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-medium">
                  Block or unblock system accounts — Super Admin only
                </p>
              </div>
            </div>

            {/* Sync pill */}
            <div className="flex items-center gap-3 border border-[var(--border-primary)] rounded-full px-3 py-1.5">
              <button
                onClick={() => fetchUsers(true)}
                disabled={refreshing}
                className="w-7 h-7 flex items-center justify-center border border-[var(--border-primary)] rounded-full
                  hover:bg-[var(--accent-primary)] hover:text-white hover:border-[var(--accent-primary)]
                  transition-all shadow-sm disabled:opacity-50 text-[var(--text-secondary)]"
              >
                <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] animate-pulse" />
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Live Sync</span>
                </div>
                <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                  {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            </div>
          </div>

          {/* Right — stat pills */}
          <div className="flex flex-wrap gap-3">
            {[
              { count: totalActive,  label: 'Active',  cls: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' },
              { count: totalBlocked, label: 'Blocked', cls: 'bg-rose-500/10    border-rose-500/20    text-rose-500'    },
              { count: totalPending, label: 'Pending', cls: 'bg-amber-500/10   border-amber-500/20   text-amber-500'   },
              { count: users.length, label: 'Total',   cls: 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)]/20 text-[var(--accent-primary)]' },
            ].map(({ count, label, cls }) => (
              <div key={label} className={`px-4 py-2 rounded-xl border text-center min-w-[64px] ${cls}`}>
                <p className="text-lg font-black tabular-nums">{count}</p>
                <p className="text-[9px] font-bold uppercase tracking-wider opacity-80">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Error ──────────────────────────────────────────────────────────── */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 animate-shake">
          <div className="flex items-center gap-3">
            <FiAlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="text-xs font-medium text-rose-500 flex-1">{error}</span>
            <button onClick={() => setError(null)} className="text-rose-500 hover:opacity-70 transition-opacity">
              <FiXCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Filters + Table card ───────────────────────────────────────────── */}
      <div className={`bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl overflow-hidden shadow-sm transition-opacity duration-300 ${refreshing ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>

        {/* Toolbar — single row, scrollable on very small screens */}
        <div className="px-6 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-tertiary)]/30 overflow-x-auto">
          <div className="flex items-center gap-3 min-w-0">

            {/* Search — grows to fill space */}
            <div className="relative min-w-[180px] flex-1">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-secondary)] opacity-50 pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, email or role…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-[var(--border-primary)]
                  bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs font-medium
                  placeholder:text-[var(--text-secondary)] placeholder:opacity-50
                  focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/30 transition-all"
              />
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-[var(--border-primary)] shrink-0" />

            {/* Role select */}
            <div className="relative shrink-0">
              <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-[var(--text-secondary)] opacity-50 pointer-events-none" />
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="pl-8 pr-7 py-2 rounded-xl border border-[var(--border-primary)]
                  bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs font-medium
                  focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/30
                  transition-all appearance-none cursor-pointer whitespace-nowrap"
              >
                {ALL_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            {/* Status select */}
            <div className="relative shrink-0">
              <FiUsers className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-[var(--text-secondary)] opacity-50 pointer-events-none" />
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="pl-8 pr-7 py-2 rounded-xl border border-[var(--border-primary)]
                  bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs font-medium
                  focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/30
                  transition-all appearance-none cursor-pointer whitespace-nowrap"
              >
                {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-[var(--border-primary)] shrink-0" />

            {/* Count badge */}
            <span className="shrink-0 text-[10px] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] px-2.5 py-1.5 rounded-lg font-black whitespace-nowrap tabular-nums">
              {filtered.length} / {users.length} users
            </span>

            {/* Clear — only visible when filters are active */}
            {(search || roleFilter !== 'All Roles' || statusFilter !== 'All Statuses') && (
              <button
                onClick={() => { setSearch(''); setRoleFilter('All Roles'); setStatusFilter('All Statuses'); }}
                className="shrink-0 flex items-center gap-1 text-[10px] font-bold text-[var(--text-secondary)]
                  hover:text-rose-500 transition-colors whitespace-nowrap"
              >
                <FiXCircle className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider border-b border-[var(--border-primary)] bg-[var(--bg-tertiary)]/10">
              <tr>
                <th className="px-6 py-4">#</th>
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Department</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Joined</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-primary)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-30">
                      <FiUsers className="w-12 h-12" />
                      <p className="text-sm font-bold text-[var(--text-secondary)]">No users found</p>
                      <p className="text-xs text-[var(--text-secondary)]">Try adjusting your filters</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((user, idx) => {
                  const isBlocked    = user.status === 'BLOCKED';
                  const isSuperAdmin = user.role === 'Super Admin';
                  const gradient     = ROLE_GRADIENT[user.role] ?? 'from-gray-400 to-slate-500';

                  return (
                    <tr
                      key={user._id}
                      className="group hover:bg-[var(--bg-tertiary)]/20 transition-colors"
                    >
                      {/* # */}
                      <td className="px-6 py-4">
                        <span className="text-[11px] font-mono font-bold text-[var(--text-secondary)] opacity-40">
                          {idx + 1}
                        </span>
                      </td>

                      {/* User */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradient}
                            flex items-center justify-center font-black text-white text-sm shadow-sm
                            group-hover:scale-110 transition-transform`}>
                            {user.name?.charAt(0)?.toUpperCase() ?? '?'}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[var(--text-primary)]">{user.name}</p>
                            <p className="text-[10px] text-[var(--text-secondary)] opacity-50 font-medium">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">
                        {user.role ? (
                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black text-white bg-gradient-to-r ${gradient}`}>
                            {user.role}
                          </span>
                        ) : (
                          <span className="text-[var(--text-secondary)] opacity-40 text-xs">—</span>
                        )}
                      </td>

                      {/* Department */}
                      <td className="px-6 py-4">
                        <span className="text-xs text-[var(--text-secondary)] font-medium">
                          {user.department || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <StatusBadge status={user.status} />
                      </td>

                      {/* Joined */}
                      <td className="px-6 py-4">
                        <span className="text-xs text-[var(--text-secondary)] font-medium">
                          {user.createdAt
                            ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : '—'}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-6 py-4 text-right">
                        {isSuperAdmin ? (
                          <span className="text-[10px] text-[var(--text-secondary)] opacity-30 italic font-medium">Protected</span>
                        ) : isBlocked ? (
                          <button
                            onClick={() => openModal('unblock', user)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl
                              bg-emerald-500/10 border border-emerald-500/20 text-emerald-500
                              text-[11px] font-black uppercase tracking-wider
                              hover:bg-emerald-500 hover:text-white hover:border-emerald-500
                              transition-all hover:scale-105 active:scale-95 shadow-sm"
                          >
                            <FiUnlock className="w-3 h-3" />
                            Unblock
                          </button>
                        ) : (
                          <button
                            onClick={() => openModal('block', user)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl
                              bg-rose-500/10 border border-rose-500/20 text-rose-500
                              text-[11px] font-black uppercase tracking-wider
                              hover:bg-rose-500 hover:text-white hover:border-rose-500
                              transition-all hover:scale-105 active:scale-95 shadow-sm"
                          >
                            <FiLock className="w-3 h-3" />
                            Block
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Confirm Modal ──────────────────────────────────────────────────── */}
      <ConfirmModal
        isOpen={modal.isOpen}
        onClose={closeModal}
        onConfirm={handleConfirm}
        loading={actionLoading}
        action={modal.action}
        user={modal.user}
      />

      <style dangerouslySetInnerHTML={{ __html: `
        .animate-fadeIn  { animation: fadeIn  0.3s ease-out forwards; }
        .animate-shake   { animation: shake   0.4s ease-out both; }
        .animate-modalIn { animation: modalIn 0.3s cubic-bezier(0.16,1,0.3,1) forwards; }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes modalIn { from{opacity:0;transform:scale(0.95) translateY(20px)} to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes shake   { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-5px)} 75%{transform:translateX(5px)} }
      ` }} />
    </div>
  );
}
