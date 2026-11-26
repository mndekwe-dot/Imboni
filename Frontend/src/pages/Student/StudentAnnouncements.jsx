import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { StatCard } from '../../components/layout/StatCard'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { PaginationBar } from '../../components/ui/PaginationBar'
import { usePagination } from '../../hooks/usePagination'
import { studentNavItems, studentSecondaryItems } from './studentNav'
import { getStudentAnnouncements, getAnnouncementStats } from '../../api/student'
import { formatDate } from '../../utils/date'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/student.css'
import { useToast } from '../../context/ToastContext'
import { partialLoad } from '../../utils/errors'
import { SkeletonLine } from '../../components/ui/Skeleton'

const CATEGORY_ICON = {
    urgent:   'priority_high',
    academic: 'school',
    event:    'emoji_events',
    general:  'campaign',
}

// Chip identity is a stable key; the visible label is translated at render.
const PAGE_SIZE = 10

const CHIPS = ['All', 'Urgent', 'Academic', 'Events', 'General']
const CHIP_KEY = {
    All: 'all', Urgent: 'urgent', Academic: 'academic', Events: 'events', General: 'general',
}

/* The feed while it loads: the real `.sann-item` with bars for its words. */
function AnnouncementItemSkeleton({ count = 3, label }) {
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{label}</span>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="sann-item" aria-hidden="true">
                    <div className="sann-icon"><span className="skel skel-fill" /></div>
                    <div className="sann-body">
                        <div className="sann-meta"><span className="sann-cat"><SkeletonLine width="3.5rem" /></span><span className="sann-date"><SkeletonLine width="5rem" /></span></div>
                        <h4 className="sann-title"><SkeletonLine width={`${45 + (i % 3) * 12}%`} /></h4>
                        <p className="sann-text"><SkeletonLine width="100%" /><br /><SkeletonLine width="65%" /></p>
                        <p className="sann-author"><SkeletonLine width="7rem" /></p>
                    </div>
                </div>
            ))}
        </>
    )
}

function AnnouncementItem({ ann }) {
    const { t } = useTranslation()
    const category = ann.category || 'general'
    const icon     = CATEGORY_ICON[category] || 'campaign'
    const date     = ann.published_at || ann.created_at
    const dateStr  = date
        ? formatDate(date)
        : ''

    return (
        <div className={`sann-item sann-${category}`}>
            <div className="sann-icon">
                <span className="material-symbols-rounded" aria-hidden="true">{icon}</span>
            </div>
            <div className="sann-body">
                <div className="sann-meta">
                    <span className="sann-cat">{category.toUpperCase()}</span>
                    <span className="sann-date">{dateStr}</span>
                </div>
                <h4 className="sann-title">{ann.title}</h4>
                <p className="sann-text">{ann.content}</p>
                <p className="sann-author">{t('student.announcements.by', { author: ann.author || t('student.announcements.administration') })}</p>
            </div>
        </div>
    )
}

export function StudentAnnouncements() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const [announcements, setAnnouncements] = useState([])
    const [stats,         setStats]         = useState(null)
    const [loading,       setLoading]       = useState(true)
    const [chip,          setChip]          = useState('All')

    const storedUser = JSON.parse(localStorage.getItem('imboni_user') || '{}')
    const firstName  = storedUser.first_name || ''
    const lastName   = storedUser.last_name  || ''
    const fullName   = storedUser.full_name  || `${firstName} ${lastName}`.trim()
    const initials   = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase()

    useEffect(() => {
        Promise.all([
            getStudentAnnouncements().catch(partialLoad(toast, [])),
            getAnnouncementStats().catch(partialLoad(toast, null)),
        ]).then(([anns, s]) => {
            setAnnouncements(Array.isArray(anns) ? anns : [])
            setStats(s)
        }).finally(() => setLoading(false))
    }, [toast])

    const urgentCount = announcements.filter(a => a.category === 'urgent').length
    const eventCount  = announcements.filter(a => a.category === 'event').length

    const statCards = [
        { colorClass: 'info',    icon: 'inbox',             value: loading ? '-' : announcements.length,      label: t('student.announcements.total'),          trend: t('student.announcements.published')     },
        { colorClass: 'warning', icon: 'mark_email_unread', value: loading ? '-' : (stats?.unread ?? '-'),    label: t('student.announcements.unread'),         trend: t('student.announcements.actionNeeded')           },
        { colorClass: 'danger',  icon: 'priority_high',     value: loading ? '-' : urgentCount,               label: t('student.announcements.urgent'),         trend: t('student.announcements.actionNeeded') },
        { colorClass: 'success', icon: 'event',             value: loading ? '-' : eventCount,                label: t('student.announcements.upcomingEvents'), trend: t('student.announcements.thisMonth')    },
    ]

    const visible = chip === 'All'
        ? announcements
        : announcements.filter(a => {
            if (chip === 'Urgent')   return a.category === 'urgent'
            if (chip === 'Academic') return a.category === 'academic'
            if (chip === 'Events')   return a.category === 'event'
            if (chip === 'General')  return a.category === 'general'
            return true
        })

    const listRef = useRef(null)
    const { pageItems, ...pager } = usePagination(visible, { pageSize: PAGE_SIZE, resetKey: chip, scrollRef: listRef })

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={studentNavItems} secondaryItems={studentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('nav.announcements')}
                        subtitle={t('student.announcements.subtitle')}
                        userName={fullName}
                        userRole={t('roles.student')}
                        userInitials={initials}
                        avatarClass="student-av"
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>

                        <div className="portal-stat-grid mb-5">
                            {statCards.map((s, i) => <StatCard key={i} {...s} loading={loading} />)}
                        </div>

                        {/* Filter chips */}
                        <div className="sann-chip-row u-mb">
                            {CHIPS.map(c => (
                                <button
                                    key={c}
                                    type="button"
                                    className={`sann-chip${chip === c ? ' active' : ''}`}
                                    onClick={() => setChip(c)}
                                >
                                    {t(`student.announcements.${CHIP_KEY[c]}`)}
                                </button>
                            ))}
                        </div>

                        {loading ? (
                            <div className="sann-feed"><AnnouncementItemSkeleton label={t('student.announcements.loading')} /></div>
                        ) : visible.length === 0 ? (
                            <p className="u-pad u-muted">
                                {chip === 'All'
                                    ? t('student.announcements.empty')
                                    : t('student.announcements.emptyFiltered')}
                            </p>
                        ) : (
                            <>
                                <div className="sann-feed" ref={listRef}>
                                    {pageItems.map(a => <AnnouncementItem key={a.id} ann={a} />)}
                                </div>
                                <PaginationBar {...pager} summary={t('announcements.count', { count: pager.totalCount })} />
                            </>
                        )}

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
