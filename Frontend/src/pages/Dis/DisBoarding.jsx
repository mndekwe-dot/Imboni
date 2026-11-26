import { SkeletonLine } from '../../components/ui/Skeleton'
import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { DataTable } from '../../components/ui/DataTable'
import { disNavItems, disSecondaryItems } from './disNav'
import { DormPlannerTab } from './DormPlannerTab'
import { ExeatTab } from './ExeatTab'
import { BedGridTab } from './BedGridTab'
import {
    getDisBoarding, createDisBoarding, patchDisBoarding, deleteDisBoarding,
    getDisFacilities, getDisOccupancy,
    searchDisStudents,
} from '../../api/discipline'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/discipline.css'
import '../../styles/tables.css'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { StatCard } from '../../components/layout/StatCard'
import { TabGroup } from '../../components/ui/TabGroup'
import { StudentSearchPicker } from '../../components/ui/StudentSearchPicker'
import { useToast } from '../../context/ToastContext'
import { errorMessage, partialLoad } from '../../utils/errors'
import { ModalOverlay } from '../../components/ui/ModalOverlay'

const BOARDING_TYPE_LABEL = {
    full_boarder:   'Full Boarder',
    weekly_boarder: 'Weekly Boarder',
    day_scholar:    'Day Scholar',
}

const BOARDING_TYPE_OPTIONS = [
    { value: 'full_boarder',   label: 'Full Boarder'   },
    { value: 'weekly_boarder', label: 'Weekly Boarder' },
    { value: 'day_scholar',    label: 'Day Scholar'    },
]

// ── Boarding Modal (Add / Edit) ───────────────────────────────────────────────

function BoardingModal({ record, dormitories, onClose, onSave }) {
    const { t } = useTranslation()
    const isEditing = !!record

    // Student search handled by shared StudentSearchPicker
    const [selectedStudent, setSelectedStudent] = useState(
        record ? { id: null, name: record.student_name, student_id: record.student_id } : null
    )

    const [form, setForm] = useState({
        dormitory:    record?.dormitory     || (dormitories[0]?.name || ''),
        room_number:  record?.room_number   || '',
        bed_number:   record?.bed_number    || '',
        boarding_type:record?.boarding_type || 'full_boarder',
        check_in_date:record?.check_in_date || '',
        notes:        record?.notes         || '',
    })
    const [saving, setSaving] = useState(false)
    const [error,  setError]  = useState(null)

    useEffect(() => {
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = '' }
    }, [])

    function handleChange(e) {
        const { name, value } = e.target
        setForm(prev => ({ ...prev, [name]: value }))
    }

    async function handleSave() {
        if (!isEditing && !selectedStudent) { setError(t('common.selectStudentRequired')); return }
        if (!form.dormitory)     { setError(t('common.selectDormitoryRequired'));    return }
        if (!form.room_number)   { setError(t('dis.boarding.roomRequired'));      return }
        if (!form.check_in_date) { setError(t('dis.boarding.checkInRequired'));    return }
        setSaving(true); setError(null)
        try {
            const data = {
                dormitory:     form.dormitory,
                room_number:   form.room_number,
                bed_number:    form.bed_number,
                boarding_type: form.boarding_type,
                check_in_date: form.check_in_date,
                notes:         form.notes,
            }
            if (!isEditing) data.student_id = selectedStudent.id
            await onSave(data)
        } catch(e) {
            setError(e?.response?.data?.error || t('common.genericSaveFailed'))
        } finally { setSaving(false) }
    }

    const cls = selectedStudent
        ? `${selectedStudent.grade || ''}${selectedStudent.section || ''}`
        : record ? `${record.grade || ''}${record.section || ''}` : ''

    return (
        <ModalOverlay onClose={onClose}>
            <div className="modal-box modal-box-sm" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-header-left">
                        <span className="material-symbols-rounded disc-modal-icon" aria-hidden="true">
                            {isEditing ? 'edit' : 'hotel'}
                        </span>
                        <h2 className="modal-title">{isEditing ? t('common.edit') : t('dis.boarding.assign')}</h2>
                    </div>
                    <button className="btn-icon-clean" onClick={onClose} aria-label={t('common.close')}><span className="material-symbols-rounded" aria-hidden="true">close</span></button>
                </div>

                <div className="modal-body">

                    {/* Student selector */}
                    {isEditing ? (
                        <div className="form-group">
                            <label className="form-label">{t('common.student')}</label>
                            <div className="dis-student-box">
                                {record.student_name}
                                {cls && <span className="class-chip dis-chip-inline">{cls}</span>}
                            </div>
                        </div>
                    ) : (
                        <StudentSearchPicker
                            value={selectedStudent}
                            onChange={setSelectedStudent}
                            fetchStudents={searchDisStudents}
                            required
                        />
                    )}

                    {/* Dormitory + boarding type */}
                    <div className="form-row-2">
                        <div className="form-group">
                            <label className="form-label">{t('common.dormitory')} *</label>
                            <select className="form-input" name="dormitory" value={form.dormitory} onChange={handleChange}>
                                <option value="">{t('dis.boarding.selectDormitory')}</option>
                                {dormitories.length > 0 ? (() => {
                                    // Group by section_name; fall back to flat list if no sections
                                    const sectionNames = [...new Set(dormitories.map(d => d.section_name).filter(Boolean))]
                                    const ungrouped    = dormitories.filter(d => !d.section_name)
                                    if (sectionNames.length === 0) {
                                        return dormitories.map(d => (
                                            <option key={d.id} value={d.name}>{d.name}{d.capacity ? ` (cap. ${d.capacity})` : ''}</option>
                                        ))
                                    }
                                    return (
                                        <>
                                            {sectionNames.map(sec => (
                                                <optgroup key={sec} label={sec}>
                                                    {dormitories.filter(d => d.section_name === sec).map(d => (
                                                        <option key={d.id} value={d.name}>{d.name}{d.capacity ? ` (cap. ${d.capacity})` : ''}</option>
                                                    ))}
                                                </optgroup>
                                            ))}
                                            {ungrouped.map(d => (
                                                <option key={d.id} value={d.name}>{d.name}{d.capacity ? ` (cap. ${d.capacity})` : ''}</option>
                                            ))}
                                        </>
                                    )
                                })() : (
                                    <option value="" disabled>{t('dis.boarding.noDormitories')}</option>
                                )}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('dis.boarding.typeRequired')}</label>
                            <select className="form-input" name="boarding_type" value={form.boarding_type} onChange={handleChange}>
                                {BOARDING_TYPE_OPTIONS.map(o => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Room + bed */}
                    <div className="form-row-2">
                        <div className="form-group">
                            <label className="form-label">{t('common.roomNumber')} *</label>
                            <input className="form-input" name="room_number" value={form.room_number} onChange={handleChange} placeholder="e.g. 12A"  aria-label="e.g. 12A"/>
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('modals.dormitory.bedsPerRoom')}</label>
                            <input className="form-input" name="bed_number" value={form.bed_number} onChange={handleChange} placeholder="e.g. 3"  aria-label="e.g. 3"/>
                        </div>
                    </div>

                    {/* Check-in date */}
                    <div className="form-group">
                        <label className="form-label">{t('dis.boarding.checkInRequired')}</label>
                        <input className="form-input" type="date" name="check_in_date" value={form.check_in_date} onChange={handleChange} />
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t('common.notesOptionalLabel')}</label>
                        <input className="form-input" name="notes" value={form.notes} onChange={handleChange} placeholder={t('dis.boarding.notesPlaceholder')}  aria-label={t('dis.boarding.notesPlaceholder')}/>
                    </div>

                    {error && <p className="dis-modal-err">{error}</p>}
                </div>

                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('common.cancel')}</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving || (!isEditing && !selectedStudent)}>
                        <span className="material-symbols-rounded" aria-hidden="true">{isEditing ? 'save' : 'hotel'}</span>
                        {saving ? t('common.saving') : isEditing ? t('common.saveChanges') : t('dis.boarding.assign')}
                    </button>
                </div>
            </div>
        </ModalOverlay>
    )
}

// ── Boarding Row ──────────────────────────────────────────────────────────────

function BoardingRow({ record, dormSectionMap, onEdit, onDelete }) {
    const { t } = useTranslation()
    const [confirmDelete, setConfirmDelete] = useState(false)
    const { student_name, student_id, grade, section, dormitory, room_number, bed_number, boarding_type, check_in_date } = record
    const cls         = `${grade || ''}${section || ''}`
    const sectionName = dormSectionMap?.[dormitory] || null

    return (
        <tr>
            <td><strong>{student_name}</strong></td>
            <td><span className="class-chip">{cls}</span></td>
            <td className="text-muted">{student_id}</td>
            <td>
                <span className="disc-badge">{dormitory}</span>
                {sectionName && <div className="dis-dorm-sec">{sectionName}</div>}
            </td>
            <td className="text-muted">Room {room_number}{bed_number ? ` · Bed ${bed_number}` : ''}</td>
            <td>{BOARDING_TYPE_LABEL[boarding_type] || boarding_type}</td>
            <td className="text-muted">{check_in_date || '-'}</td>
            <td className="action-cell">
                {confirmDelete ? (
                    <>
                        <span className="remove-confirm-text">{t('common.removeConfirm')}</span>
                        <button className="btn btn-primary btn-sm" onClick={() => onDelete(record.id)}>Yes</button>
                        <button className="btn btn-outline btn-sm" onClick={() => setConfirmDelete(false)}>No</button>
                    </>
                ) : (
                    <>
                        <button className="btn btn-outline btn-sm" onClick={() => onEdit(record)} aria-label={t('common.edit')}>
                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">edit</span>
                        </button>
                        <button className="btn btn-outline btn-sm dis-btn-del" onClick={() => setConfirmDelete(true)} aria-label={t('common.delete')}>
                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">delete</span>
                        </button>
                    </>
                )}
            </td>
        </tr>
    )
}

// ── Main Page ─────────────────────────────────────────────────────────────────


/* The Records tab while it loads, from its own parts: the occupancy card under
   its real title with dormitory tiles (name, count, bar, beds free) as bars,
   the filter bar with its real controls, and the students table under its real
   title and columns. Replaced whole, so nothing on screen is pushed. */
function BoardingRecordsSkeleton() {
    const { t } = useTranslation()
    return (
        <>
            <div className="card mb-1-5" aria-hidden="true">
                <div className="card-header">
                    <h2 className="card-title">
                        <span className="material-symbols-rounded dis-inline-icon">hotel</span>
                        {t('dis.boarding.occupancy')}
                    </h2>
                    <span className="dis-occ-note"><SkeletonLine width="9rem" /></span>
                </div>
                <div className="card-content">
                    <div className="dis-occ-grid">
                        {Array.from({ length: 4 }, (_, i) => (
                            <div key={i} className="dis-occ-card">
                                <div className="dis-occ-row">
                                    <div><span className="dis-occ-name"><SkeletonLine width="5rem" /></span></div>
                                    <span className="dis-occ-count"><SkeletonLine width="2.5rem" /></span>
                                </div>
                                <div className="progress dis-occ-bar"><div className="progress-bar" style={{ width: '0%' }} /></div>
                                <div className="dis-occ-free"><SkeletonLine width="4.5rem" /></div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div className="card mb-1-5" aria-hidden="true">
                <div className="card-content dis-filter-bar">
                    <select className="form-input dis-filter-select" disabled tabIndex={-1}>
                        <option>{t('common.allDormitories')}</option>
                    </select>
                    <span className="btn btn-primary">
                        <span className="material-symbols-rounded">add</span> {t('dis.boarding.assign')}
                    </span>
                </div>
            </div>
            <DataTable loading loadingLabel={t('dis.boarding.loading')} skeletonAvatar data={[]}
                title={t('dis.boarding.students')} renderRow={() => null}
                columns={[
                    t('common.student'), t('common.class'), t('common.admissionNo'),
                    t('common.dormitory'), t('dis.boarding.roomBed'), t('common.type'),
                    t('dis.boarding.checkIn'), t('common.actions'),
                ]} />
        </>
    )
}

export function DisBoarding() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const sessionUser = useSessionUser()
    const [students,     setStudents]     = useState([])
    const [dormitories,  setDormitories]  = useState([])
    const [loading,      setLoading]      = useState(true)
    const [filter,       setFilter]       = useState('all')
    const [showModal,    setShowModal]    = useState(false)
    const [editingRecord,setEditingRecord]= useState(null)
    const [occupancy,    setOccupancy]    = useState(null)
    const [tab,          setTab]          = useState('records')

    const loadBoarding = useCallback(() => (
        Promise.all([
            getDisBoarding(),
            getDisFacilities({ type: 'dormitory' }),
            getDisOccupancy().catch(partialLoad(toast, null)),
        ]).then(([boarding, dorms, occ]) => {
            setStudents(Array.isArray(boarding) ? boarding : [])
            setDormitories(Array.isArray(dorms) ? dorms : [])
            setOccupancy(occ)
        })
    ), [toast])

    useEffect(() => {
        loadBoarding().catch(e => toast.error(errorMessage(e, "Could not load this page's data."))).finally(() => setLoading(false))
    }, [loadBoarding, toast])

    // Section-grouped filter data
    const sectionNames  = [...new Set(dormitories.map(d => d.section_name).filter(Boolean))]
    const sectionGroups = sectionNames.map(sec => ({
        name:  sec,
        dorms: dormitories.filter(d => d.section_name === sec),
    }))
    const unsectionedDorms = dormitories.filter(d => !d.section_name)

    // Fallback flat names when no facility data
    const fallbackNames = dormitories.length === 0
        ? [...new Set(students.map(s => s.dormitory).filter(Boolean))].sort()
        : []

    // Map: dormitory name → section name (for table display)
    const dormSectionMap = Object.fromEntries(
        dormitories.filter(d => d.section_name).map(d => [d.name, d.section_name])
    )

    const visible = filter === 'all'
        ? students
        : students.filter(s => s.dormitory === filter)

    const stats = [
        { iconClass: 'info',    icon: 'home',            value: students.filter(s => s.boarding_type === 'full_boarder').length,   label: t('common.fullBoarders')   },
        { iconClass: 'warning', icon: 'weekend',         value: students.filter(s => s.boarding_type === 'weekly_boarder').length, label: t('common.weeklyBoarders')    },
        { iconClass: 'success', icon: 'directions_walk', value: students.filter(s => s.boarding_type === 'day_scholar').length,    label: t('common.dayScholars')       },
        { iconClass: '',        icon: 'groups',          value: students.length,                                                   label: t('common.totalStudents')  },
    ]

    async function handleCreate(data) {
        const created = await createDisBoarding(data)
        setStudents(prev => [created, ...prev])
        setShowModal(false)
    }

    async function handleUpdate(data) {
        const updated = await patchDisBoarding(editingRecord.id, data)
        setStudents(prev => prev.map(s => s.id === editingRecord.id ? updated : s))
        setEditingRecord(null)
    }

    async function handleDelete(id) {
        await deleteDisBoarding(id)
        setStudents(prev => prev.filter(s => s.id !== id))
    }

    return (
        <>
            {(showModal || editingRecord) && (
                <BoardingModal
                    record={editingRecord || null}
                    dormitories={dormitories}
                    onClose={() => { setShowModal(false); setEditingRecord(null) }}
                    onSave={editingRecord ? handleUpdate : handleCreate}
                />
            )}

            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={disNavItems} secondaryItems={disSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader title={t('dis.boarding.title')} subtitle={t('dis.boarding.subtitle')} {...sessionUser} notifications={liveNotifications} onNotificationRead={markRead} />

                    <DashboardContent>

                        <div className="portal-stat-grid">
                            {stats.map((s, i) => (
                                <StatCard loading={loading} key={i} icon={s.icon} value={loading ? '-' : s.value} label={s.label} colorClass={s.iconClass} />
                            ))}
                        </div>

                        {/* The shared tab bar. This was `.rpt-tab-bar`, a
                            third tab style that existed on this page alone —
                            an underlined row, while Student Life used the
                            raised chips and DisStudents used filter pills. */}
                        <TabGroup
                            tabs={[
                                { key: 'records', label: t('dis.boarding.records'),     icon: 'hotel' },
                                { key: 'planner', label: t('dis.boarding.dormPlanner'), icon: 'auto_awesome' },
                                { key: 'beds',    label: t('dis.boarding.floorPlan'),    icon: 'bed' },
                                { key: 'exeat',   label: t('dis.boarding.exeat'),       icon: 'badge' },
                            ]}
                            value={tab}
                            onChange={setTab}
                            label={t('dis.boarding.title')}
                            idPrefix="dis-boarding-"
                        />

                        {tab === 'beds' && <BedGridTab />}

                        {tab === 'exeat' && <ExeatTab />}

                        {tab === 'planner' && (
                            <DormPlannerTab
                                onCommitted={() => loadBoarding().catch(e => toast.error(errorMessage(e, "Could not load this page's data.")))}
                            />
                        )}

                        {/* One skeleton for the whole tab until its data is in. The
                            occupancy card used to arrive ABOVE a filter bar and
                            table already on screen, shoving both ~200px down. */}
                        {tab === 'records' && loading && <BoardingRecordsSkeleton />}

                        {tab === 'records' && !loading && <>

                        {occupancy && occupancy.dormitories.length > 0 && (
                            <div className="card mb-1-5">
                                <div className="card-header">
                                    <h2 className="card-title">
                                        <span className="material-symbols-rounded dis-inline-icon" aria-hidden="true">hotel</span>
                                        {t('dis.boarding.occupancy')}
                                    </h2>
                                    <span className="dis-occ-note">
                                        {t('dis.boarding.occupancySummary', {
                                            boarders: occupancy.total_boarders,
                                            beds: occupancy.total_capacity,
                                        })}
                                        {occupancy.unassigned > 0
                                            && ` · ${t('dis.boarding.unassignedCount', { count: occupancy.unassigned })}`}
                                    </span>
                                </div>
                                <div className="card-content">
                                    <div className="dis-occ-grid">
                                        {occupancy.dormitories.map(d => {
                                            const pct = d.occupancy_pct
                                            const state = pct == null ? '' : pct >= 95 ? 'is-danger' : pct >= 80 ? 'is-warning' : 'is-success'
                                            return (
                                                <div key={d.id} className="dis-occ-card">
                                                    <div className="dis-occ-row">
                                                        <div>
                                                            <span className="dis-occ-name">{d.name}</span>
                                                            {d.section_name && (
                                                                <span className="dis-occ-sec">{d.section_name}</span>
                                                            )}
                                                        </div>
                                                        <span className={`dis-occ-count ${state}`}>
                                                            {d.capacity ? `${d.occupied}/${d.capacity}` : `${d.occupied}`}
                                                        </span>
                                                    </div>
                                                    <div className="progress dis-occ-bar">
                                                        <div
                                                            className={`progress-bar ${state}`}
                                                            style={{ width: pct != null ? `${Math.min(100, pct)}%` : '0%' }}
                                                        />
                                                    </div>
                                                    <div className="dis-occ-free">
                                                        {d.capacity
                                                            ? d.available === 0
                                                                ? t('common.full')
                                                                : t('dis.boarding.bedsFree', { count: d.available })
                                                            : t('dis.boarding.noCapacity')}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="card mb-1-5">
                            <div className="card-content dis-filter-bar">
                                <select
                                    className="form-input dis-filter-select"
                                    value={filter}
                                    onChange={e => setFilter(e.target.value)}
                                >
                                    <option value="all">{t('common.allDormitories')}</option>
                                    {sectionGroups.map(({ name: secName, dorms }) => (
                                        <optgroup key={secName} label={secName}>
                                            {dorms.map(d => (
                                                <option key={d.name} value={d.name}>{d.name}{d.capacity ? ` (${t('dis.boarding.capShort', { count: d.capacity })})` : ''}</option>
                                            ))}
                                        </optgroup>
                                    ))}
                                    {unsectionedDorms.map(d => (
                                        <option key={d.name} value={d.name}>{d.name}{d.capacity ? ` (${t('dis.boarding.capShort', { count: d.capacity })})` : ''}</option>
                                    ))}
                                    {fallbackNames.map(n => (
                                        <option key={n} value={n}>{n}</option>
                                    ))}
                                </select>

                                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                                    <span className="material-symbols-rounded" aria-hidden="true">add</span> {t('dis.boarding.assign')}
                                </button>
                            </div>
                        </div>

                        <DataTable
                            loading={loading}
                            loadingLabel={t('dis.boarding.loading')}
                            skeletonAvatar
                            title={t('dis.boarding.students')}
                            data={visible}
                            columns={[
                                t('common.student'), t('common.class'), t('common.admissionNo'),
                                t('common.dormitory'), t('dis.boarding.roomBed'), t('common.type'),
                                t('dis.boarding.checkIn'), t('common.actions'),
                            ]}
                            renderRow={(r, i) => (
                                <BoardingRow
                                    key={r.id || i}
                                    record={r}
                                    dormSectionMap={dormSectionMap}
                                    onEdit={setEditingRecord}
                                    onDelete={handleDelete}
                                />
                            )}
                            emptyIcon="hotel"
                            emptyTitle={t('dis.boarding.noRecords')}
                            emptyDesc={filter === 'all' ? t('dis.boarding.noRecordsDesc') : t('dis.boarding.noStudentsIn', { section: filter })}
                            onClearFilters={filter !== 'all' ? () => setFilter('all') : undefined}
                        />

                        </>}

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
