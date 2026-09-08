import React, { useState } from 'react';
import { FiUser, FiUserCheck, FiMessageSquare, FiDollarSign, FiCopy, FiCheck, FiX } from 'react-icons/fi';
import WriterStatusBadge from './WriterStatusBadge';

// ─── CopyableText ────────────────────────────────────────────────────────────
function CopyableText({ text }) {
  const [copied, setCopied] = useState(false);
  if (!text) return <span className="text-gray-400 italic">—</span>;

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : `Copy: ${text}`}
      className="group inline-flex items-center gap-1.5 justify-end text-right hover:text-emerald-600 transition-colors"
    >
      <span className="truncate">{text}</span>
      {copied
        ? <FiCheck className="w-3 h-3 text-emerald-500 shrink-0" />
        : <FiCopy className="w-3 h-3 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />}
    </button>
  );
}

// ─── Section / Row helpers ───────────────────────────────────────────────────
function Section({ icon: Icon, title, children }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex items-center gap-1.5 mb-2">
        <Icon className="w-3 h-3 text-emerald-500" />
        <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">{title}</p>
      </div>
      <div className="space-y-1.5 text-xs bg-black/[0.02] rounded-xl p-3">
        {children}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between py-0.5 gap-4">
      <span className="text-gray-500 shrink-0">{label}:</span>
      <span className="font-semibold text-[var(--text-primary)] text-right min-w-0">{value}</span>
    </div>
  );
}

/**
 * Modal that shows full lead details, organized into sections that each
 * appear once — no repeated or redundant fields.
 *
 * Props:
 *   lead    — lead object (or null to close)
 *   onClose — fn()
 */
export default function WriterLeadDetailModal({ lead, onClose }) {
  // Close on Escape key
  React.useEffect(() => {
    if (!lead) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lead, onClose]);

  if (!lead) return null;

  const fmt = (d) => (d ? new Date(d).toLocaleString() : '—');

  const comments = lead.comments ?? [];
  const upsales = lead.upsales ?? [];

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pt-20 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-[var(--bg-secondary)] border border-black/10 rounded-2xl p-6 max-w-lg w-full shadow-2xl relative animate-fadeIn max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button — pinned to the corner so it's always visible regardless of header content */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-10 w-8 h-8 flex items-center justify-center rounded-full bg-black/5 text-gray-400 hover:bg-black/10 hover:text-gray-600 transition-colors"
        >
          <FiX className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="border-b border-black/10 pb-4 mb-4 pr-10">
          <span className="text-[10px] font-mono text-emerald-600 font-bold uppercase">
            {lead.isMetaLead ? 'Meta Lead' : 'Lead'}
          </span>
          <h3 className="text-base font-bold text-[var(--text-primary)] mt-1">
            {lead.name || lead.fullName || 'Unknown Lead'}
          </h3>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <WriterStatusBadge status={lead.writerStatus} />
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${lead.leadType === 'RECURRING'
              ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
              : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
              }`}>
              {lead.leadType || '—'}
            </span>
          </div>
        </div>

        {/* Lead Info */}
        <Section icon={FiUser} title="Lead Info">
          <Row label="Email" value={<CopyableText text={lead.email} />} />
          <Row label="Phone" value={<CopyableText text={lead.number} />} />
          <Row label="Location" value={lead.location || '—'} />
          <Row label="Website" value={lead.website || '—'} />
          <Row label="Program" value={lead.program || '—'} />
          <Row label="School" value={lead.school || '—'} />
        </Section>

        {/* Assignment & Processing — only shown once, combining assign + admin info */}
        {(lead.assignedTo || lead.adminProcessedBy || lead.adminAssignedDate) && (
          <Section icon={FiUserCheck} title="Assignment">
            {lead.assignedTo && <Row label="Assigned To" value={lead.assignedTo.name || '—'} />}
            {lead.adminAssignedDate && <Row label="Due Date" value={fmt(lead.adminAssignedDate)} />}
            {lead.adminProcessedBy && <Row label="Processed By" value={lead.adminProcessedBy.name || '—'} />}
            <Row label="Visible to You Since" value={fmt(lead.writerVisibleAt)} />
            {lead.writerStatus === 'DONE' && lead.writerDoneAt && (
              <Row label="Marked Done At" value={fmt(lead.writerDoneAt)} />
            )}
          </Section>
        )}

        {/* Comments */}
        {comments.length > 0 && (
          <Section icon={FiMessageSquare} title={`Comments (${comments.length})`}>
            {comments.map((c, i) => (
              <div key={i} className={i > 0 ? 'pt-2 mt-2 border-t border-black/10' : ''}>
                <p className="text-[var(--text-primary)]">{c.text}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{c.createdByRole || '—'} · {fmt(c.createdAt)}</p>
              </div>
            ))}
          </Section>
        )}

        {/* Payments / Upsales */}
        {upsales.length > 0 && (
          <Section icon={FiDollarSign} title={`Payments (${upsales.length})`}>
            {upsales.map((u, i) => (
              <div key={u._id || i} className={i > 0 ? 'pt-2 mt-2 border-t border-black/10' : ''}>
                <Row label="Amount" value={`$${u.amount}`} />
                {u.comment && <Row label="Comment" value={u.comment} />}
                <Row label="Added At" value={fmt(u.addedAt)} />
              </div>
            ))}
          </Section>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}