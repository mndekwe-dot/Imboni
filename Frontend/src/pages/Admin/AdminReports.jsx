import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList,
    LineChart, Line, AreaChart, Area, PieChart, Pie, Legend,
} from 'recharts'
import { Sidebar } from '../../components/layout/Sidebar'
import { DashboardHeader } from '../../components/layout/DashboardHeader'
import { useNotifications } from '../../hooks/useNotifications'
import { StatCard } from '../../components/layout/StatCard'
import { SkeletonChart } from '../../components/ui/Skeleton'
import { DashboardContent } from '../../components/layout/DashboardContent'
import { adminNavItems, adminSecondaryItems, adminUser } from './adminNav'
import {
    getAdminDashboardStats,
    getPerformanceByGrade,
    getWeeklyTrend,
    getEnrollmentByGrade,
    getPerformanceDistribution,
    getTeachersBySubject,
} from '../../api/admin'
import '../../styles/layout.css'
import '../../styles/components.css'
import '../../styles/admin.css'
import { useToast } from '../../context/ToastContext'
import { partialLoad } from '../../utils/errors'

const GRADE_COLORS = ['var(--primary)', 'var(--info)', 'var(--cat-indigo)', 'var(--success)', 'var(--warning)', 'var(--destructive)']
const PIE_COLORS   = { Excellent: 'var(--success)', Good: 'var(--primary)', Average: 'var(--warning)', 'Below Average': 'var(--destructive)' }

function ChartCard({ title, desc, children, loading }) {
    return (
        <div className="card">
            <div className="card-header">
                <h2 className="card-title">{title}</h2>
                {desc && <p className="card-description">{desc}</p>}
            </div>
            {/* Every state of the body - skeleton, chart, "no data" - stands
                in the same 220px box the charts draw at, so the card is one
                height from first paint to last and the grid rows below it do
                not jump when the numbers land. */}
            <div className="card-content adm-chart-body">
                {loading ? <SkeletonChart /> : children}
            </div>
        </div>
    )
}

function GradePerformanceChart({ data }) {
    const { t } = useTranslation()
    if (!data?.length) return <p className="adm-chart-nodata">{t('admin.copy.noDataAvailable')}</p>
    return (
        <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data} margin={{ top: 16, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="grade" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip formatter={(v) => [`${v}%`, 'Avg Score']} />
                <Bar dataKey="avg_score" radius={[6, 6, 0, 0]} maxBarSize={52}>
                    <LabelList dataKey="avg_score" position="top" formatter={v => `${v}%`} style={{ fontSize: 10, fontWeight: 700, fill: 'var(--foreground)' }} />
                    {data.map((_, i) => <Cell key={i} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />)}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
}

function WeeklyTrendChart({ data }) {
    const { t } = useTranslation()
    if (!data?.length) return <p className="adm-chart-nodata">{t('admin.copy.noDataAvailable')}</p>
    return (
        <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data} margin={{ top: 16, right: 8, left: -20, bottom: 0 }}>
                <defs>
                    <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="var(--success)" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="var(--success)" stopOpacity={0}    />
                    </linearGradient>
                    <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="var(--primary)" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}    />
                    </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip formatter={(v, name) => [`${v}%`, name === 'attendance' ? 'Attendance' : 'Performance']} />
                <Legend formatter={v => v === 'attendance' ? 'Attendance' : 'Performance'} iconSize={8} wrapperStyle={{ fontSize: '0.75rem' }} />
                <Area type="monotone" dataKey="attendance"  stroke="var(--success)" fill="url(#attGrad)"  strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="performance" stroke="var(--primary)" fill="url(#perfGrad)" strokeWidth={2} dot={false} />
            </AreaChart>
        </ResponsiveContainer>
    )
}

function EnrollmentChart({ data }) {
    const { t } = useTranslation()
    if (!data?.length) return <p className="adm-chart-nodata">{t('admin.copy.noDataAvailable')}</p>
    return (
        <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="grade" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={24} />
                <Tooltip formatter={(v) => [v, 'Students']} />
                <Bar dataKey="student_count" radius={[0, 6, 6, 0]} maxBarSize={24}>
                    <LabelList dataKey="student_count" position="right" style={{ fontSize: 10, fontWeight: 600, fill: 'var(--foreground)' }} />
                    {data.map((_, i) => <Cell key={i} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />)}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
}

function DistributionChart({ data }) {
    const { t } = useTranslation()
    if (!data?.length) return <p className="adm-chart-nodata">{t('admin.copy.noDataAvailable')}</p>
    return (
        <div className="adm-dist-row">
            <ResponsiveContainer width={180} height={180}>
                <PieChart>
                    <Pie data={data} dataKey="percentage" nameKey="category" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {data.map((entry, i) => (
                            <Cell key={i} fill={PIE_COLORS[entry.category] || GRADE_COLORS[i]} />
                        ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v}%`, '']} />
                </PieChart>
            </ResponsiveContainer>
            <div className="adm-dist-legend">
                {data.map((entry, i) => (
                    <div key={i} className="adm-dist-item">
                        <span className="adm-dist-dot" style={{ background: PIE_COLORS[entry.category] || GRADE_COLORS[i] }} />
                        <span className="adm-dist-name">{entry.category}</span>
                        <span className="u-bold">{entry.percentage}%</span>
                        <span className="u-muted">({entry.count} students)</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

function SubjectChart({ data }) {
    const { t } = useTranslation()
    if (!data?.length) return <p className="adm-chart-nodata">{t('admin.copy.noDataAvailable')}</p>
    const top = data.slice(0, 8)
    return (
        <ResponsiveContainer width="100%" height={Math.max(180, top.length * 36)}>
            <BarChart data={top} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="subject_name" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={90} />
                <Tooltip formatter={(v) => [v, 'Teachers']} />
                <Bar dataKey="teacher_count" fill="var(--primary)" radius={[0, 6, 6, 0]} maxBarSize={22}>
                    <LabelList dataKey="teacher_count" position="right" style={{ fontSize: 10, fontWeight: 600, fill: 'var(--foreground)' }} />
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    )
}

export function AdminReports() {
    const toast = useToast()
    const { t } = useTranslation()
    const { notifications: liveNotifications, markRead } = useNotifications()
    const [stats,       setStats]       = useState(null)
    const [byGrade,     setByGrade]     = useState([])
    const [weeklyTrend, setWeeklyTrend] = useState([])
    const [enrollment,  setEnrollment]  = useState([])
    const [distribution,setDistribution]= useState([])
    const [bySubject,   setBySubject]   = useState([])
    const [loading,     setLoading]     = useState(true)

    useEffect(() => {
        Promise.all([
            getAdminDashboardStats().catch(partialLoad(toast, null)),
            getPerformanceByGrade().catch(partialLoad(toast, [])),
            getWeeklyTrend().catch(partialLoad(toast, [])),
            getEnrollmentByGrade().catch(partialLoad(toast, [])),
            getPerformanceDistribution().catch(partialLoad(toast, [])),
            getTeachersBySubject().catch(partialLoad(toast, [])),
        ]).then(([s, grade, weekly, enroll, dist, subject]) => {
            setStats(s)
            setByGrade(Array.isArray(grade) ? grade : (grade?.results ?? []))
            setWeeklyTrend(Array.isArray(weekly) ? weekly : (weekly?.results ?? []))
            setEnrollment(Array.isArray(enroll) ? enroll : (enroll?.results ?? []))
            setDistribution(Array.isArray(dist) ? dist : (dist?.results ?? []))
            setBySubject(Array.isArray(subject) ? subject : (subject?.results ?? []))
        }).finally(() => setLoading(false))
    }, [toast])

    const statCards = stats ? [
        { icon: 'groups',       value: stats.total_students    || 0,     label: 'Total Students',   trend: `+${stats.new_students || 0} this term`, colorClass: ''        },
        { icon: 'trending_up',  value: `${stats.avg_performance || 0}%`, label: 'Avg Performance',  trend: stats.avg_performance_change >= 0 ? `+${stats.avg_performance_change}% vs last term` : `${stats.avg_performance_change}% vs last term`, colorClass: 'success' },
        { icon: 'badge',        value: stats.teaching_staff    || 0,     label: 'Teaching Staff',   trend: 'Active',                                colorClass: 'info'    },
        { icon: 'pending_actions', value: stats.pending_approvals || 0,  label: 'Pending Approvals',trend: 'Awaiting review',                       colorClass: 'warning' },
    ] : [
        { icon: 'groups',       value: '-', label: 'Total Students', trend: '', colorClass: ''        },
        { icon: 'trending_up',  value: '-', label: 'Avg Performance', trend: '', colorClass: 'success' },
        { icon: 'badge',        value: '-', label: 'Teaching Staff', trend: '', colorClass: 'info'    },
        { icon: 'pending_actions', value: '-', label: 'Pending Approvals', trend: '', colorClass: 'warning' },
    ]

    return (
        <>
            <a href="#main-content" className="skip-link">{t('common.skipToContent')}</a>
            <div className="sidebar-overlay"></div>
            <div className="dashboard-layout">
                <Sidebar navItems={adminNavItems} secondaryItems={adminSecondaryItems} />
                <main className="dashboard-main" id="main-content">
                    <DashboardHeader
                        title={t('admin.reports.title')}
                        subtitle={t('admin.reports.subtitle')}
                        {...adminUser}
                        notifications={liveNotifications}
                        onNotificationRead={markRead}
                    />
                    <DashboardContent>

                        <div className="portal-stat-grid">
                            {statCards.map((s, i) => <StatCard key={i} {...s} loading={loading && !stats} />)}
                        </div>

                        {/* Row 1: Performance by grade + Weekly trend */}
                        <div className="cards-grid">
                            <ChartCard title={t('dos.results.performanceByGrade')} desc="Average score per year group" loading={loading}>
                                <GradePerformanceChart data={byGrade} />
                            </ChartCard>
                            <ChartCard title={t('admin.copy.weeklyTrend')} desc="Attendance vs performance over 8 weeks" loading={loading}>
                                <WeeklyTrendChart data={weeklyTrend} />
                            </ChartCard>
                        </div>

                        {/* Row 2: Enrollment + Performance distribution */}
                        <div className="cards-grid">
                            <ChartCard title={t('admin.copy.enrollmentByClass')} desc="Number of students per year group" loading={loading}>
                                <EnrollmentChart data={enrollment} />
                            </ChartCard>
                            <ChartCard title={t('admin.copy.performanceDistribution')} desc="Students by performance band" loading={loading}>
                                <DistributionChart data={distribution} />
                            </ChartCard>
                        </div>

                        {/* Row 3: Teachers by subject (full width) */}
                        <ChartCard title={t('admin.copy.teachersBySubject')} desc="Number of teachers assigned per subject" loading={loading}>
                            <SubjectChart data={bySubject} />
                        </ChartCard>

                    </DashboardContent>
                </main>
            </div>
        </>
    )
}
