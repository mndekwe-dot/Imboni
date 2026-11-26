import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { ChildSwitcherBar } from './ChildSwitcherBar'
import { AttendanceRecord } from '../../components/attendance/AttendanceRecord'
import { parentNavItems, parentSecondaryItems } from './parentNav'
import { ExeatRequestPanel } from './ParentExeat'
import {
    getMyChildren, getChildAttendanceStats, getChildAttendanceCalendar,
} from '../../api/parent'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/parent.css'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../utils/errors'

const toList = d => Array.isArray(d) ? d : (d?.results ?? [])


function AttendancePanel({ childId }) {
    const { t } = useTranslation()
    const toast = useToast()
    const [stats,   setStats]   = useState(null)
    const [loading, setLoading] = useState(true)

    // Keyed by child in the parent, so a new child is a fresh panel.
    useEffect(() => {
        getChildAttendanceStats(childId)
            .then(setStats)
            .catch(e => toast.error(errorMessage(e, t('attendance.loadFailed'))))
            .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [childId])

    const loadMonth = useCallback(
        (year, month) => getChildAttendanceCalendar(childId, month, year).then(toList),
        [childId],
    )

    return <AttendanceRecord stats={stats} loading={loading} loadMonth={loadMonth} />
}

// A month that never arrives: lets the record draw its own loading shape while
// the page is still finding out which child to show.
const STILL_LOADING = () => new Promise(() => {})

export function ParentAttendance() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const sessionUser = useSessionUser()
    const [children,  setChildren]  = useState([])
    const [activeIdx, setActiveIdx] = useState(0)
    const [loading,   setLoading]   = useState(true)

    useEffect(() => {
        getMyChildren()
            .then(d => setChildren(toList(d)))
            .catch(e => toast.error(errorMessage(e, "Could not load this page's data.")))
            .finally(() => setLoading(false))
    }, [toast])

    const child = children[activeIdx]

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={parentNavItems} secondaryItems={parentSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('parent.attendance.title')}
                        subtitle={t('parent.attendance.subtitle')}
                        {...sessionUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <ChildSwitcherBar loading={loading} students={children} activeIdx={activeIdx} onSelect={setActiveIdx} />

                    <DashboardContent>
                        {loading ? (
                            /* The attendance record itself, in its loading state. */
                            <AttendanceRecord stats={null} loading loadMonth={STILL_LOADING} />
                        ) : !child ? (
                            <p className="u-pad u-muted">{t('parent.noChildren')}</p>
                        ) : (
                            <>
                                <AttendancePanel key={child.id} childId={child.id} />
                                <ExeatRequestPanel key={`exeat-${child.id}`} child={child} />
                            </>
                        )}
                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
