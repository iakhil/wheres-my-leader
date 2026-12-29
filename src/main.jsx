import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bookmark,
  SlidersHorizontal,
  ChartColumn,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  CircleHelp,
  Clock3,
  Globe2,
  History,
  Download,
  MapPin,
  Moon,
  Search,
  Sun,
  X,
  ArrowUpDown,
  Check,
  Info,
} from 'lucide-react'
import { dateCorrections } from './corrections'
import { periods, reportWindow, previousWindow } from './periods'
import { downloadReports } from './exportReports'
import { SaveButton, StorageNotice, useSavedReports, UndoRemoval } from './SaveButton'
import ActivitySummary from './ActivitySummary'
import useDisclosure from './useDisclosure'
import CopyVisitLink from './CopyVisitLink'
import WorldMap from './WorldMap'
import ReportTimeline from './ReportTimeline'
import Portrait, { PortraitCredits } from './Portrait'
import mark from './mark.svg?inline'
import {
  dates,
  dateLabel,
  asOf,
  locationLabel,
  sourceName,
  activityThrough,
  byVisitType,
  reportLag,
  publishers,
  archive,
  destinations,
} from './model'
import { readVisit, visitHash, activityHash, readActivity, replaceFragment } from './visitLinks'
import './styles.css'

function SearchBox({ query, setQuery, label = 'Search country or leader', placeholder = label }) {
  const input = useRef(null)
  useEffect(() => {
    function focusSearch(event) {
      if (
        event.key !== '/' ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.isComposing ||
        event.target.closest?.('input,textarea,select,dialog,[contenteditable]') ||
        document.querySelector('dialog[open]')
      )
        return
      event.preventDefault()
      input.current.focus()
      input.current.select()
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [])
  function clearSearch() {
    setQuery('')
    input.current.focus()
  }
  return (
    <div className="search" role="search">
      <Search size={18} />
      <input
        type="search"
        ref={input}
        aria-keyshortcuts="/"
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && query) {
            e.preventDefault()
            clearSearch()
          }
        }}
        aria-label={label}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query && (
        <button aria-label="Clear search" onClick={clearSearch}>
          <X size={16} />
        </button>
      )}
    </div>
  )
}
function VisitFilters({ filter, setFilter, total, abroad }) {
  return (
    <div className="filters" role="group" aria-label="Visit type">
      {[
        ['all', 'All', total],
        ['home', 'At home', total - abroad],
        ['abroad', 'Abroad', abroad],
      ].map(([key, label, count]) => (
        <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}>
          {label} <span>{count}</span>
        </button>
      ))}
    </div>
  )
}
function VisitBadge({ abroad }) {
  return (
    <span className={abroad ? 'away' : ''}>
      <i />
      {abroad ? 'Abroad' : 'At home'}
    </span>
  )
}
function List({
  leaders,
  matches,
  query,
  setQuery,
  filter,
  setFilter,
  hover,
  onHover,
  onSelect,
  clear,
  sort,
  setSort,
  listPosition,
  cutoff,
}) {
  const list = useRef(null)
  useLayoutEffect(() => {
    const position = listPosition.current
    if (!position) return
    listPosition.current = null
    list.current.scrollTop = position.scrollTop
    list.current.children[position.index]?.focus({ preventScroll: true })
  }, [listPosition])
  const abroad = matches.filter((l) => l.latest.abroad).length
  const menu = useDisclosure()
  const rows = [...leaders]
  if (sort === 'Country') rows.sort((a, b) => a.country.localeCompare(b.country))
  if (sort === 'Name') rows.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'Latest' || sort === 'Oldest') {
    rows.sort((a, b) => {
      const order = a.latest.date.localeCompare(b.latest.date)
      return (sort === 'Latest' ? -order : order) || a.name.localeCompare(b.name)
    })
  }
  return (
    <>
      <div className="list-head">
        <div className="list-title">
          <h1>World leaders</h1>
          <span className="sr-only" role="status">
            {rows.length} matching leaders
          </span>
          <div className="sort" {...menu.container}>
            <button
              ref={menu.trigger}
              className="sort-button"
              aria-expanded={menu.open}
              aria-label={`Sort leaders by ${sort}`}
              title="Sort leaders"
              onClick={() => menu.setOpen(!menu.open)}
            >
              <ArrowUpDown size={14} /> {sort} <ChevronDown size={14} />
            </button>
            {menu.open && (
              <div className="sort-menu pop">
                {['Latest', 'Oldest', 'Name', 'Country'].map((value) => (
                  <button
                    key={value}
                    aria-pressed={value === sort}
                    onClick={() => {
                      setSort(value)
                      menu.close()
                    }}
                  >
                    {value}
                    {value === sort && <Check />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <SearchBox {...{ query, setQuery }} />
        <VisitFilters {...{ filter, setFilter, abroad }} total={matches.length} />
      </div>
      <div ref={list} className="scroll" key={filter + query + sort}>
        {rows.map((leader, index) => {
          const { id, name, country, latest } = leader
          return (
            <button
              key={id}
              className={'row ' + (hover === id ? 'hovered' : '')}
              onFocus={() => onHover(id)}
              onBlur={() => onHover(null)}
              onMouseEnter={() => onHover(id)}
              onMouseLeave={() => onHover(null)}
              onClick={() => {
                listPosition.current = { index, scrollTop: list.current.scrollTop }
                onSelect(leader)
              }}
            >
              <Portrait id={id} />
              <span className="identity">
                <strong>{name}</strong>
                <span className="place">
                  {country}
                  {latest.abroad && (
                    <>
                      {' '}
                      <ArrowRight size={13} aria-label="reported in" /> {latest.country}
                    </>
                  )}
                </span>
              </span>
              <span className="row-info">
                <VisitBadge abroad={latest.abroad} />
                <time dateTime={latest.date}>{dateLabel(latest.date)}</time>
                {sort === 'Oldest' && latest.date < cutoff && (
                  <small className="lag-days">
                    {(Date.parse(cutoff) - Date.parse(latest.date)) / 86400000}d gap
                  </small>
                )}
              </span>
            </button>
          )
        })}
        {!rows.length && <Empty clear={clear} />}
      </div>
      <div className="notice">
        <Clock3 size={15} />
        Last reported visits · Dates vary by leader.
      </div>
    </>
  )
}
function Empty({ clear, savedCount, showAll }) {
  return (
    <div className="empty">
      {savedCount === undefined ? <Search /> : <Bookmark />}
      <h3>
        {savedCount === undefined
          ? 'No matching reports'
          : savedCount
            ? 'No saved reports match'
            : 'No saved reports yet'}
      </h3>
      {savedCount === 0 && <p>Use Save on a report to keep it here.</p>}
      {savedCount ? (
        <button onClick={showAll}>Show all saved reports</button>
      ) : (
        <button onClick={clear}>{savedCount === 0 ? 'Browse reports' : 'Clear filters'}</button>
      )}
    </div>
  )
}
function Source({ report }) {
  return (
    <a href={report.url} target="_blank" rel="noopener noreferrer">
      {sourceName(report)} <ArrowUpRight size={15} />
    </a>
  )
}
function Details({
  saved,
  leader,
  close,
  fromActivity,
  preview,
  setPreview,
  openHistory,
  openSaved,
  cutoff,
}) {
  const { id, name, role, country, latest, reports, newest } = leader
  const historical = latest.date < newest.date
  const lag = reportLag(latest.date, cutoff)
  const correction = dateCorrections.find(
    (c) => c.id === id && c.date === latest.date && c.country === latest.country,
  )
  const countries = new Set(reports.map((r) => r.country)).size
  const ref = useRef(null)
  useEffect(() => {
    ref.current.focus({ preventScroll: true })
  }, [id, latest])
  return (
    <div className="details scroll" key={id + latest.date + latest.country}>
      <div className="profile-nav">
        <button ref={ref} className="back" onClick={close}>
          <ArrowLeft size={17} />
          {fromActivity ? 'Back to Activity' : 'All leaders'}
        </button>
        {preview && (
          <button className="back" onClick={() => setPreview(null)}>
            Original report <History size={16} />
          </button>
        )}
      </div>
      <div className="profile">
        <Portrait id={id} />
        <div>
          <h1>{name}</h1>
          <p>
            {role} · {country}
          </p>
        </div>
      </div>
      <div className="recent">
        <div className="report-actions">
          <h3>
            {historical
              ? 'Archived report'
              : reports[1]?.date === latest.date
                ? 'Selected report'
                : 'Latest report'}
          </h3>
          {historical && (
            <button
              className="back newest"
              onClick={() => setPreview(newest)}
              aria-label={`View latest report for ${name}, ${dateLabel(newest.date)}`}
            >
              View latest <ArrowRight size={14} />
            </button>
          )}
        </div>
        <h2>
          <MapPin />
          {locationLabel(latest)}
        </h2>
        <div className="meta">
          <time dateTime={latest.date}>{dateLabel(latest.date)}</time>
          <VisitBadge abroad={latest.abroad} />
        </div>
        {lag && (
          <div className="report-lag">
            <Clock3 size={14} />
            {lag}
          </div>
        )}
        {correction && (
          <div className="report-lag correction">
            <Info size={14} />
            Report date corrected from {dateLabel(correction.oldDate)}.
          </div>
        )}
        <p>{latest.purpose}</p>
        <div className="report-actions">
          <Source report={latest} />
          <SaveButton saved={saved} report={latest} name={name} />
          <CopyVisitLink report={latest} />
        </div>
      </div>
      {saved.keys.size > 0 && (
        <button className="open-saved" onClick={openSaved}>
          <Bookmark size={15} />
          View saved reports ({saved.keys.size}) <ArrowRight size={15} />
        </button>
      )}
      <StorageNotice saved={saved} />
      <p className="caution">
        <Info size={16} />
        The report describes a past visit. The leader’s current location is unknown.
      </p>
      <button
        className="profile-history"
        onClick={openHistory}
        aria-label={'View report summary for ' + name}
      >
        <ChartColumn size={18} />
        {reports.length} {reports.length === 1 ? 'report' : 'reports'} · {countries}{' '}
        {countries === 1 ? 'country' : 'countries'}
        <ArrowRight size={16} />
      </button>
      {reports.length > 1 && (
        <div className="timeline">
          <h3>{reports[1]?.date === latest.date ? 'Other reports' : 'Previous reports'}</h3>
          {reports.slice(1).map((r) => (
            <article key={r.date + r.country}>
              <div className="timeline-date">
                <time dateTime={r.date}>{dateLabel(r.date)}</time>
                <SaveButton saved={saved} report={r} name={name} />
              </div>
              <strong>{locationLabel(r)}</strong>
              <p>{r.purpose}</p>
              <div className="report-actions">
                <Source report={r} />
                <button
                  className="show-visit"
                  aria-label={`Show ${locationLabel(r)} on the map, ${dateLabel(r.date)}`}
                  onClick={() => setPreview(r)}
                >
                  <MapPin size={14} />
                  View on map
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
function DateMenu({ date, setDate, timeline = false }) {
  const index = dates.indexOf(date)
  return (
    <div className="date-nav pop">
      <label className="date">
        <CalendarDays size={18} />
        <span>
          <span>Reports through</span>
          <strong>{dateLabel(date)}</strong>
        </span>
        <ChevronDown size={15} />
        <select value={date} aria-label="Reports through" onChange={(e) => setDate(e.target.value)}>
          {dates.map((d) => (
            <option key={d} value={d}>
              {dateLabel(d)}
              {d === dates[0] ? ' (latest)' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="date-steps">
        <button
          aria-label="Previous report date"
          title="Previous report date"
          disabled={!dates[index + 1]}
          onClick={() => setDate(dates[index + 1])}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          aria-label="Next report date"
          title="Next report date"
          disabled={!dates[index - 1]}
          onClick={() => setDate(dates[index - 1])}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      {timeline && <ReportTimeline date={date} setDate={setDate} />}
    </div>
  )
}

function Activity({ saved, date, setDate, onSelect, previous }) {
  const [query, setQuery] = useState(previous?.query ?? '')
  const [filter, setFilter] = useState(previous?.filter ?? 'all')
  const [removed, setRemoved] = useState(() =>
    previous?.savedOnly && previous.report && !saved.keys.has(visitHash(previous.report))
      ? previous.report
      : null,
  )
  const [savedOnly, setSavedOnly] = useState(previous?.savedOnly ?? false)
  const [leaderId, setLeaderId] = useState(previous?.leaderId ?? '')
  const [destination, setDestination] = useState(previous?.destination ?? '')
  const [publisher, setPublisher] = useState(previous?.publisher ?? '')
  const [days, setDays] = useState(previous?.days)
  const [start, setStart] = useState(previous?.from ?? '')
  const from = days ? reportWindow(date, days).from : start
  function setFrom(value) {
    setDays(undefined)
    setStart(value)
  }
  function setPeriod(period) {
    setStart('')
    setDays(period)
  }
  const [expanded, setExpanded] = useState(previous?.expanded ?? false)
  const selections = [
    archive.find((l) => l.id === leaderId)?.name,
    destination,
    from && 'From ' + dateLabel(from),
    publisher,
  ].filter(Boolean)
  const [group, setGroup] = useState(previous?.group ?? 'destination')
  const [summary, setSummary] = useState(previous?.summary ?? false)
  const [oldest, setOldest] = useState(previous?.oldest ?? false)
  const fragment = activityHash({
    date,
    from,
    days,
    leaderId,
    destination,
    publisher,
    filter,
    oldest,
    summary,
    group,
  })
  useEffect(() => replaceFragment(fragment), [fragment])
  function changeEnd(next) {
    if (!days && from > next) setFrom(next)
    setDate(next)
  }
  const feed = useRef(null)
  const savedButton = useRef(null)
  function dismissRemoval() {
    setRemoved(null)
    savedButton.current?.focus()
  }
  useEffect(() => {
    if (!savedOnly || (removed && saved.keys.has(visitHash(removed)))) setRemoved(null)
  }, [savedOnly, removed, saved.keys])
  const summaryButton = useRef(null)
  function showReports() {
    setSummary(false)
    summaryButton.current.focus()
  }
  function showGroup(field, key, earlier) {
    const update = { leaderId: setLeaderId, publisher: setPublisher, destination: setDestination }
    update[field](key)
    if (earlier) showPeriod(earlier.from, earlier.date)
    else showReports()
  }
  function showPeriod(first, last) {
    if (last !== date) {
      const available = dates.filter((d) => d >= first && d <= last)
      setFrom(available.at(-1))
      setDate(available[0])
    }
    showReports()
  }
  function showBucket(key) {
    const days = dates.filter((day) => day.startsWith(key) && day <= date && day >= from)
    setFrom(days.at(-1))
    setDate(days[0])
    showReports()
  }
  const lastButton = useRef(null)
  const [scrolled, setScrolled] = useState(false)
  const dirty =
    savedOnly ||
    leaderId ||
    destination ||
    query ||
    filter !== 'all' ||
    publisher ||
    from ||
    date !== dates[0]
  function focusFilters() {
    feed.current.scrollTop = 0
    feed.current.querySelector('input[type=search]').focus({ preventScroll: true })
  }
  function resetFilters() {
    setSavedOnly(false)
    resetCriteria()
  }
  function resetCriteria() {
    setQuery('')
    setFilter('all')
    setPublisher('')
    setLeaderId('')
    setDestination('')
    setFrom('')
    setDate(dates[0])
    focusFilters()
  }
  useLayoutEffect(() => {
    if (!previous) return
    if (previous.savedOnly && !lastButton.current) {
      feed.current.scrollTop = 0
      if (!previous.report) savedButton.current.focus({ preventScroll: true })
      return
    }
    feed.current.scrollTop = previous.scrollTop ?? 0
    lastButton.current?.focus({ preventScroll: true })
  }, [previous])
  const filters = { publisher, leaderId, destination }
  function reportsInRange(from, date) {
    const results = activityThrough(date, query, { ...filters, from })
    return savedOnly ? results.filter(({ report }) => saved.keys.has(visitHash(report))) : results
  }
  const matches = reportsInRange(from, date)
  const prior = summary && days && previousWindow(date, days, dates.at(-1))
  const comparison = prior && {
    ...prior,
    entries: byVisitType(reportsInRange(prior.from, prior.date), filter),
  }
  const abroad = matches.filter(({ report }) => report.abroad).length
  const filtered = byVisitType(matches, filter)
  const canSummarize = Boolean(filtered.length || days)
  const entries = oldest
    ? [...filtered].sort((a, b) => a.report.date.localeCompare(b.report.date))
    : filtered
  return (
    <main
      className="activity"
      ref={feed}
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > e.currentTarget.clientHeight)}
    >
      <div>
        <div className="activity-title">
          <h1>Activity</h1>
          <span role="status">
            {entries.length} {entries.length === 1 ? 'report' : 'reports'}
          </span>
          <div className="activity-share">
            {savedOnly ? (
              <small>{saved.temporary ? 'Saved for this session' : 'Saved on this device'}</small>
            ) : (
              <>
                <CopyVisitLink key={fragment} fragment={fragment} label="Copy filters" />
                {query && location.protocol !== 'file:' && <small>Search text excluded</small>}
              </>
            )}
          </div>
          <button
            className="csv"
            disabled={!entries.length}
            aria-label="Download filtered reports as CSV"
            onClick={() => downloadReports(entries, date, { from, savedOnly })}
          >
            <Download size={16} />
            CSV
          </button>
        </div>
        <p className="print-note">
          {[
            from && 'From ' + dateLabel(from),
            'Through ' + dateLabel(date),
            savedOnly && 'Saved reports',
            archive.find((l) => l.id === leaderId)?.name,
            destination,
            query && 'Search “' + query + '”',
            publisher,
            filter === 'home' ? 'At home' : filter === 'abroad' ? 'Abroad' : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <StorageNotice saved={saved} />
        <div className="activity-actions">
          <SearchBox
            {...{ query, setQuery }}
            label="Search leader, place, purpose or source"
            placeholder="Search reports"
          />
          <div className="activity-dates">
            <DateMenu date={date} setDate={changeEnd} />
            <button
              className="toggle-refine"
              aria-controls="refinements"
              aria-label="Report filters"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={16} />
              <span>Filters</span>
            </button>
          </div>
        </div>
        <div className="activity-refine">
          <div className="activity-limits">
            <VisitFilters {...{ filter, setFilter, abroad }} total={matches.length} />
            <div className="periods" role="group" aria-label="Date range">
              <button aria-pressed={!from} onClick={() => setPeriod(undefined)}>
                All dates
              </button>
              {periods.map((period) => (
                <button key={period} aria-pressed={days === period} onClick={() => setPeriod(period)}>
                  {period} days
                </button>
              ))}
            </div>
          </div>
          {!expanded && selections.length > 0 && (
            <button className="selections" onClick={() => setExpanded(true)}>
              {selections.join(' · ')}
            </button>
          )}
          <div id="refinements" className={'refinements' + (expanded ? ' expanded' : '')}>
            <label>
              Leader
              <select
                value={leaderId}
                aria-label="Filter by leader"
                onChange={(e) => setLeaderId(e.target.value)}
              >
                <option value="">All leaders</option>
                {[...archive]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Destination
              <select
                value={destination}
                aria-label="Filter by destination"
                onChange={(e) => setDestination(e.target.value)}
              >
                <option value="">All countries</option>
                {destinations.map((country) => (
                  <option key={country}>{country}</option>
                ))}
              </select>
            </label>
            <label>
              From
              <select
                aria-label="Reports from"
                value={days ? 'window' : from}
                onChange={(event) => setFrom(event.target.value)}
              >
                <option value="">Beginning</option>
                {days && (
                  <option value="window" disabled>
                    {dateLabel(from)}
                  </option>
                )}
                {dates
                  .filter((d) => d <= date)
                  .map((d) => (
                    <option key={d} value={d}>
                      {dateLabel(d)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Source
              <select value={publisher} onChange={(event) => setPublisher(event.target.value)}>
                <option value="">All sources</option>
                {publishers.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="activity-order">
          <button
            ref={summaryButton}
            className="summary-toggle"
            aria-expanded={summary && canSummarize}
            disabled={!canSummarize}
            onClick={() => setSummary(!summary)}
          >
            <ChartColumn size={16} />
            Summary
          </button>
          <button
            ref={savedButton}
            className="saved-filter"
            aria-label={'Show saved reports only (' + saved.keys.size + ')'}
            aria-pressed={savedOnly}
            onClick={() => setSavedOnly(!savedOnly)}
          >
            <Bookmark size={15} fill={savedOnly ? 'currentColor' : 'none'} />
            Saved <span>{saved.keys.size}</span>
          </button>
          {dirty && entries.length > 0 && (
            <button className="back" onClick={resetFilters}>
              <X size={14} />
              Clear filters
            </button>
          )}
          <button className="sort-button" aria-pressed={oldest} onClick={() => setOldest(!oldest)}>
            <ArrowUpDown size={14} />
            {oldest ? 'Oldest first' : 'Newest first'}
          </button>
        </div>
        {summary && canSummarize && (
          <ActivitySummary
            savedOnly={savedOnly}
            period={days ? { date, from, days } : undefined}
            comparison={comparison}
            field={group}
            setField={setGroup}
            entries={entries}
            onPeriod={showPeriod}
            onBucket={showBucket}
            onGroup={showGroup}
          />
        )}
        {!entries.length && (
          <Empty
            clear={resetFilters}
            savedCount={savedOnly ? saved.keys.size : undefined}
            showAll={resetCriteria}
          />
        )}
        {scrolled && !removed && (
          <button
            className="top-link pop"
            onClick={focusFilters}
            aria-label="Return to report filters"
            title="Return to report filters"
          >
            <ArrowUp size={19} />
          </button>
        )}
        {entries.map(({ leader, report }, i) => (
          <React.Fragment key={leader.id + report.date + report.country}>
            {entries[i - 1]?.report.date !== report.date && <h3>{dateLabel(report.date)}</h3>}
            <article>
              <button
                ref={report === previous?.report ? lastButton : null}
                aria-label={`Show ${leader.name} in ${locationLabel(report)} on the map, ${dateLabel(report.date)}`}
                onClick={() =>
                  onSelect({
                    report,
                    date,
                    savedOnly,
                    query,
                    filter,
                    publisher,
                    leaderId,
                    destination,
                    from,
                    days,
                    oldest,
                    expanded,
                    summary,
                    group,
                    scrollTop: feed.current.scrollTop,
                  })
                }
              >
                <Portrait id={leader.id} />
                <span className="identity">
                  <strong>{leader.name}</strong>
                  <span>{leader.country}</span>
                </span>
              </button>
              <div>
                <div className="meta">
                  <strong>
                    <MapPin size={16} />
                    {locationLabel(report)}
                  </strong>
                  <VisitBadge abroad={report.abroad} />
                </div>
                <p>{report.purpose}</p>
                <div className="report-actions">
                  <Source report={report} />
                  <SaveButton
                    saved={saved}
                    report={report}
                    name={leader.name}
                    onRemove={savedOnly ? setRemoved : undefined}
                  />
                </div>
              </div>
            </article>
          </React.Fragment>
        ))}
        {savedOnly && removed && !saved.keys.has(visitHash(removed)) && (
          <UndoRemoval saved={saved} report={removed} dismiss={dismissRemoval} />
        )}
      </div>
    </main>
  )
}
function About({ close }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="about-title"
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <button className="small" aria-label="Close" onClick={close}>
          <X />
        </button>
        <h1 id="about-title">How it works</h1>
        <h2>How do I read the map?</h2>
        <p>
          Each portrait marks the country of the latest reported visit through the selected date. The small
          flag shows the leader’s home country. Select a portrait to see the region, purpose and source.
          With the map focused, use arrow keys to pan, + and − to zoom, and Home to reset.
        </p>
        <h2>How do I find a past visit?</h2>
        <p>
          Activity searches places, leaders, purposes and source names together. Try “Modi Florida summit”.
          Select a leader in the results to open that visit. If a day has multiple reports, you can choose
          another destination from the profile. Press / to focus search and Escape to clear it.
        </p>
        <h2>Where do saved reports go?</h2>
        <p>
          Choose Save on a report, then open Activity and select Saved. The number beside Saved counts all
          your saved reports. Dates, searches and other filters can narrow the list. Choose CSV to download
          the visible reports. A shared link leaves out your saved list.
        </p>
        <p>
          This browser keeps your selections on this device. Clearing site data removes them. If storage is
          unavailable, download a CSV before leaving or reloading the page.
        </p>
        <h2>How do I compare reports?</h2>
        <p>
          In Activity, choose 7, 30 or 90 days and open Summary. The first period ends on the selected date.
          The second covers the same number of days immediately before it. Both use your search and filters.
          Select a bar to see the reports, or download the comparison by destination, leader or source.
          Several reports can describe one visit. A zero means no matching reports in the archive.
        </p>
        <h2>How recent is the information?</h2>
        <p>
          Dated news and official reports can appear the day they are published. Travel tables are delayed
          by at least 48 hours. Some leaders have gaps of weeks or months. “At home” and “Abroad” describe
          the visit on the date shown. We don’t infer where someone is now.
        </p>
        <h2>Where do the reports come from?</h2>
        <p>
          We use government releases, The Tribune and international travel tables on Wikipedia. Each report
          links to its source. Travel plans alone don’t establish a visit.
        </p>
        <PortraitCredits />
        <p className="credits">Map data from Natural Earth · Flags by flag-icons · Inter typeface</p>
      </div>
    </dialog>
  )
}
function App() {
  const saved = useSavedReports()
  const [activityReturn, setActivityReturn] = useState(() => readActivity(location.hash))
  const [activityKey, setActivityKey] = useState(0)
  const [page, setPage] = useState(activityReturn ? 'activity' : 'map')
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('wml-theme') === 'dark'
    } catch {
      return false
    }
  })
  function toggleTheme() {
    setDark(!dark)
    try {
      localStorage.setItem('wml-theme', dark ? 'light' : 'dark')
    } catch {
      // Offline copies and private browsing can block storage.
    }
  }
  const [about, setAbout] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('Latest')
  const [selectedReport, setSelectedReport] = useState(() => readVisit(location.hash))
  const [missingVisit, setMissingVisit] = useState(
    () => /^#(visit|activity)=/.test(location.hash) && !selectedReport && !activityReturn,
  )
  const [date, setDate] = useState(activityReturn?.date ?? selectedReport?.date ?? dates[0])
  const [hover, onHover] = useState(null)
  const listPosition = useRef(null)
  // A historical visit may fall outside the original search and visit filter.
  const [preview, setPreview] = useState(null)
  const mapDate = preview?.date ?? date
  const matches = asOf(mapDate, preview ? '' : query, 'all', preview ?? selectedReport)
  const leaders =
    preview || filter === 'all' ? matches : matches.filter((l) => l.latest.abroad === (filter === 'abroad'))
  const selected = leaders.find((l) => l.id === selectedReport?.id)
  useEffect(() => {
    const label = selected
      ? [selected.name, locationLabel(selected.latest), dateLabel(selected.latest.date)].join(' · ')
      : [page === 'activity' ? 'Activity' : 'World map', dateLabel(mapDate)].join(' · ')
    document.title = label + ' | Where’s My Leader?'
  }, [page, mapDate, selected?.name, selected?.latest])
  useEffect(() => {
    function openLink() {
      listPosition.current = null
      const report = readVisit(location.hash)
      const activity = readActivity(location.hash)
      setMissingVisit(/^#(visit|activity)=/.test(location.hash) && !report && !activity)
      setPage(activity ? 'activity' : 'map')
      setActivityReturn(activity)
      setActivityKey((key) => key + 1)
      setPreview(null)
      setQuery('')
      setFilter('all')
      onHover(null)
      setSelectedReport(report)
      setDate(activity?.date ?? report?.date ?? dates[0])
    }
    window.addEventListener('hashchange', openLink)
    return () => window.removeEventListener('hashchange', openLink)
  }, [])
  useEffect(() => {
    if (page !== 'map') return
    if (selected || /^#(visit|activity)=/.test(location.hash))
      replaceFragment(selected ? visitHash(selected.latest) : '')
  }, [selected?.latest, page, activityKey])
  function clear() {
    setQuery('')
    setFilter('all')
    setDate(dates[0])
    onHover(null)
  }
  function onSelect(leader) {
    setMissingVisit(false)
    if (preview && leader) {
      listPosition.current = null
      setQuery('')
      setFilter('all')
      setDate(mapDate)
    }
    setPreview(null)
    setActivityReturn(null)
    setSelectedReport(leader?.latest)
    onHover(null)
  }
  function closeProfile() {
    if (activityReturn) navigate('activity')
    else onSelect(null)
  }
  function navigate(next) {
    setMissingVisit(false)
    listPosition.current = null
    setPreview(null)
    if (next === 'activity' && selectedReport && activityReturn) setDate(activityReturn.date)
    if (next === 'map') setActivityReturn(null)
    setPage(next)
    setSelectedReport(null)
    onHover(null)
    setFilter('all')
    setQuery('')
  }
  return (
    <div
      className={'app ' + (dark ? 'dark' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !about) {
          if (selected) closeProfile()
          else onHover(null)
        }
      }}
    >
      <header>
        <button
          className="brand"
          onClick={() => {
            navigate('map')
            clear()
          }}
        >
          <img src={mark} alt="" />
          Where’s My Leader?
        </button>
        <nav>
          <button aria-pressed={page === 'map'} onClick={() => navigate('map')}>
            <Globe2 />
            World map
          </button>
          <button aria-pressed={page === 'activity'} onClick={() => navigate('activity')}>
            <History />
            Activity
          </button>
        </nav>
        <div className="more">
          <button aria-label="How it works" onClick={() => setAbout(true)}>
            <CircleHelp />
            <span>How it works</span>
          </button>
          <button aria-label={dark ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      {missingVisit && (
        <div className="missing-visit" role="status">
          <Info size={16} /> This link doesn’t match the archive. Showing the latest reports.
          <button onClick={() => setMissingVisit(false)} aria-label="Dismiss unavailable link notice">
            <X size={16} />
          </button>
        </div>
      )}
      {page === 'map' ? (
        <main className="explorer">
          <aside>
            <p className="print-note">Reports through {dateLabel(mapDate)}</p>
            {selected ? (
              <Details
                saved={saved}
                leader={selected}
                cutoff={mapDate}
                openSaved={() => {
                  navigate('activity')
                  setDate(dates[0])
                  setActivityReturn({ date: dates[0], savedOnly: true })
                }}
                openHistory={() => {
                  navigate('activity')
                  setDate(mapDate)
                  setActivityReturn({ leaderId: selected.id, summary: true, scrollTop: 0 })
                }}
                close={closeProfile}
                fromActivity={!!activityReturn}
                preview={preview}
                setPreview={(report) => setPreview(report === selectedReport ? null : report)}
              />
            ) : (
              <List
                cutoff={mapDate}
                {...{
                  leaders,
                  matches,
                  listPosition,
                  sort,
                  setSort,
                  query,
                  setQuery,
                  filter,
                  setFilter,
                  hover,
                  onHover,
                  onSelect,
                  clear,
                }}
              />
            )}
          </aside>
          <WorldMap {...{ leaders, selected, hover, onHover, onSelect, preview }}>
            <DateMenu
              timeline
              date={mapDate}
              setDate={(v) => {
                listPosition.current = null
                onSelect(null)
                setDate(v)
              }}
            />
          </WorldMap>
        </main>
      ) : (
        <Activity
          saved={saved}
          key={activityKey}
          {...{ date, setDate }}
          previous={activityReturn}
          onSelect={(selection) => {
            setActivityReturn(selection)
            setPage('map')
            setDate(selection.report.date)
            setSelectedReport(selection.report)
          }}
        />
      )}
      {about && <About close={() => setAbout(false)} />}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
