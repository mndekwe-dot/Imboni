import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { studentNavItems, studentSecondaryItems } from './studentNav'
import { getStudentProfile, getStudentResults, getStudentAssessments } from '../../api/student'
import { formatDateShort } from '../../utils/date'
import {
    ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/student.css'
import { useToast } from '../../context/ToastContext'
import { partialLoad } from '../../utils/errors'
import { SkeletonFramedTable, SkeletonLine } from '../../components/ui/Skeleton'

// DRF paginates by default (PageNumberPagination, PAGE_SIZE 20), so list
// endpoints answer with { count, next, previous, results } rather than a bare
// array. APIView endpoints return the array directly. Normalise both.
const asList = data => (Array.isArray(data) ? data : (data?.results ?? []))

function gradeClass(grade) {
    if (!grade) return ''
    const g = grade.charAt(0)
    if (g === 'A') return 'grade-a'
    if (g === 'B') return 'grade-b'
    if (g === 'C') return 'grade-c'
    return 'grade-d'
}

function gradeBadgeStyle(grade) {
    if (!grade) return {}
    const g = grade.charAt(0)
    if (g === 'A') return { background: 'var(--success-light)', color: 'var(--success)' }
    if (g === 'B') return { background: 'var(--student-light)', color: 'var(--student)' }
    if (g === 'C') return { background: 'var(--warning-light)', color: 'var(--warning)' }
    return { background: 'var(--destructive-light)', color: 'var(--destructive)' }
}

function scoreToWidth(score) {
    return `${Math.min(Math.max(score || 0, 0), 100)}%`
}

/* Results while they load: the term tabs, the summary tiles and the subject
   grade cards, each the real markup with bars where the figures go. */
function ResultsSkeleton({ label }) {
    const { t } = useTranslation()
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{label}</span>
            <div className="toolbar-card w-fit" aria-hidden="true">
                {[0, 1].map(i => <span key={i} className="term-tab"><SkeletonLine width="4rem" /></span>)}
            </div>
            <div className="results-summary-grid" aria-hidden="true">
                {[0, 1, 2, 3].map(i => (
                    <div key={i} className="result-summary-card">
                        <div className="result-summary-value"><SkeletonLine width="3rem" /></div>
                        <div className="result-summary-label"><SkeletonLine width="5rem" /></div>
                    </div>
                ))}
            </div>
            <div className="subject-grades-grid" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="subject-grade-card">
                        <div className="subject-grade-top">
                            <span className="subject-name-label"><SkeletonLine width={`${5 + (i % 3) * 2}rem`} /></span>
                            <span className="grade-badge"><SkeletonLine width="1.25rem" /></span>
                        </div>
                        <div className="grade-bar-wrap"><div className="grade-bar" style={{ width: '0%' }}></div></div>
                        <div className="grade-meta"><span><SkeletonLine width="2.5rem" /></span></div>
                    </div>
                ))}
            </div>
            <div className="card" aria-hidden="true">
                <div className="card-header"><h3 className="card-title">{t('student.results.breakdown')}</h3></div>
                <div className="card-content">
                    <SkeletonFramedTable quiet wrapClassName="table-responsive" rows={4} headers={[
                        t('common.subject'), t('student.results.assessment'), t('student.results.max'),
                        t('common.score'), '%', t('common.grade'), t('common.date'),
                    ]} />
                </div>
            </div>
        </>
    )
}

function ResultSummaryCard({ value, label, color }) {
    return (
        <div className="result-summary-card">
            <div className="result-summary-value" style={color ? { color } : {}}>{value}</div>
            <div className="result-summary-label">{label}</div>
        </div>
    )
}

function SubjectGradeCard({ subject, grade, final_score }) {
    const gc = gradeClass(grade)
    const width = scoreToWidth(final_score)
    return (
        <div className={`subject-grade-card ${gc}`}>
            <div className="subject-grade-top">
                <span className="subject-name-label">{subject}</span>
                <span className="grade-badge">{grade || '-'}</span>
            </div>
            <div className="grade-bar-wrap">
                <div className="grade-bar" style={{ width }}></div>
            </div>
            <div className="grade-meta">
                <span>{`${final_score != null ? `${final_score}%` : '-'}`}</span>
            </div>
        </div>
    )
}

function AssessmentRow({ subject_name, title, max_score, score_obtained, percentage, grade, date }) {
    const pct = percentage != null ? `${parseFloat(percentage).toFixed(0)}%` : '-'
    const dateStr = date ? formatDateShort(date) : '-'
    return (
        <tr>
            <td><strong>{subject_name}</strong></td>
            <td>{title}</td>
            <td>{max_score != null ? parseInt(max_score) : '-'}</td>
            <td>{score_obtained != null ? parseInt(score_obtained) : '-'}</td>
            <td>{pct}</td>
            <td><span className="badge" style={gradeBadgeStyle(grade)}>{grade || '-'}</span></td>
            <td>{dateStr}</td>
        </tr>
    )
}

export function StudentResults() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const [profile,     setProfile]     = useState(null)
    const [terms,       setTerms]       = useState([])
    const [assessments, setAssessments] = useState([])
    const [activeTerm,  setActiveTerm]  = useState(null)
    const [loading,     setLoading]     = useState(true)
    const [subjectFilter, setSubjectFilter] = useState('all')

    const storedUser = JSON.parse(localStorage.getItem('imboni_user') || '{}')
    const firstName  = storedUser.first_name || ''
    const lastName   = storedUser.last_name  || ''
    const fullName   = storedUser.full_name  || `${firstName} ${lastName}`.trim()
    const initials   = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase()

    useEffect(() => {
        Promise.all([
            getStudentProfile().catch(partialLoad(toast, null)),
            getStudentResults().catch(partialLoad(toast, [])),
        ]).then(([prof, results]) => {
            const termList = asList(results)
            setProfile(prof)
            setTerms(termList)
            if (termList.length) setActiveTerm(termList[0].term_id)

            if (prof?.student_id) {
                return getStudentAssessments(prof.student_id).catch(partialLoad(toast, []))
            }
            return []
        }).then(ass => {
            setAssessments(asList(ass))
        }).finally(() => setLoading(false))
    }, [toast])

    const gradeSection = profile ? `${profile.grade}${profile.section}` : ''
    const userRole     = gradeSection
        ? `${t('roles.student')} · ${gradeSection}`
        : t('roles.student')

    const activeTData = terms.find(term => term.term_id === activeTerm) || terms[0]
    const subjects    = activeTData?.subjects || []

    const avgScore = activeTData?.average_score
    const numSubjects = subjects.length

    const summaryStats = [
        { value: avgScore != null ? `${avgScore}%` : '-', label: t('student.results.averageScore'), color: 'var(--student)' },
        { value: numSubjects || '-',                        label: t('student.results.subjectsTaken'), color: 'var(--accent)'  },
        { value: activeTData?.term || '-',                  label: t('common.term'),                  color: null             },
        { value: activeTData?.year || '-',                  label: t('student.results.year'),         color: 'var(--success)' },
    ]

    // Each assessment carries its term, so the table follows the term tab; the
    // subject list is whatever the student was assessed in for that term.
    const inTerm = assessments.filter(a => !a.term_id || a.term_id === (activeTData?.term_id))
    const assessedSubjects = [...new Set(inTerm.map(a => a.subject_name).filter(Boolean))].sort()
    const termAssessments = subjectFilter === 'all' ? inTerm : inTerm.filter(a => a.subject_name === subjectFilter)

    // Term-over-term average, oldest first (terms arrive newest-first)
    const trendData = [...terms]
        .reverse()
        .filter(term => term.average_score != null)
        .map(term => ({
            label: term.year && !String(term.term).includes(String(term.year))
                ? `${term.term} ${term.year}`
                : term.term,
            average: term.average_score,
        }))

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={studentNavItems} secondaryItems={studentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('student.results.title')}
                        subtitle={gradeSection
                            ? t('student.results.subtitleWithClass', { class: gradeSection })
                            : t('student.results.subtitle')}
                        userName={fullName}
                        userRole={userRole}
                        userInitials={initials}
                        avatarClass="student-av"
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>

                        {loading ? (
                            <ResultsSkeleton label={t('student.results.loading')} />
                        ) : terms.length === 0 ? (
                            <p className="u-pad u-muted">{t('student.results.empty')}</p>
                        ) : (
                            <>
                                {/* Term tabs */}
                                <div className="toolbar-card w-fit">
                                    {terms.map(t => (
                                        <button
                                            key={t.term_id}
                                            className={`term-tab${activeTerm === t.term_id ? ' active' : ''}`}
                                            onClick={() => { setActiveTerm(t.term_id); setSubjectFilter('all') }}
                                        >
                                            {t.term}
                                        </button>
                                    ))}
                                </div>

                                {/* Summary stats */}
                                <div className="results-summary-grid">
                                    {summaryStats.map((s, i) => (
                                        <ResultSummaryCard key={i} {...s} />
                                    ))}
                                </div>

                                {/* Term-over-term trend */}
                                {trendData.length >= 2 && (
                                    <div className="card u-mb">
                                        <div className="card-header">
                                            <h3 className="card-title">{t('student.results.averageOverTime')}</h3>
                                        </div>
                                        <div className="card-content results-chart-body">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <LineChart data={trendData} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                                    <XAxis dataKey="label" tickLine={false} axisLine={false}
                                                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                                                    <YAxis domain={[0, 100]} tickLine={false} axisLine={false}
                                                        tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                                                        tickFormatter={v => `${v}%`} />
                                                    <Tooltip
                                                        formatter={v => [`${v}%`, t('student.results.myAverage')]}
                                                        cursor={{ stroke: 'var(--border)', strokeWidth: 1 }}
                                                    />
                                                    <Line type="monotone" dataKey="average" name={t('student.results.myAverage')}
                                                        stroke="var(--info)" strokeWidth={2}
                                                        dot={{ r: 4, fill: 'var(--info)', strokeWidth: 2, stroke: 'var(--card, #fff)' }} />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>
                                )}

                                {/* Subject grade cards */}
                                {subjects.length > 0 && (
                                    <div className="subject-grades-grid">
                                        {subjects.map((s, i) => (
                                            <SubjectGradeCard key={i} {...s} />
                                        ))}
                                    </div>
                                )}

                                {/* Detailed assessment table */}
                                <div className="card">
                                    <div className="card-header">
                                        <h3 className="card-title">{t('student.results.breakdown')}</h3>
                                        <div className="u-row">
                                            {assessedSubjects.length > 1 && (
                                                <select className="form-select select-xs" value={subjectFilter}
                                                    aria-label={t('common.subject')}
                                                    onChange={e => setSubjectFilter(e.target.value)}>
                                                    <option value="all">{t('materials.allSubjects')}</option>
                                                    {assessedSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                                                </select>
                                            )}
                                            {activeTData && <span className="badge badge-student">{activeTData.term}</span>}
                                        </div>
                                    </div>
                                    <div className="card-content">
                                        {termAssessments.length === 0 ? (
                                            <p className="u-muted">{t(assessments.length > 0 && inTerm.length === 0 ? 'student.results.noAssessmentsTerm' : 'student.results.noAssessments')}</p>
                                        ) : (
                                            <div className="table-responsive">
                                                <table className="data-table">
                                                    <thead>
                                                        <tr>
                                                            <th>{t('common.subject')}</th><th>{t('student.results.assessment')}</th><th>{t('student.results.max')}</th>
                                                            <th>{t('common.score')}</th><th>%</th><th>{t('common.grade')}</th><th>{t('common.date')}</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {termAssessments.map((row, i) => (
                                                            <AssessmentRow key={i} {...row} />
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
