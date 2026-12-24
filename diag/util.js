process.parentPort.on('message',e=>require('./work')(...e.data).then(n=>process.parentPort.postMessage(n)));
