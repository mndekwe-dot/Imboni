import { useState, useEffect } from 'react'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { studentNavItems, studentSecondaryItems } from './studentNav'
import { getStudentProfile, getStudentDiscipline } from '../../api/student'
import { useSchoolSettings } from '../../hooks/useSchoolSetting'
import { formatSchoolDate } from '../../utils/date'
import { formatDate } from '../../utils/date'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/student.css'
import { StatCard } from '../../components/layout/StatCard'
import { useToast } from '../../context/ToastContext'
import { partialLoad } from '../../utils/errors'
import '../../styles/tables.css'

// The Student pages named colours (blue, teal, orange, amber, purple) where
// the rest of the app names meanings. purple was never even defined in
// student.css, so that tile rendered an unstyled icon. Mapped once here:
// brand-ish hues fall back to the portal accent, the rest to their family.
const TONE = { green: 'success', red: 'red', orange: 'warning', amber: 'warning',
               yellow: 'warning', blue: '', teal: '', purple: '' }

// Static school policy data — not from DB
const conductCategories = [
    { iconClass: 'orange', icon: 'checkroom',  title: 'Uniform & Appearance',     rules: [
        'Full school uniform must be worn every school day',
        'School tie required from Monday to Friday',
        'Hair must be natural: no dye, extensions, or elaborate styles',
        'No jewellery except a plain wristwatch',
        'Shoes must be plain black and well-polished',
    ]},
    { iconClass: 'amber',  icon: 'schedule',   title: 'Attendance & Punctuality', rules: [
        'Gates close at 7:25 AM; late arrival requires a late pass',
        'All absences must be explained by a signed parent/guardian note',
        'Minimum 85% attendance required per term',
        'Leaving school grounds requires written permission from administration',
    ]},
    { iconClass: 'green',  icon: 'school',     title: 'Academic Integrity',       rules: [
        'Cheating or copying in any assessment is a serious offence',
        'Plagiarism in assignments will result in a zero mark',
        'Electronic devices are not allowed in examinations',
        'All work submitted must be original and the student\'s own',
    ]},
    { iconClass: 'purple', icon: 'home',       title: 'Dormitory & Boarding',     rules: [
        'Lights out at 10:15 PM, no exceptions',
        'No visitors of the opposite gender in dormitories at any time',
        'Students are responsible for cleanliness of their rooms',
        'All personal valuables must be stored in locked trunks',
    ]},
    { iconClass: 'teal',   icon: 'devices',    title: 'Digital & Technology Use', rules: [
        'Personal phones are permitted after 4:30 PM only',
        'Phones must be surrendered to matron by 9:30 PM on school nights',
        'Social media posts that disparage the school or staff are prohibited',
        'School computers are for academic use only',
    ]},
    { iconClass: '',       icon: 'groups',     title: 'General Conduct',           rules: [
        'Bullying, harassment, or intimidation of any kind is strictly prohibited',
        'Students must address all staff respectfully at all times',
        'Damage to school property will result in repair costs and disciplinary action',
        'Possession of contraband (alcohol, tobacco, drugs) leads to immediate suspension',
    ]},
]

const appealSteps = [
    { num: 1, title: 'Submit Written Appeal',            desc: 'Write a formal appeal letter to the Director of Discipline within 48 hours of the decision' },
    { num: 2, title: 'Discipline Master Review Meeting', desc: 'Meet with the Director of Discipline to present your case and provide supporting evidence'    },
    { num: 3, title: 'Review Panel (if needed)',         desc: 'For serious cases, a panel of senior staff and parent representative will convene'            },
    { num: 4, title: 'Final Decision',                   desc: 'A written decision is communicated to the student and parent/guardian within 5 school days'  },
]

const TYPE_FILTER_TABS = ['All', 'Positive', 'Negative', 'Warning']

function typeMatch(report, filter) {
    if (filter === 'All')      return true
    if (filter === 'Positive') return report.report_type === 'positive' || report.report_type === 'achievement'
    if (filter === 'Negative') return report.report_type === 'incident'
    if (filter === 'Warning')  return report.report_type === 'warning'
    return true
}

function reportBadge(type) {
    switch (type) {
        case 'positive':    return { bg: 'var(--success-light)',     color: 'var(--success)',     label: 'Positive'    }
        case 'achievement': return { bg: 'var(--success-light)',     color: 'var(--success)',     label: 'Achievement' }
        case 'warning':     return { bg: 'rgba(245,158,11,0.12)',    color: 'var(--warning)',            label: 'Warning'     }
        case 'incident':    return { bg: 'var(--destructive-light)', color: 'var(--destructive)', label: 'Negative'    }
        default:            return { bg: '',                         color: '',                   label: type          }
    }
}

function DisciplineRow({ report }) {
    const badge  = reportBadge(report.report_type)
    const dateStr = report.date
        ? formatDate(report.date)
        : '-'
    return (
        <tr>
            <td>{dateStr}</td>
            <td><span className="badge" style={{ background: badge.bg, color: badge.color }}>{badge.label}</span></td>
            <td>{report.description}</td>
            <td>{report.reported_by || '-'}</td>
        </tr>
    )
}

function ConductCategory({ iconClass, icon, title, rules }) {
    return (
        <section className="conduct-category">
            <div className="conduct-category-header">
                <div className={`conduct-category-icon ${iconClass}`}>
                    <span className="material-symbols-rounded" aria-hidden="true">{icon}</span>
                </div>
                <span className="conduct-category-title">{title}</span>
            </div>
            <ul className="rule-list">
                {rules.map((rule, i) => <li key={i}>{rule}</li>)}
            </ul>
        </section>
    )
}

function AppealStep({ num, title, desc }) {
    return (
        <div className="appeal-step">
            <div className="appeal-step-num">{num}</div>
            <div className="appeal-step-text">
                <strong>{title}</strong>
                <span>{desc}</span>
            </div>
        </div>
    )
}

export function StudentDiscipline() {
    const toast = useToast()
    const { t } = useTranslation()
    const [profile,    setProfile]    = useState(null)
    const [discipline, setDiscipline] = useState(null)
    const [loading,    setLoading]    = useState(true)
    const [typeFilter, setTypeFilter] = useState('All')
    const { notifications: liveNotifications, markRead } = useNotifications()
    const { setting } = useSchoolSettings()

    const storedUser = JSON.parse(localStorage.getItem('imboni_user') || '{}')
    const firstName  = storedUser.first_name || ''
    const lastName   = storedUser.last_name  || ''
    const fullName   = storedUser.full_name  || `${firstName} ${lastName}`.trim()
    const initials   = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase()

    useEffect(() => {
        Promise.all([
            getStudentProfile().catch(partialLoad(toast, null)),
            getStudentDiscipline().catch(partialLoad(toast, null)),
        ]).then(([prof, disc]) => {
            setProfile(prof)
            setDiscipline(disc)
        }).finally(() => setLoading(false))
    }, [toast])

    const gradeSection = profile ? `${profile.grade}${profile.section}` : ''
    const userRole     = gradeSection
        ? `${t('roles.student')} · ${gradeSection}`
        : t('roles.student')

    const reports      = discipline?.reports      || []
    const conductGrade = discipline?.conduct_grade || '-'
    const conductLabel = discipline?.conduct_label || 'No grade yet'

    const positiveCount = reports.filter(r => r.report_type === 'positive' || r.report_type === 'achievement').length
    const negativeCount = reports.filter(r => r.report_type === 'incident').length
    const warningCount  = reports.filter(r => r.report_type === 'warning').length

    const conductStats = [
        { loading, iconClass: 'teal',  icon: 'verified',   value: loading ? '-' : conductGrade,    valueColor: 'var(--student)',     label: 'Conduct Grade'   },
        /* Counts of reports, not points: behaviour reports carry no points, so
           the "+1 / -0 Points" these tiles showed were a sign glued to a count,
           and the table's Points column printed "+", "-" or "W" per row. */
        { loading, iconClass: 'green', icon: 'thumb_up',   value: loading ? '-' : positiveCount, valueColor: 'var(--success)',  label: 'Positive Records' },
        { loading, iconClass: 'red',   icon: 'thumb_down', value: loading ? '-' : negativeCount, valueColor: 'var(--destructive)', label: 'Negative Records' },
        { loading, iconClass: 'blue',  icon: 'shield',     value: loading ? '-' : conductLabel,    valueColor: 'var(--primary)',     label: 'Current Standing'},
    ]

    const filteredReports = reports.filter(r => typeMatch(r, typeFilter))

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={studentNavItems} secondaryItems={studentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('nav.discipline')}
                        subtitle={t('student.discipline.subtitle')}
                        userName={fullName || 'Student'}
                        userRole={userRole}
                        userInitials={initials}
                        avatarClass="student-av"
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />

                    <DashboardContent>

                        {/* Conduct stat cards */}
                        <div className="portal-stat-grid mb-1-5">
                            {conductStats.map((stat, i) => (
                                <StatCard key={i} loading={stat.loading} icon={stat.icon} value={stat.value}
                                          label={stat.label} colorClass={TONE[stat.iconClass] ?? ''} />
                            ))}
                        </div>

                        {/* Discipline records */}
                        <div className="card mb-1-5">
                            <div className="card-header">
                                <h3 className="card-title">
                                    <span className="material-symbols-rounded" aria-hidden="true">history</span> My Discipline Records
                                </h3>
                                <div className="filter-tabs-bar mb-0 mt-0">
                                    {TYPE_FILTER_TABS.map(t => (
                                        <button
                                            key={t}
                                            className={`filter-tab${typeFilter === t ? ' active' : ''}`}
                                            onClick={() => setTypeFilter(t)}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="card-content">
                                {/* While loading, the real table frame with skeleton rows:
                                    a one-line "Loading…" that turned into a table
                                    pushed the Code of Conduct card ~160px down. */}
                                {!loading && filteredReports.length === 0 ? (
                                    <p className="u-muted">
                                        No {typeFilter.toLowerCase() !== 'all' ? typeFilter.toLowerCase() + ' ' : ''}records found.
                                    </p>
                                ) : (
                                    <div className="data-table-wrap framed">
                                        {/* Fixed columns: with automatic layout the widths were
                                            worked out from the skeleton bars, then again from the
                                            real text, and every column jumped sideways. */}
                                        <table className="data-table sdisc-table">
                                            <colgroup>
                                                <col className="sdisc-col-date" /><col className="sdisc-col-type" />
                                                <col /><col className="sdisc-col-by" />
                                            </colgroup>
                                            <thead>
                                                <tr>
                                                    <th>Date</th><th>Type</th><th>{t('common.description')}</th>
                                                    <th>{t('student.copy.issuedBy')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {loading
                                                    ? <SkeletonRows rows={3} cols={4} />
                                                    : filteredReports.map(r => <DisciplineRow key={r.id} report={r} />)}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* The policy panels below are static, but they wait for the
                            records: on a phone real rows wrap taller than skeleton
                            rows, and these panels were pushed down as they landed.
                            Drawn after, they are added beneath instead. */}
                        {!loading && <>
                        {/* Code of conduct — static school policy. One panel, the
                            same shape as the records above and the appeals below;
                            the categories are sections inside it. It used to be a
                            loose heading over six separate cards, so the one page
                            section read as six unrelated things. */}
                        <div className="card">
                            <div className="card-header">
                                <h3 className="card-title">
                                    <span className="material-symbols-rounded" aria-hidden="true">menu_book</span> Code of Conduct
                                </h3>
                            </div>
                            <div className="card-content">
                                <div className="conduct-rules-grid">
                                    {conductCategories.map(cat => <ConductCategory key={cat.title} {...cat} />)}
                                </div>
                            </div>
                        </div>

                        {/* Appeals process — static school policy */}
                        <div className="card mt-1-5">
                            <div className="card-header">
                                <h3 className="card-title">
                                    <span className="material-symbols-rounded" aria-hidden="true">balance</span> Appeals Process
                                </h3>
                            </div>
                            <div className="card-content">
                                <div className="appeal-steps">
                                    {appealSteps.map((step, i) => <AppealStep key={i} {...step} />)}
                                </div>
                            </div>
                        </div>
                        </>}

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
