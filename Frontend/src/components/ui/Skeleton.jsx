import { useTranslation } from 'react-i18next'
import '../../styles/skeleton.css'
import '../../styles/tables.css'

/**
 * Skeleton — placeholders shaped like the content that is loading.
 *
 * Replaces the spinner-and-label the app used to show. A spinner tells you
 * something is happening; a skeleton tells you what is coming and reserves
 * its space, so the page does not jump when the data lands.
 *
 * Accessibility: the shapes are decorative and hidden from assistive tech.
 * Losing the visible "Loading…" would otherwise leave a screen reader with
 * silence, so each block carries a live region announcing the wait instead.
 * Pass `label` where a more specific announcement helps.
 *
 * Pick the variant that matches what is arriving:
 *   <SkeletonText lines={3} />        paragraphs and prose
 *   <SkeletonList items={5} />        avatar + two lines, repeated
 *   <SkeletonTable rows={5} cols={4} />   a whole table, when the page has no table to keep
 *   <SkeletonRows rows={6} cols={5} />    <tr>s for a page's OWN <tbody>: keep the real
 *                                         <thead>, swap only the body. Columns then match by
 *                                         construction and cannot drift from the page.
 *   <SkeletonStats count={4} />       the stat-card strip on dashboards
 *   <SkeletonCard />                  a single panel
 */

function Announce({ label, quiet }) {
    const { t } = useTranslation()
    // `quiet` for a piece drawn inside a larger skeleton that already announces:
    // one live region per page, not one per panel.
    if (quiet) return null
    return <span className="sr-only" role="status" aria-live="polite">{label || t('common.loading')}</span>
}

/* A bar that is exactly one line of the text it stands in for: a non-breaking
   space gives it the surrounding line's height, so a row, label or figure built
   from these is the size of the real one at every font size and breakpoint.
   Use it INSIDE the real text element (a <td>, a .figure-label, a title). */
export function SkeletonLine({ width = '100%', className = '' }) {
    return <span className={`skel skel-inline ${className}`} style={{ width }} aria-hidden="true">{' '}</span>
}

function Bar({ width = '100%', height, className = '' }) {
    return <div className={`skel ${className}`} style={{ width, height }} aria-hidden="true" />
}

export function SkeletonText({ lines = 3, label }) {
    return (
        <div className="skel-page">
            <Announce label={label} />
            {Array.from({ length: lines }, (_, i) => (
                // The last line stops short, the way a real paragraph does.
                <Bar key={i} className="skel-line" width={i === lines - 1 ? '60%' : '100%'} />
            ))}
        </div>
    )
}

export function SkeletonList({ items = 4, label, avatar = true, quiet = false, flush = false }) {
    return (
        <div className={`skel-stack${flush ? '' : ' skel-page'}`}>
            <Announce label={label} quiet={quiet} />
            {Array.from({ length: items }, (_, i) => (
                <div className="skel-row" key={i}>
                    {avatar && <Bar className="skel-avatar" />}
                    <div className="skel-grow">
                        <Bar className="skel-line" width="45%" />
                        <Bar className="skel-line" width="75%" />
                    </div>
                </div>
            ))}
        </div>
    )
}

export function SkeletonTable({ rows = 5, cols = 4, label }) {
    return (
        <div className="skel-page">
            <Announce label={label} />
            <table className="skel-table">
                <tbody>
                    {Array.from({ length: rows }, (_, r) => (
                        <tr key={r}>
                            {Array.from({ length: cols }, (_, c) => (
                                <td key={c}><Bar className="skel-line" width={c === 0 ? '80%' : '60%'} /></td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

export function SkeletonStats({ count = 4, label }) {
    return (
        <div className="skel-stat-grid">
            <Announce label={label} />
            {Array.from({ length: count }, (_, i) => (
                <div className="skel-stat" key={i}>
                    <Bar className="skel-stat-icon" />
                    <div className="skel-grow">
                        <Bar className="skel-line" width="50%" />
                        <Bar className="skel-line" width="80%" />
                    </div>
                </div>
            ))}
        </div>
    )
}

export function SkeletonCard({ lines = 4, label, quiet = false }) {
    return (
        <div className="skel-card">
            <Announce label={label} quiet={quiet} />
            <Bar className="skel-line" width="35%" />
            {Array.from({ length: lines }, (_, i) => (
                <Bar key={i} className="skel-line" width={i === lines - 1 ? '55%' : '100%'} />
            ))}
        </div>
    )
}

/**
 * Rows for a table the page already renders. The caller keeps its own <table>
 * and <thead>, and puts this where the data rows go:
 *
 *   <tbody>{loading ? <SkeletonRows rows={6} cols={5} avatarFirst /> : rows}</tbody>
 *
 * `avatarFirst` gives the first cell the round avatar + name shape that people
 * tables use. The announcement lives in the first cell so there is one live
 * region per table, not one per row.
 */
export function SkeletonRows({ rows = 5, cols = 4, avatarFirst = false, label, quiet = false }) {
    const { t } = useTranslation()
    return Array.from({ length: rows }, (_, r) => (
        <tr key={r} className="skel-tr">
            {Array.from({ length: cols }, (_, c) => (
                <td key={c}>
                    {r === 0 && c === 0 && !quiet && (
                        <span className="sr-only" role="status" aria-live="polite">{label || t('common.loading')}</span>
                    )}
                    {c === 0 && avatarFirst ? (
                        <div className="skel-cell-avatar" aria-hidden="true">
                            <div className="skel skel-avatar" />
                            <div className="skel skel-cell" style={{ width: '60%' }} />
                        </div>
                    ) : (
                        <SkeletonLine width={c === 0 ? '70%' : `${45 + ((r + c) % 3) * 15}%`} />
                    )}
                </td>
            ))}
        </tr>
    ))
}

/** A search box and a couple of filter pills: the bar above most tables. */
export function SkeletonToolbar() {
    return (
        <div className="skel-toolbar" aria-hidden="true">
            <div className="skel skel-search" />
            <div className="skel skel-pill" />
            <div className="skel skel-pill" />
        </div>
    )
}

/**
 * The real stat strip with bars where its figures will be: the same grid and the
 * same tile as StatCard, so it is the right size at every breakpoint without
 * keeping a second set of dimensions in step.
 */
export function SkeletonStatStrip({ count = 4, label, quiet = false }) {
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <div className="portal-stat-grid" aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <div className="portal-stat-card is-loading" key={i}>
                        <div className="portal-stat-icon"><span className="skel skel-fill" /></div>
                        <div className="portal-stat-body">
                            <div className="portal-stat-value"><span className="skel skel-stat-value">&nbsp;</span></div>
                            <div className="portal-stat-label"><span className="skel skel-stat-label">&nbsp;</span></div>
                            <div className="portal-stat-trend"><span className="skel skel-stat-trend">&nbsp;</span></div>
                        </div>
                    </div>
                ))}
            </div>
        </>
    )
}

/**
 * A table drawn inside the real DataTable frame (header bar, body, footer), with
 * a header row and skeleton rows. For page-level loading, where the page's own
 * column labels are not known yet; a page that has them passes `loading` to
 * DataTable itself and keeps its real headers.
 */
export function SkeletonDataTable({ rows = 8, cols = 5, avatarFirst = true, title, label }) {
    return (
        <div className="dt-container">
            {label && <Announce label={label} />}
            <div className="dt-header" aria-hidden="true">
                <span className="dt-title">{title ?? <span className="skel skel-title" />}</span>
            </div>
            <div className="dt-body" aria-hidden="true">
                <table className="dt-table">
                    <thead>
                        <tr>
                            {Array.from({ length: cols }, (_, c) => (
                                <th key={c}><span className="skel skel-th" /></th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <SkeletonRows rows={rows} cols={cols} avatarFirst={avatarFirst} quiet />
                    </tbody>
                </table>
            </div>
            <div className="dt-footer"><span className="skel skel-th" /></div>
        </div>
    )
}

/**
 * What a whole page looks like while its data loads, drawn from the same
 * containers the real page uses. Pick the one nearest the page:
 *
 *   dashboard   a stat strip, then two panels side by side
 *   table       a stat strip, a search/filter bar, then a table
 *   settings    a stack of panels
 */
export function SkeletonPage({ variant = 'table', stats = 4, label }) {
    // The page announces the wait once, itself, so it still does when it has no
    // stat strip to hang the announcement on.
    return (
        <>
            <Announce label={label} />
            {variant !== 'settings' && stats > 0 && <SkeletonStatStrip count={stats} quiet />}
            {variant === 'dashboard' && (
                <div className="cards-grid" aria-hidden="true">
                    <SkeletonCard lines={7} quiet />
                    <SkeletonCard lines={7} quiet />
                </div>
            )}
            {variant === 'table' && (
                <>
                    <div className="toolbar-card" aria-hidden="true"><SkeletonToolbar /></div>
                    <SkeletonDataTable />
                </>
            )}
            {variant === 'settings' && (
                <div className="skel-stack-lg" aria-hidden="true">
                    <SkeletonCard lines={4} quiet />
                    <SkeletonCard lines={5} quiet />
                    <SkeletonCard lines={3} quiet />
                </div>
            )}
        </>
    )
}

/**
 * A bar chart's worth of loading: bars of uneven height on a baseline, in the
 * space the chart will take (200px) so the card does not change height when the
 * real one arrives.
 */
const CHART_HEIGHTS = [55, 80, 45, 90, 65, 75, 50, 85]
export function SkeletonChart({ bars = 7, label, quiet = false }) {
    return (
        <div className="skel-chart">
            <Announce label={label} quiet={quiet} />
            <div className="skel-chart-bars" aria-hidden="true">
                {Array.from({ length: bars }, (_, i) => (
                    <div key={i} className="skel skel-chart-bar" style={{ height: `${CHART_HEIGHTS[i % CHART_HEIGHTS.length]}%` }} />
                ))}
            </div>
        </div>
    )
}

/** Several panels one under another: a feed of announcements, a list of tickets. */
export function SkeletonCards({ count = 3, lines = 3, label }) {
    return (
        <div className="skel-stack">
            <Announce label={label} />
            {Array.from({ length: count }, (_, i) => (
                <SkeletonCard key={i} lines={lines} quiet />
            ))}
        </div>
    )
}

/**
 * A heading that has not arrived: a short bar in the heading's place, with the
 * words kept for screen readers. For a modal whose title is the record's name,
 * which is not known until the record loads.
 */
export function SkeletonTitle({ label }) {
    const { t } = useTranslation()
    return (
        <>
            <span className="skel skel-heading" aria-hidden="true" />
            <span className="sr-only">{label || t('common.loading')}</span>
        </>
    )
}

/* ── Real-shape skeletons ──────────────────────────────────────────────────
   Each one renders the page's OWN container classes with Line bars where the
   data goes, so the placeholder is the layout that is coming, not a generic
   stack of grey. Pick the one whose markup the loaded branch uses. */

/**
 * The shared `.row-list` (Finance, Library, Staff) or a list built the same way
 * under other class names: an icon or avatar, a name over a caption, and a
 * figure on the right.
 *
 *   <SkeletonRowList items={4} />
 *   <SkeletonRowList listClassName="lib-loan-list" itemClassName="lib-loan-row"
 *                    iconClassName="lib-loan-icon" mainClassName="lib-loan-main" />
 */
export function SkeletonRowList({
    items = 3, label, quiet = false, figure = true, avatar = false,
    listClassName = 'row-list', itemClassName = 'row-item',
    iconClassName, mainClassName = 'row-main',
    as: List = 'ul',   // 'div' for lists the page builds from divs
}) {
    const Item = List === 'ul' || List === 'ol' ? 'li' : 'div'
    const icon = iconClassName ?? (avatar ? 'row-avatar' : 'row-icon')
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <List className={listClassName} aria-hidden="true">
                {Array.from({ length: items }, (_, i) => (
                    <Item key={i} className={itemClassName}>
                        {icon && <span className={icon}><span className="skel skel-fill" /></span>}
                        <div className={mainClassName}>
                            <div className="u-strong u-sm"><SkeletonLine width={`${50 + (i % 3) * 12}%`} /></div>
                            <div className="text-xs-muted"><SkeletonLine width={`${65 + (i % 2) * 15}%`} /></div>
                        </div>
                        {figure && <span className="u-strong"><SkeletonLine width="4.5rem" /></span>}
                    </Item>
                ))}
            </List>
        </>
    )
}

/**
 * A grid of cards in the page's own grid class (`student-grid`,
 * `disc-club-grid`, `lib-book-grid` ...): the columns and gaps are the real
 * ones, so the placeholders sit exactly where the cards will.
 */
export function SkeletonGrid({ className, itemClassName = 'card', count = 3, lines = 3, label, quiet = false, media = false }) {
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <div className={className} aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <div key={i} className={`${itemClassName} skel-grid-item`}>
                        {media && <div className="skel skel-media" />}
                        <div className="u-strong"><SkeletonLine width="60%" /></div>
                        {Array.from({ length: lines }, (_, l) => (
                            <div key={l} className="text-xs-muted"><SkeletonLine width={l === lines - 1 ? '45%' : '85%'} /></div>
                        ))}
                    </div>
                ))}
            </div>
        </>
    )
}

/**
 * A plain `.data-table` in its frame, with the page's REAL column headings and
 * skeleton rows: for markup that builds its own table rather than <DataTable>
 * (which has its own `loading` prop -- use that instead).
 */
export function SkeletonFramedTable({ headers = [], rows = 5, wrapClassName = 'data-table-wrap framed', avatarFirst = false, label, quiet = false }) {
    return (
        <div className={wrapClassName}>
            <table className="data-table">
                <thead><tr>{headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
                <tbody><SkeletonRows rows={rows} cols={headers.length || 1} avatarFirst={avatarFirst} label={label} quiet={quiet} /></tbody>
            </table>
        </div>
    )
}

/** The `.figure-strip` of headline numbers: an eyebrow label over a figure. */
export function SkeletonFigureStrip({ count = 3, label, quiet = false }) {
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <div className="figure-strip" aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <div key={i}>
                        <span className="figure-label"><SkeletonLine width="60%" /></span>
                        <strong><SkeletonLine width="5rem" /></strong>
                    </div>
                ))}
            </div>
        </>
    )
}

/** A settings form: label over input, in the page's own form grid. */
export function SkeletonFormGrid({ fields = 4, className = 'form-grid', label, quiet = false }) {
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <div className={className} aria-hidden="true">
                {Array.from({ length: fields }, (_, i) => (
                    <div key={i}>
                        <div className="form-label"><SkeletonLine width="40%" /></div>
                        <div className="form-input skel-input" />
                    </div>
                ))}
            </div>
        </>
    )
}

/**
 * A week grid in the timetable's frame: a header row of days and a column of
 * period times, the shape <Timetable> draws once its slots arrive.
 */
export function SkeletonTimetable({ days = 5, periods = 7, label }) {
    return (
        <SkeletonFramedTable wrapClassName="table-responsive" rows={periods} label={label}
            headers={[<SkeletonLine key="t" width="3rem" />, ...Array.from({ length: days }, (_, d) => <SkeletonLine key={d} width="4rem" />)]} />
    )
}

/**
 * A record's detail panel: term over value pairs in the page's own definition
 * grid (`detail-grid`, `lib-detail-grid` ...).
 */
export function SkeletonDetailGrid({ items = 4, className = 'detail-grid', label, quiet = false }) {
    return (
        <>
            <Announce label={label} quiet={quiet} />
            <dl className={className} aria-hidden="true">
                {Array.from({ length: items }, (_, i) => (
                    <div key={i}>
                        <dt><SkeletonLine width="45%" /></dt>
                        <dd><SkeletonLine width={`${55 + (i % 3) * 15}%`} /></dd>
                    </div>
                ))}
            </dl>
        </>
    )
}

/**
 * Cards whose titles are fixed words, loading their contents: the real card
 * header with its real title, and rows as bars beneath. For pages built from a
 * few titled panels (planners, settings) where only the panel bodies are data.
 *
 *   <SkeletonTitledCards titles={[t('dos.duty.posts'), t('dos.duty.rosterTitle')]} />
 */
export function SkeletonTitledCards({ titles = [], rows = 3, label }) {
    return (
        <>
            <Announce label={label} />
            {titles.map((title, i) => (
                <div key={i} className={`card${i < titles.length - 1 ? ' mb-1-5' : ''}`} aria-hidden="true">
                    <div className="card-header"><h2 className="card-title">{title}</h2></div>
                    <div className="card-content"><SkeletonRowList items={rows} quiet iconClassName="" /></div>
                </div>
            ))}
        </>
    )
}
