import Papa from 'papaparse'
import { useEffect, useMemo, useState } from 'react'

type CsvRecord = {
  Datum?: string
  Worte?: string
  Bedeutung?: string
}

type Flashcard = {
  id: string
  date: string
  word: string
  meaning: string
}

type PersistedProgress = Record<string, boolean>

type CsvSelection = {
  canceled: boolean
  filePath?: string
}

type CsvFile = {
  name: string
  path: string
}

declare global {
  interface Window {
    flashy?: {
      chooseCsvFile: () => Promise<CsvSelection>
      readCsvFile: (filePath: string) => Promise<string>
      findCsvFiles: () => Promise<CsvFile[]>
    }
  }
}

const LAST_FILE_KEY = 'flashy:last-file'

function sanitize(text: string | undefined) {
  return (text ?? '').trim()
}

function makeCardId(date: string, word: string, meaning: string) {
  return `${date}::${word}::${meaning}`
}

function parseFlashcards(csvText: string) {
  const result = Papa.parse<CsvRecord>(csvText, {
    header: true,
    skipEmptyLines: true,
  })

  return result.data
    .map((row) => {
      const date = sanitize(row.Datum)
      const word = sanitize(row.Worte)
      const meaning = sanitize(row.Bedeutung)

      if (!word || !meaning) {
        return null
      }

      return {
        id: makeCardId(date, word, meaning),
        date: date || 'Undated',
        word,
        meaning,
      } satisfies Flashcard
    })
    .filter((card): card is Flashcard => card !== null)
}

function loadProgress(deckKey: string | null): PersistedProgress {
  if (!deckKey) {
    return {}
  }

  const value = localStorage.getItem(`flashy:progress:${deckKey}`)
  if (!value) {
    return {}
  }

  try {
    return JSON.parse(value) as PersistedProgress
  } catch {
    return {}
  }
}

function saveProgress(deckKey: string, progress: PersistedProgress) {
  localStorage.setItem(`flashy:progress:${deckKey}`, JSON.stringify(progress))
}

function App() {
  const bridge = window.flashy
  const bridgeError = bridge
    ? null
    : 'Desktop bridge unavailable. Run this app through Electron.'
  const [availableFiles, setAvailableFiles] = useState<CsvFile[]>([])
  const [selectedPath, setSelectedPath] = useState<string | null>(() => {
    return localStorage.getItem(LAST_FILE_KEY)
  })
  const [cards, setCards] = useState<Flashcard[]>([])
  const [progress, setProgress] = useState<PersistedProgress>({})
  const [selectedDate, setSelectedDate] = useState<string>('All dates')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isMeaningVisible, setIsMeaningVisible] = useState(false)
  const [shuffle, setShuffle] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    if (!bridge) {
      return
    }

    void bridge.findCsvFiles().then(setAvailableFiles).catch(() => {
      setAvailableFiles([])
    })
  }, [bridge])

  useEffect(() => {
    if (!bridge || !selectedPath) {
      return
    }

    const desktopBridge = bridge
    const deckPath = selectedPath

    async function loadDeck() {
      setIsBusy(true)
      setError(null)

      try {
        const csvText = await desktopBridge.readCsvFile(deckPath)
        const nextCards = parseFlashcards(csvText)
        setCards(nextCards)
        setProgress(loadProgress(deckPath))
        setSelectedDate('All dates')
        setCurrentIndex(0)
        setIsMeaningVisible(false)
        localStorage.setItem(LAST_FILE_KEY, deckPath)
      } catch {
        setCards([])
        setError('Unable to read the selected CSV file.')
      } finally {
        setIsBusy(false)
      }
    }

    void loadDeck()
  }, [bridge, selectedPath])

  const groupedDates = useMemo(() => {
    return ['All dates', ...new Set(cards.map((card) => card.date))]
  }, [cards])

  const activeCards = useMemo(() => {
    return selectedPath ? cards : []
  }, [cards, selectedPath])

  const activeProgress = useMemo(() => {
    return selectedPath ? progress : {}
  }, [progress, selectedPath])

  const filteredCards = useMemo(() => {
    const source =
      selectedDate === 'All dates'
        ? activeCards
        : activeCards.filter((card) => card.date === selectedDate)

    if (!shuffle) {
      return source
    }

    return [...source].sort((left, right) => left.id.localeCompare(right.id))
  }, [activeCards, selectedDate, shuffle])

  const currentCard = filteredCards[currentIndex] ?? null
  const masteredCount = filteredCards.filter((card) => activeProgress[card.id]).length
  const completion = filteredCards.length
    ? Math.round((masteredCount / filteredCards.length) * 100)
    : 0

  function move(delta: number) {
    setIsMeaningVisible(false)
    setCurrentIndex((index) => {
      if (!filteredCards.length) {
        return 0
      }

      return (index + delta + filteredCards.length) % filteredCards.length
    })
  }

  function updateProgress(cardId: string, mastered: boolean) {
    if (!selectedPath) {
      return
    }

    setProgress((current) => {
      const next = {
        ...current,
        [cardId]: mastered,
      }

      saveProgress(selectedPath, next)
      return next
    })
  }

  async function chooseFile() {
    if (!bridge) {
      return
    }

    const selection = await bridge.chooseCsvFile()
    if (selection.canceled || !selection.filePath) {
      return
    }

    setSelectedPath(selection.filePath)
    const refreshed = await bridge.findCsvFiles().catch(() => [])
    setAvailableFiles(refreshed)
  }

  return (
    <div className="shell">
      <div className="shell__glow shell__glow--left" />
      <div className="shell__glow shell__glow--right" />

      <header className="hero-panel">
        <div>
          <p className="eyebrow">Flashy German Deck</p>
          <h1>Study vocabulary with a desktop flow that stays fast as your CSV grows.</h1>
          <p className="hero-copy">
            Pick a CSV, focus by date, flip cards instantly, and keep simple mastery
            progress without manually rebuilding decks.
          </p>
        </div>

        <div className="hero-actions">
          <button className="button button--primary" onClick={() => void chooseFile()}>
            Choose CSV file
          </button>
          <label className="toggle">
            <input
              checked={shuffle}
              onChange={(event) => setShuffle(event.target.checked)}
              type="checkbox"
            />
            Stable shuffle
          </label>
        </div>
      </header>

      <main className="dashboard">
        <aside className="sidebar card-panel">
          <div className="panel-heading">
            <h2>Deck source</h2>
            <p>{selectedPath ?? 'No CSV selected yet'}</p>
          </div>

          <div className="file-list">
            {availableFiles.length > 0 ? (
              availableFiles.map((file) => (
                <button
                  key={file.path}
                  className={file.path === selectedPath ? 'file-chip is-active' : 'file-chip'}
                  onClick={() => setSelectedPath(file.path)}
                >
                  <span>{file.name}</span>
                  <small>{file.path}</small>
                </button>
              ))
            ) : (
              <p className="empty-state">No CSV files discovered. Use the picker to choose one.</p>
            )}
          </div>

          <div className="panel-heading">
            <h2>Focus</h2>
            <p>Filter your review set by import date.</p>
          </div>

          <div className="date-grid">
            {groupedDates.map((date) => (
              <button
                key={date}
                className={date === selectedDate ? 'date-pill is-active' : 'date-pill'}
                onClick={() => {
                  setSelectedDate(date)
                  setCurrentIndex(0)
                  setIsMeaningVisible(false)
                }}
              >
                {date}
              </button>
            ))}
          </div>
        </aside>

        <section className="study-column">
          <div className="stats-grid">
            <article className="stat-card card-panel">
              <span>Total cards</span>
              <strong>{activeCards.length}</strong>
            </article>
            <article className="stat-card card-panel">
              <span>Current set</span>
              <strong>{filteredCards.length}</strong>
            </article>
            <article className="stat-card card-panel">
              <span>Mastered</span>
              <strong>{masteredCount}</strong>
            </article>
            <article className="stat-card card-panel">
              <span>Completion</span>
              <strong>{completion}%</strong>
            </article>
          </div>

          <div className="study-card-wrap card-panel">
            {bridgeError || error ? <p className="error-banner">{bridgeError ?? error}</p> : null}
            {isBusy ? <p className="empty-state">Loading vocabulary deck...</p> : null}
            {!isBusy && !currentCard ? (
              <p className="empty-state">
                Choose a CSV file to generate your flashcards.
              </p>
            ) : null}

            {currentCard ? (
              <>
                <div className="study-meta">
                  <span>{currentCard.date}</span>
                  <span>
                    {currentIndex + 1} / {filteredCards.length}
                  </span>
                </div>

                <button
                  className={isMeaningVisible ? 'study-card is-flipped' : 'study-card'}
                  onClick={() => setIsMeaningVisible((visible) => !visible)}
                >
                  <div className="study-card__face">
                    <p className="study-card__label">German</p>
                    <h3>{currentCard.word}</h3>
                  </div>
                  <div className="study-card__face study-card__face--answer">
                    <p className="study-card__label">Meaning</p>
                    <h3>{currentCard.meaning}</h3>
                  </div>
                </button>

                <div className="controls-row">
                  <button className="button" onClick={() => move(-1)}>
                    Previous
                  </button>
                  <button
                    className="button"
                    onClick={() => updateProgress(currentCard.id, !activeProgress[currentCard.id])}
                  >
                    {activeProgress[currentCard.id] ? 'Mark unlearned' : 'Mark mastered'}
                  </button>
                  <button className="button button--primary" onClick={() => move(1)}>
                    Next
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
