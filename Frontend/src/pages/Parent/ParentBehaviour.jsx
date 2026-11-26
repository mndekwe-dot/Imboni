import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { ChildSwitcherBar } from './ChildSwitcherBar'
import { parentNavItems, parentSecondaryItems } from './parentNav'
import { getMyChildren, getChildBehaviourStats, getChildBehaviourReports } from '../../api/parent'
import { formatDateLong } from '../../utils/date'
import { useToast } from '../../context/ToastContext'
import { errorMessage, partialLoad } from '../../utils/errors'

const toList = d => Array.isArray(d) ? d : (d?.results ?? [])
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/parent.css'
import { SkeletonLine } from '../../components/ui/Skeleton'

function initials(name = '') {
    return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
}

function BehaviourStat({ cardClass, value, label, trend, trendClass, icon, iconClass }) {
    return (
        <div className={`stat-card ${cardClass}`}>
            <div className="stat-card-header">
                <div className="stat-card-body">
                    <div className="stat-card-value">{value}</div>
                    <div className="stat-card-label">{label}</div>
                    <div className={`stat-card-trend ${trendClass}`}><span>{trend}</span></div>
                </div>
                <div className={`stat-card-icon ${iconClass}`}>
                    <span className="material-symbols-rounded" aria-hidden="true">{icon}</span>
                </div>
            </div>
        </div>
    )
}

/* Reports while they load: the real `.behavior-card` -- title over reporter,
   badge, description, the Date field -- with bars for the data. */
function BehaviourCardsSkeleton({ count = 3 }) {
    const { t } = useTranslation()
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{t('common.loading')}</span>
            <div className="behavior-grid" aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <div key={i} className="behavior-card">
                        <div className="behavior-header">
                            <div><h4><SkeletonLine width={`${8 + (i % 3) * 2}rem`} /></h4><p><SkeletonLine width="6rem" /></p></div>
                            <span className="behavior-badge"><SkeletonLine width="4rem" /></span>
                        </div>
                        <p className="behavior-description"><SkeletonLine width="100%" /><br /><SkeletonLine width="60%" /></p>
                        <div className="behavior-meta">
                            <div className="behavior-meta-item">
                                <span className="behavior-meta-label">{t('common.date')}</span>
                                <span className="behavior-meta-value"><SkeletonLine width="6rem" /></span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </>
    )
}

function BehaviourCard({ title, reported_by_display, badge, report_type, description, date, action_taken }) {
    const { t } = useTranslation()
    const type      = report_type === 'positive' || report_type === 'achievement' ? 'positive' : 'warning'
    const badgeCls  = type === 'positive' ? 'positive' : 'neutral'
    const badgeIcon = type === 'positive' ? 'sentiment_satisfied' : 'warning'
    const dateStr   = date ? formatDateLong(date) : '-'

    return (
        <div className={`behavior-card type-${type}`}>
            <div className="behavior-header">
                <div>
                    <h4>{title}</h4>
                    <p>{reported_by_display}</p>
                </div>
                <span className={`behavior-badge ${badgeCls}`}>
                    <span className="behaviour-icon material-symbols-rounded" aria-hidden="true">{badgeIcon}</span>
                    {badge}
                </span>
            </div>
            <p className="behavior-description">{description}</p>
            <div className="behavior-meta">
                <div className="behavior-meta-item">
                    <span className="behavior-meta-label">Date</span>
                    <span className="behavior-meta-value">{dateStr}</span>
                </div>
                {action_taken && (
                    <div className="behavior-meta-item">
                        <span className="behavior-meta-label">{t('parent.copy.actionTaken')}</span>
                        <span className="behavior-meta-value">{action_taken}</span>
                    </div>
                )}
            </div>
        </div>
    )
}

const FILTERS = ['all', 'positive', 'achievement', 'warning', 'incident']

export function ParentBehaviour() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const sessionUser = useSessionUser()
    const [children,    setChildren]    = useState([])
    const [activeIdx,   setActiveIdx]   = useState(0)
    const [loading,     setLoading]     = useState(true)
    const [stats,       setStats]       = useState(null)
    const [reports,     setReports]     = useState([])
    const [loadingData, setLoadingData] = useState(false)
    const [filter,      setFilter]      = useState('all')

    useEffect(() => {
        getMyChildren()
            .then(d => setChildren(toList(d)))
            .catch(e => toast.error(errorMessage(e, "Could not load this page's data.")))
            .finally(() => setLoading(false))
    }, [toast])

    useEffect(() => {
        if (!children.length) return
        const child = children[activeIdx]
        if (!child) return
        setLoadingData(true)
        setStats(null)
        setReports([])
        setFilter('all')
        Promise.all([
            getChildBehaviourStats(child.id).catch(partialLoad(toast, null)),
            getChildBehaviourReports(child.id).catch(partialLoad(toast, [])),
        ]).then(([s, r]) => {
            setStats(s)
            setReports(toList(r))
        }).finally(() => setLoadingData(false))
    }, [children, activeIdx, toast])

    const child = children[activeIdx]

    const statCards = stats ? [
        { cardClass: 'success', value: stats.positive_reports, label: 'Positive Reports', trend: 'This term',      trendClass: '',   icon: 'thumb_up',     iconClass: 'success' },
        { cardClass: 'warning', value: stats.warnings,          label: 'Warnings',         trend: 'Minor incidents', trendClass: '',   icon: 'warning',      iconClass: 'warning' },
        { cardClass: 'info',    value: stats.conduct_grade || '-', label: 'Conduct Grade', trend: stats.conduct_label || '', trendClass: 'up', icon: 'grade', iconClass: 'info' },
        { cardClass: 'success', value: stats.achievements,      label: 'Achievements',     trend: 'Awards earned',   trendClass: 'up', icon: 'emoji_events', iconClass: 'success' },
    ] : []

    const visible = filter === 'all'
        ? reports
        : reports.filter(r => r.report_type === filter)

    const positive = reports.filter(r => r.report_type === 'positive' || r.report_type === 'achievement')
    const warning  = reports.filter(r => r.report_type === 'warning' || r.report_type === 'incident')

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={parentNavItems} secondaryItems={parentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('parent.behaviour.title')}
                        subtitle={t('parent.behaviour.subtitle')}
                        {...sessionUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <ChildSwitcherBar loading={loading} students={children} activeIdx={activeIdx} onSelect={setActiveIdx} />

                    <DashboardContent>
                        {loading ? (
                            /* The conduct hero with bars for the child, then the reports. */
                            <>
                                <div className="conduct-hero" aria-hidden="true">
                                    <div className="conduct-hero-left">
                                        <div className="conduct-hero-avatar"><span className="skel skel-fill" /></div>
                                        <div>
                                            <p className="conduct-hero-name"><SkeletonLine width="10rem" /></p>
                                            <p className="conduct-hero-sub"><SkeletonLine width="7rem" /></p>
                                        </div>
                                    </div>
                                </div>
                                <BehaviourCardsSkeleton />
                            </>
                        ) : !child ? (
                            <p className="u-pad u-muted">{t('parent.noChildren')}</p>
                        ) : (
                            <>
                                {/* Conduct hero */}
                                {stats && (
                                    <div className="conduct-hero">
                                        <div className="conduct-hero-left">
                                            <div className="conduct-hero-avatar">{initials(child.student_name)}</div>
                                            <div>
                                                <p className="conduct-hero-name">{child.student_name}</p>
                                                <p className="conduct-hero-sub">{child.grade}{child.section} &nbsp;&middot;&nbsp; This Term</p>
                                            </div>
                                        </div>
                                        <div className="conduct-hero-stats">
                                            <div className="conduct-stat"><span className="label">{t('dis.students.conductColumn')}</span><span className="value grade-a">{stats.conduct_grade || '-'}</span></div>
                                            <div className="conduct-stat"><span className="label">{t('dis.dashboard.typePositive')}</span><span className="value">{stats.positive_reports}</span></div>
                                            <div className="conduct-stat"><span className="label">{t('parent.copy.warnings')}</span><span className="value">{stats.warnings}</span></div>
                                            <div className="conduct-stat"><span className="label">{t('parent.copy.awards')}</span><span className="value">{stats.achievements}</span></div>
                                        </div>
                                    </div>
                                )}

                                {/* Stat cards */}
                                {statCards.length > 0 && (
                                    <div className="quick-stats-grid">
                                        {statCards.map((s, i) => <BehaviourStat key={i} {...s} />)}
                                    </div>
                                )}

                                {/* Reports */}
                                <div className="card mt-1-5">
                                    <div className="card-header">
                                        <h3 className="card-title">{t('parent.copy.recentReports')}</h3>
                                    </div>
                                    <div className="card-content">
                                        <div className="behavior-filter-bar">
                                            <button className={`behavior-filter-btn${filter === 'all' ? ' active' : ''}`} onClick={() => setFilter('all')}>
                                                All <span className="count-badge">{reports.length}</span>
                                            </button>
                                            <button className={`behavior-filter-btn${filter === 'positive' ? ' active' : ''}`} onClick={() => setFilter('positive')}>
                                                <span className="material-symbols-rounded icon-14" aria-hidden="true">thumb_up</span>
                                                Positive <span className="count-badge">{positive.length}</span>
                                            </button>
                                            <button className={`behavior-filter-btn${filter === 'warning' ? ' active' : ''}`} onClick={() => setFilter('warning')}>
                                                <span className="material-symbols-rounded icon-14" aria-hidden="true">warning</span>
                                                Warnings <span className="count-badge">{warning.length}</span>
                                            </button>
                                        </div>
                                        {loadingData ? (
                                            <BehaviourCardsSkeleton />
                                        ) : visible.length === 0 ? (
                                            <p className="u-muted u-mt">{t('parent.copy.noReportsFound')}</p>
                                        ) : (
                                            <div className="behavior-grid">
                                                {visible.map((r, i) => <BehaviourCard key={r.id || i} {...r} />)}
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
