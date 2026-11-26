import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

import { Modal } from '../ui/Modal'
import { getMatronStudent, updateMatronMedical } from '../../api/matron'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../utils/errors'
import { classLabel } from '../../utils/classes'
import '../../styles/components.css'
import '../../styles/matron.css'
import { SkeletonRowList } from '../ui/Skeleton'

/**
 * One boarder, opened from the roll.
 *
 * The roll answered "who is in this house"; it could not answer "who is this".
 * A matron who found a student by name then had to leave the page, open Report
 * Incident, and type the name again into the picker — so the roll was a dead
 * end at exactly the moment she had found the person she was looking for.
 *
 * The summary comes from the row that was already on screen, so the dialog has
 * content the instant it opens; the detail request adds conduct standing and
 * the recent behaviour record underneath when it lands. A failed request
 * leaves the summary standing rather than emptying the dialog.
 *
 * "Report an incident" carries the student through in the URL, so the incident
 * form opens with them already selected — and survives a reload, which passing
 * the object through router state would not.
 */

// Mirrors apps.student.medical.MEDICAL_FLAGS; the server drops any other code.
const MEDICAL_FLAGS = ['asthma', 'epilepsy', 'diabetes_insulin', 'severe_allergy', 'sickle_cell', 'heart_condition', 'other']

const REPORT_TONE = {
    incident:    'warning',
    warning:     'warning',
    positive:    'positive',
    achievement: 'positive',
}

const CONDUCT_TONE = {
    a: 'excellent', excellent: 'excellent',
    b: 'good',      good:      'good',
    c: 'fair',      fair:      'fair',
    d: 'poor',      poor:      'poor',
}

function Field({ label, value }) {
    return (
        <div className="stu-modal-field">
            <span className="stu-modal-field-label">{label}</span>
            <span className="stu-modal-field-value">{value || '-'}</span>
        </div>
    )
}

export function MatronStudentModal({ student, onClose, onMedicalChange }) {
    const { t } = useTranslation()
    const toast = useToast()
    const [detail, setDetail] = useState(null)
    const [loading, setLoading] = useState(true)
    const [flags, setFlags] = useState(student?.medicalFlags || [])
    const [savingFlags, setSavingFlags] = useState(false)

    useEffect(() => {
        if (!student?.id) { setLoading(false); return }
        let cancelled = false
        setLoading(true)
        getMatronStudent(student.id)
            .then(data => { if (!cancelled) { setDetail(data); if (data.medical_flags) setFlags(data.medical_flags) } })
            // The summary above is already rendered from the row; losing the
            // record below is not worth blanking the dialog for.
            .catch(() => {})
            .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [student?.id])

    if (!student) return null

    function toggleFlag(code) {
        setFlags(f => (f.includes(code) ? f.filter(x => x !== code) : [...f, code]))
    }

    async function saveFlags() {
        setSavingFlags(true)
        try {
            const saved = await updateMatronMedical(student.id, { medical_flags: flags })
            setFlags(saved.medical_flags)
            onMedicalChange?.(student.id, saved.medical_flags)
            toast.success(t('matron.medical.saved'))
        } catch (e) {
            toast.error(errorMessage(e, t('matron.medical.saveFailed')))
        } finally {
            setSavingFlags(false)
        }
    }

    const conduct = detail?.conduct_grade
    const conductTone = CONDUCT_TONE[String(conduct || '').toLowerCase()] || ''
    const incidents = detail?.recent_incidents ?? []

    return (
        <Modal
            title={student.name}
            icon="person"
            size="wide"
            onClose={onClose}
            footer={
                <>
                    <button className="btn btn-outline" onClick={onClose}>{t('common.close')}</button>
                    <Link
                        to={`/matron/incidents?student=${encodeURIComponent(student.id)}`}
                        className="btn btn-primary"
                    >
                        <span className="material-symbols-rounded icon-sm" aria-hidden="true">report</span>
                        {t('matron.students.reportIncidentFor')}
                    </Link>
                </>
            }
        >
            <div className="stu-modal-head">
                <div className="stu-av stu-modal-av">{student.initials}</div>
                <div>
                    <div className="stu-modal-name">{student.name}</div>
                    <div className="stu-modal-sub">
                        {student.studentCode}
                        {student.classBadge && <> &middot; {student.classBadge}</>}
                    </div>
                </div>
                {conduct && (
                    <span className={`conduct-badge ${conductTone}`}>{conduct}</span>
                )}
            </div>

            <div className="stu-modal-grid">
                <Field label={t('common.class')}        value={student.classBadge || classLabel(student.year, student.classLetter)} />
                <Field label={t('common.dormitory')}    value={student.dormitory} />
                <Field label={t('common.room')}         value={student.room} />
                <Field label={t('matron.students.bed')} value={detail?.bed_number} />
                <Field label={t('common.boardingType')} value={student.boardingType} />
                <Field label={t('common.admissionNo')}  value={student.studentCode} />
            </div>

            <h3 className="stu-modal-section">{t('matron.medical.title')}</h3>
            <p className="empty-note">{t('matron.medical.hint')}</p>
            <div className="u-row u-wrap">
                {MEDICAL_FLAGS.map(code => (
                    <label key={code} className="form-check">
                        <input type="checkbox" checked={flags.includes(code)} onChange={() => toggleFlag(code)} />
                        <span>{t(`matron.medical.flags.${code}`)}</span>
                    </label>
                ))}
            </div>
            <button className="btn btn-outline btn-sm" onClick={saveFlags} disabled={savingFlags}>
                {t('matron.medical.save')}
            </button>

            <h3 className="stu-modal-section">{t('matron.students.recentRecord')}</h3>
            {loading ? (
                <SkeletonRowList items={3} listClassName="stu-modal-record" itemClassName="stu-modal-record-row"
                    iconClassName="incident-type-tag" mainClassName="stu-modal-record-body" figure={false} />
            ) : incidents.length === 0 ? (
                <p className="empty-note">{t('matron.students.noRecord')}</p>
            ) : (
                <ul className="stu-modal-record">
                    {incidents.map(r => (
                        <li key={r.id} className="stu-modal-record-row">
                            <span className={`incident-type-tag ${REPORT_TONE[r.report_type] || 'warning'}`}>
                                {r.severity || r.report_type}
                            </span>
                            <div className="stu-modal-record-body">
                                <div className="stu-modal-record-title">{r.title}</div>
                                <div className="stu-modal-record-meta">
                                    {r.date}
                                    {r.reported_by && <> &middot; {r.reported_by}</>}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    )
}
