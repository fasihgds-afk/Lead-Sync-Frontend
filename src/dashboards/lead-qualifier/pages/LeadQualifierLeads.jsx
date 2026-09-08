import React, { useState, useMemo, useEffect } from 'react';
import { useLeadManager } from '../hooks/useLeadManager';
import { useLeadFilters } from '../hooks/useLeadFilters';
import {
    FiUsers,
    FiAlertCircle,
    FiInbox,
    FiRefreshCw,
    FiMail,
    FiPhone,
    FiCheckCircle,
} from 'react-icons/fi';

// Components
import LeadFilters from '../components/LeadFilters';
import LeadTableRow from '../components/LeadTableRow';
import ContactDetailsModal from '../components/ContactDetailsModal';
import LeadTimelineModal from '../components/LeadTimelineModal';
import AssignManagerModal from '../components/AssignManagerModal';

export default function LeadQualifierLeads() {
    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    // Reset to page 1 whenever search term changes
    const handleSearchTermChange = (value) => {
        setCurrentPage(1);
        setSearchTerm(value);
    };

    // Filter states
    const {
        searchTerm,
        setSearchTerm,
        activeTab,
        setActiveTab,
        dateFilter,
        setDateFilter,
        customFromDate,
        setCustomFromDate,
        customToDate,
        setCustomToDate,
        showToDatePicker,
        setShowToDatePicker,
        searchReady,
        setSearchReady,
        apiFilters
    } = useLeadFilters();

    // Lead management with filters, pagination and searchMyLeads API integration
    const {
        leads,
        loading,
        error,
        total,
        filtersApplied,
        refreshing,
        updateLeadStatus,
        updateBulkLeadStatus,
        addLeadComment,
        assignLeadManager,
        refreshLeads
    } = useLeadManager(apiFilters, currentPage, itemsPerPage, searchTerm);

    // Modal states
    const [selectedLead, setSelectedLead] = useState(null);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [isTimelineModalOpen, setIsTimelineModalOpen] = useState(false);
    const [isContactModalOpen, setIsContactModalOpen] = useState(false);
    const [copiedId, setCopiedId] = useState(null);
    const [transferError, setTransferError] = useState(null);

    // Bulk action states
    const [isBulkMarkModalOpen, setIsBulkMarkModalOpen] = useState(false);
    const [pendingLeadIdsToMark, setPendingLeadIdsToMark] = useState([]);
    const [isBulkUpdating, setIsBulkUpdating] = useState(false);

    const handleCopy = (text, id) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyAllEmails = () => {
        const activeEmails = filteredLeads.flatMap(lead =>
            lead.emails?.filter(e => e.status === 'ACTIVE').map(e => e.value) || []
        ).filter(Boolean);

        if (activeEmails.length > 0) {
            navigator.clipboard.writeText(activeEmails.join('\n'));
            window.showCustomNotification({
                type: 'success',
                title: 'Active Emails Copied',
                message: `Successfully copied ${activeEmails.length} ACTIVE emails from the active page.`,
                duration: 3000
            });
        } else {
            window.showCustomNotification({
                type: 'warning',
                title: 'No Active Emails',
                message: 'No ACTIVE emails found on the current page to copy.',
                duration: 3000
            });
        }
    };

    const handleCopyPrimaryNumbers = () => {
        const allNumbers = filteredLeads
            .map(lead => {
                const firstPhone = lead.phones?.[0];
                return typeof firstPhone === 'object'
                    ? (firstPhone?.value || firstPhone?.number)
                    : firstPhone;
            })
            .filter(Boolean);
        if (allNumbers.length > 0) {
            navigator.clipboard.writeText(allNumbers.join('\n'));
            window.showCustomNotification({
                type: 'success',
                title: 'Numbers Copied',
                message: `Successfully copied ${allNumbers.length} phone numbers from the active page.`,
                duration: 3000
            });
        } else {
            window.showCustomNotification({
                type: 'warning',
                title: 'No Numbers',
                message: 'No phone numbers found on the current page to copy.',
                duration: 3000
            });
        }
    };
    const handleCopySecondaryNumbers = () => {
        const allNumbers = filteredLeads
            .flatMap(lead =>
                lead.phones?.slice(1).map(p =>
                    typeof p === 'object' ? (p.value || p.number) : p
                ) || []
            )
            .filter(Boolean);

        if (allNumbers.length > 0) {
            navigator.clipboard.writeText(allNumbers.join('\n'));
            window.showCustomNotification({
                type: 'success',
                title: 'Numbers Copied',
                message: `Successfully copied ${allNumbers.length} secondary phone numbers.`,
                duration: 3000
            });
        } else {
            window.showCustomNotification({
                type: 'warning',
                title: 'No Numbers',
                message: 'No secondary phone numbers found.',
                duration: 3000
            });
        }
    };
    const handleOpenBulkMark = () => {
        // filter out leads that are strictly PENDING. Adjust the condition if status text differs.
        const pendingIds = filteredLeads.filter(l => l.lqStatus === "PENDING").map(l => l._id);
        if (pendingIds.length === 0) {
            window.showCustomNotification({
                type: 'warning',
                title: 'No Pending Leads',
                message: 'No pending leads found on this page to mark as REACHED.',
                duration: 3000
            });
            return;
        }
        setPendingLeadIdsToMark(pendingIds);
        setIsBulkMarkModalOpen(true);
    };

    const handleConfirmBulkMark = async () => {
        setIsBulkUpdating(true);
        const success = await updateBulkLeadStatus(pendingLeadIdsToMark, "REACHED");
        setIsBulkUpdating(false);

        if (success) {
            window.showCustomNotification({
                type: 'success',
                title: 'Bulk Update Successful',
                message: `Successfully marked ${pendingLeadIdsToMark.length} lead(s) as REACHED.`,
                duration: 3000
            });
            setIsBulkMarkModalOpen(false);
        } else {
            window.showCustomNotification({
                type: 'warning',
                title: 'Update Failed',
                message: 'Could not bulk update leads. Please try again.',
                duration: 3000
            });
        }
    };

    // All filtering/searching is handled server-side via the API
    const filteredLeads = leads;

    // Reset to page 1 when filters change
    const handleFilterChange = (callback) => {
        setCurrentPage(1);
        callback();
    };

    const handlePageChange = (newPage) => {
        if (newPage === currentPage) return;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setCurrentPage(newPage);
    };

    // Sync selected lead with fresh data from leads array
    const activeLead = useMemo(() => {
        if (!selectedLead) return null;
        return leads.find(l => l._id === selectedLead._id) || selectedLead;
    }, [leads, selectedLead]);

    const totalPages = Math.ceil(total / itemsPerPage);

    // Global notification function
    useEffect(() => {
        window.showCustomNotification = ({ type, title, message, duration = 3000 }) => {
            const notification = document.createElement('div');
            notification.className = `fixed top-24 right-4 z-50 p-4 rounded-lg shadow-lg max-w-sm transform transition-all duration-300 ${type === 'warning' ? 'bg-rose-500 border border-rose-600' : type === 'success' ? 'bg-[var(--accent-primary)] border border-[var(--accent-primary)]' : 'bg-blue-500 border border-blue-600'} text-white`;
            notification.style.transform = 'translateX(100%)';

            const container = document.createElement('div');
            container.className = 'flex items-start gap-3';

            const iconContainer = document.createElement('div');
            iconContainer.className = 'flex-shrink-0';
            iconContainer.innerHTML = `
                <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M9 16h.01"></path>
                </svg>
            `;

            const textContainer = document.createElement('div');
            
            const h4 = document.createElement('h4');
            h4.className = 'text-sm font-medium text-white';
            h4.textContent = title;

            const p = document.createElement('p');
            p.className = 'text-sm text-white/90 mt-1';
            p.textContent = message;

            textContainer.appendChild(h4);
            textContainer.appendChild(p);

            const closeButton = document.createElement('button');
            closeButton.className = 'ml-4 text-sm text-white/80 hover:text-white';
            closeButton.textContent = '✕';
            closeButton.onclick = () => {
                notification.remove();
            };

            container.appendChild(iconContainer);
            container.appendChild(textContainer);
            container.appendChild(closeButton);
            notification.appendChild(container);

            document.body.appendChild(notification);

            // Animate in
            setTimeout(() => {
                notification.style.transform = 'translateX(0)';
            }, 10);

            // Auto-remove
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, duration);
        };
    }, []);

    return (
        <div className="p-4 md:p-6 space-y-6 max-w-[1600px] mx-auto animate-fadeIn min-h-screen">
            {/* ── Header Card ── */}
            <div className="bg-[var(--bg-secondary)] border border-black/10 rounded-2xl p-6 shadow-xl">
                {/* Row 1 — icon + title + refresh */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl shadow-lg shadow-emerald-500/20 text-white flex-shrink-0">
                            <FiUsers className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
                                All Leads
                                <span className="ml-3 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 align-middle">
                                    {total || 0}
                                </span>
                            </h1>
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                Browse, filter and manage all your assigned leads
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={refreshLeads}
                        disabled={refreshing}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold text-[var(--text-secondary)] transition-all disabled:opacity-50"
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                        {refreshing ? 'Refreshing…' : 'Refresh'}
                    </button>
                </div>

                {/* Row 2 — action buttons + filters */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleCopyAllEmails}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-emerald-500 hover:text-white text-[var(--text-secondary)] text-xs font-bold transition-all"
                        title="Copy all ACTIVE emails on this page"
                    >
                        <FiMail className="w-3.5 h-3.5" />
                        Copy Active Emails
                    </button>

                    <button
                        type="button"
                        onClick={handleCopyPrimaryNumbers}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-emerald-500 hover:text-white text-[var(--text-secondary)] text-xs font-bold transition-all"
                        title="Copy primary phone numbers"
                    >
                        <FiPhone className="w-3.5 h-3.5" />
                        Copy Primary
                    </button>

                    <button
                        type="button"
                        onClick={handleCopySecondaryNumbers}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-emerald-500 hover:text-white text-[var(--text-secondary)] text-xs font-bold transition-all"
                        title="Copy secondary phone numbers"
                    >
                        <FiPhone className="w-3.5 h-3.5" />
                        Copy Secondary
                    </button>

                    <button
                        type="button"
                        onClick={handleOpenBulkMark}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-orange-500 hover:text-white text-orange-500 text-xs font-bold transition-all"
                        title="Mark all pending leads on this page as REACHED"
                    >
                        <FiCheckCircle className="w-3.5 h-3.5" />
                        Mark All REACHED
                    </button>

                    <div className="flex-1" />

                    <LeadFilters
                        searchTerm={searchTerm}
                        setSearchTerm={handleSearchTermChange}
                        dateFilter={dateFilter}
                        setDateFilter={(value) => handleFilterChange(() => setDateFilter(value))}
                        activeTab={activeTab}
                        setActiveTab={(value) => handleFilterChange(() => setActiveTab(value))}
                        customFromDate={customFromDate}
                        setCustomFromDate={setCustomFromDate}
                        customToDate={customToDate}
                        setCustomToDate={setCustomToDate}
                        showToPicker={showToDatePicker}
                        setShowToPicker={setShowToDatePicker}
                        searchReady={searchReady}
                        setSearchReady={setSearchReady}
                    />
                </div>
            </div>

            {/* ── Fetch Error ── */}
            {error && !loading && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-between animate-fadeIn">
                    <div className="flex items-center gap-3">
                        <FiAlertCircle className="w-5 h-5 flex-shrink-0" />
                        <span className="text-sm font-semibold">{error}</span>
                    </div>
                    <button
                        onClick={refreshLeads}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-bold hover:bg-rose-500/20 transition-all"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* ── Table Card ── */}
            <div className="bg-[var(--bg-secondary)] border border-black/10 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px] lg:min-w-[900px]">
                        <thead className="bg-black/5 border-b border-black/10 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                            <tr>
                                <th className="px-5 py-3.5">Lead / Prospect</th>
                                <th className="px-5 py-3.5">Contact Details</th>
                                <th className="px-5 py-3.5">LQ Status</th>
                                <th className="px-5 py-3.5">Assign Date</th>
                                <th className="px-5 py-3.5 text-right">Comments / Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-black/10 text-xs">
                            {/* Loading skeletons */}
                            {loading && Array.from({ length: 6 }).map((_, i) => (
                                <tr key={`sk-${i}`} className="animate-pulse">
                                    {Array.from({ length: 5 }).map((__, j) => (
                                        <td key={j} className="px-5 py-4">
                                            <div className="h-3 rounded bg-[var(--bg-tertiary)]" />
                                        </td>
                                    ))}
                                </tr>
                            ))}

                            {/* Empty state */}
                            {!loading && !error && filteredLeads.length === 0 && (
                                <tr>
                                    <td colSpan="5" className="px-6 py-16 text-center">
                                        <div className="flex flex-col items-center gap-3 text-gray-400">
                                            <FiInbox className="w-8 h-8" />
                                            <span className="text-sm font-medium">No leads found for the current filters.</span>
                                        </div>
                                    </td>
                                </tr>
                            )}

                            {/* Rows */}
                            {!loading && filteredLeads.map((lead, index) => (
                                <LeadTableRow
                                    key={lead._id}
                                    lead={lead}
                                    index={(currentPage - 1) * itemsPerPage + index + 1}
                                    onViewInfo={(l) => { setSelectedLead(l); setIsContactModalOpen(true); }}
                                    handleUpdateStatus={updateLeadStatus}
                                    onOpenComments={(l) => { setSelectedLead(l); setIsTimelineModalOpen(true); }}
                                    onOpenAssign={(l) => { setSelectedLead(l); setIsAssignModalOpen(true); }}
                                    handleCopy={handleCopy}
                                    copiedId={copiedId}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="p-4 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
                    <span>
                        Showing <span className="font-bold text-[var(--text-primary)]">{filteredLeads.length}</span> of{' '}
                        <span className="font-bold text-[var(--text-primary)]">{total}</span> records
                        &nbsp;·&nbsp; Page {currentPage} of {totalPages || 1}
                    </span>

                    <div className="flex items-center gap-1.5">
                        {/* Prev */}
                        <button
                            onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                            disabled={currentPage === 1 || loading}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            ← Prev
                        </button>

                        {/* Smart page numbers */}
                        <div className="flex items-center gap-1">
                            {(() => {
                                const pages = [];
                                const delta = 2;
                                const left = currentPage - delta;
                                const right = currentPage + delta;
                                let last = 0;
                                for (let i = 1; i <= totalPages; i++) {
                                    if (i === 1 || i === totalPages || (i >= left && i <= right)) {
                                        if (last && i - last > 1) pages.push('...' + i);
                                        pages.push(i);
                                        last = i;
                                    }
                                }
                                return pages.map((page) => {
                                    if (typeof page === 'string') {
                                        return (
                                            <span key={page} className="w-8 h-8 flex items-center justify-center text-[10px] font-bold text-[var(--text-secondary)] select-none">
                                                …
                                            </span>
                                        );
                                    }
                                    return (
                                        <button
                                            key={page}
                                            onClick={() => handlePageChange(page)}
                                            className={`w-8 h-8 rounded-xl text-[10px] font-bold transition-all ${
                                                currentPage === page
                                                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                                                    : 'bg-black/5 hover:bg-black/10 text-[var(--text-secondary)]'
                                            }`}
                                        >
                                            {page}
                                        </button>
                                    );
                                });
                            })()}
                        </div>

                        {/* Next */}
                        <button
                            onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                            disabled={currentPage === totalPages || totalPages === 0 || loading}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            Next →
                        </button>
                    </div>
                </div>
            </div>

            {/* Modals */}
            <ContactDetailsModal
                isOpen={isContactModalOpen}
                onClose={() => setIsContactModalOpen(false)}
                selectedLead={activeLead}
                onCopy={handleCopy}
                copiedId={copiedId}
            />

            <LeadTimelineModal
                isOpen={isTimelineModalOpen}
                onClose={() => setIsTimelineModalOpen(false)}
                selectedLead={activeLead}
                onAddComment={async (text) => {
                    const success = await addLeadComment(activeLead._id, text);
                    return success;
                }}
            />

            <AssignManagerModal
                isOpen={isAssignModalOpen}
                onClose={() => { setIsAssignModalOpen(false); setTransferError(null); }}
                selectedLead={activeLead}
                onAssign={async (data) => {
                    const result = await assignLeadManager(
                        data.leadId,
                        data.selectedEmails,
                        data.selectedPhones
                    );
                    if (result.success) {
                        setIsAssignModalOpen(false);
                        setTransferError(null);
                    } else {
                        setTransferError(result.message);
                    }
                }}
                error={transferError}
            />

            {/* ── Bulk Mark Confirmation Modal ── */}
            {isBulkMarkModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={() => !isBulkUpdating && setIsBulkMarkModalOpen(false)}
                    />
                    <div className="relative bg-[var(--bg-secondary)] border border-black/10 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fadeIn space-y-4">
                        <div className="flex items-center justify-center w-14 h-14 mx-auto bg-orange-500/10 text-orange-500 rounded-2xl">
                            <FiCheckCircle className="w-7 h-7" />
                        </div>

                        <h3 className="text-xl font-black text-[var(--text-primary)] text-center tracking-tight">
                            Confirm Bulk Update
                        </h3>
                        <p className="text-sm font-medium text-[var(--text-secondary)] text-center">
                            Mark{' '}
                            <span className="text-emerald-500 font-bold">{pendingLeadIdsToMark.length}</span>{' '}
                            pending leads as{' '}
                            <span className="text-orange-500 font-bold">REACHED</span>?<br />
                            <span className="text-xs text-[var(--text-secondary)]">Only leads on this page matching current filters will be updated.</span>
                        </p>

                        <div className="flex items-center gap-3 pt-2">
                            <button
                                onClick={() => setIsBulkMarkModalOpen(false)}
                                disabled={isBulkUpdating}
                                className="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-black/5 hover:bg-black/10 text-[var(--text-primary)] transition-all disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmBulkMark}
                                disabled={isBulkUpdating}
                                className="flex-[2] py-2.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-500/30 transition-all disabled:opacity-75 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isBulkUpdating ? (
                                    <>
                                        <FiRefreshCw className="w-4 h-4 animate-spin" />
                                        Updating…
                                    </>
                                ) : (
                                    'Yes, Mark as Reached'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                .animate-fadeIn { animation: fadeIn 0.4s ease-out forwards; }
                .animate-slideUp { animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
                `
            }} />
        </div>
    );
}