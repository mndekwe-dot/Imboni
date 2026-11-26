import { useState, useEffect } from 'react'
import { PageLoading } from '../../components/layout/PageLoading'
import { useTranslation } from 'react-i18next'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { useSchoolConfig } from '../../hooks/useSchoolConfig'
import { yearsFromConfig, classLabel as formatClass } from '../../utils/classes'
import { useSchoolSettings } from '../../hooks/useSchoolSetting'
import { Sidebar } from '../../components/layout/Sidebar'
import { ClassPicker } from '../../components/ui/ClassPicker'
import { DataTable } from '../../components/ui/DataTable'
import { StatCard } from '../../components/layout/StatCard'
import { Modal } from '../../components/ui/Modal'
import { getDosStudents, getDosStudentStats, inviteDosStudent, bulkInviteDosStudents,
         getDosStudentDetail, suspendDosStudent, changeDosStudentClass, appointStudentLeader, removeStudentLeader,
         downloadStudentReportCard } from '../../api/dos'
import { getInvitations, resendInvitation, cancelInvitation } from '../../api/auth'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/dos.css'
import '../../styles/tables.css'
import { dosNavItems, dosSecondaryItems } from './dosNav'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { formatDate } from '../../utils/date'
import { downloadCsv, failedRowsTable } from '../../utils/exportTable'
import { Student360Modal } from '../../components/modals/Student360Modal'
import { SearchBar } from '../../components/ui/SearchBar'
import { SkeletonDetailGrid, SkeletonLine } from '../../components/ui/Skeleton'

// ── Helpers ───────────────────────────────────────────────────────────────────
const AVATAR_COLORS = ['var(--primary)', 'var(--success-text)', 'var(--warning-text)', 'var(--cat-indigo)', 'var(--destructive)', 'var(--info-text)', 'var(--cat-violet)', 'var(--cat-rose)']
function avatarColor(name) { return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] }
function initials(name) { return name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase() }
function daysAgo(dateStr) {
    const diff = Math.floor((Date.now() - new Date(dateStr)) / 86400000)
    if (diff === 0) return 'Today'
    if (diff === 1) return '1 day ago'
    return `${diff} days ago`
}

const standMap = (p) => p >= 80 ? ['dos-stand-excellent','Excellent'] : p >= 60 ? ['dos-stand-good','Good'] : ['dos-stand-concern','Concern']

function apiToStudent(s) {
    const [standClass, standing] = standMap(s.avg_performance ?? 0)
    return {
        id:          s.student_id,   // UUID for API calls
        initials:    s.initials,
        name:        s.full_name,
        adm:         s.student_code,
        year:        s.grade,
        classLetter: s.section,
        status:      s.status,
        house:       '-',
        t1:          '-',
        t2:          '-',
        curr:        s.avg_performance != null ? `${s.avg_performance}%` : 'N/A',
        standClass,
        standing,
    }
}

// ── Student Row ───────────────────────────────────────────────────────────────
function StudentRow({ initials, name, adm, house, t1, t2, curr, standClass, standing, status, onView, onOverview }) {
    const { t } = useTranslation()
    return (
        <tr>
            <td>
                <div className="tm-teacher-cell">
                    <div className={'tm-av' + (status === 'suspended' ? ' dos-av-dim' : '')}>{initials}</div>
                    <div>
                        <span>{name}</span>
                        {status === 'suspended' && (
                            <span className="dos-suspend-tag">{t('common.suspended')}</span>
                        )}
                    </div>
                </div>
            </td>
            <td>{adm}</td><td>{house}</td><td>{t1}</td><td>{t2}</td><td>{curr}</td>
            <td><span className={standClass}>{standing}</span></td>
            <td>
                <button className="tm-btn" onClick={onView}>{t('common.view')}</button>
                <button className="tm-btn" onClick={onOverview}>{t('common.student360.open')}</button>
            </td>
        </tr>
    )
}

// ── CSV helpers ───────────────────────────────────────────────────────────────
function parseCSV(text) {
    const lines = text.trim().split('\n')
    if (lines.length < 2) return []
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))
    return lines.slice(1).map((line, i) => {
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
        const row = {}
        headers.forEach((h, j) => { row[h] = values[j] || '' })
        row._rowNum = i + 2
        return row
    })
}

function downloadTemplate() {
    const header  = 'student_first_name,student_last_name,student_email,year,stream,parent_first_name,parent_last_name,parent_email,parent_phone'
    const example = 'Amina,Uwase,amina@example.com,S1,A,Chantal,Uwase,chantal@example.com,+250700000001'
    const blob = new Blob([header + '\n' + example], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a'); a.href = url; a.download = 'student_invite_template.csv'; a.click()
    URL.revokeObjectURL(url)
}

// ── Invite Student Modal ──────────────────────────────────────────────────────
function InviteStudentModal({ onClose, onInvite, onBulkInvite, admitYears, admitStreams }) {
    const { t } = useTranslation()
    const [tab,     setTab]     = useState('single')   // 'single' | 'bulk'

    // single tab
    const [student, setStudent] = useState({
        first_name: '', last_name: '', email: '',
        year: admitYears[0] || '', stream: admitStreams[0] || ''
    })
    const [parent,  setParent]  = useState({ first_name: '', last_name: '', email: '', phone_number: '' })
    const [sending, setSending] = useState(false)
    const [sent,    setSent]    = useState(false)
    const [error,   setError]   = useState('')

    // bulk tab
    const [file,        setFile]        = useState(null)
    const [preview,     setPreview]     = useState([])
    const [bulkSending, setBulkSending] = useState(false)
    const [bulkResult,  setBulkResult]  = useState(null)  // {created, failed, errors}
    const [fileText,    setFileText]    = useState('')

    const studentValid = student.first_name.trim() && student.last_name.trim() && student.email.trim() && student.year && student.stream
    const parentValid  = parent.first_name.trim() && parent.last_name.trim() && (parent.email.trim() || parent.phone_number.trim())
    const isValid      = studentValid && parentValid

    async function handleSingleSend() {
        setSending(true); setError('')
        try {
            await onInvite({ student, parent })
            setSent(true)
        } catch (err) {
            setError(err.message || 'Failed to send invitations')
        } finally { setSending(false) }
    }

    function handleFileChange(e) {
        const f = e.target.files[0]
        if (!f) return
        setFile(f)
        setBulkResult(null)
        const reader = new FileReader()
        reader.onload = (ev) => {
            setFileText(ev.target.result)
            setPreview(parseCSV(ev.target.result).slice(0, 5))
        }
        reader.readAsText(f)
    }

    async function handleBulkSend() {
        if (!file) return
        setBulkSending(true)
        try {
            const result = await onBulkInvite(file)
            setBulkResult(result)
        } catch (err) {
            setBulkResult({ created: 0, failed: 0, errors: [{ row: '?', error: err.message || 'Upload failed' }] })
        } finally { setBulkSending(false) }
    }

    if (sent) return (
        <Modal title={t('dos.students.invitationsSent')} icon="mark_email_read" onClose={onClose}
            footer={<div className="modal-confirm-actions u-full"><button className="btn btn-primary" onClick={onClose}>{t('common.done')}</button></div>}>
            <div className="dos-sent-box">
                <span className="material-symbols-rounded dos-sent-icon" aria-hidden="true">check_circle</span>
                <p className="dos-sent-title">{t('dos.students.invitationsSentOk')}</p>
                <p className="dos-sent-note">
                    {student.first_name} will receive a link to create their student account.<br />
                    {parent.first_name} will receive a link to set up their parent account.
                </p>
            </div>
        </Modal>
    )

    const tabClass = (t) => 'dos-tab' + (tab === t ? ' active' : '')

    return (
        <Modal title={t('dos.students.inviteStudent')} icon="person_add" onClose={onClose} size="wide"
            footer={
                <div className="modal-confirm-actions u-full">
                    <button className="btn btn-outline" onClick={onClose}>{t('common.cancel')}</button>
                    {tab === 'single'
                        ? <button className="btn btn-primary" disabled={!isValid || sending} onClick={handleSingleSend}>
                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">send</span>
                            {sending ? 'Sending…' : 'Send Invitations'}
                          </button>
                        : <button className="btn btn-primary" disabled={!file || bulkSending || !!bulkResult} onClick={handleBulkSend}>
                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">upload_file</span>
                            {bulkSending ? 'Sending…' : 'Send All Invitations'}
                          </button>
                    }
                </div>
            }
        >
            {/* Tab switcher */}
            <div className="dos-tab-bar">
                <button className={tabClass('single')} onClick={() => setTab('single')}>{t('dos.students.singleStudent')}</button>
                <button className={tabClass('bulk')}   onClick={() => setTab('bulk')}>{t('dos.students.bulkUpload')}</button>
            </div>

            {/* ── Single tab ── */}
            {tab === 'single' && <>
                <div className="dos-info-box">
                    <span className="material-symbols-rounded dos-info-icon" aria-hidden="true">info</span>
                    <p className="dos-info-text">
                        {t('dos.copy.twoInvitationEmailsWillBeSentOneForTheStud')}
                    </p>
                </div>

                <p className="teacher-modal-section-label">{t('dos.students.studentDetails')}</p>
                <div className="settings-form">
                    <div className="resp-grid-2 dos-grid-gap">
                        <div className="form-group">
                            <label className="form-label">{t('common.firstNameRequired')}</label>
                            <input className="form-control" placeholder={t('dos.students.egFirstName')} autoFocus
                                value={student.first_name} onChange={e => setStudent(p => ({ ...p, first_name: e.target.value }))}  aria-label={t('dos.students.egFirstName')}/>
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('common.lastNameRequired')}</label>
                            <input className="form-control" placeholder={t('dos.students.egLastName')}
                                value={student.last_name} onChange={e => setStudent(p => ({ ...p, last_name: e.target.value }))}  aria-label={t('dos.students.egLastName')}/>
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">{t('common.emailAddressRequired')}</label>
                        <input className="form-control" type="email" placeholder="student@example.com"
                            value={student.email} onChange={e => setStudent(p => ({ ...p, email: e.target.value }))}  aria-label="student@example.com"/>
                    </div>
                    {/* Streams follow the year: the hand-built pair offered every
                        stream in the school under S1, A-Level combinations included. */}
                    <ClassPicker variant="form" year={student.year} classVal={student.stream}
                        yearLabel={t('dos.students.yearRequired')} streamLabel={t('dos.students.streamRequired')}
                        onChange={({ grade, stream }) => setStudent(p => ({ ...p, year: grade, stream }))} />
                </div>

                <hr className="dos-hr" />

                <p className="teacher-modal-section-label">{t('dos.students.parentDetails')}</p>
                <div className="settings-form">
                    <div className="resp-grid-2 dos-grid-gap">
                        <div className="form-group">
                            <label className="form-label">{t('common.firstNameRequired')}</label>
                            <input className="form-control" placeholder={t('dos.students.egParentFirstName')}
                                value={parent.first_name} onChange={e => setParent(p => ({ ...p, first_name: e.target.value }))}  aria-label={t('dos.students.egParentFirstName')}/>
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('common.lastNameRequired')}</label>
                            <input className="form-control" placeholder={t('dos.students.egLastName')}
                                value={parent.last_name} onChange={e => setParent(p => ({ ...p, last_name: e.target.value }))}  aria-label={t('dos.students.egLastName')}/>
                        </div>
                    </div>
                    <div className="resp-grid-2 dos-grid-gap">
                        <div className="form-group">
                            <label className="form-label">{t('common.emailAddress')}</label>
                            <input className="form-control" type="email" placeholder="parent@example.com"
                                value={parent.email} onChange={e => setParent(p => ({ ...p, email: e.target.value }))}  aria-label="parent@example.com"/>
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('common.phoneNumber')}</label>
                            <input className="form-control" placeholder={t('dos.students.phonePlaceholder')}
                                value={parent.phone_number} onChange={e => setParent(p => ({ ...p, phone_number: e.target.value }))}  aria-label={t('dos.students.phonePlaceholder')}/>
                        </div>
                    </div>
                    <p className="dos-form-note">
                        {t('dos.students.parentContactRequired')}
                    </p>
                </div>

                {error && <p className="dos-danger-text u-sm u-mt-075">{error}</p>}
            </>}

            {/* ── Bulk tab ── */}
            {tab === 'bulk' && <>
                {/* Step 1 – download template */}
                <div className="dos-step-box">
                    <div>
                        <p className="dos-step-title">{t('dos.students.step1')}</p>
                        <p className="dos-step-desc">{t('dos.students.step1Desc')}</p>
                    </div>
                    <button className="btn btn-outline btn-sm" onClick={downloadTemplate}>
                        <span className="material-symbols-rounded icon-sm" aria-hidden="true">download</span> {t('dos.students.template')}
                    </button>
                </div>

                {/* Step 2 – upload CSV */}
                <p className="dos-step2-label">{t('dos.students.step2')}</p>
                <label className="dos-upload-label">
                    <span className="material-symbols-rounded dos-upload-icon" aria-hidden="true">upload_file</span>
                    <span className={'dos-upload-text' + (file ? ' has-file' : '')}>
                        {file ? file.name : 'Click to choose a CSV file…'}
                    </span>
                    <input type="file" accept=".csv" className="tm-hidden" onChange={handleFileChange} />
                </label>

                {/* Preview */}
                {preview.length > 0 && !bulkResult && (
                    <div className="u-mb">
                        <p className="dos-preview-label">
                            Preview (first {preview.length} rows)
                        </p>
                        <div className="dos-preview-wrap">
                            <table className="dos-preview-table">
                                <thead>
                                    <tr className="dos-preview-thead">
                                        <th className="dos-preview-th">{t('common.student')}</th>
                                        <th className="dos-preview-th">{t('common.email')}</th>
                                        <th className="dos-preview-th">{t('dos.students.yearStream')}</th>
                                        <th className="dos-preview-th">{t('common.parent')}</th>
                                        <th className="dos-preview-th">{t('dos.students.parentContact')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {preview.map((row, i) => (
                                        <tr key={i} className="dos-preview-tr">
                                            <td className="dos-preview-td">{row.student_first_name} {row.student_last_name}</td>
                                            <td className="dos-preview-td is-muted">{row.student_email}</td>
                                            <td className="dos-preview-td">{row.year}{row.stream}</td>
                                            <td className="dos-preview-td">{row.parent_first_name} {row.parent_last_name}</td>
                                            <td className="dos-preview-td is-muted">{row.parent_email || row.parent_phone || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Results after upload */}
                {bulkResult && (
                    <div className={'dos-bulk-result ' + (bulkResult.created > 0 ? 'ok' : 'err')}>
                        <p className="dos-bulk-result-title">
                            {bulkResult.created > 0 ? `${bulkResult.created} student${bulkResult.created > 1 ? 's' : ''} invited successfully` : 'No invitations sent'}
                            {bulkResult.failed > 0 && `, ${bulkResult.failed} row${bulkResult.failed > 1 ? 's' : ''} failed`}
                        </p>
                        {bulkResult.errors.length > 0 && (
                            <ul className="dos-bulk-errors">
                                {bulkResult.errors.map((e, i) => <li key={i}>Row {e.row}: {e.error}</li>)}
                            </ul>
                        )}
                        {bulkResult.errors.length > 0 && fileText && (
                            <button className="btn btn-outline btn-sm" onClick={() =>
                                downloadCsv(t('dos.students.failedRowsName'),
                                    failedRowsTable(fileText, bulkResult.errors, t('dos.students.errorColumn')))}>
                                <span className="material-symbols-rounded icon-sm" aria-hidden="true">download</span>
                                {t('dos.students.downloadFailedRows')}
                            </button>
                        )}
                    </div>
                )}
            </>}
        </Modal>
    )
}

// ── Student Detail Modal ──────────────────────────────────────────────────────
const LEADER_ROLES = [
    { value: 'head_boy',         labelKey: 'modals.leader.roleHeadBoy'        },
    { value: 'head_girl',        labelKey: 'modals.leader.roleHeadGirl'       },
    { value: 'deputy_head_boy',  labelKey: 'modals.leader.roleDeputyHeadBoy'  },
    { value: 'deputy_head_girl', labelKey: 'modals.leader.roleDeputyHeadGirl' },
    { value: 'prefect',          labelKey: 'modals.leader.rolePrefect'        },
    { value: 'house_captain',    labelKey: 'dos.students.roleHouseCaptain'    },
    { value: 'class_captain',    labelKey: 'modals.leader.roleClassCaptain'   },
    { value: 'games_captain',    labelKey: 'modals.leader.roleGamesCaptain'   },
]

function StudentDetailDrawer({ studentId, onClose, onStudentUpdated }) {
    const { t } = useTranslation()
    const [student,      setStudent]      = useState(null)
    const [loading,      setLoading]      = useState(true)
    const [actionErr,    setActionErr]    = useState('')

    const [changeClassOpen, setChangeClassOpen] = useState(false)
    const [newYear,   setNewYear]   = useState('')
    const [newStream, setNewStream] = useState('')
    const [saving,    setSaving]    = useState(false)

    const [appointOpen, setAppointOpen] = useState(false)
    const [leaderRole,  setLeaderRole]  = useState('')
    const [leaderNotes, setLeaderNotes] = useState('')
    const [appointing,  setAppointing]  = useState(false)

    const [suspending, setSuspending] = useState(false)
    const [removing,   setRemoving]   = useState(null)
    const [downloading, setDownloading] = useState(false)

    async function handleDownloadReportCard() {
        setDownloading(true); setActionErr('')
        try {
            const blob = await downloadStudentReportCard(studentId)
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `report_${student?.student_code || studentId}.pdf`
            a.click()
            URL.revokeObjectURL(url)
        } catch (err) {
            // 404 = no approved results for the current term
            setActionErr(err?.response?.status === 404
                ? 'No approved results for this student in the current term yet.'
                : 'Failed to generate the report card.')
        } finally {
            setDownloading(false)
        }
    }

    useEffect(() => {
        setLoading(true); setActionErr(''); setChangeClassOpen(false); setAppointOpen(false)
        getDosStudentDetail(studentId)
            .then(d => { setStudent(d); setNewYear(d.grade); setNewStream(d.section) })
            .catch(() => setActionErr('Failed to load student.'))
            .finally(() => setLoading(false))
    }, [studentId])

    async function handleSuspend() {
        setSuspending(true); setActionErr('')
        try {
            const res = await suspendDosStudent(studentId, { suspended: student.status !== 'suspended' })
            setStudent(s => ({ ...s, status: res.status }))
            onStudentUpdated()
        } catch { setActionErr('Failed to update status.') }
        finally  { setSuspending(false) }
    }

    async function handleChangeClass() {
        if (!newYear || !newStream) return
        setSaving(true); setActionErr('')
        try {
            const res = await changeDosStudentClass(studentId, { grade: newYear, section: newStream })
            setStudent(s => ({ ...s, grade: newYear, section: newStream }))
            setChangeClassOpen(false)
            if (res.warning) setActionErr(res.warning)
            onStudentUpdated()
        } catch { setActionErr('Failed to change class.') }
        finally  { setSaving(false) }
    }

    async function handleAppoint() {
        if (!leaderRole) return
        setAppointing(true); setActionErr('')
        try {
            const res = await appointStudentLeader(studentId, { role: leaderRole, notes: leaderNotes })
            setStudent(s => ({ ...s, leadership: [...(s.leadership || []).filter(l => l.role !== leaderRole), res] }))
            setAppointOpen(false); setLeaderRole(''); setLeaderNotes('')
        } catch (err) { setActionErr(err?.response?.data?.error || 'Failed to appoint leader.') }
        finally { setAppointing(false) }
    }

    async function handleRemoveLeader(role) {
        setRemoving(role); setActionErr('')
        try {
            await removeStudentLeader(studentId, role)
            setStudent(s => ({ ...s, leadership: s.leadership.filter(l => l.role !== role) }))
        } catch { setActionErr('Failed to remove role.') }
        finally  { setRemoving(null) }
    }

    const isSuspended = student?.status === 'suspended'
    const classLabel  = student ? formatClass(student.grade, student.section) : '-'

    const standingColor = (p) => p >= 80 ? 'var(--success)' : p >= 60 ? 'var(--warning)' : 'var(--danger)'

    const infoRow = (label, value) => (
        <div className="dos-info-row">
            <span className="dos-info-row-label">{label}</span>
            <span className="dos-info-row-value">{value ?? '-'}</span>
        </div>
    )

    return (
        <Modal
            title={t('dos.students.studentProfile')}
            icon="person"
            onClose={onClose}
            footer={
                <div className="modal-confirm-actions u-full">
                    <button
                        className={'btn btn-sm dos-btn-inline ' + (isSuspended ? 'reinstate' : 'suspend')}
                        onClick={handleSuspend}
                        disabled={suspending || !student}
                    >
                        <span className="material-symbols-rounded icon-sm" aria-hidden="true">{isSuspended ? 'check_circle' : 'block'}</span>
                        {suspending ? '…' : isSuspended ? 'Reinstate' : 'Suspend'}
                    </button>
                    <button className="btn btn-outline btn-sm dos-btn-inline" onClick={handleDownloadReportCard}
                        disabled={downloading || !student}>
                        <span className="material-symbols-rounded icon-sm" aria-hidden="true">picture_as_pdf</span>
                        {downloading ? 'Generating…' : 'Report Card'}
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={onClose}>{t('common.close')}</button>
                </div>
            }
        >
            {loading && (
                /* The profile row's own shape -- avatar, name, code and class,
                   status pill -- then the record's detail fields as bars. */
                <>
                    <span className="sr-only" role="status" aria-live="polite">{t('common.loading')}</span>
                    <div className="dos-profile-row" aria-hidden="true">
                        <div className="dos-profile-av"><span className="skel skel-fill" /></div>
                        <div className="dos-flex-min">
                            <div className="dos-profile-name"><SkeletonLine width="10rem" /></div>
                            <div className="dos-profile-meta"><SkeletonLine width="8rem" /></div>
                            <div className="dos-badge-row"><span className="dos-status-pill"><SkeletonLine width="3rem" /></span></div>
                        </div>
                    </div>
                    <SkeletonDetailGrid items={6} quiet />
                </>
            )}

            {!loading && student && (
                <>
                    {/* ── Profile row ── */}
                    <div className="dos-profile-row">
                        <div className="dos-profile-av" style={{ background: avatarColor(student.full_name) }}>
                            {initials(student.full_name)}
                        </div>
                        <div className="dos-flex-min">
                            <div className="dos-profile-name">{student.full_name}</div>
                            <div className="dos-profile-meta">{student.student_code} · {classLabel}</div>
                            <div className="dos-badge-row">
                                <span className={'dos-status-pill ' + (isSuspended ? 'suspended' : 'active')}>
                                    {isSuspended ? 'Suspended' : 'Active'}
                                </span>
                                {(student.leadership || []).map(l => (
                                    <span key={l.role} className="dos-role-pill">
                                        {l.role_display}
                                    </span>
                                ))}
                            </div>
                        </div>
                        {/* Stat pills */}
                        <div className="dos-stat-pills">
                            {[
                                { label: 'Perf', val: student.avg_performance },
                                { label: 'Att',  val: student.attendance_rate  },
                            ].map(({ label, val }) => (
                                <div key={label} className="dos-stat-pill" style={{ '--dos-accent': standingColor(val ?? 0) }}>
                                    <div className="dos-stat-pill-value">{val != null ? `${val}%` : '-'}</div>
                                    <div className="dos-stat-pill-label">{label}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ── Error ── */}
                    {actionErr && (
                        <div className="dos-action-err">
                            {actionErr}
                        </div>
                    )}

                    {/* ── Info ── */}
                    <p className="teacher-modal-section-label">{t('common.information')}</p>
                    <div className="u-mb">
                        {infoRow('Email',       student.email)}
                        {infoRow('Class',       classLabel)}
                        {infoRow('Student ID',  student.student_code)}
                        {infoRow('Enrolled',    student.enrollment_date)}
                        {infoRow('Status',      t(`admin.students.statuses.${student.status}`, { defaultValue: student.status.charAt(0).toUpperCase() + student.status.slice(1) }))}
                    </div>

                    {/* ── Leadership ── */}
                    <p className="teacher-modal-section-label">{t('dos.students.leadershipRoles')}</p>
                    {(student.leadership || []).length === 0 && !appointOpen && (
                        <p className="empty-note spaced">{t('dos.students.noRoles')}</p>
                    )}
                    {(student.leadership || []).map(l => (
                        <div key={l.role} className="dos-role-item">
                            <span className="dos-role-name">{l.role_display} <span className="dos-role-since">since {l.appointed_date}</span></span>
                            <button onClick={() => handleRemoveLeader(l.role)} disabled={removing === l.role}
                                className="dos-role-remove">
                                {removing === l.role ? '…' : 'Remove'}
                            </button>
                        </div>
                    ))}
                    {!appointOpen ? (
                        <button onClick={() => setAppointOpen(true)} className="dos-appoint-btn">
                            + Appoint Role
                        </button>
                    ) : (
                        <div className="dos-inline-panel u-mb-sm">
                            <div className="form-group dos-mb-half">
                                <label className="form-label">{t('common.role')}</label>
                                <select className="form-control" value={leaderRole} onChange={e => setLeaderRole(e.target.value)}>
                                    <option value="">{t('dos.students.selectRole')}</option>
                                    {LEADER_ROLES.filter(r => !(student.leadership || []).some(l => l.role === r.value)).map(r => (
                                        <option key={r.value} value={r.value}>{r.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group dos-mb-half">
                                <label className="form-label">{t('common.notes')} <span className="dos-optional">{t('common.optional')}</span></label>
                                <input className="form-control" placeholder={t('dos.students.egLeaderNotes')} value={leaderNotes} onChange={e => setLeaderNotes(e.target.value)}  aria-label={t('dos.students.egLeaderNotes')}/>
                            </div>
                            <div className="modal-confirm-actions">
                                <button className="btn btn-outline btn-sm" onClick={() => { setAppointOpen(false); setLeaderRole(''); setLeaderNotes('') }}>{t('common.cancel')}</button>
                                <button className="btn btn-primary btn-sm" onClick={handleAppoint} disabled={!leaderRole || appointing}>
                                    {appointing ? 'Appointing…' : 'Confirm'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ── Change Class ── */}
                    <p className="teacher-modal-section-label">{t('dos.students.classManagement')}</p>
                    {!changeClassOpen ? (
                        <button className="btn btn-outline btn-sm dos-btn-full" onClick={() => setChangeClassOpen(true)}>
                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">swap_horiz</span> {t('dos.students.changeClass')}
                        </button>
                    ) : (
                        <div className="dos-inline-panel">
                            <ClassPicker variant="form" year={newYear} classVal={newStream}
                                onChange={({ grade, stream }) => { setNewYear(grade); setNewStream(stream) }} />
                            <div className="modal-confirm-actions">
                                <button className="btn btn-outline btn-sm" onClick={() => setChangeClassOpen(false)}>{t('common.cancel')}</button>
                                <button className="btn btn-primary btn-sm" onClick={handleChangeClass} disabled={saving}>
                                    {saving ? 'Saving…' : `Move to ${newYear}${newStream}`}
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </Modal>
    )
}

const INV_TABS = [
    { key: 'all',        labelKey: 'common.all'          },
    { key: 'pending',    labelKey: 'common.pending'      },
    { key: 'registered', labelKey: 'common.registered'   },
    { key: 'expired',    labelKey: 'common.expired'      },
]

function InvitationHistory({ invitations, onResend, onCancel }) {
    const { t } = useTranslation()
    const [resending,  setResending]  = useState(null)
    const [cancelling, setCancelling] = useState(null)
    const [filter,     setFilter]     = useState('all')

    if (invitations.length === 0) return null

    async function doResend(id) {
        setResending(id)
        try { await onResend(id) } finally { setResending(null) }
    }
    async function doCancel(id) {
        setCancelling(id)
        try { await onCancel(id) } finally { setCancelling(null) }
    }

    const registered = invitations.filter(inv =>  inv.is_used)
    const expired    = invitations.filter(inv => !inv.is_used &&  inv.is_expired)
    const pending    = invitations.filter(inv => !inv.is_used && !inv.is_expired)

    const counts = { all: invitations.length, pending: pending.length, registered: registered.length, expired: expired.length }

    const visible = filter === 'registered' ? registered
                  : filter === 'expired'    ? expired
                  : filter === 'pending'    ? pending
                  : invitations

    return (
        <div className="card dos-inv-card">
            <div className="dos-inv-header">
                <span className="material-symbols-rounded dos-inv-header-icon" aria-hidden="true">mark_email_read</span>
                <span className="dos-inv-title">{t('dos.students.invitationHistory')}</span>
                <span className="dos-inv-count">
                    {invitations.length}
                </span>
            </div>

            <div className="dos-inv-tabs">
                {INV_TABS.map(tab => (
                    <button key={tab.key} onClick={() => setFilter(tab.key)}
                        className={'dos-inv-tab' + (filter === tab.key ? ' active' : '')}>
                        {tab.label}
                        {counts[tab.key] > 0 && (
                            <span className="dos-inv-tab-count">{counts[tab.key]}</span>
                        )}
                    </button>
                ))}
            </div>

            {visible.length === 0 ? (
                <div className="dos-inv-empty">
                    No {filter === 'all' ? '' : filter} invitations
                </div>
            ) : (
                <table className="dos-inv-table">
                    <thead>
                        <tr className="dos-inv-thead">
                            <th className="dos-inv-th wide">{t('common.student')}</th>
                            <th className="dos-inv-th">{t('common.email')}</th>
                            <th className="dos-inv-th">{t('common.class')}</th>
                            <th className="dos-inv-th">{t('common.status')}</th>
                            <th className="dos-inv-th">{t('dos.students.invited')}</th>
                            <th className="dos-inv-th">{t('dos.students.expires')}</th>
                            <th className="dos-inv-th wide right">{t('common.actions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map(inv => {
                            const fullName = `${inv.first_name} ${inv.last_name}`
                            let statusEl
                            if (inv.is_used) {
                                statusEl = (
                                    <span className="dos-inv-status ok dos-inv-status-flex">
                                        <span className="material-symbols-rounded dos-inv-status-icon" aria-hidden="true">check_circle</span>{t('common.registered')}
                                    </span>
                                )
                            } else if (inv.is_expired) {
                                statusEl = <span className="dos-inv-status err">{t('common.expired')}</span>
                            } else if (inv.delivery_status === 'sent') {
                                statusEl = <span className="dos-inv-status warn">{t('common.pending')}</span>
                            } else {
                                statusEl = <span className="dos-inv-status err">{t('common.failed')}</span>
                            }

                            return (
                                <tr key={inv.id} className="dos-inv-tr">
                                    <td className="dos-inv-td wide">
                                        <div className="dos-inv-student">
                                            <div className="dt-avatar" style={{ background: avatarColor(fullName) }}>{initials(fullName)}</div>
                                            <span className="dos-inv-name">{fullName}</span>
                                        </div>
                                    </td>
                                    <td className="dos-inv-td sm muted">{inv.email || '-'}</td>
                                    <td className="dos-inv-td sm muted">{inv.class_obj_name || '-'}</td>
                                    <td className="dos-inv-td">{statusEl}</td>
                                    <td className="dos-inv-td xs muted">{daysAgo(inv.created_at)}</td>
                                    <td className={'dos-inv-td xs ' + (inv.is_expired && !inv.is_used ? 'danger' : 'muted')}>
                                        {inv.is_used ? '-' : formatDate(inv.expires_at)}
                                    </td>
                                    <td className="dos-inv-td wide">
                                        {!inv.is_used && (
                                            <div className="dos-inv-actions">
                                                <button className="btn btn-outline btn-sm" disabled={resending === inv.id} onClick={() => doResend(inv.id)}>
                                                    <span className="material-symbols-rounded icon-sm" aria-hidden="true">send</span>
                                                    {resending === inv.id ? 'Sending…' : 'Resend'}
                                                </button>
                                                <button className="btn btn-sm dos-btn-cancel"
                                                    disabled={cancelling === inv.id} onClick={() => doCancel(inv.id)}>
                                                    <span className="material-symbols-rounded icon-sm" aria-hidden="true">cancel</span>
                                                    {cancelling === inv.id ? '…' : 'Cancel'}
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}
        </div>
    )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function DosStudents() {
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const sessionUser = useSessionUser()
    const { config }  = useSchoolConfig()
    // Column headings come from the school's own terms. They were 'Term 1' and
    // 'Term 2', which name terms only a three-term school has.
    const { setting } = useSchoolSettings()
    const pastTerms   = (setting.terms ?? []).slice(0, 2).map(t => t.label)
    const admitYears  = yearsFromConfig(config)
    const admitStreams = [...new Set(config.flatMap(s => s.years.flatMap(y => y.streams)))]

    const [students,          setStudents]          = useState([])
    const [apiStats,          setApiStats]          = useState(null)
    const [loading,           setLoading]           = useState(true)
    const [error,             setError]             = useState(null)
    const [section,           setSection]           = useState('')
    const [year,              setYear]              = useState('')
    const [classVal,          setClassVal]          = useState('')
    const [search,            setSearch]            = useState('')
    const [inviteOpen,        setInviteOpen]        = useState(false)
    const [invitations,       setInvitations]       = useState([])
    const [selectedStudentId, setSelectedStudentId] = useState(null)
    const [overviewId,          setOverviewId]          = useState(null)

    async function loadData(params) {
        const [list, stats, invList] = await Promise.all([getDosStudents(params), getDosStudentStats(), getInvitations()])
        setStudents((list.results ?? list).map(apiToStudent))
        setApiStats(stats)
        const arr = Array.isArray(invList) ? invList : (invList?.results ?? [])
        setInvitations(arr.filter(inv => inv.role === 'student'))
    }

    // Search is debounced 300ms so the backend isn't queried on every keystroke —
    // the actual filtering happens server-side via ?search=/?grade=, not in JS on
    // an already-loaded full list (that approach doesn't scale past a few hundred students).
    useEffect(() => {
        const handle = setTimeout(() => {
            const params = {}
            if (search) params.search = search
            if (year) params.grade = year
            setLoading(true)
            loadData(params)
                .catch(err => setError(err.message))
                .finally(() => setLoading(false))
        }, search || year ? 300 : 0)
        return () => clearTimeout(handle)
    }, [search, year])

    const studentStats = apiStats ? [
        { icon: 'people',       value: apiStats.total_students,        label: 'Total Students',  trend: `+${apiStats.new_this_term} this term`,            trendClass: 'positive', colorClass: 'info'    },
        { icon: 'check_circle', value: apiStats.active_students,       label: 'Active Students', trend: `${apiStats.enrollment_pct}% enrollment`,           trendClass: 'positive', colorClass: 'success' },
        { icon: 'person_add',   value: apiStats.new_admissions,        label: 'New Admissions',  trend: 'This term',                                        trendClass: '',         colorClass: 'warning' },
        { icon: 'trending_up',  value: `${apiStats.avg_performance}%`, label: 'Avg Performance', trend: `+${apiStats.avg_performance_change}% improvement`, trendClass: 'positive', colorClass: 'success' },
    ] : []

    async function handleInvite(data) {
        await inviteDosStudent(data)
        const invList = await getInvitations()
        const arr = Array.isArray(invList) ? invList : (invList?.results ?? [])
        setInvitations(arr.filter(inv => inv.role === 'student'))
    }

    async function handleBulkInvite(file) {
        const result = await bulkInviteDosStudents(file)
        if (result.created > 0) {
            const invList = await getInvitations()
            const arr = Array.isArray(invList) ? invList : (invList?.results ?? [])
            setInvitations(arr.filter(inv => inv.role === 'student'))
        }
        return result
    }

    async function handleResend(id) {
        await resendInvitation(id)
        const invList = await getInvitations()
        const arr = Array.isArray(invList) ? invList : (invList?.results ?? [])
        setInvitations(arr.filter(inv => inv.role === 'student'))
    }

    async function handleCancelInvite(id) {
        await cancelInvitation(id)
        const invList = await getInvitations()
        const arr = Array.isArray(invList) ? invList : (invList?.results ?? [])
        setInvitations(arr.filter(inv => inv.role === 'student'))
    }

    if (loading) return (
        <PageLoading
            variant="table"
            navItems={dosNavItems} secondaryItems={dosSecondaryItems}
            title={t('dos.students.title')}
            subtitle={t('dos.students.subtitle')}
            user={sessionUser}
        />
    )
    if (error)   return <p className="u-pad dos-danger-text">Error: {error}</p>

    // search and year are already applied server-side (see the debounced effect above) —
    // only section/classLetter still needs filtering here, since the backend doesn't
    // support that param and the result set is already narrowed to one grade at most.
    const filtered = students.filter(s => {
        if (classVal && s.classLetter !== classVal) return false
        return true
    })

    const classLabel = year && classVal ? `${year}${classVal}` : year || 'All Classes'

    /* Rows are handed to the shared writer rather than joined with commas here.
       The hand-rolled version quoted only the name and admission number, so a
       dormitory or standing containing a comma shifted every later column, and
       it wrote no BOM -- which is what turned every accented Rwandan name into
       mojibake the moment the file was opened in Excel. */
    function handleExport() {
        if (!filtered.length) return
        downloadCsv(`students-${classLabel}`, {
            columns: [
                t('common.student'), t('common.admNo'), t('common.year'), t('common.class'),
                t('common.dormitory'), ...pastTerms, t('common.current'), t('common.standing'),
            ],
            rows: filtered.map(s => [
                s.name, s.adm, s.year, s.classLetter, s.house, s.t1, s.t2, s.curr, s.standing,
            ]),
        })
    }

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={dosNavItems} secondaryItems={dosSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader title={t('dos.students.title')} subtitle={t('dos.students.subtitle')} {...sessionUser} notifications={liveNotifications} onNotificationRead={markRead} />

                    <DashboardContent>
                        <div className="portal-stat-grid">
                            {studentStats.map((s, i) => <StatCard key={i} {...s} />)}
                        </div>

                        <ClassPicker
                            section={section}
                            onSectionChange={s => { setSection(s); setYear(''); setClassVal('') }}
                            year={year}
                            onYearChange={y => { setYear(y); setClassVal('') }}
                            classVal={classVal}
                            onClassChange={setClassVal}
                        />

                        <div className="toolbar-card">
                            <SearchBar
                                value={search}
                                onChange={setSearch}
                                placeholder={t('dos.students.searchPlaceholder')}
                            />
                            <div className="toolbar-spacer" />
                            <button className="btn btn-outline btn-sm" onClick={handleExport} disabled={!filtered.length}>
                                <span className="material-symbols-rounded icon-sm" aria-hidden="true">download</span> {t('common.export')}
                            </button>
                            <button className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)}>
                                <span className="material-symbols-rounded icon-sm" aria-hidden="true">send</span> {t('dos.students.inviteStudent')}
                            </button>
                        </div>

                        <InvitationHistory
                            invitations={invitations}
                            onResend={handleResend}
                            onCancel={handleCancelInvite}
                        />

                        <DataTable
                            title={t('dos.students.classStudents', { class: classLabel })}
                            data={filtered}
                            columns={[t('common.student'), t('common.admNo'), t('common.dormitory'),
                                ...pastTerms, t('common.current'), t('common.standing'), t('common.actions')]}
                            renderRow={s => <StudentRow key={s.adm} {...s} onView={() => setSelectedStudentId(s.id)} onOverview={() => setOverviewId(s.id)} />}
                            emptyIcon="people"
                            emptyTitle={t('common.noStudentsFound')}
                            emptyDesc={search
                                ? t('dos.students.noResultsFor', { query: search })
                                : t('dos.students.noStudentsFor', { class: classLabel })}
                            onClearFilters={search ? () => setSearch('') : undefined}
                        />
                    </DashboardContent>
                </main>
            </div>

            {overviewId && <Student360Modal studentId={overviewId} onClose={() => setOverviewId(null)} />}

            {inviteOpen && (
                <InviteStudentModal
                    admitYears={admitYears}
                    admitStreams={admitStreams}
                    onClose={() => setInviteOpen(false)}
                    onInvite={handleInvite}
                    onBulkInvite={handleBulkInvite}
                />
            )}

            {selectedStudentId && (
                <StudentDetailDrawer
                    studentId={selectedStudentId}
                    onClose={() => setSelectedStudentId(null)}
                    onStudentUpdated={loadData}
                />
            )}
        </>
    )
}
