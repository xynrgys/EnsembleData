# Dukascopy ETF Data Downloader

A Node.js script to download 1-minute OHLCV (Open, High, Low, Close, Volume) data for US ETFs from Dukascopy. Downloads both bid and ask price data separately.

## Features

- ✅ Downloads 1-minute interval OHLCV data
- ✅ Supports all 61 ETFs available on Dukascopy (including ARK, crypto, and sector-specific ETFs)
- ✅ Downloads both bid and ask data (separate CSV files)
- ✅ Individual start dates for each ETF (optimized data collection)
- ✅ Configurable date ranges
- ✅ CSV output format
- ✅ Includes volume data
- ✅ Automatic retry on failures
- ✅ Progress tracking
- ✅ Batch processing with rate limiting

## Installation

1. Install dependencies:
```bash
npm install
```

## Configuration

Edit `config.js` to customize:

### Date Range
```javascript
dateRange: {
  from: '2024-01-01',  // Start date
  to: '2024-12-31',    // End date or 'now'
}
```

### ETF Selection
By default, all 47 US ETFs are downloaded. To download specific ETFs only, modify the `etfInstruments` array in `config.js`:

```javascript
etfInstruments: [
  'spyususd',  // SPDR S&P 500 ETF
  'qqqususd',  // PowerShares QQQ ETF
  // Add or remove ETFs as needed
]
```

### Download Settings
- **timeframe**: `m1` (1 minute) - can be changed to other intervals (s1, m5, m15, m30, h1, h4, d1, mn1)
- **priceTypes**: `['bid', 'ask']` - downloads both by default
- **format**: `csv` - output format
- **volumes**: `true` - include volume data
- **volumeUnits**: `millions` - volume units

## Usage

Run the downloader:
```bash
npm run download
```

Or directly:
```bash
node download-etf-data.js
```

Or resume download:
```bash
node resume-download.js
```

## Output

Data is saved in the `./data` directory with the following naming convention:
- `{instrument}_bid.csv` - Bid price data
- `{instrument}_ask.csv` - Ask price data

Example:
- `spyususd_bid.csv`
- `spyususd_ask.csv`

### CSV Format

Each CSV file contains the following columns:
- `timestamp` - Unix timestamp in milliseconds
- `open` - Opening price
- `high` - Highest price
- `low` - Lowest price
- `close` - Closing price
- `volume` - Trading volume (in millions by default)

## Available ETFs

The script supports **61 ETFs** from Dukascopy, including:
- **Traditional ETFs** (43): Major indices, sectors, international markets, bonds, commodities
- **Thematic/Innovation ETFs** (14): ARK funds, crypto ETFs, gaming, fintech, aerospace, travel tech
- **Crypto-Related ETFs** (2): BITO, BTF

### Start Dates

Each ETF has its own data start date in Dukascopy's system (ranging from 2017 to 2024). You can:
- Use individual start dates: Set `useETFStartDates: true` in config
- Use a global start date: Set `useETFStartDates: false` and specify a date

### Complete ETF List

See [etf-metadata.js](file:///c:/Users/Syndanimux/.gemini/antigravity/playground/volatile-prominence/etf-metadata.js) for the complete list with symbols, Dukascopy IDs, start dates, and full names.

**Major ETFs include:**
- **Indices**: SPY, QQQ, DIA, IWM, VTI
- **Sectors**: XLE, XLF, XLK, XLV, XLP, XLU, XLY, XLI
- **International**: EEM, EFA, FXI, EWJ, EWZ
- **Commodities**: GLD, SLV, USO, GDX
- **Bonds**: TLT, IEF, JNK, EMB
- **Innovation**: ARKQ, ARKX, ROBO, FINX, ESPO
- **Crypto**: BITO, BTF
- **Thematic**: JETS, AWAY, ITA, PPA

## Error Handling

The script includes:
- Automatic retry mechanism (5 retries by default)
- Detailed error logging
- Summary of failed downloads at the end

## Notes

- Large date ranges may take significant time to download
- Rate limiting is applied to avoid overwhelming the Dukascopy servers
- Ensure you have sufficient disk space for the downloaded data

## License

MIT
