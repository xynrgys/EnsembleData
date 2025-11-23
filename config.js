// Configuration file for Dukascopy ETF data downloader
const etfMetadata = require('./etf-metadata');

module.exports = {
    // Date range for data download
    // Set 'useETFStartDates' to true to automatically use each ETF's start date
    // Otherwise, the 'from' date below will be used for all ETFs
    dateRange: {
        from: '2024-01-01',  // Global start date (used when useETFStartDates is false)
        to: 'now',           // End date (YYYY-MM-DD format or 'now' for current date)
        useETFStartDates: true, // Set to true to use individual ETF start dates from metadata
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
        retryOnEmpty: true,        // Retry if no data returned
        useCache: true,            // Enable caching for faster re-downloads
        cacheFolderPath: './.dukascopy-cache', // Cache directory
    },

    // Output directory
    outputDirectory: './data',

    // ETF metadata - includes all 61 available ETFs
    etfMetadata: etfMetadata,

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
