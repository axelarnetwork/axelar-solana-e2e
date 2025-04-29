const os = require('os');
const path = require('path');
const { InterchainMemoLoadTestRunner } = require('./interchain-memo-load-test-runner');
const { logger, ensureDirectoryExists } = require('./utils');
require('dotenv').config();

// Get command line arguments
const parallelism = parseInt(process.argv[2]) || 1;
const txPerKey = parseInt(process.argv[3]) || 1;
const delayPerTx = parseInt(process.argv[4]) || 0;
const threadStartupDelay = parseInt(process.argv[5]) || 1000;

// Setup results directory and file
const resultsDir = path.join(__dirname, 'results');
const resultFile = process.argv[7] || path.join(resultsDir, 'evm-to-solana-results.json');
const walletFile = path.join(os.homedir(), '.data', 'web3', 'wallets', 'wallets.json');

ensureDirectoryExists(resultsDir);

// Create and run test service
const testRunner = new InterchainMemoLoadTestRunner({
  resultFile,
  evmChain: process.env.EVM_CHAIN,
  solanaChain: process.env.SOLANA_CHAIN,
  walletFile
});

testRunner.runTestForEvm(txPerKey, parallelism, delayPerTx, threadStartupDelay)
  .then(results => {
    logger.info(`Completed with ${results.length} transactions`);
    process.exit(0);
  })
  .catch(error => {
    logger.error('Failed:', error);
    process.exit(1);
  });