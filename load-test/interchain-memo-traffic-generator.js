const { setTimeout } = require('timers/promises');
const { logger } = require('./utils');

class InterchainMemoTrafficGenerator {
  async generateTraffic(destinationChain, initialDelay, txsToSubmit, timeBetweenSubmissions) {
    if (initialDelay > 0) {
      await setTimeout(initialDelay);
    }

    const results = [];
    
    for (let i = 1; i <= txsToSubmit; i++) {
      try {
        logger.info(`[${i}/${txsToSubmit}] Submitting transaction to ${destinationChain}`);
        const txHash = await this.sendMemo(destinationChain);
        logger.info(`[${i}/${txsToSubmit}] Transaction hash: ${txHash}`);
        results.push(txHash);
      } catch (error) {
        logger.error(`[${i}/${txsToSubmit}] Failed to submit transaction:`, error);
        results.push(`error:${error.message}`);
      }

      if (i < txsToSubmit && timeBetweenSubmissions > 0) {
        await setTimeout(timeBetweenSubmissions);
      }
    }

    return results;
  }

  async sendMemo(destinationChain) {
    throw new Error('Method not implemented');
  }
}

module.exports = InterchainMemoTrafficGenerator;