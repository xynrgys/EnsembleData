const { getHistoricalRates } = require('dukascopy-node');
const fs = require('fs');
const path = require('path');
const cliProgress = require('cli-progress');

// Use test config for testing
const config = require('./config.test');

// Ensure output directory exists
if (!fs.existsSync(config.outputDirectory)) {
    fs.mkdirSync(config.outputDirectory, { recursive: true });
}

// Create multi-progress bar container
const multibar = new cliProgress.MultiBar({
    clearOnComplete: false,
    hideCursor: true,
    format: '{etf} [{bar}] {percentage}% | {status}',
}, cliProgress.Presets.shades_classic);

/**
 * Download data for a single ETF with specified price type
 * @param {string} instrument - ETF instrument name (e.g., 'spyususd')
 * @param {string} priceType - Price type ('bid' or 'ask')
 * @returns {Promise<void>}
 */
async function downloadETFData(instrument, priceType) {
    const startTime = Date.now();
    let progressBar = null;

    try {
        const etfName = config.getETFName(instrument);
        const startDate = config.getStartDate(instrument);
        const etfSymbol = config.etfMetadata.find(e => e.dukascopy_id === instrument)?.symbol || instrument;

        console.log(`\n[${etfSymbol}] ${etfName}`);
        console.log(`[${etfSymbol}] Downloading ${priceType} data from ${startDate}...`);

        // Create progress bar for this ETF
        progressBar = multibar.create(100, 0, {
            etf: `${etfSymbol.padEnd(6)} ${priceType.padEnd(3)}`,
            status: 'Starting...'
        });

        const downloadConfig = {
            instrument: instrument,
            dates: {
                from: new Date(startDate),
                to: config.dateRange.to === 'now' ? new Date() : new Date(config.dateRange.to),
            },
            timeframe: config.downloadConfig.timeframe,
            priceType: priceType,
            format: config.downloadConfig.format,
            volumes: config.downloadConfig.volumes,
            volumeUnits: config.downloadConfig.volumeUnits,
            utcOffset: config.downloadConfig.utcOffset,
            ignoreFlats: config.downloadConfig.ignoreFlats,
            batchSize: config.downloadConfig.batchSize,
            pauseBetweenBatchesMs: config.downloadConfig.pauseBetweenBatchesMs,
            retryCount: config.downloadConfig.retryCount,
            pauseBetweenRetriesMs: config.downloadConfig.pauseBetweenRetriesMs,
            retryOnEmpty: config.downloadConfig.retryOnEmpty,
            useCache: config.downloadConfig.useCache,
            cacheFolderPath: config.downloadConfig.cacheFolderPath,
        };

        // Simulate progress
        let progress = 0;
        const progressInterval = setInterval(() => {
            if (progress < 90) {
                progress += 5;
                progressBar.update(progress, { status: 'Downloading...' });
            }
        }, 1000);

        const data = await getHistoricalRates(downloadConfig);

        clearInterval(progressInterval);
        progressBar.update(100, { status: 'Saving...' });

        // Save to CSV file
        const filename = `${instrument}_${priceType}.csv`;
        const filepath = path.join(config.outputDirectory, filename);

        fs.writeFileSync(filepath, data);

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        const fileSize = (fs.statSync(filepath).size / 1024).toFixed(2);

        progressBar.update(100, { status: `✓ ${fileSize} KB in ${duration}s` });

        return { success: true, instrument, priceType, filename, fileSize, duration };
    } catch (error) {
        if (progressBar) {
            progressBar.update(100, { status: `✗ ${error.message.substring(0, 30)}...` });
        }
        console.error(`[${instrument}] ✗ Failed to download ${priceType} data:`, error.message);
        return { success: false, instrument, priceType, error: error.message };
    }
}

/**
 * Download data for all configured ETFs
 */
async function downloadAllETFs() {
    const startTime = Date.now();

    console.log('='.repeat(80));
    console.log('Dukascopy ETF Data Downloader - TEST MODE');
    console.log('='.repeat(80));
    console.log(`Date Range: ${config.dateRange.from} to ${config.dateRange.to}`);
    console.log(`Timeframe: ${config.downloadConfig.timeframe} (1 minute)`);
    console.log(`Price Types: ${config.downloadConfig.priceTypes.join(', ')}`);
    console.log(`Total ETFs: ${config.etfInstruments.length}`);
    console.log(`Total Downloads: ${config.etfInstruments.length * config.downloadConfig.priceTypes.length}`);
    console.log(`Output Directory: ${config.outputDirectory}`);
    console.log(`Cache: ${config.downloadConfig.useCache ? 'Enabled' : 'Disabled'}`);
    console.log('='.repeat(80));
    console.log('');

    const results = [];
    const totalDownloads = config.etfInstruments.length * config.downloadConfig.priceTypes.length;
    let completedDownloads = 0;

    for (const instrument of config.etfInstruments) {
        for (const priceType of config.downloadConfig.priceTypes) {
            const result = await downloadETFData(instrument, priceType);
            results.push(result);
            completedDownloads++;

            const progress = ((completedDownloads / totalDownloads) * 100).toFixed(1);
            console.log(`\nOverall Progress: ${completedDownloads}/${totalDownloads} (${progress}%)`);
        }
    }

    multibar.stop();

    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);

    // Summary
    console.log('\n' + '='.repeat(80));
    console.log('Download Summary');
    console.log('='.repeat(80));

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    console.log(`Total: ${results.length}`);
    console.log(`Successful: ${successful.length}`);
    console.log(`Failed: ${failed.length}`);
    console.log(`Duration: ${totalDuration}s`);

    if (successful.length > 0) {
        const totalSize = successful.reduce((sum, r) => sum + parseFloat(r.fileSize || 0), 0);
        console.log(`Total Size: ${totalSize.toFixed(2)} KB`);
    }

    if (failed.length > 0) {
        console.log('\nFailed Downloads:');
        failed.forEach(f => {
            console.log(`  - ${f.instrument} (${f.priceType}): ${f.error}`);
        });
    }

    console.log('\n' + '='.repeat(80));
    console.log('Download Complete!');
    console.log('='.repeat(80));
}

// Run the downloader
downloadAllETFs().catch(error => {
    console.error('Fatal error:', error);
    multibar.stop();
    process.exit(1);
});
