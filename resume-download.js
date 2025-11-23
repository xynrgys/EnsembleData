const { getHistoricalRates } = require('dukascopy-node');
const fs = require('fs');
const path = require('path');
const cliProgress = require('cli-progress');
const config = require('./config');

// Resume configuration
const RESUME_FROM_ETF = 'embususd';  // Start from this ETF
const RESUME_FROM_PRICE_TYPE = 'ask';  // Start from this price type

// Ensure output directory exists
if (!fs.existsSync(config.outputDirectory)) {
    fs.mkdirSync(config.outputDirectory, { recursive: true });
}

// Create multi-progress bar container
const multibar = new cliProgress.MultiBar({
    clearOnComplete: false,
    hideCursor: true,
    format: '{etf} [{bar}] {percentage}% | {status} | {elapsed}s',
}, cliProgress.Presets.shades_classic);

/**
 * Check if a file already exists
 */
function fileExists(instrument, priceType) {
    const filename = `${instrument}_${priceType}.csv`;
    const filepath = path.join(config.outputDirectory, filename);
    return fs.existsSync(filepath);
}

/**
 * Split date range into monthly chunks
 */
function getMonthlyChunks(startDate, endDate) {
    const chunks = [];
    const start = new Date(startDate);
    const end = new Date(endDate);

    let current = new Date(start);

    while (current < end) {
        const chunkStart = new Date(current);
        const chunkEnd = new Date(current.getFullYear(), current.getMonth() + 1, 1);

        if (chunkEnd > end) {
            chunks.push({ from: chunkStart, to: end });
            break;
        } else {
            chunks.push({ from: chunkStart, to: new Date(chunkEnd.getTime() - 1) });
        }

        current = chunkEnd;
    }

    return chunks;
}

/**
 * Download data for a single ETF with specified price type
 * Downloads in monthly batches for accurate progress tracking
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

        // Get monthly chunks for this date range
        const endDate = config.dateRange.to === 'now' ? new Date() : new Date(config.dateRange.to);
        const chunks = getMonthlyChunks(startDate, endDate);

        console.log(`[${etfSymbol}] Downloading ${chunks.length} months of data...`);

        // Create progress bar for this ETF
        progressBar = multibar.create(chunks.length, 0, {
            etf: `${etfSymbol.padEnd(6)} ${priceType.padEnd(3)}`,
            status: 'Starting...',
            elapsed: 0
        });

        let csvHeader = '';
        let csvRows = [];
        let completedChunks = 0;

        // Download each month separately
        for (const chunk of chunks) {
            try {
                const downloadConfig = {
                    instrument: instrument,
                    dates: {
                        from: chunk.from,
                        to: chunk.to,
                    },
                    timeframe: config.downloadConfig.timeframe,
                    priceType: priceType,
                    format: 'csv',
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

                const chunkData = await getHistoricalRates(downloadConfig);

                if (chunkData && chunkData.length > 0) {
                    const lines = chunkData.trim().split('\n');

                    // Extract header from first chunk
                    if (completedChunks === 0 && lines.length > 0) {
                        csvHeader = lines[0];
                        csvRows.push(...lines.slice(1));
                    } else if (lines.length > 1) {
                        // Skip header for subsequent chunks
                        csvRows.push(...lines.slice(1));
                    }
                }

                completedChunks++;
                const elapsed = Math.floor((Date.now() - startTime) / 1000);
                const monthStr = `${chunk.from.getFullYear()}-${String(chunk.from.getMonth() + 1).padStart(2, '0')}`;

                progressBar.update(completedChunks, {
                    status: `${monthStr}`,
                    elapsed
                });

            } catch (error) {
                console.error(`\n[${etfSymbol}] Warning: Failed to download ${chunk.from.toISOString().split('T')[0]}: ${error.message}`);
                completedChunks++;
                const elapsed = Math.floor((Date.now() - startTime) / 1000);
                progressBar.update(completedChunks, {
                    status: 'Error, continuing...',
                    elapsed
                });
            }
        }

        // Combine header and all rows
        const csvData = csvHeader + '\n' + csvRows.join('\n');

        // Save to CSV file
        const filename = `${instrument}_${priceType}.csv`;
        const filepath = path.join(config.outputDirectory, filename);

        fs.writeFileSync(filepath, csvData);

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        const fileSize = (fs.statSync(filepath).size / 1024).toFixed(2);

        progressBar.update(chunks.length, {
            status: `✓ ${fileSize} KB`,
            elapsed: Math.floor((Date.now() - startTime) / 1000)
        });

        return {
            success: true,
            instrument,
            priceType,
            filename,
            fileSize,
            duration,
            rows: csvRows.length
        };
    } catch (error) {
        if (progressBar) {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            progressBar.update(progressBar.getTotal() || 100, {
                status: `✗ Failed`,
                elapsed
            });
        }
        console.error(`[${instrument}] ✗ Failed to download ${priceType} data:`, error.message);
        return { success: false, instrument, priceType, error: error.message };
    }
}

/**
 * Download data for all configured ETFs (with resume capability)
 */
async function downloadAllETFs() {
    const startTime = Date.now();

    console.log('='.repeat(80));
    console.log('Dukascopy ETF Data Downloader (RESUME MODE)');
    console.log('='.repeat(80));
    console.log(`Resuming from: ${RESUME_FROM_ETF} (${RESUME_FROM_PRICE_TYPE})`);
    console.log(`Date Range: ${config.dateRange.useETFStartDates ? 'Individual ETF start dates' : config.dateRange.from} to ${config.dateRange.to}`);
    console.log(`Timeframe: ${config.downloadConfig.timeframe} (1 minute)`);
    console.log(`Price Types: ${config.downloadConfig.priceTypes.join(', ')}`);
    console.log(`Total ETFs: ${config.etfInstruments.length}`);
    console.log(`Output Directory: ${config.outputDirectory}`);
    console.log(`Cache: ${config.downloadConfig.useCache ? 'Enabled' : 'Disabled'} ${config.downloadConfig.useCache ? `(${config.downloadConfig.cacheFolderPath})` : ''}`);
    console.log(`Retry Settings: ${config.downloadConfig.retryCount} retries, ${config.downloadConfig.pauseBetweenRetriesMs}ms pause`);
    console.log(`Download Strategy: Monthly batches for accurate progress tracking`);
    console.log('='.repeat(80));

    const results = [];
    let totalDownloads = 0;
    let completedDownloads = 0;
    let skippedDownloads = 0;
    let shouldSkip = true;

    // Calculate total downloads
    for (const instrument of config.etfInstruments) {
        for (const priceType of config.downloadConfig.priceTypes) {
            totalDownloads++;
        }
    }

    for (const instrument of config.etfInstruments) {
        for (const priceType of config.downloadConfig.priceTypes) {
            // Check if we should resume from this point
            if (shouldSkip) {
                if (instrument === RESUME_FROM_ETF && priceType === RESUME_FROM_PRICE_TYPE) {
                    shouldSkip = false;
                    console.log(`\n>>> RESUMING FROM ${instrument} (${priceType}) <<<\n`);
                } else {
                    // Check if file exists
                    if (fileExists(instrument, priceType)) {
                        console.log(`[${instrument}] Skipping ${priceType} (already exists)`);
                        skippedDownloads++;
                        completedDownloads++;
                        continue;
                    } else {
                        console.log(`[${instrument}] File ${priceType} missing, restarting from here...`);
                        shouldSkip = false;
                    }
                }
            }

            const result = await downloadETFData(instrument, priceType);
            results.push(result);
            completedDownloads++;

            const progress = ((completedDownloads / totalDownloads) * 100).toFixed(1);
            console.log(`\nOverall Progress: ${completedDownloads}/${totalDownloads} (${progress}%) [Skipped: ${skippedDownloads}]`);
        }
    }

    // Stop the multi-progress bar
    multibar.stop();

    // Calculate total duration
    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
    const avgDuration = results.length > 0 ? (totalDuration / results.length).toFixed(2) : 0;

    // Summary
    console.log('\n' + '='.repeat(80));
    console.log('Download Summary');
    console.log('='.repeat(80));

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    console.log(`Total Downloads Attempted: ${results.length}`);
    console.log(`Skipped (Already Exists): ${skippedDownloads}`);
    console.log(`Successful: ${successful.length}`);
    console.log(`Failed: ${failed.length}`);
    console.log(`Total Duration: ${totalDuration}s (${(totalDuration / 60).toFixed(2)} minutes)`);
    console.log(`Average per Download: ${avgDuration}s`);

    if (successful.length > 0) {
        const totalSize = successful.reduce((sum, r) => sum + parseFloat(r.fileSize || 0), 0);
        const totalRows = successful.reduce((sum, r) => sum + (r.rows || 0), 0);
        console.log(`Total Size: ${totalSize.toFixed(2)} KB (${(totalSize / 1024).toFixed(2)} MB)`);
        console.log(`Total Data Points: ${totalRows.toLocaleString()}`);
    }

    if (failed.length > 0) {
        console.log('\nFailed Downloads:');
        failed.forEach(f => {
            console.log(`  - ${f.instrument} (${f.priceType}): ${f.error}`);
        });
    }

    console.log('\n' + '='.repeat(80));
    console.log('Download Complete!');
    console.log(`Data saved to: ${path.resolve(config.outputDirectory)}`);
    if (config.downloadConfig.useCache) {
        console.log(`Cache saved to: ${path.resolve(config.downloadConfig.cacheFolderPath)}`);
    }
    console.log('='.repeat(80));
}

// Run the downloader
downloadAllETFs().catch(error => {
    console.error('Fatal error:', error);
    multibar.stop();
    process.exit(1);
});
