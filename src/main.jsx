import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Globe2,
  History,
  House,
  MapPin,
  Moon,
  Plane,
  Search,
  Sun,
  X,
  ListFilter,
  Check,
  Info,
} from 'lucide-react'
import WorldMap from './WorldMap'
import flags from './flags'
import mark from './mark.svg?inline'
import { dates, dateLabel, asOf, locationLabel, sourceName, searchMatch } from './model'
import './styles.css'

function Flag({ id }) {
  return <img alt="" className="flag" src={flags[id]} />
}

function SearchBox({ query, setQuery }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        type="search"
        placeholder="Search country or leader"
        aria-label="Search country or leader"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query && (
        <button aria-label="Clear search" onClick={() => setQuery('')}>
          <X size={16} />
        </button>
      )}
    </label>
  )
}
function List({ leaders, query, setQuery, filter, setFilter, hover, onHover, onSelect, clear }) {
  const [sort, setSort] = useState('Default')
  const [menu, setMenu] = useState(false)
  const rows = [...leaders]
  if (sort === 'Country') rows.sort((a, b) => a.country.localeCompare(b.country))
  if (sort === 'Latest report') rows.sort((a, b) => b.latest.date.localeCompare(a.latest.date))
  return (
    <>
      <div className="list-head">
        <div className="list-title">
          <h1>World leaders</h1>
          <span className="count">{rows.length}</span>
          <div
            className="sort"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
            }}
          >
            <button
              className="small"
              aria-expanded={menu}
              aria-label="Sort leaders"
              title="Sort leaders"
              onClick={() => setMenu(!menu)}
            >
              <ListFilter />
            </button>
            {menu && (
              <div className="sort-menu pop">
                {['Default', 'Country', 'Latest report'].map((value) => (
                  <button
                    key={value}
                    onClick={() => {
                      setSort(value)
                      setMenu(false)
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
        <div className="filters">
          {[
            ['all', 'All'],
            ['home', 'At home'],
            ['abroad', 'Abroad'],
          ].map(([key, label]) => (
            <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}>
              {key === 'home' ? <House /> : key === 'abroad' ? <Plane /> : null}
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="scroll" key={filter + query + sort}>
        {rows.map((leader) => {
          const { id, name, country, latest } = leader
          return (
            <button
              key={id}
              className={'row ' + (hover === id ? 'hovered' : '')}
              onMouseEnter={() => onHover(id)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onSelect(leader)}
            >
              <Flag id={id} />
              <span className="identity">
                <strong>{name}</strong>
                <span>{latest.abroad ? country + ' → ' + latest.country : country}</span>
              </span>
              <span className="row-info">
                <span className={latest.abroad ? 'away' : ''}>
                  <i />
                  {latest.abroad ? 'Abroad' : 'At home'}
                </span>
                <time dateTime={latest.date}>{dateLabel(latest.date)}</time>
              </span>
              <ChevronRight size={16} />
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
function Empty({ clear }) {
  return (
    <div className="empty">
      <Search />
      <h3>No matching reports</h3>
      <button onClick={clear}>Clear filters</button>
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
function Details({ leader, close }) {
  const { id, name, role, country, latest, reports } = leader
  const ref = useRef(null)
  useEffect(() => {
    ref.current.focus({ preventScroll: true })
  }, [id])
  return (
    <div className="details scroll" key={id}>
      <button ref={ref} className="back" onClick={close}>
        <ArrowLeft size={17} />
        All leaders
      </button>
      <div className="profile">
        <Flag id={id} />
        <div>
          <h1>{name}</h1>
          <p>
            {role} · {country}
          </p>
        </div>
      </div>
      <div className="recent">
        <h3>Latest report</h3>
        <h2>
          <MapPin />
          {locationLabel(latest)}
        </h2>
        <div className="meta">
          {dateLabel(latest.date)}
          <span className={latest.abroad ? 'away' : ''}>
            <i />
            {latest.abroad ? 'Abroad' : 'At home'}
          </span>
        </div>
        <p>{latest.purpose}</p>
        <Source report={latest} />
      </div>
      <p className="caution">
        <Info size={16} />
        The report describes a past visit. The leader’s current location is unknown.
      </p>
      {reports.length > 1 && (
        <div className="timeline">
          <h3>Previous reports</h3>
          {reports.slice(1).map((r) => (
            <article key={r.date + r.country}>
              <time>{dateLabel(r.date)}</time>
              <strong>{locationLabel(r)}</strong>
              <p>{r.purpose}</p>
              <Source report={r} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
function DateMenu({ date, setDate }) {
  return (
    <label className="date pop">
      <CalendarDays size={17} />
      <span>Reports through</span>
      <strong>{dateLabel(date)}</strong>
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
  )
}

function Activity({ date, setDate, onSelect }) {
  const [query, setQuery] = useState('')
  const leaders = asOf(date)
  const entries = leaders
    .flatMap((leader) =>
      leader.reports
        .filter((report) => searchMatch(leader, report, query))
        .map((report) => ({ leader, report })),
    )
    .sort((a, b) => b.report.date.localeCompare(a.report.date))
  return (
    <main className="activity">
      <div>
        <h1>Activity</h1>
        <div className="activity-actions">
          <SearchBox {...{ query, setQuery }} />
          <DateMenu {...{ date, setDate }} />
        </div>
        {!entries.length && (
          <Empty
            clear={() => {
              setQuery('')
              setDate(dates[0])
            }}
          />
        )}
        {entries.map(({ leader, report }, i) => (
          <React.Fragment key={leader.id + report.date + report.country}>
            {entries[i - 1]?.report.date !== report.date && <h3>{dateLabel(report.date)}</h3>}
            <article>
              <button
                onClick={() => {
                  setDate(report.date)
                  onSelect(leader)
                }}
              >
                <Flag id={leader.id} />
                <span className="identity">
                  <strong>{leader.name}</strong>
                  <span>{leader.country}</span>
                </span>
              </button>
              <div>
                <strong>
                  <MapPin size={16} />
                  {locationLabel(report)}
                </strong>
                <p>{report.purpose}</p>
                <Source report={report} />
              </div>
            </article>
          </React.Fragment>
        ))}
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
        <h2>What does each flag mean?</h2>
        <p>
          The flag represents the leader’s home country. Its position marks the country in their latest
          report through the selected date. Choose a flag to see the region, purpose and source.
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
        <p className="credits">Map data from Natural Earth · Flags by flag-icons · Inter typeface</p>
      </div>
    </dialog>
  )
}
function App() {
  const [page, setPage] = useState('map')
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
  const [date, setDate] = useState(dates[0])
  const [hover, onHover] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const leaders = asOf(date, query, filter)
  const selected = leaders.find((l) => l.id === selectedId)
  function clear() {
    setQuery('')
    setFilter('all')
    setDate(dates[0])
    onHover(null)
  }
  function onSelect(leader) {
    setSelectedId(leader?.id)
    onHover(null)
  }
  function navigate(next) {
    setPage(next)
    onSelect(null)
    setFilter('all')
    setQuery('')
  }
  return (
    <div
      className={'app ' + (dark ? 'dark' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !about) onSelect(null)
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
      {page === 'map' ? (
        <main className="explorer">
          <aside>
            {selected ? (
              <Details leader={selected} close={() => onSelect(null)} />
            ) : (
              <List {...{ leaders, query, setQuery, filter, setFilter, hover, onHover, onSelect, clear }} />
            )}
          </aside>
          <WorldMap {...{ leaders, selected, hover, onHover, onSelect }}>
            <DateMenu
              date={date}
              setDate={(v) => {
                onSelect(null)
                setDate(v)
              }}
            />
          </WorldMap>
        </main>
      ) : (
        <Activity
          {...{ date, setDate }}
          onSelect={(leader) => {
            setPage('map')
            onSelect(leader)
          }}
        />
      )}
      {about && <About close={() => setAbout(false)} />}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
