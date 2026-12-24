const {parentPort,workerData}=require('worker_threads'); require('./work')(...workerData).then(n=>parentPort.postMessage(n)); parentPort.on('message',()=>{});
