import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { parentNavItems, parentSecondaryItems } from './parentNav'
import { formatDate } from '../../utils/date'
import {
    getPublishedAnnouncements, getAnnouncementStats,
    markAnnouncementRead, markAllAnnouncementsRead,
} from '../../api/parent'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/parent.css'
import { StatCard } from '../../components/layout/StatCard'
import { FilterBar } from '../../components/ui/FilterBar'
import { ListSection } from '../../components/ui/ListSection'
import { EmptyState } from '../../components/ui/EmptyState'
import { PaginationBar } from '../../components/ui/PaginationBar'
import { usePagination } from '../../hooks/usePagination'
import '../../styles/tables.css'
import { useToast } from '../../context/ToastContext'
import { partialLoad } from '../../utils/errors'
import { SkeletonLine } from '../../components/ui/Skeleton'

const CATEGORY_COLOR = {
    urgent:   { bg: 'var(--destructive-surface)', border: 'var(--destructive)', badge: 'var(--destructive-surface)', text: 'var(--destructive-text)', icon: 'priority_high'  },
    academic: { bg: 'var(--info-surface)', border: 'var(--info)', badge: 'var(--info-surface)', text: 'var(--info-text)', icon: 'school'         },
    event:    { bg: 'var(--cat-violet-surface)', border: 'var(--cat-violet)', badge: 'var(--cat-violet-surface)', text: 'var(--cat-violet-text)', icon: 'emoji_events'   },
    general:  { bg: 'var(--surface-2)', border: 'var(--muted-foreground)', badge: 'var(--muted)', text: 'var(--muted-foreground)', icon: 'campaign'       },
}

const AUDIENCE_LABEL = {
    all:            'School-wide',
    students:       'Students',
    teachers:       'Teachers',
    parents:        'Parents',
    grade_specific: '',
}

/* Keys, resolved inside the component. As plain strings the whole filter row
   stayed English under the language switch. */
const PAGE_SIZE = 10

const CHIPS = [
    { key: 'All',      labelKey: 'announcements.filterAll'   },
    { key: 'Urgent',   labelKey: 'announcements.catUrgent'   },
    { key: 'Academic', labelKey: 'announcements.catAcademic' },
    { key: 'Events',   labelKey: 'announcements.catEvents'   },
    { key: 'General',  labelKey: 'announcements.catGeneral'  },
]

function chipMatch(ann, chip) {
    if (chip === 'All')      return true
    if (chip === 'Urgent')   return ann.category === 'urgent'
    if (chip === 'Academic') return ann.category === 'academic'
    if (chip === 'Events')   return ann.category === 'event'
    if (chip === 'General')  return ann.category === 'general'
    return true
}

function relDate(dateStr) {
    if (!dateStr) return ''
    const d     = new Date(dateStr)
    const now   = new Date()
    const diff  = Math.floor((now - d) / 86400000)
    if (diff === 0) return 'Today'
    if (diff === 1) return 'Yesterday'
    if (diff < 7)  return `${diff}d ago`
    return formatDate(d)
}

// Was a copy of the shared tile taking a raw hex per box (var(--info), var(--warning),
// var(--destructive), var(--cat-violet)) - colour literals in JSX, disconnected from the palette
// and from any meaning. The boxes now name a semantic family instead, so
// "urgent" is the same red here as everywhere else in the app.
function StatBox({ icon, value, label, tone, loading }) {
    return <StatCard icon={icon} value={value} label={label} colorClass={tone} loading={loading} />
}

/* The feed while it loads: the real `.pann-card` with bars for its words. */
function AnnouncementCardSkeleton({ count = 3, label }) {
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{label}</span>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="pann-card pann-card--read" aria-hidden="true">
                    <div className="pann-card-icon"><span className="skel skel-fill" /></div>
                    <div className="pann-card-body">
                        <div className="pann-card-meta"><span className="pann-cat-badge"><SkeletonLine width="3.5rem" /></span><span className="pann-meta-text"><SkeletonLine width="5rem" /></span></div>
                        <h4 className="pann-card-title"><SkeletonLine width={`${45 + (i % 3) * 12}%`} /></h4>
                        <p className="pann-card-content"><SkeletonLine width="100%" /><br /><SkeletonLine width="65%" /></p>
                        <div className="pann-card-footer"><span className="pann-card-author"><SkeletonLine width="7rem" /></span></div>
                    </div>
                </div>
            ))}
        </>
    )
}

function AnnouncementCard({ ann, onMarkRead }) {
    const { t } = useTranslation()
    const cat     = CATEGORY_COLOR[ann.category] || CATEGORY_COLOR.general
    const isRead  = ann.is_read
    const date    = ann.published_at || ann.created_at
    const audience = ann.target_grade || AUDIENCE_LABEL[ann.target_audience] || ann.target_audience

    return (
        <div
            className={`pann-card${isRead ? ' pann-card--read' : ''}`}
            style={{
                '--cat-bg': cat.bg,
                '--cat-border': cat.border,
                '--cat-border-soft': cat.border + '60',
                '--cat-badge': cat.badge,
                '--cat-text': cat.text,
            }}
        >
            {/* Icon */}
            <div className="pann-card-icon">
                <span className="material-symbols-rounded" aria-hidden="true">{cat.icon}</span>
            </div>

            {/* Body */}
            <div className="pann-card-body">
                {/* Meta row */}
                <div className="pann-card-meta">
                    <span className="pann-cat-badge">{ann.category}</span>
                    {audience && (
                        <span className="pann-meta-text">· {audience}</span>
                    )}
                    <span className="pann-meta-text">· {relDate(date)}</span>
                    {!isRead && <span className="pann-unread-dot" />}
                </div>

                {/* Title */}
                <h4 className="pann-card-title">{ann.title}</h4>

                {/* Content */}
                <p className="pann-card-content">{ann.content}</p>

                {/* Footer */}
                <div className="pann-card-footer">
                    <span className="pann-card-author">
                        By {ann.author_name || 'Administration'}
                    </span>
                    {!isRead && (
                        <button onClick={() => onMarkRead(ann.id)} className="pann-mark-btn">
                            <span className="material-symbols-rounded" aria-hidden="true">done</span>
                            {t('parent.copy.markAsRead')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

export function ParentAnnouncements() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const sessionUser = useSessionUser()
    const [announcements, setAnnouncements] = useState([])
    const [stats,         setStats]         = useState(null)
    const [loading,       setLoading]       = useState(true)
    const [chip,          setChip]          = useState('All')
    const [markingAll,    setMarkingAll]    = useState(false)

    function load() {
        return Promise.all([
            getPublishedAnnouncements().catch(partialLoad(toast, [])),
            getAnnouncementStats().catch(partialLoad(toast, null)),
        ]).then(([anns, s]) => {
            setAnnouncements(Array.isArray(anns) ? anns : (anns?.results ?? []))
            setStats(s)
        })
    }

    useEffect(() => {
        load().finally(() => setLoading(false))
    }, [])

    function handleMarkRead(id) {
        markAnnouncementRead(id).catch(() => {})
        setAnnouncements(prev =>
            prev.map(a => a.id === id ? { ...a, is_read: true } : a)
        )
        setStats(prev => prev ? { ...prev, unread: Math.max(0, (prev.unread ?? 1) - 1) } : prev)
    }

    async function handleMarkAll() {
        setMarkingAll(true)
        try {
            await markAllAnnouncementsRead()
            setAnnouncements(prev => prev.map(a => ({ ...a, is_read: true })))
            setStats(prev => prev ? { ...prev, unread: 0 } : prev)
        } catch {/* silently fail */} finally {
            setMarkingAll(false)
        }
    }

    const unreadCount = announcements.filter(a => !a.is_read).length
    const urgentCount = announcements.filter(a => a.category === 'urgent').length
    const eventCount  = announcements.filter(a => a.category === 'event').length

    const visible = announcements.filter(a => chipMatch(a, chip))
    const chipCounts = {
        All:      announcements.length,
        Urgent:   urgentCount,
        Academic: announcements.filter(a => a.category === 'academic').length,
        Events:   eventCount,
        General:  announcements.filter(a => a.category === 'general').length,
    }

    const listRef = useRef(null)
    const { pageItems, ...pager } = usePagination(visible, { pageSize: PAGE_SIZE, resetKey: chip, scrollRef: listRef })

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={parentNavItems} secondaryItems={parentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('nav.announcements')}
                        subtitle={t('parent.announcements.subtitle')}
                        {...sessionUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>
                        {/* Stats row */}
                        <div className="portal-stat-grid mb-1-5">
                            <StatBox loading={loading} icon="inbox"             value={loading ? '-' : announcements.length} label={t('announcements.statTotal')}    tone="info" />
                            <StatBox loading={loading} icon="mark_email_unread" value={loading ? '-' : unreadCount}          label={t('announcements.statUnread')}   tone="warning" />
                            <StatBox loading={loading} icon="priority_high"     value={loading ? '-' : urgentCount}          label={t('announcements.catUrgent')}    tone="red" />
                            <StatBox loading={loading} icon="event"             value={loading ? '-' : eventCount}           label={t('announcements.statUpcoming')} tone="" />
                        </div>

                        {/* The shared FilterBar in a toolbar card, as on every
                            other list page. This was a hand-rolled chip row
                            with its own class names and its own count pill,
                            floating on the page background beside a button
                            that was not a .btn. */}
                        <div className="toolbar-card mb-1-5">
                            <FilterBar
                                options={CHIPS.map(c => ({
                                    key: c.key,
                                    label: t(c.labelKey),
                                    count: chipCounts[c.key] ?? 0,
                                }))}
                                active={chip}
                                onChange={setChip}
                            />
                            <div className="toolbar-spacer" />
                            {/* Always here, disabled when there is nothing unread.
                                Appearing only once the list had loaded, it made the
                                toolbar wrap to a second line on a phone and pushed
                                the list down. */}
                            <button
                                onClick={handleMarkAll}
                                disabled={markingAll || loading || unreadCount === 0}
                                className="btn btn-outline btn-sm"
                            >
                                <span className="material-symbols-rounded icon-sm" aria-hidden="true">done_all</span>
                                {markingAll ? t('announcements.markingAll') : t('announcements.markAllRead')}
                            </button>
                        </div>

                        <ListSection
                            icon="campaign"
                            title={t(CHIPS.find(c => c.key === chip)?.labelKey ?? 'announcements.filterAll')}
                            count={loading ? null : t('announcements.count', { count: visible.length })}
                        >
                            {loading ? (
                                <div className="u-stack-sm"><AnnouncementCardSkeleton label={t('announcements.loading')} /></div>
                            ) : visible.length === 0 ? (
                                <EmptyState
                                    icon="inbox"
                                    title={t('announcements.noneMatch')}
                                    description={t('announcements.noneMatchDesc')}
                                    action={chip !== 'All'
                                        ? { label: t('common.clearFilters'), icon: 'close', onClick: () => setChip('All') }
                                        : undefined}
                                />
                            ) : (
                                <>
                                    <div className="u-stack-sm" ref={listRef}>
                                        {pageItems.map(a => (
                                            <AnnouncementCard key={a.id} ann={a} onMarkRead={handleMarkRead} />
                                        ))}
                                    </div>
                                    <PaginationBar {...pager} summary={t('announcements.count', { count: pager.totalCount })} />
                                </>
                            )}
                        </ListSection>
                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
