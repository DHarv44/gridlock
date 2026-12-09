// Six real lab sockets with bounded, ordered application-level delays. Not a packet-loss or soak certification.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket from 'ws';
import { BTN, FX, PROTOCOL_VERSION, type S2C } from '../src/shared/protocol';
const reservation = createServer().listen(0,'127.0.0.1'); await once(reservation,'listening');
const port=(reservation.address() as {port:number}).port;
await new Promise<void>(r=>reservation.close(()=>r()));
const processLab=spawn(process.execPath,['--import','tsx','scripts/combat-lab.ts',String(port)],{stdio:['ignore','pipe','pipe']});
let output=''; processLab.stdout.on('data',b=>output+=b); processLab.stderr.on('data',b=>output+=b);
type Snapshot=Extract<S2C,{t:'s'}>;
interface Peer { ws:WebSocket; lag:number; pid:number; latest?:Snapshot; shots:number[][]; acks:number[] }
const peers:Peer[]=[], timers=new Set<ReturnType<typeof setTimeout>>();
const later=(lag:number,run:()=>void)=>{ const timer=setTimeout(()=>{timers.delete(timer);run();},lag);timers.add(timer); };
const until=async(test:()=>boolean,label:string,ms=15000)=>{
  const start=Date.now();while(!test()){ if(processLab.exitCode!==null||Date.now()-start>ms)throw Error(label+'\n'+output);await delay(25); }
};
try {
  await until(()=>output.includes('Combat lab:'),'Lab startup');
  for(const lag of [0,30,60,100,140,180]) {
    const ws=new WebSocket(`ws://127.0.0.1:${port}/ws`,{origin:`http://127.0.0.1:${port}`});
    const peer:Peer={ws,lag,pid:0,shots:[],acks:[]};peers.push(peer);
    ws.on('message',b=>{
      const msg=JSON.parse(b.toString()) as S2C;
      if(msg.t==='reject')throw Error(msg.reason);
      if(msg.t!=='s')return;
      later(lag,()=>{peer.latest=msg;peer.pid=msg.you.pid;peer.acks.push(msg.ack);
        peer.shots.push(...msg.fx.filter(e=>e[0]===FX.Shot&&e[7]===peer.pid));});
    });
    await once(ws,'open');ws.send(JSON.stringify({t:'hello',v:PROTOCOL_VERSION,name:'Delayed client',room:'LAB2',universe:'bayhaven',create:false}));
  }
  await until(()=>peers.every(p=>p.latest?.hf),'Six snapshot histories'); await delay(500);
  for(let seq=1;seq<=120;seq++) {
    for(const p of peers) {
      const s=p.latest!;
      const row=[seq,0,0,0,0,Math.PI/2,BTN.fire|BTN.aim|BTN.steady|BTN.eye,-1,0,Math.max(0,s.st-90),s.hf];
      // Drop some application inputs and replay others: neither grants additional simulation time.
      if(p.lag===60&&seq%7===0)continue;
      later(p.lag,()=>{if(p.ws.readyState===WebSocket.OPEN)p.ws.send(JSON.stringify({t:'in',i:p.lag===100&&seq%9===0?[row,row]:[row]}));});
    }
    await delay(1000/30);
  }
  await delay(1000);
  assert.equal(new Set(peers.map(p=>p.pid)).size,6);
  for(const p of peers) {
    assert.ok(p.shots.length>0,`lag ${p.lag} produced no shots`);
    assert.ok(p.shots.length<=30,'delayed/replayed input cannot spend more than the magazine');
    assert.ok(p.shots.every(e=>Number.isFinite(e[15])&&e[15]>=0&&e[15]<=250));
    assert.ok(p.acks.every((n,i)=>!i||n>=p.acks[i-1]),'acknowledgements are monotonic');
    const used=p.shots.filter(e=>e[15]>0).length;
    if(p.lag<=30)assert.ok(used>0,'ordinary latency uses a bounded historical view');
    if(p.lag>=140)assert.equal(used,0,'late views must use current-time geometry');
    console.log(`PASS ${p.lag}ms per-direction delay: ${p.shots.length} shots, ${used} rewound, max ${Math.max(...p.shots.map(e=>e[15]))}ms`);
  }
  console.log('PASS six-client delayed transport, dropped/replayed application inputs, bounded rewind and live fallback');
} finally {
  for(const t of timers)clearTimeout(t);for(const p of peers)p.ws.terminate();
  processLab.kill('SIGTERM');if(processLab.exitCode===null)await once(processLab,'exit');
}
