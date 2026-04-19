# Flashy

Flashy is a Windows-friendly desktop flashcard app for studying German vocabulary from CSV files. It uses Electron for the desktop shell and React for an engaging study interface.

## Features

- Pick any CSV file from disk or load one discovered in the sibling `database` folder.
- Parse vocabulary rows with `Datum`, `Worte`, and `Bedeutung` columns into study cards.
- Review by date, shuffle cards, flip cards instantly, and track simple mastery progress.
- Remembers the last CSV you opened and reloads it when you come back.

## CSV Format

The app expects a header row with these columns:

```csv
Datum,Worte,Bedeutung
2/3/2026,erkennen (erkannt),recognize
```

Blank rows are ignored. As your CSV grows, the app reloads the full file each time you open it.

## Development

Install dependencies:

```powershell
npm install
```

Run the desktop app in development:

```powershell
npm run dev
```

## Build

Create production bundles:

```powershell
npm run build
```

Create a Windows installer:

```powershell
npm run dist:win
```

## Notes

- The file picker defaults to the sibling `database` folder when it exists.
- If you add new words daily, just reopen the CSV file in Flashy to refresh the deck.
