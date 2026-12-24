const {app,utilityProcess}=require('electron');const {Worker}=require('worker_threads');const {execFileSync}=require('child_process');const mode=process.env.MODE;
app.disableHardwareAcceleration();const wait=ms=>new Promise(r=>setTimeout(r,ms));app.on('window-all-closed',()=>{});
function priv(){const pids=app.getAppMetrics().map(m=>m.pid);const o=JSON.parse(execFileSync('powershell',['-NoProfile','-Command','Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Select-Object IDProcess,WorkingSetPrivate | ConvertTo-Json -Compress'],{encoding:'utf8',maxBuffer:6e7}));return Math.round(o.filter(r=>pids.includes(r.IDProcess)).reduce((s,r)=>s+Number(r.WorkingSetPrivate),0)/1048576)}
const log=l=>console.log(`@@ ${mode} | ${l} | private ${priv()} MB | committed ${Math.round(app.getAppMetrics().reduce((s,m)=>s+m.memory.privateBytes,0)/1024)}`);
const each=(w)=>Promise.all(w.map(x=>new Promise(r=>x.once('message',r))));
app.whenReady().then(async()=>{await wait(3000);log('blank');
 if(mode==='threads'){for(const round of [1,2]){const w=[0,1,2].map(i=>new Worker(__dirname+'/thread.js',{workerData:[i*14,i*14+14]}));await each(w);log('work done');await wait(15000);log('idle, threads kept');await Promise.all(w.map(x=>x.terminate()));await wait(10000);log('threads terminated')}}
 else{const w=[0,1,2].map(i=>{const u=utilityProcess.fork(__dirname+'/util.js');u.postMessage([i*14,i*14+14]);return u});await each(w);log('work done');await wait(15000);log('idle, processes kept');w.forEach(x=>x.kill());await wait(5000);log('processes exited');const t=Date.now();const u=utilityProcess.fork(__dirname+'/util.js');u.postMessage([0,1]);await new Promise(r=>u.once('message',r));console.log('@@ cold start + first task',Date.now()-t,'ms');u.kill()}
 app.exit(0)});
