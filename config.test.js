// Test configuration - downloads a small dataset for testing
const etfMetadata = require('./etf-metadata');

module.exports = {
    // Short date range for testing
    dateRange: {
        from: '2024-11-01',  // Global start date (ignored when useETFStartDates is true)
        to: '2024-11-07',    // End date (1 week)
        useETFStartDates: false, // Use global date for consistent test
    },

    // Download settings
    downloadConfig: {
        timeframe: 'm1',           // 1 minute intervals
        priceTypes: ['bid', 'ask'], // Download both bid and ask data
        format: 'csv',             // Output format
        volumes: true,             // Include volume data
        volumeUnits: 'millions',   // Volume units
        utcOffset: 0,              // UTC offset in minutes
        ignoreFlats: true,         // Ignore periods with no price change
        batchSize: 10,             // Number of concurrent downloads
        pauseBetweenBatchesMs: 1000, // Pause between batches (ms)
        retryCount: 5,             // Number of retries on failure
        pauseBetweenRetriesMs: 500, // Pause between retries (ms)
    },

    // Output directory
    outputDirectory: './data',

    // Test with just one ETF
    etfMetadata: etfMetadata.filter(etf => etf.symbol === 'SPY'),

    // Get list of Dukascopy instrument IDs
    get etfInstruments() {
        return this.etfMetadata.map(etf => etf.dukascopy_id);
    },

    // Helper function to get start date for a specific instrument
    getStartDate(dukascopyId) {
        if (!this.dateRange.useETFStartDates) {
            return this.dateRange.from;
        }
        const etf = this.etfMetadata.find(e => e.dukascopy_id === dukascopyId);
        return etf ? etf.start_date : this.dateRange.from;
    },

    // Helper function to get ETF name for a Dukascopy ID
    getETFName(dukascopyId) {
        const etf = this.etfMetadata.find(e => e.dukascopy_id === dukascopyId);
        return etf ? `${etf.symbol} - ${etf.name}` : dukascopyId;
    },
};
