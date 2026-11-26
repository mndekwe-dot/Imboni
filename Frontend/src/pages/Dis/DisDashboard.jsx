import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { useSessionUser } from '../../hooks/useSessionUser'
import { WelcomeBanner, bannerRole } from '../../components/layout/WelcomeBanner'
import { useSchoolSettings } from '../../hooks/useSchoolSetting'
import { StatCard } from '../../components/layout/StatCard'
import { disNavItems, disSecondaryItems } from './disNav'
import { getDisDashboard, getDisStaff, getDisTasks, createDisTask, updateDisTask, deleteDisTask } from '../../api/discipline'
import { toList } from '../../api/client'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/discipline.css'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../utils/errors'
import { confirmDialog } from '../../utils/confirm'
import { SkeletonRowList, SkeletonRows } from '../../components/ui/Skeleton'

const TYPE_META = {
    incident:    { cls: 'negative', key: 'typeIncident'    },
    warning:     { cls: 'warning',  key: 'typeWarning'     },
    positive:    { cls: 'positive', key: 'typePositive'    },
    achievement: { cls: 'positive', key: 'typeAchievement' },
}

function IncidentRow({ student, grade, section, title, report_type, date, reported_by, follow_up_required, follow_up_completed }) {
    const { t } = useTranslation()
    const meta = TYPE_META[report_type] || { cls: '' }
    const typeLabel = meta.key ? t(`dis.dashboard.${meta.key}`) : report_type
    const cls  = `${grade || ''}${section || ''}`
    const fuLabel = follow_up_required
        ? (follow_up_completed ? t('common.done') : t('common.pending'))
        : '-'
    return (
        <tr>
            <td><strong>{student}</strong></td>
            <td><span className="class-chip">{cls}</span></td>
            <td><span className={`incident-type-tag ${meta.cls}`}>{typeLabel}</span> {title}</td>
            <td className="text-muted">{date}</td>
            <td className="text-muted">{reported_by || '-'}</td>
            <td>
                {follow_up_required
                    ? <span className={`badge ${follow_up_completed ? 'badge-success' : 'badge-upcoming'}`}>{fuLabel}</span>
                    : <span className="u-muted">-</span>
                }
            </td>
        </tr>
    )
}

function StaffItem({ full_name, staff_type, assigned_dormitory, assigned_grade }) {
    const { t } = useTranslation()
    const isMatron = ['matron', 'head_matron'].includes(staff_type)
    const icon     = isMatron ? 'home' : 'emoji_events'
    const meta     = assigned_dormitory
        ? `${staff_type === 'matron' ? t('dis.dashboard.matron') : t('dis.dashboard.headMatron')} (${assigned_dormitory})`
        : `${t('dis.dashboard.patron')}${assigned_grade ? ' (' + assigned_grade + ')' : ''}`
    return (
        <div className="disc-activity-item">
            <div className={`disc-activity-icon ${isMatron ? 'purple' : 'green'}`}>
                <span className="material-symbols-rounded" aria-hidden="true">{icon}</span>
            </div>
            <div>
                <div className="disc-activity-title">{full_name}</div>
                <div className="disc-activity-meta">{meta}</div>
            </div>
        </div>
    )
}

export function DisDashboard() {
    const { t } = useTranslation()
    const { setting } = useSchoolSettings()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const toast = useToast()
    const sessionUser = useSessionUser()

    const [stats,     setStats]     = useState(null)
    const [incidents, setIncidents] = useState([])
    const [staff,     setStaff]     = useState([])
    const [loading,   setLoading]   = useState(true)

    const [tasks,        setTasks]        = useState([])
    const [taskTitle,    setTaskTitle]    = useState('')
    const [taskPriority, setTaskPriority] = useState('medium')
    const [taskDue,      setTaskDue]      = useState('')
    const [taskSaving,   setTaskSaving]   = useState(false)
    const [taskError,    setTaskError]    = useState(null)
    const [showTaskForm, setShowTaskForm] = useState(false)

    useEffect(() => {
        Promise.all([
            getDisDashboard(),
            getDisStaff(),
        ]).then(([dash, staffList]) => {
            setStats(dash.stats)
            setIncidents(dash.recent_incidents || [])
            setStaff((staffList || []).slice(0, 4))
        }).catch(e => toast.error(errorMessage(e, t('dis.dashboard.loadFailed'))))
          .finally(() => setLoading(false))
        getDisTasks().then(data => setTasks(toList(data))).catch(e => toast.error(errorMessage(e, t('common.loadFailed'))))
    }, [])

    async function handleCreateTask() {
        if (!taskTitle.trim()) return
        setTaskSaving(true); setTaskError(null)
        try {
            const task = await createDisTask({ title: taskTitle.trim(), priority: taskPriority, due_date: taskDue || null })
            setTasks(prev => [task, ...prev])
            setTaskTitle(''); setTaskDue(''); setShowTaskForm(false)
        } catch (e) {
            setTaskError(e?.message || t('common.genericSaveFailed'))
        } finally {
            setTaskSaving(false)
        }
    }

    async function handleDeleteTask(task) {
        const previous = tasks
        setTasks(prev => prev.filter(t => t.id !== task.id))   // optimistic
        try {
            await deleteDisTask(task.id)
        } catch (e) {
            setTasks(previous)                                 // put it back, say why
            toast.error(errorMessage(e, t('dis.dashboard.deleteTaskFailed')))
        }
    }

    async function handleClearCompleted() {
        const done = tasks.filter(t => t.is_completed)
        if (!done.length) return
        if (!await confirmDialog(t('common.clearCompletedConfirm', { count: done.length }))) return
        const previous = tasks
        setTasks(prev => prev.filter(t => !t.is_completed))
        const results = await Promise.allSettled(done.map(t => deleteDisTask(t.id)))
        if (results.some(r => r.status === 'rejected')) {
            toast.error(t('dis.dashboard.deleteTasksFailed'))
            getDisTasks().then(data => setTasks(toList(data))).catch(() => setTasks(previous))
        }
    }

    async function toggleTaskDone(task) {
        try {
            const updated = await updateDisTask(task.id, { is_completed: !task.is_completed })
            setTasks(prev => prev.map(t => t.id === task.id ? updated : t))
        } catch (e) {
            toast.error(errorMessage(e, t('common.taskUpdateFailed')))
        }
    }

    const statCards = stats ? [
        { colorClass: '',        icon: 'groups',   value: stats.active_students,      label: t('dis.dashboard.totalStudents') },
        { colorClass: 'warning', icon: 'warning',  value: stats.incidents_this_month, label: t('dis.dashboard.incidentsThisMonth') },
        { colorClass: 'red',     icon: 'gavel',    value: stats.pending_follow_ups,   label: t('dis.dashboard.pendingFollowUps') },
        { colorClass: 'success', icon: 'verified', value: stats.student_leaders,      label: t('dis.dashboard.studentLeaders') },
    ] : []

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={disNavItems} secondaryItems={disSecondaryItems} />

                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('nav.dashboard')}
                        subtitle={t('dis.dashboard.subtitle')}
                        {...sessionUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>

                        <WelcomeBanner
                            name={sessionUser.userName}
                            role={bannerRole(t, t('roles.disciplineDirector'), setting.school_name)}
                        />

                        <div className="portal-stat-grid">
                            {loading
                                ? [1,2,3,4].map(i => <div key={i} className="stat-card loading-skeleton dis-skel" />)
                                : statCards.map((s, i) => <StatCard key={i} {...s} />)
                            }
                        </div>

                        <div className="disc-two-col">

                            {/* Recent incidents */}
                            <div className="card">
                                <div className="card-header">
                                    <h3 className="card-title"><span className="material-symbols-rounded" aria-hidden="true">history</span> {t('dis.dashboard.recentIncidents')}</h3>
                                    <Link to="/discipline/students?tab=reports" className="btn btn-outline btn-sm">{t('common.viewAll')}</Link>
                                </div>
                                <div className="card-content">
                                    {!loading && incidents.length === 0 ? (
                                        <p className="dis-card-empty">{t('dis.dashboard.noRecentIncidents')}</p>
                                    ) : (
                                        <div className="table-responsive">
                                            <table className="data-table">
                                                <thead>
                                                    <tr>
                                                        <th>{t('common.student')}</th>
                                                        <th>{t('common.class')}</th>
                                                        <th>{t('dis.dashboard.incident')}</th>
                                                        <th>{t('common.date')}</th>
                                                        <th>{t('dis.dashboard.reportedBy')}</th>
                                                        <th>{t('dis.dashboard.followUp')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {loading ? <SkeletonRows rows={4} cols={6} /> : incidents.map(inc => <IncidentRow key={inc.id} {...inc} />)}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Right column */}
                            <div className="u-stack-1">

                                {/* My Tasks */}
                                <div className="card">
                                    <div className="card-header">
                                        <h3 className="card-title">
                                            <span className="material-symbols-rounded" aria-hidden="true">task_alt</span> {t('common.myTasks')}
                                        </h3>
                                        <div className="u-row-sm">
                                            <span className="badge badge-secondary">{tasks.filter(t => !t.is_completed).length}</span>
                                            {tasks.some(t => t.is_completed) && (
                                                <button className="btn btn-outline btn-sm" onClick={handleClearCompleted}>
                                                    <span className="material-symbols-rounded icon-sm" aria-hidden="true">playlist_remove</span>
                                                    {t('common.clearDone')}
                                                </button>
                                            )}
                                            <button className="btn btn-outline btn-sm" onClick={() => setShowTaskForm(v => !v)}>
                                                <span className="material-symbols-rounded icon-sm" aria-hidden="true">{showTaskForm ? 'expand_less' : 'add'}</span>
                                                {showTaskForm ? t('common.cancel') : t('common.add')}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="card-content">
                                        {showTaskForm && (
                                            <div className="dis-task-form">
                                                <input
                                                    className="form-input"
                                                    placeholder={t('common.taskTitlePlaceholder')}
                                                    value={taskTitle}
                                                    onChange={e => setTaskTitle(e.target.value)}
                                                    onKeyDown={e => e.key === 'Enter' && handleCreateTask()}
                                                    autoFocus
                                                 aria-label={t('common.taskTitlePlaceholder')}/>
                                                <div className="dis-prio-row">
                                                    {['low', 'medium', 'high'].map(p => (
                                                        <label key={p} className={`dis-prio-opt${taskPriority === p ? ' on' : ''}`}>
                                                            <input type="radio" value={p} checked={taskPriority === p} onChange={() => setTaskPriority(p)} className="dis-radio-disc" />
                                                            {t(`common.priority${p[0].toUpperCase()}${p.slice(1)}`)}
                                                        </label>
                                                    ))}
                                                    <input type="date" className="form-input dis-task-date" value={taskDue} onChange={e => setTaskDue(e.target.value)} />
                                                </div>
                                                {taskError && <p className="dis-task-err">{taskError}</p>}
                                                <button className="btn btn-primary btn-sm dis-btn-disc" onClick={handleCreateTask} disabled={taskSaving || !taskTitle.trim()}>
                                                    <span className="material-symbols-rounded icon-sm" aria-hidden="true">save</span>
                                                    {taskSaving ? t('common.saving') : t('common.saveTask')}
                                                </button>
                                            </div>
                                        )}
                                        {tasks.length === 0 ? (
                                            <p className="dis-note-sm">{t('common.noTasksYet')}</p>
                                        ) : (
                                            <div className="dis-task-list">
                                                {tasks.map(task => (
                                                    <div key={task.id} className={`dis-task-item${task.is_completed ? ' done' : ''}`}>
                                                        <input
                                                            type="checkbox"
                                                            checked={task.is_completed}
                                                            onChange={() => toggleTaskDone(task)}
                                                            className="dis-task-check"
                                                        />
                                                        <span className={`dis-task-title${task.is_completed ? ' done' : ''}`}>{task.title}</span>
                                                        {task.due_date && (
                                                            <span className="dis-task-due">{task.due_date}</span>
                                                        )}
                                                        <span className={`badge ${task.priority === 'high' ? 'badge-high' : task.priority === 'medium' ? 'badge-medium' : 'badge-low'}`}>
                                                            {t(`common.priority${task.priority[0].toUpperCase()}${task.priority.slice(1)}`)}
                                                        </span>
                                                        <button
                                                            className="btn-icon-clean task-del-btn"
                                                            title={t('common.deleteTaskNamed', { title: task.title })}
                                                            aria-label={t('common.deleteTaskNamed', { title: task.title })}
                                                            onClick={() => handleDeleteTask(task)}
                                                        >
                                                            <span className="material-symbols-rounded icon-sm" aria-hidden="true">delete</span>
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Staff under supervision */}
                                <div className="card">
                                    <div className="card-header">
                                        <h3 className="card-title"><span className="material-symbols-rounded" aria-hidden="true">supervisor_account</span> {t('dis.dashboard.staffUnderSupervision')}</h3>
                                        <Link to="/discipline/staff" className="btn btn-outline btn-sm">{t('common.manage')}</Link>
                                    </div>
                                    <div className="card-content">
                                        {loading ? (
                                            <SkeletonRowList items={3} figure={false} label={t('dis.dashboard.loading')} as="div" listClassName="disc-activity-list" itemClassName="disc-activity-item" iconClassName="disc-activity-icon" mainClassName="" />
                                        ) : staff.length === 0 ? (
                                            <p className="u-muted">{t('dis.dashboard.noStaff')}</p>
                                        ) : (
                                            <div className="disc-activity-list">
                                                {staff.map(s => <StaffItem key={s.id} {...s} />)}
                                            </div>
                                        )}
                                    </div>
                                </div>

                            </div>
                        </div>

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
