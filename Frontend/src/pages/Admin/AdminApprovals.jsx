import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { StatCard } from '../../components/layout/StatCard'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { ClassPicker } from '../../components/ui/ClassPicker'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../utils/errors'
import { classLabel } from '../../utils/classes'
import { adminNavItems, adminSecondaryItems, adminUser } from './adminNav'
import { getPendingResults, approveResult, rejectResult, bulkApproveResults } from '../../api/admin'
import { formatDate } from '../../utils/date'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/admin.css'
import '../../styles/tables.css'
import '../../styles/discipline.css'
import { ModalOverlay } from '../../components/ui/ModalOverlay'
import { SkeletonRows } from '../../components/ui/Skeleton'

const STATUS_TABS = ['pending', 'approved', 'rejected']

function gradeColor(grade) {
    if (!grade) return 'var(--muted-foreground)'
    const g = grade.toUpperCase()
    if (g === 'A' || g === 'A+') return 'var(--success)'
    if (g === 'B')               return 'var(--info)'
    if (g === 'C')               return 'var(--warning)'
    return 'var(--destructive)'
}

function RejectModal({ result, onClose, onDone }) {
    const { t } = useTranslation()
    const [reason,  setReason]  = useState('')
    const [loading, setLoading] = useState(false)
    const [error,   setError]   = useState('')

    const studentName = result.student_name || result.student?.name ||
        `${result.student?.first_name || ''} ${result.student?.last_name || ''}`.trim() || 'Student'
    const subject = result.subject_name || result.subject?.name || '-'

    async function handleSubmit(e) {
        e.preventDefault()
        if (!reason.trim()) { setError(t('admin.approvals.rejectReasonRequired')); return }
        setLoading(true)
        try {
            await rejectResult(result.id, { rejection_reason: reason })
            onDone()
            onClose()
        } catch {
            setError(t('admin.approvals.rejectFailed'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <ModalOverlay onClose={onClose}>
            <div className="modal-box modal-box-sm" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 className="modal-title">{t('admin.approvals.rejectTitle')}</h2>
                    <button className="modal-close" onClick={onClose} aria-label={t('common.close')}>
                        <span className="material-symbols-rounded" aria-hidden="true">close</span>
                    </button>
                </div>
                <form className="modal-body u-stack-1" onSubmit={handleSubmit}>
                    <p className="u-muted u-fs-085">
                        {t('admin.approvals.rejectingSubject', { subject, student: studentName })}
                    </p>
                    <div className="form-group form-group-0">
                        <label className="form-label">{t('admin.approvals.rejectReasonLabel')}</label>
                        <textarea
                            className="form-input"
                            rows={3}
                            value={reason}
                            onChange={e => { setReason(e.target.value); setError('') }}
                            placeholder={t('admin.approvals.rejectReasonPlaceholder')}
                            autoFocus
                         aria-label={t('admin.approvals.rejectReasonPlaceholder')}/>
                    </div>
                    {error && <p className="form-error-text">{error}</p>}
                    <div className="u-row-sm u-justify-end">
                        <button type="button" className="btn btn-outline" onClick={onClose}>{t('common.cancel')}</button>
                        <button type="submit" className="btn btn-primary btn-destructive" disabled={loading}>
                            <span className="material-symbols-rounded" aria-hidden="true">cancel</span>
                            {loading ? t('admin.approvals.rejecting') : t('admin.approvals.rejectTitle')}
                        </button>
                    </div>
                </form>
            </div>
        </ModalOverlay>
    )
}

function ResultRow({ result, selected, onSelect, onApprove, onReject, status }) {
    const { t } = useTranslation()
    const studentName = result.student_name || result.student?.name ||
        `${result.student?.first_name || ''} ${result.student?.last_name || ''}`.trim() || '-'
    const subject     = result.subject_name || result.subject?.name || '-'
    const teacher     = result.teacher_name || result.submitted_by?.name ||
        `${result.submitted_by?.first_name || ''} ${result.submitted_by?.last_name || ''}`.trim() || '-'
    const score       = result.total_score ?? result.score ?? result.final_score ?? '-'
    const grade       = result.letter_grade || result.grade_letter || '-'
    const cls         = result.class_name || classLabel(result.grade, result.section) || '-'

    return (
        <tr>
            {status === 'pending' && (
                <td className="adm-check-col">
                    <input type="checkbox" checked={selected} onChange={e => onSelect(result.id, e.target.checked)} className="u-pointer" />
                </td>
            )}
            <td>
                <div className="adm-name">{studentName}</div>
                <div className="adm-sub">{cls}</div>
            </td>
            <td>{subject}</td>
            <td className="u-strong">{score}{score !== '-' ? '%' : ''}</td>
            <td>
                <span className="u-bold" style={{ color: gradeColor(grade) }}>{grade}</span>
            </td>
            <td className="adm-cell-sub">{teacher}</td>
            <td className="u-xs u-muted">
                {result.submitted_at ? formatDate(result.submitted_at) : '-'}
            </td>
            {status === 'pending' && (
                <td>
                    <div className="u-flex u-gap-035">
                        <button className="adm-btn u-success" title={t('common.approve')} onClick={() => onApprove(result.id)} aria-label={t('common.approve')}>
                            <span className="material-symbols-rounded" aria-hidden="true">check_circle</span>
                        </button>
                        <button className="adm-btn u-destructive" title={t('common.reject')} onClick={() => onReject(result)} aria-label={t('common.reject')}>
                            <span className="material-symbols-rounded" aria-hidden="true">cancel</span>
                        </button>
                    </div>
                </td>
            )}
            {status !== 'pending' && (
                <td>
                    <span className={`adm-badge ${status === 'approved' ? 'active' : 'inactive'}`}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                    </span>
                </td>
            )}
        </tr>
    )
}

export function AdminApprovals() {
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const toast = useToast()
    const [activeTab,   setActiveTab]   = useState('pending')
    const [allResults,  setAllResults]  = useState([])
    const [loading,     setLoading]     = useState(true)
    const [selected,    setSelected]    = useState(new Set())
    const [rejectItem,  setRejectItem]  = useState(null)
    const [bulkLoading, setBulkLoading] = useState(false)
    const [counts,      setCounts]      = useState({ pending: 0, approved: 0, rejected: 0 })
    const [section,     setSection]     = useState('')
    const [year,        setYear]        = useState('')
    const [classVal,    setClassVal]    = useState('')

    function load(tab, yr) {
        setLoading(true)
        setSelected(new Set())
        const grade = (yr ?? year) || undefined
        getPendingResults({ status: tab, ...(grade ? { grade } : {}) })
            .then(data => setAllResults(Array.isArray(data) ? data : (data?.results ?? [])))
            .catch(() => setAllResults([]))
            .finally(() => setLoading(false))
    }

    function loadCounts() {
        Promise.all(
            STATUS_TABS.map(s => getPendingResults({ status: s }).catch(() => ({ count: 0 })))
        ).then(([p, a, r]) => {
            setCounts({
                pending:  p?.count ?? (Array.isArray(p) ? p.length : 0),
                approved: a?.count ?? (Array.isArray(a) ? a.length : 0),
                rejected: r?.count ?? (Array.isArray(r) ? r.length : 0),
            })
        })
    }

    useEffect(() => { load(activeTab); loadCounts() }, [])

    function switchTab(tab) {
        setActiveTab(tab)
        load(tab, year)
    }

    function handleSelect(id, checked) {
        setSelected(prev => {
            const next = new Set(prev)
            checked ? next.add(id) : next.delete(id)
            return next
        })
    }

    function handleSelectAll(checked) {
        setSelected(checked ? new Set(results.map(r => r.id)) : new Set())
    }

    async function handleApprove(id) {
        try {
            await approveResult(id, {})
            toast.success('Result approved.')
            load(activeTab, year)
            loadCounts()
        } catch (e) {
            toast.error(errorMessage(e, 'Could not approve this result.'))
        }
    }

    async function handleBulkApprove() {
        if (selected.size === 0) return
        setBulkLoading(true)
        try {
            const n = selected.size
            await bulkApproveResults([...selected])
            toast.success(`Approved ${n} result${n === 1 ? '' : 's'}.`)
            load(activeTab, year)
            loadCounts()
        } catch (e) {
            toast.error(errorMessage(e, 'Could not approve the selected results.'))
        } finally {
            setBulkLoading(false)
        }
    }

    function handleRejectDone() {
        load(activeTab, year)
        loadCounts()
    }

    const statCards = [
        { icon: 'pending_actions', value: counts.pending,  label: 'Pending',  trend: 'Awaiting review', colorClass: 'warning' },
        { icon: 'check_circle',    value: counts.approved, label: 'Approved', trend: 'All time',        colorClass: 'success' },
        { icon: 'cancel',          value: counts.rejected, label: 'Rejected', trend: 'All time',        colorClass: ''        },
        { icon: 'assignment',      value: counts.pending + counts.approved + counts.rejected, label: 'Total',  trend: 'All submissions', colorClass: 'info' },
    ]

    const results = classVal
        ? allResults.filter(r => (r.section || r.student?.section || '').toUpperCase() === classVal.toUpperCase())
        : allResults

    const allSelected = results.length > 0 && selected.size === results.length

    const cols = activeTab === 'pending'
        ? ['', 'Student', 'Subject', 'Score', 'Grade', 'Submitted By', 'Date', 'Actions']
        : ['Student', 'Subject', 'Score', 'Grade', 'Submitted By', 'Date', 'Status']

    return (
        <>
            {rejectItem && (
                <RejectModal
                    result={rejectItem}
                    onClose={() => setRejectItem(null)}
                    onDone={handleRejectDone}
                />
            )}

            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={adminNavItems} secondaryItems={adminSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('admin.approvals.title')}
                        subtitle={t('admin.approvals.subtitle')}
                        {...adminUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>

                        <div className="portal-stat-grid">
                            {statCards.map((s, i) => <StatCard key={i} {...s} />)}
                        </div>

                        {/* Status tabs */}
                        <div className="u-row-sm u-justify-between u-wrap">
                            <div className="u-flex u-wrap u-gap-025">
                                {STATUS_TABS.map(tab => (
                                    <button
                                        key={tab}
                                        className={`btn btn-sm ${activeTab === tab ? 'btn-primary' : 'btn-outline'}`}
                                        onClick={() => switchTab(tab)}
                                    >
                                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                                        {tab === 'pending' && counts.pending > 0 && (
                                            <span className="adm-count-badge">
                                                {counts.pending}
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>

                            {activeTab === 'pending' && selected.size > 0 && (
                                <button className="btn btn-primary btn-sm" onClick={handleBulkApprove} disabled={bulkLoading}>
                                    <span className="material-symbols-rounded" aria-hidden="true">done_all</span>
                                    {bulkLoading ? 'Approving…' : `Approve Selected (${selected.size})`}
                                </button>
                            )}
                        </div>

                        {/* Class picker */}
                        <ClassPicker
                            section={section}
                            onSectionChange={s => { setSection(s); setYear(''); setClassVal(''); load(activeTab, '') }}
                            year={year}
                            onYearChange={y => { setYear(y); setClassVal(''); load(activeTab, y) }}
                            classVal={classVal}
                            onClassChange={setClassVal}
                        />

                        <div className="card">
                            <div className="card-header">
                                <h2 className="card-title">
                                    {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Results
                                </h2>
                                {!loading && <span className="adm-cell-sub">{results.length} record{results.length !== 1 ? 's' : ''}</span>}
                            </div>
                            <div className="card-content u-p-0">
                                {!loading && results.length === 0 ? (
                                    <div className="u-center-text u-muted u-pad-xl">
                                        <span className="material-symbols-rounded u-empty-icon-lg" aria-hidden="true">
                                            {activeTab === 'pending' ? 'pending_actions' : activeTab === 'approved' ? 'check_circle' : 'cancel'}
                                        </span>
                                        No {activeTab} results.
                                    </div>
                                ) : (
                                    <div className="data-table-wrap">
                                        <table className="data-table">
                                            <thead>
                                                <tr>
                                                    {activeTab === 'pending' && (
                                                        <th className="adm-check-col">
                                                            <input
                                                                type="checkbox"
                                                                checked={allSelected}
                                                                onChange={e => handleSelectAll(e.target.checked)}
                                                                className="u-pointer"
                                                            />
                                                        </th>
                                                    )}
                                                    {cols.filter(c => c !== '').map(col => <th key={col}>{col}</th>)}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {loading ? <SkeletonRows rows={5} cols={cols.filter(c => c !== '').length + (activeTab === 'pending' ? 1 : 0)} /> : results.map(r => (
                                                    <ResultRow
                                                        key={r.id}
                                                        result={r}
                                                        status={activeTab}
                                                        selected={selected.has(r.id)}
                                                        onSelect={handleSelect}
                                                        onApprove={handleApprove}
                                                        onReject={setRejectItem}
                                                    />
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
