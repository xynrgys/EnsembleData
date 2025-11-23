# Configuration Fix: ETF Start Dates

## Issue
The downloader was using a global start date (`2024-01-01`) for all ETFs instead of using each ETF's individual start date from the metadata.

## Root Cause
In `config.js`, the setting was:
```javascript
useETFStartDates: false
```

This caused all ETFs to download from `2024-01-01`, ignoring the historical data available from their actual start dates (ranging from 2017 to 2024).

## Fix Applied
Changed `config.js` line 11:
```javascript
useETFStartDates: true  // Now uses individual ETF start dates
```

## Result
Each ETF now downloads from its optimal start date:

| ETF | Symbol | Start Date | Data Years |
|-----|--------|------------|------------|
| DIA | SPDR Dow Jones | 2017-05-11 | ~7.5 years |
| SPY | SPDR S&P 500 | 2017-02-16 | ~7.8 years |
| QQQ | PowerShares QQQ | 2017-01-26 | ~8 years |
| ARKQ | ARK Robotics | 2020-03-19 | ~4.7 years |
| BITO | Bitcoin ETF | 2022-11-22 | ~2 years |
| ARKX | ARK Space | 2024-01-02 | ~11 months |
| FTXG | Food & Beverage | 2024-01-02 | ~11 months |

## Verification
```bash
node -e "const config = require('./config'); console.log('DIA:', config.getStartDate('diaususd'));"
# Output: DIA: 2017-05-11 ✓
```

## Note: 62 ETFs (not 61)
The metadata file contains **62 ETFs** total. The count of 61 in the documentation was off by one. All 62 ETFs from your metadata have been correctly imported.

## Next Steps
Run the downloader again:
```bash
npm run download
```

Now each ETF will download from its true start date, maximizing the amount of historical data collected.
