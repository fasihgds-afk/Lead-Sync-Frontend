import React from 'react';
import { FiEye, FiCheckCircle, FiLoader } from 'react-icons/fi';
import WriterStatusBadge from './WriterStatusBadge';

/**
 * A single table row for the Writer Dashboard lead list.
 *
 * Props:
 *   lead       — lead object
 *   onView     — fn(lead) — opens the detail modal
 *   onDone     — fn(lead) — opens the confirm-done modal
 *   isMarking  — bool — disables the Done button while the API call is in flight
 */
export default function WriterLeadRow({ lead, onView, onDone, isMarking }) {
  const fmt = (d) => (d ? new Date(d).toLocaleDateString() : '—');

  return (
    <tr className="hover:bg-black/[0.02] transition-colors">
      {/* Lead Info */}
      <td className="px-5 py-3.5">
        <div className="font-semibold text-[var(--text-primary)] truncate max-w-[160px]">
          {lead.name || lead.fullName || '—'}
        </div>
        <div className="text-[10px] text-gray-400 font-mono mt-0.5 truncate max-w-[160px]">
          {String(lead._id)}
        </div>
      </td>

      {/* Contact */}
      <td className="px-5 py-3.5">
        <div className="truncate max-w-[160px]">{lead.email || '—'}</div>
        <div className="text-gray-400 mt-0.5">{lead.number || '—'}</div>
      </td>

      {/* Program / School */}
      <td className="px-5 py-3.5">
        <div className="truncate max-w-[140px]">{lead.program || '—'}</div>
        <div className="text-gray-400 mt-0.5 truncate max-w-[140px]">{lead.school || '—'}</div>
      </td>

      {/* Type */}
      <td className="px-5 py-3.5">
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
          lead.leadType === 'RECURRING'
            ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
            : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
        }`}>
          {lead.leadType || '—'}
        </span>
      </td>

      {/* Writer Status */}
      <td className="px-5 py-3.5">
        <WriterStatusBadge status={lead.writerStatus} />
      </td>

      {/* Due Date */}
      <td className="px-5 py-3.5 text-gray-500">
        {fmt(lead.adminAssignedDate)}
      </td>

      {/* Actions */}
      <td className="px-5 py-3.5 text-right">
        <div className="flex items-center justify-end gap-2">
          {/* View detail */}
          <button
            type="button"
            onClick={() => onView(lead)}
            title="View Details"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/5 hover:bg-black/10 text-[var(--text-secondary)] text-xs font-semibold transition-colors"
          >
            <FiEye className="w-3.5 h-3.5" />
            View
          </button>

          {/* Mark done — hidden if already DONE */}
          {lead.writerStatus !== 'DONE' && (
            <button
              type="button"
              onClick={() => onDone(lead)}
              disabled={isMarking}
              title="Mark as Done"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isMarking
                ? <FiLoader className="w-3.5 h-3.5 animate-spin" />
                : <FiCheckCircle className="w-3.5 h-3.5" />}
              Done
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
