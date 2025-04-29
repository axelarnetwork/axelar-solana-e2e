const { utils: { toUtf8Bytes } } = require('ethers');
const InterchainMemoTrafficGenerator = require('./interchain-memo-traffic-generator');
const utils = require('../lib/utils.js');

class EVMInterchainMemoTrafficGenerator extends InterchainMemoTrafficGenerator {
  constructor(
    evmMemoContract,
    solanaMemoInfo,
    counterPdaPublicKey,
  ) {
    super();
    this.evmMemoContract = evmMemoContract;
    this.solanaMemoInfo = solanaMemoInfo;
    this.counterPdaPublicKey = counterPdaPublicKey;
  }

  async sendMemo(destinationChain) {
    const randomSuffix = utils.generateRandomString(2);
    const memo = 'e2e test' + randomSuffix;
    
    const { hash, wait } = await this.evmMemoContract.sendToSolana(
      this.solanaMemoInfo.address,
      toUtf8Bytes(destinationChain),
      toUtf8Bytes(memo),
      [{
        pubkey: this.counterPdaPublicKey.toBytes(),
        isSigner: false,
        isWritable: true,
      }],
    );
    
    await wait();
    return hash;
  }
}

module.exports = EVMInterchainMemoTrafficGenerator;