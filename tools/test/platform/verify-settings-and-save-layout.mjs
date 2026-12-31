import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { launchTestBrowser } from '../support/browser-test.mjs';
import { serveFixture } from '../support/fixture-server.mjs';
import { captureBrowserScreenshot } from '../support/screenshots.mjs';

assertWorkspaceRoot();
process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
const evidence = process.argv
  .find((x) => x.startsWith('--evidence='))
  ?.slice(11);
assert.match(evidence ?? '', /^[a-z0-9-]{1,65}$/);
const only =
  process.argv
    .find((arg) => arg.startsWith('--only='))
    ?.slice(7)
    .split(',') ?? [];
assert(
  only.every((group) =>
    [
      'box',
      'settings',
      'settings-layout',
      'seat-names',
      'seat-controls',
      'box-header',
      'box-layout',
      'name-limits',
      'management-layout',
      'management-controls',
      'connection-layout',
      'invitation',
      'save-layout',
      'sound',
      'mobile',
      'icons',
      'effects',
      'portrait-boundary',
      'portrait-short',
      'portrait-wide',
    ].includes(group),
  ),
);
const output = resolve(
  'artifacts/maintenance/settings-and-save-20261020',
  evidence,
);
await mkdir(resolve('artifacts/maintenance/settings-and-save-20261020'), {
  recursive: true,
});
await mkdir(output, { recursive: false });
const task =
  process.argv.find((arg) => arg.startsWith('--task='))?.slice(7) ??
  'tmp/portrait-acceptance-20261118';
assert.match(task, /^tmp\/[a-z0-9][a-z0-9-]{1,80}$/);
const work = resolve(task, evidence, 'fixture');
await mkdir(work, { recursive: true });
const file = (path) => JSON.stringify(resolve(path));
const games = [
  'pokemon-encounters',
  'modern-art',
  'power-grid',
  'rummikub',
  'uno',
  'avalon',
  'manila',
  'ra',
];
const selectedGames =
  process.argv
    .find((arg) => arg.startsWith('--games='))
    ?.slice(8)
    .split(',') ?? [];
assert(selectedGames.every((game) => game === 'box' || games.includes(game)));
const source = (id) => `games/${id}`;
await writeFile(
  join(work, 'index.html'),
  '<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.tsx"></script></html>',
);
await writeFile(
  join(work, 'entry.tsx'),
  `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {PlatformGame} from ${file('apps/web/src/session/gameHostAdapter.tsx')};
import {BoxScreen} from ${file('apps/web/src/screens/BoxScreen.tsx')};
import {useSoundPreference,setPlaybackVolume,trackPlaybackVolume} from ${file('packages/web-host/src/index.tsx')};
import {useRoomSession} from ${file('apps/web/src/session/useRoomSession.ts')};
import {RoomViewSchema} from ${file('packages/protocol/src/index.ts')};
import {RoomManagementControl} from ${file('apps/web/src/components/RoomManagement.tsx')};
import {OverlayPanel} from ${file('apps/web/src/components/OverlayPanel.tsx')};
import type {DisplaySnapshot, WindowMode} from ${file('apps/desktop/src/display-types.ts')};
import {AbilityIcon} from ${file('games/pokemon-encounters/ui/AbilityIcon.tsx')};
import {AbilityLegend} from ${file('games/pokemon-encounters/ui/RuleDiagrams.tsx')};
import ${file('apps/web/src/styles.css')};
import ${file('apps/web/src/screens/box-screen.css')};
import ${file('apps/web/src/scrollbars.css')};
${games.map((id, i) => `import {client as client${i}} from ${file(source(id) + '/web/index.tsx')};\nimport {rules as rules${i}} from ${file(source(id) + '/rules/index.ts')};`).join('\n')}
const entries={${games.map((id, i) => `${JSON.stringify(id)}:{client:client${i},rules:rules${i}}`).join(',')}};
const root=createRoot(document.getElementById('root'));
window.makeVolumeProbe=()=>{const output=new Audio();setPlaybackVolume(output,0.4);const release=trackPlaybackVolume(output);window.probeVolume=()=>output.volume;window.releaseVolumeProbe=release;};
const noop=()=>{};
let current;
function Probe(){const [enabled,setEnabled]=useSoundPreference();window.setSound=setEnabled;return <output data-sound-probe={enabled?'on':'off'} hidden/>;}
function sessionFor(key,role){
 const count=key==='rummikub'?4:5;
 const ids=Array.from({length:count},(_,i)=>'s'+i);
 const seats=ids.map((id,i)=>({id,name:i===0?'阿明abcdefghijkl':('玩家'+i),avatarId:'avatar-'+(i+1),controller:'human',ready:true,online:true,botDifficulty:null}));
 const entry=entries[key]??entries.manila;
 let seed=1257;const context={seats:ids,random:{next:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}};
 let state=entry.rules.initialize(context);
 for(let n=0;n<12&&!entry.rules.project(state,{role:'public'}).latest;n++){
  const actor=ids.find(id=>entry.rules.legalActions(state,id).length);
  if(!actor)break;
  state=entry.rules.apply(state,entry.rules.legalActions(state,actor)[0],actor,context).state;
 }
 const actor=ids.find(id=>entry.rules.legalActions(state,id).length)??ids[0];
 const projected=entry.rules.project(state,role==='player'?{role:'player',seatId:actor}:{role:'public'});
 return {role,credential:"fixture",canManageSeats:role==="host",isHost:role==='host',self:role==='player'?seats.find(s=>s.id===actor):undefined,connected:true,locked:false,busy:false,canControl:role==='host',message:'',messageKind:'none',admissionPending:false,awaitingConfirmation:false,feedback:null,errorId:'',motion:[],saved:false,submitting:false,name:'',setName:noop,command:noop,retry:noop,retryAdmission:noop,subscribeInteractions:()=>noop,subscribeInteractionResets:()=>noop,addresses:[],adapters:[],port:38473,catalog:[],games:[],address:'',joinUrl:'',view:{instanceId:'settings-'+key+'-'+role,branch:0,revision:1,status:key==='box'?'lobby':'playing',paused:false,playMode:'play',game:{...entry.rules.manifest,...(entry.rules.setup?{setup:entry.rules.setup.defaults}:{})},capabilities:{manage:role==='host',control:role==='host',manageSeats:role==='host'},gameView:key==='box'?null:projected,decisionId:entry.rules.decisions(state)[0]?.id??null,actions:role==='player'?entry.rules.legalActions(state,actor):[],lifecycleActions:[],catalog:Object.values(entries).map(e=>e.rules.manifest),seats,history:[],ownerSeatId:ids[0],joinOpen:true},client:entry.client};
}
function paint(){const key=current.session.fixtureKey??current.key+'-'+current.session.role;flushSync(()=>root.render(<><Probe/>{current.key==='box'?<BoxScreen key={key} session={current.session}/>:<PlatformGame key={key} session={current.session} client={current.session.client}/>}</>));}
let renderSequence=0;
window.renderGame=(key,role,status,owner=false)=>{history.replaceState(null,'','/'+role+(key==='box'?'':'/game'));const session=sessionFor(key,role);if(status){session.view.status=status;window.settingsCommands=[];session.command=value=>window.settingsCommands.push(structuredClone(value));}if(owner){session.canControl=true;session.view.capabilities.control=true;}session.fixtureKey='case-'+key+'-'+(++renderSequence);current={key,session};paint();};
function GuestNameBox(){const [name,setName]=React.useState('');const session={...sessionFor('box','player'),credential:'',self:undefined,name,setName,join:()=>{window.guestJoinCount=(window.guestJoinCount??0)+1;}};return <BoxScreen session={session}/>;}
window.renderNameLimits=()=>{history.replaceState(null,'','/player');flushSync(()=>root.render(<GuestNameBox key={'guest-'+(++renderSequence)}/>));};
window.configureNativeSettings=(enabled)=>{
 window.nativeSettingsCalls={display:[],window:[]};
 if(!enabled){delete window.tablemaxDisplay;delete window.tablemaxWindow;return;}
 let snapshot:DisplaySnapshot={preferences:{resolution:'auto',interfaceScale:100},viewport:{width:innerWidth,height:innerHeight},screen:{width:1920,height:1080,scaleFactor:1.25},zoomFactor:1,limited:false};
 let mode:WindowMode='windowed';
 window.tablemaxDisplay={read:async()=>snapshot,subscribe:()=>noop,update:async preferences=>{window.nativeSettingsCalls.display.push({...preferences});snapshot={...snapshot,preferences:{...preferences}};return snapshot;}};
 window.tablemaxWindow={read:async()=>({mode,fullscreen:mode==='fullscreen'}),subscribe:()=>noop,setMode:async next=>{window.nativeSettingsCalls.window.push(next);mode=next;return {mode,fullscreen:mode==='fullscreen'};},setFullscreen:async enabled=>{mode=enabled?'fullscreen':'windowed';return {mode,fullscreen:enabled};}};
};
function SeatNamesBox({role}){const session=useRoomSession(role);window.seatLiveSession=session;return <BoxScreen session={session}/>;}
window.renderConnection=role=>{
 history.replaceState(null,'','/'+role);
 const session=sessionFor('box',role);session.fixtureKey='connection-'+(++renderSequence);
 session.addresses=['127.0.0.1'];session.adapters=[{address:'127.0.0.1',name:'本机回环地址',kind:'loopback'}];session.address='127.0.0.1';session.externalJoinUrl=null;session.networkMessage='';session.setAddress=noop;session.refreshNetwork=async()=>{};
 window.connectionCalls=[];
 session.saveExternalJoinUrl=value=>{window.connectionCalls.push(value);return new Promise(resolve=>{window.finishConnectionSave=success=>{current.session={...current.session,externalJoinUrl:success?value:current.session.externalJoinUrl,networkMessage:success?'':'外部入口保存失败，请重试。'};paint();resolve(success);};});};
 current={key:'box',session};window.setConnectionExternal=value=>{current.session={...current.session,externalJoinUrl:value};paint();};paint();
};
window.renderManagement=({status,full=false})=>{
 history.replaceState(null,'','/host');
 const session=sessionFor('box','host');
 session.fixtureKey='management-'+(++renderSequence);
 session.view={...session.view,status,ownerSeatId:'s0',self:{role:'host',seatId:null},capabilities:{manage:true,control:true,manageSeats:true},transferRequests:[],history:[{id:'checkpoint-one',label:'检查点一',revealedInformation:false,step:1,seatId:'s0',roundNumber:1},{id:'checkpoint-two',label:'检查点二',revealedInformation:true,step:2,seatId:'s1',roundNumber:1}],seats:session.view.seats.map((seat,index)=>({...seat,name:index===0?'长'.repeat(8):index===1?'WWWWWWWWWWWWWWWW':seat.name}))};
 window.managementCommands=[];
 const paintManagement=()=>{if(full)flushSync(()=>root.render(<RoomManagementControl key={session.fixtureKey} session={current.session}/>));else paint();};
 session.command=command=>{window.managementCommands.push(structuredClone(command));if(command.type==='set-owner')current.session={...current.session,view:{...current.session.view,ownerSeatId:command.seatId}};if(command.type==='approve-transfer'||command.type==='reject-transfer')current.session={...current.session,view:{...current.session.view,transferRequests:current.session.view.transferRequests.filter(request=>request.requestId!==command.requestId)}};paintManagement();};
 current={key:'box',session};
 window.setManagementRequests=()=>{current.session={...current.session,view:{...current.session.view,transferRequests:[{requestId:'transfer-one',seatId:'s0',verificationCode:'123456',expiresAt:Date.now()+120000},{requestId:'transfer-two',seatId:'s1',verificationCode:'654321',expiresAt:Date.now()+120000}]}};paintManagement();};
 paintManagement();
};
window.configureHeaderUpdate=enabled=>{
 if(!enabled){delete window.tablemaxUpdate;return;}
 const snapshot={supported:true,phase:'up-to-date',currentVersion:'1.0.8',manualUrl:''};
 const respond=async()=>snapshot;
 window.tablemaxUpdate={read:respond,check:respond,download:respond,cancel:respond,apply:respond,subscribe:()=>noop};
};
window.renderSeatNames=({role,owner,status,count=3})=>{
 history.replaceState(null,'','/'+role);
 sessionStorage.setItem('tablemax-host','seat-host-fixture');localStorage.setItem('tablemax-player','seat-player-fixture');
 const self=role==='player'?(owner?'s0':'s1'):null;
 const view=RoomViewSchema.parse({instanceId:'00000000-0000-4000-8000-000000000001',revision:1,branch:0,status,paused:false,restored:false,joinOpen:true,playMode:'play',game:{id:'uno',name:'UNO',min:2,max:6},catalog:[],ownerSeatId:'s0',capabilities:{manage:role==='host',control:role==='host'||owner,manageSeats:role==='host'||role==='player'&&owner},seats:[{id:'s0',name:'长'.repeat(8),avatarId:'avatar-1',controller:'human',ready:true,online:true,botDifficulty:null},{id:'s1',name:'WWWWWWWWWWWWWWWW',avatarId:'avatar-2',controller:'human',ready:true,online:true,botDifficulty:null},{id:'s2',name:'人机朋友',avatarId:'avatar-3',controller:'bot',ready:true,online:true,botDifficulty:'default'}],self:{role,seatId:self},gameView:null,decisionId:null,selectionToken:null,actions:[],lifecycleActions:[],history:[],botError:null,endReason:null});
 if(count>3){
  view.seats=[...view.seats,...Array.from({length:count-3},(_,index)=>({id:'s'+(index+3),name:'朋友'+(index+3),avatarId:'avatar-'+(index+4),controller:'human',ready:true,online:true,botDifficulty:null}))];
  if(count>6)view.game={id:'avalon',name:'阿瓦隆',min:5,max:10};
  RoomViewSchema.parse(view);
 }
 window.seatFixtureProjection={stamp:{serverSessionId:'00000000-0000-4000-8000-000000000002',instanceId:view.instanceId,branch:0,viewSeq:1},syncHint:'idle',interactionWatermark:0,view};
 window.seatFixtureCommands=[];
 flushSync(()=>root.render(<SeatNamesBox key={'seat-names-'+(++renderSequence)} role={role}/>));
};
window.setSaved=enabled=>{current.session={...current.session,message:enabled?'已保存':'',messageKind:enabled?'saved':'none',saved:enabled};paint();};
let discardSequence=0;
window.renderDiscard=key=>{
 const entry=entries[key],ids=['s0','s1','s2','s3','s4'];
 for(let attempt=1;attempt<=50;attempt++){
  let seed=attempt;const context={seats:ids,random:{next:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}};
  let state=entry.rules.initialize(context);
  for(let i=0;i<40&&state.phase!=='draw';i++){const actor=ids.find(id=>entry.rules.legalActions(state,id).length);if(!actor)break;state=entry.rules.apply(state,entry.rules.legalActions(state,actor)[0],actor,context).state;}
  if(state.phase!=='draw')continue;
  const actor=state.turnSeat,draw=entry.rules.legalActions(state,actor).find(a=>a.type==='draw'&&a.source==='deck');if(!draw)continue;
  const held=entry.rules.apply(state,draw,actor,context).state;
  const discard=entry.rules.legalActions(held,actor).find(a=>a.type==='discard-held');if(!discard)continue;
  const result=entry.rules.apply(held,discard,actor,context),session=sessionFor(key,'host');
  const before=entry.rules.project(held,{role:'public'}),after=entry.rules.project(result.state,{role:'public'});
  session.fixtureKey='discard-'+key+'-'+(++discardSequence);session.view={...session.view,instanceId:session.fixtureKey,revision:100,gameView:before};
  current={key,session};paint();
  window.commitDiscard=()=>{current.session={...session,motion:entry.client.savedChanges(before,after),feedback:{instanceId:session.view.instanceId,branch:0,revision:101,events:result.events},view:{...session.view,revision:101,gameView:after}};paint();};
  window.restoreDiscard=()=>{current.session={...current.session,fixtureKey:'restored-'+(++discardSequence),feedback:null,motion:[]};paint();};
  return;
 }
 throw new Error('No legal direct discard fixture '+key);
};
window.renderIcons=()=>flushSync(()=>root.render(<main style={{background:'#fff8e8',padding:24}}><AbilityLegend/>{[18,20,22].map(size=><div key={size} style={{display:'flex',gap:20,margin:16}}>{['mandatory','optional'].map(kind=><span key={kind} className="pokemon-card" style={{display:'block',width:size,height:size,minWidth:0,minHeight:0,border:0,padding:0,boxSizing:'content-box'}}><AbilityIcon kind={kind}/></span>)}</div>)}</main>));
window.renderGame('box','host');
`,
);
const report = {
  scope:
    'Current source UI fixtures with legal rule projections; no installed-runtime, physical-device or network proof.',
  portraitPolicy: {
    primary: [390, 844],
    short: [390, 660],
    boundary: [320, 568],
    optionalWide: [412, 915],
    representatives: ['box:host', 'uno:player'],
    boundaryOnly: true,
    fullGameMatrixAdded: false,
  },
  parameters: process.argv.slice(2),
  result: 'running',
  checks: [],
  failures: [],
  errors: [],
  pending: [],
  excluded: [],
  inputs: {},
  screenshots: [],
  fixtureBoundaries: [
    'Seat-name cases use the real useRoomSession pending/locked guards with a controlled Socket.IO transport and schema-validated projections/ACKs. They do not prove server authorization, durable persistence, joining or physical devices.',
    'Connection-layout cases render real BoxScreen/InviteFriends and control saveExternalJoinUrl promises. They prove UI composition, draft state, native form validation and callback arguments, not backend persistence, reachable external hosts, actual LAN connections or firewall behavior.',
  ],
};
await writeFile(
  join(work, 'seat-socket.ts'),
  `
export function io(){
 const handlers=new Map();
 const socket={connected:true,io:{engine:{transport:{name:'fixture'},on(){}}},on(event,listener){handlers.set(event,listener);return socket;},timeout(){return socket;},removeAllListeners(){handlers.clear();},disconnect(){socket.connected=false;handlers.get('disconnect')?.();return socket;},connect(){socket.connected=true;queueMicrotask(()=>handlers.get('connect')?.());return socket;},emit(event,...args){
  const callback=args.at(-1),projection=window.seatFixtureProjection;
  if(event==='room:sync')queueMicrotask(()=>callback(null,{ok:true,...projection}));
  else if(event==='room:probe')queueMicrotask(()=>callback(null,{ok:true,unchanged:true,stamp:projection.stamp,syncHint:projection.syncHint,interactionWatermark:0}));
  else if(event==='room:command:status')queueMicrotask(()=>callback(null,{ok:true,...projection,outcome:{status:'unknown'}}));
  else if(event==='room:command'){
   const envelope=args[0];window.seatFixtureCommands.push(structuredClone(envelope));
   window.finishSeatName=(outcome)=>{
    if(outcome==='pending'){callback(new Error('Controlled unconfirmed acknowledgement'),null);return;}
    if(outcome==='error'){callback(null,{ok:false,reason:'save-failed'});return;}
    const next=window.seatFixtureProjection;
    const command=envelope.command;
    let seats=next.view.seats;
    if(command.type==='set-seat-name')seats=seats.map(seat=>seat.id===command.seatId?{...seat,name:command.name}:seat);
    if(command.type==='order')seats=command.seats.map(id=>seats.find(seat=>seat.id===id));
    next.view={...next.view,revision:next.view.revision+1,seats,...(command.type==='set-owner'?{ownerSeatId:command.seatId}:{})};
    next.stamp={...next.stamp,viewSeq:next.stamp.viewSeq+1};handlers.get('room:view')?.(next);
    callback(null,{ok:true,revision:next.view.revision,branch:next.view.branch});
   };
  }
  return socket;
 }};
 window.seatFixtureSocket=socket;queueMicrotask(()=>handlers.get('connect')?.());return socket;
}
`,
);
async function assertSettingRowsAndHelp(page, { touch = false } = {}) {
  const labels = page.locator('.dialog-surface .setting-help__label:visible');
  assert((await labels.count()) > 0, 'Settings expose concise help labels');
  for (let index = 0; index < (await labels.count()); index++) {
    const label = labels.nth(index);
    const name = await label.textContent();
    const geometry = await label.evaluate((node) => {
      const row = node.closest('.setting-help').parentElement;
      const control = row.querySelector('input, select, [role="switch"]');
      if (!control || row.classList.contains('game-setup-settings'))
        return null;
      const a = node.getBoundingClientRect(),
        b = control.getBoundingClientRect();
      return {
        sameLine: Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top),
        separate: a.right <= b.left + 1,
        residentDescription: [...row.querySelectorAll('p, small')].some(
          (item) =>
            !item.closest(
              '.setting-help__tip, [role="status"], [role="alert"]',
            ),
        ),
      };
    });
    if (geometry) {
      assert(
        geometry.sameLine && geometry.separate,
        `${name}: label and control share one row`,
      );
      assert(
        !geometry.residentDescription,
        `${name}: long explanation is not resident`,
      );
    }
    const reset = async () => {
      await label.evaluate((node) => node.blur());
      await page.mouse.move(0, 0);
    };
    const readable = async (interaction) => {
      const tip = label.locator('..').locator('.setting-help__tip');
      await tip.waitFor({ state: 'visible', timeout: 3000 });
      assert(
        (await tip.textContent()).trim().length > 0,
        `${name}: ${interaction} help contains text`,
      );
      assert.equal(
        await label.getAttribute('aria-describedby'),
        await tip.getAttribute('id'),
      );
      const metrics = await tip.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return {
          font: Number.parseFloat(getComputedStyle(node).fontSize),
          inside:
            rect.x >= 0 &&
            rect.y >= 0 &&
            rect.right <= innerWidth + 1 &&
            rect.bottom <= innerHeight + 1,
          unclipped:
            node.scrollHeight <= node.clientHeight + 1 &&
            node.scrollWidth <= node.clientWidth + 1,
        };
      });
      assert(
        metrics.font >= 16 && metrics.inside && metrics.unclipped,
        `${name}: ${interaction} help is readable within viewport`,
      );
    };
    await reset();
    assert.equal(
      await label.locator('..').locator('.setting-help__tip').count(),
      0,
      `${name}: help starts closed`,
    );
    await label.hover();
    await readable('hover');
    await reset();
    await label.focus();
    await readable('focus');
    await label.press('Escape');
    assert.equal(
      await label.locator('..').locator('.setting-help__tip').count(),
      0,
      `${name}: Escape closes help`,
    );
    assert(await label.isVisible(), 'Escape leaves the settings dialog open');
    await reset();
    if (touch) await label.tap();
    else await label.click();
    await readable(touch ? 'tap' : 'click');
    await reset();
  }
}
const bindInput = async (path) => {
  report.inputs[relative(process.cwd(), path).replaceAll('\\', '/')] =
    createHash('sha256')
      .update(await readFile(path))
      .digest('hex');
};
let browser, server;
try {
  await build({
    configFile: false,
    root: work,
    logLevel: 'warn',
    plugins: [
      react(),
      {
        name: 'bind-verified-source',
        async generateBundle() {
          for (const id of this.getModuleIds()) {
            const path = id.split('?')[0];
            if (
              !path.includes('\0') &&
              !path.includes('node_modules') &&
              !path.startsWith(output) &&
              existsSync(path)
            )
              await bindInput(path);
          }
          for (const path of [
            'tools/test/platform/verify-settings-and-save-layout.mjs',
            'tools/test/support/browser-test.mjs',
            'tools/test/support/fixture-server.mjs',
            'pnpm-lock.yaml',
            'package.json',
            'apps/desktop/src/display-types.ts',
            'apps/desktop/adapters/contracts/display.ts',
          ])
            await bindInput(resolve(path));
        },
      },
    ],
    resolve: {
      alias: {
        react: resolve('apps/web/node_modules/react'),
        'react-dom': resolve('apps/web/node_modules/react-dom'),
        'socket.io-client': join(work, 'seat-socket.ts'),
      },
    },
    build: {
      outDir: join(work, 'bundle'),
      emptyOutDir: false,
      target: ['chrome110', 'safari16'],
    },
  });
  server = await serveFixture(join(work, 'bundle'));
  browser = await launchTestBrowser({ channel: 'msedge', headless: true });
  report.environment = {
    node: process.version,
    platform: process.platform,
    architecture: process.arch,
    browser: browser.version(),
    channel: 'msedge',
    hidden: true,
    muted: true,
    listen: '127.0.0.1',
  };
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.errors.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => typeof window.renderGame === 'function');
  const check = async (id, action) => {
    // Legacy 320px business cases remain identifiable but no longer run full
    // workflows. The fixed boundary probes below replace that cross-product.
    if (
      (id.split(':').includes('320') && !id.includes(':portrait-boundary')) ||
      (id.includes(':portrait-wide') && !only.includes('portrait-wide'))
    ) {
      report.excluded.push(id);
      return;
    }
    const target = id.startsWith('effects:')
      ? id.split(':')[1]
      : id.split(':')[0];
    if (
      selectedGames.length &&
      (target === 'box' || games.includes(target)) &&
      !selectedGames.includes(target)
    ) {
      report.excluded.push(id);
      return;
    }
    if (only.length && !only.some((group) => id.split(':').includes(group))) {
      report.excluded.push(id);
      return;
    }
    if (report.failures.length >= 10) {
      report.pending.push(id);
      return;
    }
    try {
      await action();
      report.checks.push({ id, result: 'passed' });
    } catch (error) {
      report.failures.push({ id, error: error.message });
      await captureBrowserScreenshot(page, {
        path: join(output, 'failure-' + id.replaceAll(':', '-') + '.png'),
        fullPage: true,
      }).catch(() => undefined);
    }
  };
  await check('box:host:invitation', async () => {
    const invite = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    invite.on('pageerror', (e) => report.errors.push(e.message));
    try {
      await invite.goto(server.url);
      await invite.waitForFunction(
        () => typeof window.renderConnection === 'function',
      );
      await invite.evaluate(() => {
        window.tablemaxDesktopVersion = 1;
        window.tablemaxJoinAction = 'copy-current';
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async (value) => {
              window.copied = value;
            },
          },
        });
        window.renderConnection('host');
      });
      const button = invite.locator('button.invite-friends__open');
      assert.equal(await button.innerText(), '复制网址');
      assert.equal(
        await invite.locator('a[data-tablemax-join-link]').count(),
        0,
      );
      await button.click();
      assert.equal(
        await invite.evaluate(() => window.copied),
        'http://127.0.0.1:38473',
      );
      await invite.getByText('已复制网址', { exact: true }).waitFor();
      await invite.evaluate(() => {
        navigator.clipboard.writeText = () =>
          new Promise((resolve) => {
            window.finishCopy = resolve;
          });
      });
      await button.click();
      await invite.evaluate(() => {
        navigator.clipboard.writeText = () =>
          Promise.reject(Error('Unavailable'));
      });
      await button.click();
      await invite.getByText(/请选中当前网址/).waitFor();
      await invite.evaluate(() => window.finishCopy());
      const url = invite.locator('.connection-help__url');
      assert.equal(await url.innerText(), 'http://127.0.0.1:38473');
      assert.equal(
        await url.evaluate((el) => getComputedStyle(el).userSelect),
        'text',
      );
      assert.equal(await invite.getByText(/已复制/).count(), 0);
      assert(
        !/Windows/.test(await invite.locator('.connection-help').innerText()),
      );
    } finally {
      await invite.close();
    }
  });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1280, 900],
  ]) {
    await check(`box:player:${width}:name-limits`, async () => {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.renderNameLimits());
      const input = page.getByLabel('你的昵称', { exact: true });
      const joinButton = page.getByRole('button', {
        name: '加入牌桌',
        exact: true,
      });
      for (const value of [
        '中文名字一共九个字',
        'abcdefghijklmnopq',
        '阿明abcdefghijklm',
        'dad dad dad dad',
      ]) {
        await input.fill(value);
        assert.equal(
          await input.inputValue(),
          value,
          'Overlength input is explained, not silently truncated',
        );
        assert.equal(await input.getAttribute('aria-invalid'), 'false');
        const submitted = await page.evaluate(() => window.guestJoinCount ?? 0);
        await joinButton.click();
        assert.equal(await input.getAttribute('aria-invalid'), 'true');
        assert.equal(await input.inputValue(), value);
        assert.equal(
          await page.evaluate(() => window.guestJoinCount ?? 0),
          submitted,
          'Invalid nicknames never send an admission request',
        );
        const alert = page.locator('.tablemax-notifications [role="alert"]');
        await alert.waitFor();
        assert.match(
          await alert.innerText(),
          /最多8个中文字|称呼转换后的昵称过长/,
        );
        const hint = await alert.boundingBox();
        assert(hint && hint.x >= 0 && hint.x + hint.width <= width + 1);
        await alert.getByRole('button', { name: '关闭提示' }).click();
        await alert.waitFor({ state: 'hidden' });
      }
      for (const value of [
        '中文名字一共八字',
        'abcdefghijklmnop',
        '阿明abcdefghijkl',
        '👨‍👩‍👧‍👦'.repeat(8),
      ]) {
        await input.fill(value);
        assert(await joinButton.isEnabled(), 'Boundary nickname is accepted');
        assert.equal(await input.getAttribute('aria-invalid'), 'false');
        const submitted = await page.evaluate(() => window.guestJoinCount ?? 0);
        await joinButton.click();
        assert.equal(
          await page.evaluate(() => window.guestJoinCount),
          submitted + 1,
        );
      }
      assert.equal(
        await page.locator('.tablemax-notifications [role="alert"]').count(),
        0,
      );
      const path = join(output, `name-limits-player-${width}.png`);
      await captureBrowserScreenshot(page, { path, fullPage: true });
      report.screenshots.push({ path, width, height, panel: 'name-limits' });
    });
  }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1280, 900],
  ])
    for (const role of ['host']) {
      await check(`box:${role}:${width}:connection-layout`, async () => {
        const connectionContext = await browser.newContext({
          viewport: { width, height },
          hasTouch: true,
          reducedMotion: 'reduce',
        });
        const connectionPage = await connectionContext.newPage();
        connectionPage.on('pageerror', (error) =>
          report.errors.push(error.message),
        );
        const open = async () => {
          await connectionPage
            .getByRole('button', { name: '连接帮助', exact: true })
            .click();
          await connectionPage
            .locator('.settings-panel--connection')
            .waitFor({ state: 'visible' });
        };
        const screenshot = async (panel) => {
          const path = join(
            output,
            `connection-layout-${role}-${width}-${panel}.png`,
          );
          await captureBrowserScreenshot(connectionPage, {
            path,
            fullPage: true,
          });
          report.screenshots.push({
            role,
            width,
            height,
            panel: 'connection-' + panel,
            path,
          });
        };
        const geometry = async () => {
          const result = await connectionPage
            .locator(
              '.settings-panel--connection,.connection-help__url,.connection-help__external,input[name="external-entry"]',
            )
            .evaluateAll((nodes) =>
              nodes.map((node) => {
                const rect = node.getBoundingClientRect();
                return {
                  inside: rect.left >= 0 && rect.right <= innerWidth + 1,
                  unclipped:
                    node instanceof HTMLInputElement ||
                    node.scrollWidth <= node.clientWidth + 1,
                };
              }),
            );
          assert(result.length > 0);
          for (const item of result)
            assert(
              item.inside && item.unclipped,
              'Connection cards and long URLs fit the viewport without horizontal clipping',
            );
        };
        const help = async () => {
          const labels = connectionPage.locator(
            '.settings-panel--connection .setting-help__label',
          );
          assert(
            (await labels.count()) > 0,
            'Connection explanations use help labels',
          );
          for (let index = 0; index < (await labels.count()); index++) {
            const label = labels.nth(index);
            const reset = async () => {
              await label.evaluate((node) => node.blur());
              await connectionPage.mouse.move(0, 0);
            };
            const readable = async () => {
              const tip = label.locator('..').locator('.setting-help__tip');
              await tip.waitFor({ state: 'visible' });
              assert((await tip.textContent()).trim().length > 0);
              assert.equal(
                await label.getAttribute('aria-describedby'),
                await tip.getAttribute('id'),
              );
              assert(
                await tip.evaluate((node) => {
                  const rect = node.getBoundingClientRect();
                  return (
                    parseFloat(getComputedStyle(node).fontSize) >= 16 &&
                    rect.left >= 0 &&
                    rect.top >= 0 &&
                    rect.right <= innerWidth + 1 &&
                    rect.bottom <= innerHeight + 1 &&
                    node.scrollHeight <= node.clientHeight + 1 &&
                    node.scrollWidth <= node.clientWidth + 1
                  );
                }),
                'Connection help is readable and within the viewport',
              );
            };
            await reset();
            await label.hover();
            await readable();
            await reset();
            await label.focus();
            await readable();
            await label.press('Escape');
            assert.equal(
              await label.locator('..').locator('.setting-help__tip').count(),
              0,
            );
            assert(
              await label.isVisible(),
              'Escape only closes connection help tooltip',
            );
            await reset();
            await label.tap();
            await readable();
            await reset();
          }
        };
        try {
          await connectionPage.goto(server.url);
          await connectionPage.waitForFunction(
            () => typeof window.renderConnection === 'function',
          );
          await connectionPage.evaluate(
            (role) => window.renderConnection(role),
            role,
          );
          await open();
          const panel = connectionPage.locator('.settings-panel--connection');
          await panel
            .getByText(/手机无法通过此地址加入/)
            .waitFor({ state: 'visible' });
          await help();
          await geometry();
          const details = panel.locator('.connection-help__troubleshooting');
          await details.locator('summary').click();
          assert.equal(await details.getAttribute('open'), '');
          assert(
            (await details.textContent()).includes('TableMax'),
            'Loopback troubleshooting retains the running-service guidance',
          );
          assert(
            (await details.textContent()).includes('原浏览器'),
            'Troubleshooting retains seat recovery guidance',
          );
          await screenshot('loopback');
          const longUrl =
            'https://' +
            [
              'a'.repeat(60),
              'b'.repeat(60),
              'c'.repeat(60),
              'example',
              'test',
            ].join('.') +
            ':12345';
          const prefix = panel.getByRole('button', {
              name: '网址前缀',
              exact: true,
            }),
            input = panel.locator('input[name="external-entry"]');
          const assertPrefix = async (text) =>
            assert(
              (await prefix.textContent()).includes(text),
              `Prefix displays ${text}`,
            );
          await assertPrefix('无前缀');
          assert.equal(await input.getAttribute('type'), 'url');
          await input.fill('https://switch.example.test/path');
          await prefix.click();
          await assertPrefix('http://');
          assert.equal(
            await input.inputValue(),
            'switch.example.test/path',
            'Choosing http strips any previous complete protocol',
          );
          await prefix.click();
          await assertPrefix('https://');
          await prefix.click();
          await assertPrefix('无前缀');
          const bare = 'bare.example.test:12345';
          await input.fill(bare);
          assert.equal(await input.inputValue(), bare);
          assert.equal(
            await input.evaluate((node) => node.checkValidity()),
            false,
            'Bare address is invalid with no prefix',
          );
          await panel
            .getByRole('button', { name: '保存外部入口', exact: true })
            .click();
          assert.deepEqual(
            await connectionPage.evaluate(() => window.connectionCalls),
            [],
            'No prefix never silently supplies a protocol',
          );
          await prefix.click();
          await assertPrefix('http://');
          assert.equal(await input.getAttribute('type'), 'text');
          const a = await prefix.boundingBox(),
            b = await input.boundingBox();
          assert(
            a &&
              b &&
              a.x + a.width <= b.x + 1 &&
              Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y),
            'Prefix button precedes input on the same row',
          );
          await panel
            .getByRole('button', { name: '保存外部入口', exact: true })
            .click();
          assert.deepEqual(
            await connectionPage.evaluate(() => window.connectionCalls),
            ['http://' + bare],
          );
          assert(
            (await prefix.isDisabled()) && (await input.isDisabled()),
            'Prefix and input are disabled during save',
          );
          await connectionPage.evaluate(() =>
            window.finishConnectionSave(true),
          );
          await panel
            .getByText('二维码已更新。', { exact: true })
            .waitFor({ state: 'visible' });
          await input.waitFor({ state: 'visible' });
          await connectionPage.keyboard.press('Escape');
          await open();
          await assertPrefix('http://');
          assert.equal(
            await input.inputValue(),
            bare,
            'Saved URL reopens as protocol and body',
          );
          await prefix.click();
          await assertPrefix('https://');
          await input.fill('http://pasted.example.test/entry');
          await assertPrefix('http://');
          assert.equal(
            await input.inputValue(),
            'pasted.example.test/entry',
            'Pasting a complete URL adopts its protocol without duplication',
          );
          await input.fill(longUrl);
          await assertPrefix('https://');
          assert.equal(await input.inputValue(), longUrl.slice(8));
          await panel
            .getByRole('button', { name: '保存外部入口', exact: true })
            .click();
          assert.deepEqual(
            await connectionPage.evaluate(() =>
              window.connectionCalls.slice(-1),
            ),
            [longUrl],
          );
          assert((await prefix.isDisabled()) && (await input.isDisabled()));
          await connectionPage.evaluate(() =>
            window.finishConnectionSave(false),
          );
          await connectionPage.waitForFunction(
            () =>
              !document.querySelector('input[name="external-entry"]').disabled,
          );
          await assertPrefix('https://');
          assert.equal(
            await input.inputValue(),
            longUrl.slice(8),
            'Failed save retains the complete draft body',
          );
          await panel
            .getByText('外部入口保存失败，请重试。', { exact: true })
            .waitFor({ state: 'visible' });
          await geometry();
          await screenshot('failed-draft');
          await panel
            .getByRole('button', { name: '保存外部入口', exact: true })
            .click();
          await connectionPage.evaluate(() =>
            window.finishConnectionSave(true),
          );
          await connectionPage.waitForFunction(
            () =>
              !document.querySelector('input[name="external-entry"]').disabled,
          );
          assert.equal(
            await panel.locator('.connection-help__url').textContent(),
            longUrl,
          );
          await geometry();
          await screenshot('long-url');
          await panel
            .getByRole('button', { name: '使用局域网', exact: true })
            .click();
          assert.equal(
            await connectionPage.evaluate(() => window.connectionCalls.at(-1)),
            null,
          );
          assert((await prefix.isDisabled()) && (await input.isDisabled()));
          await connectionPage.evaluate(() =>
            window.finishConnectionSave(true),
          );
          await connectionPage.waitForFunction(
            () =>
              !document.querySelector('input[name="external-entry"]').disabled,
          );
          await assertPrefix('无前缀');
          assert.equal(await input.inputValue(), '');
          assert.equal(await input.getAttribute('type'), 'url');
          await panel
            .getByText(/手机无法通过此地址加入/)
            .waitFor({ state: 'visible' });
          await screenshot('lan-restored');
        } catch (error) {
          await screenshot('failure').catch(() => undefined);
          throw error;
        } finally {
          await connectionContext.close();
        }
      });
    }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1280, 900],
  ])
    for (const status of ['lobby', 'playing', 'ended']) {
      await check(`box:${status}:${width}:management-layout`, async () => {
        const managementContext = await browser.newContext({
          viewport: { width, height },
          hasTouch: true,
          reducedMotion: 'reduce',
        });
        const managementPage = await managementContext.newPage();
        managementPage.on('pageerror', (error) =>
          report.errors.push(error.message),
        );
        const row = async (label, control) => {
          assert(
            await label.evaluate((node) =>
              Boolean(node.closest('.room-management-row')),
            ),
            'Management label belongs to a compact row',
          );
          assert(
            await control.evaluate((node) =>
              Boolean(node.closest('.room-management-row')),
            ),
            'Management control belongs to a compact row',
          );
          const a = await label.boundingBox(),
            b = await control.boundingBox();
          assert(
            a &&
              b &&
              Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y) &&
              a.x + a.width <= b.x + 1,
            'Management label and control share one row without overlap',
          );
        };
        const screenshot = async (panel) => {
          const path = join(
            output,
            `management-layout-${status}-${width}-${panel}.png`,
          );
          await captureBrowserScreenshot(managementPage, {
            path,
            fullPage: true,
          });
          report.screenshots.push({
            width,
            height,
            status,
            panel: 'management-' + panel,
            path,
          });
        };
        const unclipped = async (selector) => {
          for (const result of await managementPage
            .locator(selector)
            .evaluateAll((nodes) =>
              nodes.map((node) => {
                const rect = node.getBoundingClientRect();
                return (
                  rect.left >= 0 &&
                  rect.right <= innerWidth + 1 &&
                  node.scrollWidth <= node.clientWidth + 1
                );
              }),
            ))
            assert(
              result,
              'Management content and long names fit the available width',
            );
        };
        try {
          await managementPage.goto(server.url);
          await managementPage.waitForFunction(
            () => typeof window.renderManagement === 'function',
          );
          await managementPage.evaluate(
            (status) => window.renderManagement({ status }),
            status,
          );
          await managementPage
            .getByRole('button', { name: '牌桌管理', exact: true })
            .click();
          const panel = managementPage.locator('.room-management-panel');
          await panel.waitFor({ state: 'visible' });
          assert.equal(
            await managementPage.locator('.seat-settings-row').count(),
            0,
            'This is the management settings panel, not seat settings',
          );
          const owner = managementPage.getByLabel('手机房主', { exact: true });
          const ownerLabel = panel.getByRole('button', {
            name: '手机房主',
            exact: true,
          });
          await row(ownerLabel, owner);
          const transferLabel = panel.getByRole('button', {
            name: '换机申请',
            exact: true,
          });
          await row(
            transferLabel,
            panel.locator('.device-transfer-requests__empty'),
          );
          await assertSettingRowsAndHelp(managementPage, { touch: true });
          assert.equal(
            await panel
              .getByRole('link', { name: '打开公共屏', exact: true })
              .count(),
            0,
          );
          assert.equal(
            await panel.getByRole('button', { name: /回退/ }).count(),
            0,
            'Rollback entry is absent even with valid checkpoint history',
          );
          await owner.selectOption('s1');
          assert.deepEqual(
            await managementPage.evaluate(() => window.managementCommands),
            [{ type: 'set-owner', seatId: 's1' }],
          );
          assert.equal(await owner.inputValue(), 's1');
          await owner.selectOption('');
          assert.deepEqual(
            await managementPage.evaluate(() =>
              window.managementCommands.at(-1),
            ),
            { type: 'set-owner', seatId: null },
          );
          await unclipped(
            '.room-management-panel,.owner-control,.device-transfer-requests',
          );
          await screenshot('empty');
          await managementPage.evaluate(() => window.setManagementRequests());
          const requests = panel.locator('.device-transfer-request');
          assert.equal(await requests.count(), 2);
          assert.equal(
            await requests
              .nth(0)
              .locator('.device-transfer-request__identity > strong')
              .textContent(),
            '长'.repeat(8),
          );
          assert.equal(
            await requests
              .nth(1)
              .locator('.device-transfer-request__identity > strong')
              .textContent(),
            'WWWWWWWWWWWWWWWW',
          );
          assert.equal(
            await requests
              .nth(0)
              .locator('.device-transfer-request__verification strong')
              .textContent(),
            '123456',
          );
          assert.equal(
            await requests
              .nth(1)
              .locator('.device-transfer-request__verification strong')
              .textContent(),
            '654321',
          );
          await unclipped(
            '.device-transfer-request,.device-transfer-request__identity',
          );
          await screenshot('requests');
          const before = await managementPage.evaluate(
            () => window.managementCommands.length,
          );
          await requests
            .nth(0)
            .getByRole('button', { name: '批准换机', exact: true })
            .click();
          const confirmation = managementPage.getByRole('dialog', {
            name: `批准换机：${'长'.repeat(8)}`,
            exact: true,
          });
          await confirmation.waitFor({ state: 'visible' });
          assert.equal(
            await confirmation
              .locator('.device-transfer-confirm-code')
              .textContent(),
            '123456',
          );
          await screenshot('approval-confirmation');
          await confirmation
            .getByRole('button', { name: '取消', exact: true })
            .click();
          assert.equal(
            await managementPage.evaluate(
              () => window.managementCommands.length,
            ),
            before,
            'Cancelling transfer approval sends nothing',
          );
          await requests
            .nth(0)
            .getByRole('button', { name: '批准换机', exact: true })
            .click();
          await confirmation
            .getByRole('button', { name: '确定', exact: true })
            .click();
          assert.deepEqual(
            await managementPage.evaluate(
              (before) => window.managementCommands.slice(before),
              before,
            ),
            [{ type: 'approve-transfer', requestId: 'transfer-one' }],
          );
          assert.equal(await requests.count(), 1);
          await requests
            .nth(0)
            .getByRole('button', { name: '拒绝', exact: true })
            .click();
          assert.deepEqual(
            await managementPage.evaluate(
              (before) => window.managementCommands.slice(before),
              before,
            ),
            [
              { type: 'approve-transfer', requestId: 'transfer-one' },
              { type: 'reject-transfer', requestId: 'transfer-two' },
            ],
          );
          assert.equal(await requests.count(), 0);
          const destructive = status === 'playing' ? '结束游戏' : '清空牌桌';
          const beforeAction = await managementPage.evaluate(
            () => window.managementCommands.length,
          );
          await panel
            .getByRole('button', { name: destructive, exact: true })
            .click();
          const actionDialog = managementPage.getByRole('dialog', {
            name: destructive,
            exact: true,
          });
          await actionDialog.waitFor();
          await actionDialog
            .getByRole('button', { name: '取消', exact: true })
            .click();
          assert.equal(
            await managementPage.evaluate(
              () => window.managementCommands.length,
            ),
            beforeAction,
          );
          await panel
            .getByRole('button', { name: destructive, exact: true })
            .click();
          await actionDialog
            .getByRole('button', { name: '确定', exact: true })
            .click();
          assert.deepEqual(
            await managementPage.evaluate(() =>
              window.managementCommands.at(-1),
            ),
            {
              type: status === 'playing' ? 'end' : 'new-room',
              ...(status === 'playing' ? { returnToLobby: true } : {}),
            },
          );
          await managementPage.evaluate(
            (status) => window.renderManagement({ status, full: true }),
            status,
          );
          await managementPage
            .getByRole('button', { name: '牌桌管理', exact: true })
            .click();
          const full = managementPage.getByRole('dialog', {
            name: '牌桌管理',
            exact: true,
          });
          await full.waitFor({ state: 'visible' });
          await row(
            full.getByRole('button', { name: '手机房主', exact: true }),
            full.getByLabel('手机房主', { exact: true }),
          );
          await row(
            full.getByRole('button', { name: '换机申请', exact: true }),
            full.locator('.device-transfer-requests__empty'),
          );
          await assertSettingRowsAndHelp(managementPage, { touch: true });
          await screenshot('shared-full');
        } catch (error) {
          await screenshot('failure').catch(() => undefined);
          throw error;
        } finally {
          await managementContext.close();
        }
      });
    }

  for (const width of [320, 390, 600])
    for (const role of ['host', 'player']) {
      await check('box:' + role + ':' + width + ':box-header', async () => {
        const height = width === 320 ? 568 : 900;
        await page.setViewportSize({ width, height });
        await page.evaluate((options) => window.renderSeatNames(options), {
          role,
          owner: false,
          status: 'lobby',
        });
        await page.waitForFunction(
          () =>
            window.seatLiveSession?.connected && window.seatLiveSession?.view,
        );
        const header = page.locator('.box-screen > header');
        const brand = header.locator('.brand');
        const connection = header.locator('.connection');
        const settings = header.getByRole('button', {
          name: '设置',
          exact: true,
        });
        const controls = [brand, connection, settings];
        const management = header.getByRole('button', {
          name: '牌桌管理',
          exact: true,
        });
        if (role === 'host') controls.push(management);
        else assert.equal(await management.count(), 0);
        const boxes = await Promise.all(
          controls.map((control) => control.boundingBox()),
        );
        assert(boxes.every(Boolean));
        assert(
          Math.max(...boxes.map((rect) => rect.y)) <
            Math.min(...boxes.map((rect) => rect.y + rect.height)),
          'Brand, connection and controls share one line',
        );
        for (const box of boxes)
          assert(box.x >= 0 && box.x + box.width <= width + 1);
        assert(
          (await header.boundingBox()).height <= 50,
          'Portrait header uses one compact row',
        );
        for (const button of role === 'host'
          ? [settings, management]
          : [settings]) {
          assert(
            await button.evaluate((node) => {
              const style = getComputedStyle(node),
                r = node.getBoundingClientRect();
              return (
                r.width >= 44 &&
                r.height >= 44 &&
                style.borderTopWidth === '0px' &&
                style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                node.contains(
                  document.elementFromPoint(
                    r.x + r.width / 2,
                    r.y + r.height / 2,
                  ),
                )
              );
            }),
            'Header icons are borderless, transparent and clickable',
          );
        }
        const hero = page.locator('.box-screen > .hero');
        const intro = hero.getByRole('button', {
          name: '玩法说明',
          exact: true,
        });
        const title = hero.getByRole('heading', { name: 'UNO', exact: true });
        const cardBoxes = await Promise.all(
          [hero.locator(':scope > img'), title, intro].map((control) =>
            control.boundingBox(),
          ),
        );
        assert(
          Math.max(...cardBoxes.map((rect) => rect.y)) <
            Math.min(...cardBoxes.map((rect) => rect.y + rect.height)),
        );
        assert(
          (await hero.boundingBox()).height <= 90,
          'UNO cover, title and actions fit one card row',
        );
        const switchGame = hero.getByRole('button', {
          name: '切换游戏',
          exact: true,
        });
        if (role === 'host') {
          await switchGame.click();
          await page
            .getByRole('dialog', { name: '游戏库', exact: true })
            .waitFor();
          await page.keyboard.press('Escape');
        } else assert.equal(await switchGame.count(), 0);

        for (const button of role === 'host' ? [intro, switchGame] : [intro]) {
          assert(
            await button.evaluate((node) => {
              const style = getComputedStyle(node),
                r = node.getBoundingClientRect();
              return (
                r.width >= 44 &&
                r.height >= 44 &&
                style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                style.borderTopWidth === '0px'
              );
            }),
            'Portrait game card icons are transparent and borderless',
          );
        }
        await intro.click();
        await page
          .getByRole('dialog', { name: '游戏介绍', exact: true })
          .waitFor();
        await page.keyboard.press('Escape');
        await settings.click();
        await page.getByRole('dialog', { name: '设置', exact: true }).waitFor();
        await page.keyboard.press('Escape');
        await page.evaluate(() => window.seatFixtureSocket.disconnect());
        await connection.getByText('正在连接', { exact: true }).waitFor();
        assert(
          (await header.boundingBox()).height <= 50,
          'Connection failure status stays in the header',
        );
        await page.evaluate(() => window.seatFixtureSocket.connect());
        await connection.getByText('已连接', { exact: true }).waitFor();
        await page.evaluate(() => document.activeElement?.blur());
        await page.mouse.move(0, 0);
        const path = join(output, 'box-header-' + role + '-' + width + '.png');
        await captureBrowserScreenshot(page, { path });
        report.screenshots.push({ role, width, height, panel: 'header', path });
      });
    }

  for (const [width, role, native, count] of [
    [320, 'host', false, 3],
    [390, 'host', false, 3],
    [600, 'host', false, 3],
    [320, 'player', false, 3],
    [390, 'player', false, 3],
    [600, 'player', false, 3],
    [320, 'host', true, 3],
    [390, 'host', true, 3],
    [320, 'host', false, 6],
    [390, 'host', false, 10],
  ]) {
    await check(
      'box:' + role + ':' + width + ':' + native + ':' + count + ':box-layout',
      async () => {
        const height = width === 320 ? 568 : 900;
        await page.setViewportSize({ width, height });
        await page.evaluate(
          (options) => {
            window.configureHeaderUpdate(options.native);
            window.renderSeatNames({
              role: options.role,
              owner: options.role === 'player',
              status: 'lobby',
              count: options.count,
            });
          },
          { role, native, count },
        );
        await page.waitForFunction(
          () =>
            window.seatLiveSession?.connected && window.seatLiveSession?.view,
        );
        try {
          const actions = page.locator('.room-heading__actions');
          const boxes = await actions.getByRole('button').evaluateAll((nodes) =>
            nodes.map((node) => {
              const rect = node.getBoundingClientRect();
              return {
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
                unclipped: node.scrollWidth <= node.clientWidth + 1,
              };
            }),
          );
          assert(boxes.length > 0);
          assert(
            Math.max(...boxes.map((r) => r.y)) -
              Math.min(...boxes.map((r) => r.y)) <=
              1,
            'Room action buttons share a row',
          );
          assert(
            Math.max(...boxes.map((r) => r.width)) -
              Math.min(...boxes.map((r) => r.width)) <=
              1,
            'Room action buttons have equal width',
          );
          assert(
            boxes.every(
              (r) =>
                r.height >= 48 && r.height === boxes[0].height && r.unclipped,
            ),
            'Room action labels fit equal-height buttons',
          );
          if (role === 'host') {
            const add = page.getByRole('button', {
              name: '添加人机',
              exact: true,
            });
            const start = page.getByRole('button', {
              name: '开始游戏',
              exact: true,
            });
            const a = await add.boundingBox(),
              b = await start.boundingBox();
            assert(
              Math.abs(a.x - b.x) <= 1 && Math.abs(a.width - b.width) <= 1,
              'Add-bot and start use the same full width',
            );
            const fields = page.locator('.bot-invite > div');
            const fieldBox = await fields.boundingBox();
            assert(
              Math.abs(fieldBox.x - a.x) <= 1 &&
                Math.abs(fieldBox.width - a.width) <= 1,
            );
            const badges = await page
              .locator('.lobby-readiness__item')
              .evaluateAll((nodes) =>
                nodes.map((node) => node.getBoundingClientRect().toJSON()),
              );
            assert.equal(badges.length, 2);
            assert(
              Math.abs(badges[0].y - badges[1].y) <= 1 &&
                Math.abs(badges[0].width - badges[1].width) <= 1,
              'Readiness indicators align in equal columns',
            );
            await page
              .getByRole('button', { name: '清空牌桌', exact: true })
              .click();
            await page
              .getByRole('dialog', { name: '清空牌桌', exact: true })
              .getByRole('button', { name: '取消', exact: true })
              .click();
            assert.equal(
              await page.evaluate(() => window.seatFixtureCommands.length),
              0,
            );
          }
          for (const card of await page
            .locator('.room-table__seat--occupied')
            .all()) {
            const name = await card.locator('.room-table__name').boundingBox();
            const identity = await card
              .locator('.room-table__identity')
              .boundingBox();
            assert(
              name.y + name.height <= identity.y + 1,
              'Long seat names do not overlap connection state',
            );
            assert(
              await card.locator('.room-table__name').evaluate((node) => {
                const range = document.createRange();
                range.selectNodeContents(node);
                const r = node.getBoundingClientRect();
                return [...range.getClientRects()].every(
                  (glyph) =>
                    glyph.left >= r.left - 1 &&
                    glyph.right <= r.right + 1 &&
                    glyph.bottom <= r.bottom + 1,
                );
              }),
              'Every legal nickname stays inside its slot',
            );
            assert(
              await card.locator('.room-table__name').evaluate((node) => {
                if (node.textContent !== 'W'.repeat(16)) return true;
                const range = document.createRange();
                range.selectNodeContents(node);
                const widths = [...range.getClientRects()]
                  .map((rect) => rect.width)
                  .filter(Boolean);
                return Math.min(...widths) >= Math.max(...widths) * 0.5;
              }),
              'Long English names avoid an isolated last character',
            );
          }
          const header = page.locator('.box-screen > header');
          assert((await header.boundingBox()).height <= 50);
          if (native) {
            const update = header.getByRole('button', {
              name: '程序更新',
              exact: true,
            });
            assert.equal(await update.count(), 1);
            assert(
              await update.evaluate((node) => {
                const style = getComputedStyle(node),
                  r = node.getBoundingClientRect();
                return (
                  r.width >= 44 &&
                  style.borderTopWidth === '0px' &&
                  style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                  r.right <= innerWidth
                );
              }),
            );
            await update.click();
            await page
              .getByRole('dialog', { name: '程序更新', exact: true })
              .waitFor();
            await page.keyboard.press('Escape');
            await page.evaluate(() => window.seatFixtureSocket.disconnect());
            await page.locator('.box-feedback .feedback').waitFor();
            assert(
              (await page.locator('.box-feedback .feedback').innerText())
                .length > 0,
            );
            await page.evaluate(() => window.seatFixtureSocket.connect());
            await page.waitForFunction(() => window.seatLiveSession.connected);
          }
          await page.evaluate(() => document.activeElement?.blur());
          await page.mouse.move(0, 0);
          const path = join(
            output,
            'box-layout-' +
              role +
              '-' +
              width +
              '-' +
              native +
              '-' +
              count +
              '.png',
          );
          await captureBrowserScreenshot(page, { path, fullPage: true });
          report.screenshots.push({
            role,
            width,
            height,
            native,
            count,
            panel: 'layout',
            path,
          });
        } finally {
          await page.evaluate(() => window.configureHeaderUpdate(false));
        }
      },
    );
  }
  for (const [width, height, role, owner, status] of [
    [320, 568, 'host', false, 'lobby'],
    [390, 844, 'host', false, 'lobby'],
    [1280, 900, 'host', false, 'lobby'],
    [390, 844, 'host', false, 'playing'],
    [390, 844, 'player', true, 'lobby'],
    [390, 844, 'player', false, 'lobby'],
  ]) {
    await check(
      'box:' +
        role +
        ':' +
        status +
        ':' +
        width +
        ':' +
        owner +
        ':seat-controls',
      async () => {
        await page.setViewportSize({ width, height });
        await page.evaluate((options) => window.renderSeatNames(options), {
          role,
          owner,
          status,
        });
        await page.waitForFunction(
          () =>
            window.seatLiveSession?.connected && window.seatLiveSession?.view,
        );
        const capture = async (kind) => {
          const path = join(
            output,
            'seat-controls-' +
              role +
              '-' +
              status +
              '-' +
              width +
              '-' +
              owner +
              '-' +
              kind +
              '.png',
          );
          await captureBrowserScreenshot(page, { path });
          report.screenshots.push({
            role,
            status,
            width,
            height,
            owner,
            panel: kind,
            path,
          });
        };
        const baseline = process.argv.includes('--baseline');
        await capture('table');
        const manager = page.getByRole('button', {
          name: '座位设置',
          exact: true,
        });
        if (role === 'player' && !owner) {
          assert.equal(await manager.count(), 0);
          return;
        }
        if (!baseline && role === 'host' && status === 'playing') {
          const end = page
            .locator('.room-heading__actions')
            .getByRole('button', { name: '结束游戏', exact: true });
          assert.equal(
            await end.count(),
            1,
            'End remains in the original table toolbar',
          );
          await end.click();
          const dialog = page.getByRole('dialog', {
            name: '结束游戏',
            exact: true,
          });
          await dialog
            .getByRole('button', { name: '取消', exact: true })
            .click();
          assert.equal(
            await page.evaluate(() => window.seatFixtureCommands.length),
            0,
          );
          await end.click();
          await dialog
            .getByRole('button', { name: '确定', exact: true })
            .click();
          assert.deepEqual(
            await page.evaluate(
              () => window.seatFixtureCommands.at(-1).command,
            ),
            { type: 'end', returnToLobby: true },
          );
          await page.evaluate(() => window.finishSeatName('saved'));
          await page.waitForFunction(() => !window.seatLiveSession.locked);
        }
        await manager.click();
        await capture('seats');
        if (baseline) return;
        assert.equal(await page.locator('.seat-settings-menu').count(), 0);
        const rows = page.locator('.seat-settings-row');
        assert.equal(await rows.count(), 3);
        const ownerRow = page.locator('.seat-settings-row[data-seat-id="s0"]');
        assert.equal(
          await ownerRow
            .getByRole('img', { name: '房主', exact: true })
            .count(),
          1,
        );
        assert.equal(
          await ownerRow.locator('.seat-settings-owner-action').count(),
          0,
        );
        assert.equal(
          await page
            .locator(
              '.seat-settings-row[data-seat-id="s2"] .seat-settings-owner-action',
            )
            .count(),
          0,
          'Bots cannot own the table',
        );
        const row = page.locator('.seat-settings-row[data-seat-id="s1"]');
        for (const button of await rows
          .locator('.seat-settings-actions button')
          .all()) {
          assert.equal(await button.textContent(), '');
          assert.equal(await button.locator('svg').count(), 1);
          assert(await button.getAttribute('aria-label'));
          assert(await button.getAttribute('title'));
          assert(
            await button.evaluate((node) => {
              const style = getComputedStyle(node);
              return (
                style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                [
                  style.borderTopWidth,
                  style.borderRightWidth,
                  style.borderBottomWidth,
                  style.borderLeftWidth,
                ].every((value) => value === '0px')
              );
            }),
            'Seat icons have a transparent background and no border',
          );

          assert(
            await button.evaluate((node) => {
              const r = node.getBoundingClientRect();
              return (
                r.width >= 44 &&
                r.height >= 44 &&
                node.scrollWidth <= node.clientWidth + 1
              );
            }),
          );
        }
        assert(
          await rows.evaluateAll((nodes) =>
            nodes.every(
              (node) =>
                node.scrollWidth <= node.clientWidth + 1 &&
                node.getBoundingClientRect().right <= innerWidth + 1,
            ),
          ),
        );

        assert(
          await row
            .locator('.seat-settings-actions button')
            .evaluateAll((nodes) => {
              const tops = nodes.map(
                (node) => node.getBoundingClientRect().top,
              );
              return Math.max(...tops) - Math.min(...tops) <= 1;
            }),
          'Portrait seat action icons stay in one row',
        );
        const up = ownerRow.locator('.seat-settings-up');
        assert(await up.isDisabled(), 'The first seat cannot move up');
        const last = page.locator(
          '.seat-settings-row[data-seat-id="s2"] .seat-settings-down',
        );
        assert(await last.isDisabled(), 'The last seat cannot move down');
        if (role === 'player') {
          assert.equal(
            await rows.locator('.seat-settings-owner-action').count(),
            0,
          );
          assert(await ownerRow.locator('.seat-settings-remove').isDisabled());
          assert(await row.locator('.seat-settings-up').isDisabled());
        } else if (status === 'lobby') {
          await row.locator('.seat-settings-up').click();
          assert.deepEqual(
            await page.evaluate(
              () => window.seatFixtureCommands.at(-1).command,
            ),
            { type: 'order', seats: ['s1', 's0', 's2'] },
          );
          await page.evaluate(() => window.finishSeatName('saved'));
          await page.waitForFunction(() => !window.seatLiveSession.locked);
          await row.locator('.seat-settings-down').click();
          assert.deepEqual(
            await page.evaluate(
              () => window.seatFixtureCommands.at(-1).command,
            ),
            { type: 'order', seats: ['s0', 's1', 's2'] },
          );
          await page.evaluate(() => window.finishSeatName('saved'));
          await page.waitForFunction(() => !window.seatLiveSession.locked);
          await row.locator('.seat-settings-owner-action').click();
          assert.deepEqual(
            await page.evaluate(
              () => window.seatFixtureCommands.at(-1).command,
            ),
            { type: 'set-owner', seatId: 's1' },
          );
          await page.evaluate(() => window.finishSeatName('saved'));
          await page.waitForFunction(() => !window.seatLiveSession.locked);
          assert.equal(
            await row.getByRole('img', { name: '房主', exact: true }).count(),
            1,
          );
          assert.equal(
            await row.locator('.seat-settings-owner-action').count(),
            0,
          );
        } else {
          assert(await row.locator('.seat-settings-up').isDisabled());
          assert(await row.locator('.seat-settings-remove').isDisabled());
        }
        await row.locator('.seat-settings-rename').click();
        const rename = page.getByRole('dialog', {
          name: '修改名称',
          exact: true,
        });
        await rename.getByLabel('玩家名称').fill('新名字');
        await rename
          .getByRole('button', { name: '保存名称', exact: true })
          .click();
        assert.deepEqual(
          await page.evaluate(() => window.seatFixtureCommands.at(-1).command),
          { type: 'set-seat-name', seatId: 's1', name: '新名字' },
        );
        await page.evaluate(() => window.finishSeatName('saved'));
        await page.waitForFunction(() => !window.seatLiveSession.locked);
        assert.equal(
          await row.locator('.seat-settings-identity strong').textContent(),
          '新名字',
        );
        await row.locator('.seat-settings-rename').click();
        await page
          .getByRole('dialog', { name: '修改名称', exact: true })
          .getByRole('button', { name: '取消', exact: true })
          .click();
        assert(
          await row
            .locator('.seat-settings-rename')
            .evaluate((node) => node === document.activeElement),
        );
        if (status === 'lobby') {
          await row.locator('.seat-settings-remove').click();
          const remove = page.getByRole('dialog', {
            name: '移除座位',
            exact: true,
          });
          await remove.waitFor();
          await remove
            .getByRole('button', { name: '取消', exact: true })
            .click();
          assert.equal(await rows.count(), 3);
        }
      },
    );
  }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1280, 900],
  ])
    for (const [role, owner] of [
      ['host', false],
      ['player', true],
      ['player', false],
    ])
      for (const status of ['lobby', 'playing']) {
        await check(
          `box:${role}:${owner ? 'owner' : 'member'}:${status}:${width}:seat-names`,
          async () => {
            await page.setViewportSize({ width, height });
            await page.route('**/api/room/network', (route) =>
              route.fulfill({
                json: {
                  addresses: [],
                  adapters: [],
                  port: 38473,
                  externalJoinUrl: null,
                },
              }),
            );
            await page.evaluate((options) => window.renderSeatNames(options), {
              role,
              owner,
              status,
            });
            await page.waitForFunction(
              () =>
                window.seatLiveSession?.connected &&
                window.seatLiveSession?.view,
            );
            const manager = page.getByRole('button', {
              name: '座位设置',
              exact: true,
            });
            const allowed = role === 'host' || owner;
            if (!allowed) {
              assert.equal(
                await manager.count(),
                0,
                'Ordinary players have no seat management entry',
              );
              assert.equal(
                await page.locator('.seat-settings-menu').count(),
                0,
              );
              assert.equal(
                await page.evaluate(() => window.seatFixtureCommands.length),
                0,
              );
              return;
            }
            const geometry = async (selector) => {
              const result = await page.locator(selector).evaluateAll((nodes) =>
                nodes.map((node) => {
                  const rect = node.getBoundingClientRect();
                  const within = rect.left >= 0 && rect.right <= innerWidth + 1;
                  const unclipped = node.scrollWidth <= node.clientWidth + 1;
                  const text = node.querySelector(
                    '.seat-settings-identity strong',
                  );
                  let textInside = true;
                  if (text) {
                    const range = document.createRange();
                    range.selectNodeContents(text);
                    const identity = text.parentElement.getBoundingClientRect();
                    textInside = [...range.getClientRects()].every(
                      (glyph) =>
                        glyph.left >= identity.left - 1 &&
                        glyph.right <= identity.right + 1,
                    );
                  }
                  return { within, unclipped, textInside };
                }),
              );
              assert(
                result.length > 0,
                `${selector}: real rendered geometry exists`,
              );
              for (const measured of result)
                assert(
                  measured.within && measured.unclipped && measured.textInside,
                  `${selector}: narrow layout and long names are not clipped`,
                );
            };
            await manager.click();
            await geometry('.seat-settings-row');
            const openRename = async (seatId) => {
              await page
                .locator(
                  `.seat-settings-row[data-seat-id="${seatId}"] .seat-settings-rename`,
                )
                .click();
              const input = page.getByLabel('玩家名称', { exact: true });
              await input.waitFor({ state: 'visible' });
              await geometry('.seat-settings-rename-form');
              return input;
            };
            // Host manages every seat; the authorized owner includes their own s0 seat.
            for (const seatId of ['s0', 's1', 's2']) {
              const before = await page.evaluate(
                (seatId) => ({
                  count: window.seatFixtureCommands.length,
                  name: window.seatLiveSession.view.seats.find(
                    (seat) => seat.id === seatId,
                  ).name,
                }),
                seatId,
              );
              const input = await openRename(seatId);
              if (seatId === 's0') {
                const save = page.getByRole('button', {
                  name: '保存名称',
                  exact: true,
                });
                for (const value of [
                  '中文名字一共九个字',
                  'abcdefghijklmnopq',
                  'dad dad dad dad',
                ]) {
                  await input.fill(value);
                  assert(
                    await save.isDisabled(),
                    'Rename shares the submitted nickname limit',
                  );
                  assert.equal(
                    await input.getAttribute('aria-invalid'),
                    'true',
                  );
                }
                for (const value of [
                  '中文名字一共八字',
                  'abcdefghijklmnop',
                  '阿明abcdefghijkl',
                ]) {
                  await input.fill(value);
                  assert(
                    await save.isEnabled(),
                    'Boundary rename stays available',
                  );
                }
              }
              await input.fill('爸爸');
              assert.deepEqual(
                await page.evaluate(
                  (seatId) => ({
                    count: window.seatFixtureCommands.length,
                    name: window.seatLiveSession.view.seats.find(
                      (seat) => seat.id === seatId,
                    ).name,
                  }),
                  seatId,
                ),
                before,
                'Typing does not rename or send a command',
              );
              const save = page.getByRole('button', {
                name: '保存名称',
                exact: true,
              });
              await page.evaluate(() => {
                window.seatStaleCommand = window.seatLiveSession.command;
              });
              await save.dblclick();
              await page.waitForFunction(
                (count) => window.seatFixtureCommands.length === count + 1,
                before.count,
              );
              // Call the stale render's public command while ACK is held: the real hook's pending ref must reject it.
              await page.evaluate(
                (seatId) =>
                  window.seatStaleCommand({
                    type: 'set-seat-name',
                    seatId,
                    name: '重复提交',
                  }),
                seatId,
              );
              assert.equal(
                await page.evaluate(() => window.seatFixtureCommands.length),
                before.count + 1,
                'Double click and pending command cannot duplicate the rename',
              );
              assert.deepEqual(
                await page.evaluate(
                  () => window.seatFixtureCommands.at(-1).command,
                ),
                { type: 'set-seat-name', seatId, name: '儿子' },
              );
              assert.equal(
                await page.evaluate(() => window.seatLiveSession.locked),
                true,
                'Real session is locked before acknowledgement',
              );
              await page.evaluate(() => window.finishSeatName('saved'));
              await page.waitForFunction(
                (seatId) =>
                  !window.seatLiveSession.locked &&
                  window.seatLiveSession.view.seats.find(
                    (seat) => seat.id === seatId,
                  ).name === '儿子',
                seatId,
              );
              await geometry('.seat-settings-row');
            }
            const screenshot = async (suffix) => {
              const path = join(
                output,
                `seat-names-${role}-${owner ? 'owner' : 'member'}-${status}-${width}-${suffix}.png`,
              );
              await captureBrowserScreenshot(page, { path, fullPage: true });
              report.screenshots.push({
                role,
                owner,
                status,
                width,
                height,
                panel: 'seat-names-' + suffix,
                path,
              });
            };
            await screenshot('saved');
            const failed = await openRename('s1');
            await failed.fill('保存失败夹具');
            await page
              .getByRole('button', { name: '保存名称', exact: true })
              .click();
            await page.evaluate(() => window.finishSeatName('error'));
            await page.waitForFunction(
              () =>
                !window.seatLiveSession.locked &&
                window.seatLiveSession.messageKind === 'error',
            );
            const message = await page.evaluate(
              () => window.seatLiveSession.message,
            );
            const notice = page
              .locator('.tablemax-notice')
              .filter({ hasText: message });
            await notice.waitFor({ state: 'visible' });
            assert.equal(
              await page.evaluate(
                () =>
                  window.seatLiveSession.view.seats.find(
                    (seat) => seat.id === 's1',
                  ).name,
              ),
              '儿子',
              'Save rejection preserves the previous saved name',
            );
            await geometry('.tablemax-notice');
            await screenshot('error');
            await notice
              .getByRole('button', { name: '关闭提示', exact: true })
              .click();
            await notice.waitFor({ state: 'detached' });
            const pending = await openRename('s1');
            await pending.fill('待确认夹具');
            await page
              .getByRole('button', { name: '保存名称', exact: true })
              .click();
            await page.evaluate(() => window.finishSeatName('pending'));
            await page.waitForFunction(
              () => window.seatLiveSession.awaitingConfirmation,
            );
            const awaiting = page
              .locator('.tablemax-notice')
              .filter({ hasText: '尚未收到保存确认' });
            await awaiting.waitFor({ state: 'visible' });
            await geometry('.tablemax-notice');
            await awaiting
              .getByRole('button', { name: '关闭提示', exact: true })
              .click();
            await awaiting.waitFor({ state: 'detached' });
            await page.keyboard.press('Escape');
            const retry = page.getByRole('button', {
              name: '重试确认',
              exact: true,
            });
            await retry.scrollIntoViewIfNeeded();
            assert(
              (await retry.isVisible()) && (await retry.isEnabled()),
              'Pending confirmation exposes the existing retry control',
            );
            assert(
              await retry.evaluate((node) => {
                const rect = node.getBoundingClientRect();
                return node.contains(
                  document.elementFromPoint(
                    rect.x + rect.width / 2,
                    rect.y + rect.height / 2,
                  ),
                );
              }),
              'Pending confirmation retry is not covered',
            );
            await screenshot('pending');
          },
        );
      }

  for (const key of ['box', ...games]) {
    await check(key + ':host:management-controls', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.evaluate(
        (key) => window.renderGame(key, 'host', 'playing'),
        key,
      );
      const opener = page.getByRole('button', {
        name: '牌桌管理',
        exact: true,
      });
      assert.equal(await opener.count(), 1);
      assert.equal(await opener.textContent(), '');
      assert.equal(await opener.locator('svg').count(), 1);
      assert(
        await opener.evaluate(
          (node) => Boolean(node.closest('header')) && !node.closest('dialog'),
        ),
      );
      const rect = await opener.boundingBox();
      assert(rect && rect.width >= 44 && rect.height >= 44);
      assert(
        await opener.evaluate((node) => {
          const r = node.getBoundingClientRect();
          return (
            r.x >= 0 &&
            r.right <= innerWidth &&
            r.y >= 0 &&
            r.bottom <= innerHeight &&
            node.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          );
        }),
        'Management entry is visible and uncovered',
      );
      const toolbarPath = join(
        output,
        'management-toolbar-' + key + '-host.png',
      );
      await captureBrowserScreenshot(page, { path: toolbarPath });
      report.screenshots.push({
        key,
        role: 'host',
        width: 1280,
        height: 720,
        panel: 'toolbar',
        path: toolbarPath,
      });
      await opener.click();
      const panel = page.getByRole('dialog', { name: '牌桌管理', exact: true });
      await panel.waitFor();
      assert.equal(
        await panel
          .getByRole('heading', { name: '对局操作', exact: true })
          .count(),
        1,
      );
      assert.equal(
        await panel
          .getByRole('heading', { name: '玩家与设备', exact: true })
          .count(),
        1,
      );
      assert.equal(
        await panel.getByRole('button', { name: /回退/ }).count(),
        0,
      );
      assert.equal(
        await panel.getByRole('button', { name: '设置', exact: true }).count(),
        0,
      );
      await panel
        .getByRole('button', { name: '暂停游戏', exact: true })
        .click();
      assert.deepEqual(await page.evaluate(() => window.settingsCommands), [
        { type: 'pause' },
      ]);
      await panel
        .getByRole('button', { name: '结束游戏', exact: true })
        .click();
      const confirm = page.getByRole('dialog', {
        name: '结束游戏',
        exact: true,
      });
      await confirm.waitFor();
      await confirm.getByRole('button', { name: '取消', exact: true }).click();
      assert.deepEqual(await page.evaluate(() => window.settingsCommands), [
        { type: 'pause' },
      ]);
      await page.evaluate(() => document.activeElement?.blur());
      await page.mouse.move(0, 0);
      const path = join(output, 'management-controls-' + key + '-host.png');
      await captureBrowserScreenshot(page, { path });
      report.screenshots.push({
        key,
        role: 'host',
        width: 1280,
        height: 720,
        panel: 'management',
        path,
      });
      await page.keyboard.press('Escape');
      assert(
        await opener.evaluate((node) => node === document.activeElement),
        'Closing management restores toolbar focus',
      );
      assert.equal(
        await page
          .getByRole('dialog', { name: '牌桌管理', exact: true })
          .count(),
        0,
      );
    });
    await check(key + ':player:management-controls', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      for (const owner of [false, true]) {
        await page.evaluate(
          ({ key, owner }) =>
            window.renderGame(key, 'player', 'playing', owner),
          { key, owner },
        );
        assert.equal(
          await page
            .getByRole('button', { name: '牌桌管理', exact: true })
            .count(),
          0,
          'Player with control permission has no management entry',
        );
        const settings = await openSettings(key);
        assert.equal(
          await settings.getByRole('button', { name: /牌桌管理|回退/ }).count(),
          0,
        );
        await page.keyboard.press('Escape');
      }
    });
  }
  async function openSettings(key) {
    const opener = page.getByRole('button', { name: '设置', exact: true });
    if (!(await opener.isVisible()) && key !== 'box')
      await page
        .getByRole('button', { name: /设置|^菜单$|管理与设置/ })
        .first()
        .click({ timeout: 3000 });
    assert.equal(await opener.count(), 1, 'Exactly one settings entry');
    assert.equal(
      await page.getByRole('button', { name: '视频设置', exact: true }).count(),
      0,
    );
    await opener.click({ timeout: 3000 });
    const panel = page.getByRole('dialog', { name: '设置', exact: true });
    await panel.waitFor({ timeout: 3000 });
    assert.deepEqual(
      await panel
        .getByRole('navigation', { name: '设置分类' })
        .locator('button[aria-pressed]')
        .allTextContents(),
      ['基本', '游戏', '视频'],
    );
    assert.equal(
      await panel
        .getByRole('button', { name: '基本', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
    const title = panel.getByRole('heading', { name: '设置', exact: true });
    const header = await title.evaluate((node) => {
      const label = node.getBoundingClientRect();
      const row = node.parentElement.getBoundingClientRect();
      return {
        offset: Math.abs((label.left + label.right - row.left - row.right) / 2),
        weight: Number(getComputedStyle(node).fontWeight),
      };
    });
    assert(
      header.offset <= 1 && header.weight >= 700,
      'Bold, centered settings title',
    );
    assert.equal(
      await panel.locator('.settings-tabs button[aria-pressed] svg').count(),
      3,
    );
    const back = panel.getByRole('button', { name: '返回', exact: true });
    if (await back.isVisible()) {
      assert.equal(await back.textContent(), '');
      assert.equal(await back.locator('svg').count(), 1);
    }
    return panel;
  }
  // Two shared-shell representatives only: never multiply these viewports by
  // every game's roles, phases, permissions or save/retry business scenarios.
  for (const [group, width, height] of [
    ['portrait-boundary', 320, 568],
    ['portrait-short', 390, 660],
    ['portrait-wide', 412, 915],
  ])
    for (const [key, role] of [
      ['box', 'host'],
      ['uno', 'player'],
    ]) {
      await check(`${key}:${role}:${width}:${group}`, async () => {
        await page.setViewportSize({ width, height });
        await page.evaluate(
          ({ key, role }) => {
            window.configureNativeSettings(false);
            window.renderGame(key, role);
          },
          { key, role },
        );
        const reachable = async (scope) => {
          const buttons = scope.locator('button:visible:not(:disabled)');
          for (const button of await buttons.all()) {
            await button.scrollIntoViewIfNeeded({ timeout: 3000 });
            assert(
              await button.evaluate((node) => {
                const r = node.getBoundingClientRect();
                const x = (r.left + r.right) / 2;
                const y = (r.top + r.bottom) / 2;
                const hit = document.elementFromPoint(x, y);
                return (
                  r.width > 0 &&
                  r.height > 0 &&
                  r.left >= -1 &&
                  r.right <= innerWidth + 1 &&
                  y >= 0 &&
                  y < innerHeight &&
                  !!hit &&
                  node.contains(hit)
                );
              }),
              'Enabled control remains reachable without clipping or overlap',
            );
          }
        };
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          'No document horizontal overflow',
        );
        if (key === 'box') await reachable(page.locator('main').first());
        // Open only; do not submit settings, seat operations or game actions.
        const panel = await openSettings(key);
        for (const name of ['基本', '游戏', '视频']) {
          await panel.getByRole('button', { name, exact: true }).click();
          assert(
            await panel.evaluate((node) => {
              const r = node.getBoundingClientRect();
              return (
                r.left >= -1 &&
                r.right <= innerWidth + 1 &&
                r.top >= -1 &&
                r.bottom <= innerHeight + 1 &&
                node.scrollWidth <= node.clientWidth + 1
              );
            }),
            'Settings frame fits the viewport; vertical content may scroll',
          );
          await reachable(panel);
        }
        await captureBrowserScreenshot(page, {
          path: join(output, `${group}-${key}-${role}-${width}x${height}.png`),
        });
        await panel
          .getByRole('button', {
            name: key === 'box' ? '关闭面板' : '返回',
            exact: true,
          })
          .click({ timeout: 3000 });
        await panel.waitFor({ state: 'hidden', timeout: 3000 });
      });
    }
  for (const key of ['box', ...games])
    for (const role of ['host', 'player']) {
      await check(`${key}:${role}:settings`, async () => {
        await page.setViewportSize(
          role === 'player'
            ? { width: 390, height: 844 }
            : { width: 1280, height: 900 },
        );
        await page.evaluate(
          ({ key, role }) => {
            window.configureNativeSettings(role === 'host');
            window.renderGame(key, role, 'playing');
          },
          { key, role },
        );
        const panel = await openSettings(key);
        const sound = panel.getByRole('switch', { name: '声音' });
        const was = await sound.getAttribute('aria-checked');
        await sound.click();
        assert.notEqual(await sound.getAttribute('aria-checked'), was);
        const volume = panel.getByRole('slider', { name: '音量', exact: true });
        const music = panel.getByRole('slider', {
          name: '音乐音量',
          exact: true,
        });
        const previousMusic = await music.inputValue();
        if (key === 'box' && role === 'host')
          await page.evaluate(() => window.makeVolumeProbe());
        await volume.fill('35');
        assert.equal(await volume.getAttribute('aria-valuetext'), '35%');
        assert.equal(await music.inputValue(), previousMusic);
        if (key === 'box' && role === 'host') {
          assert(
            Math.abs((await page.evaluate(() => window.probeVolume())) - 0.14) <
              1e-6,
          );
          await page.evaluate(() => window.releaseVolumeProbe());
        }
        assert.equal(
          await panel.getByRole('switch', { name: '射击悬浮窗' }).count(),
          1,
        );
        const basic = panel.getByRole('region', {
          name: '基本设置',
          exact: true,
        });
        assert.deepEqual(
          await basic.locator('.setting-help__label').allTextContents(),
          ['声音', '音量', '互动特效', '射击悬浮窗'],
        );
        const shooting = basic.getByRole('switch', { name: '射击悬浮窗' });
        if (role === 'player') {
          const previous = await shooting.getAttribute('aria-checked');
          await shooting.click();
          assert.notEqual(
            await shooting.getAttribute('aria-checked'),
            previous,
          );
          assert.equal(
            await page.evaluate(() =>
              localStorage.getItem('tablemax-interaction-button-hidden-player'),
            ),
            previous,
          );
        } else {
          assert(await shooting.isDisabled());
          assert.equal(await shooting.getAttribute('aria-checked'), 'false');
        }
        const effects = basic.getByRole('switch', { name: '互动特效' });
        const previousEffects = await effects.getAttribute('aria-checked');
        await effects.click();
        assert.notEqual(
          await effects.getAttribute('aria-checked'),
          previousEffects,
        );
        assert.equal(
          await page.evaluate(
            (role) =>
              localStorage.getItem('tablemax-interaction-blocked-' + role),
            role,
          ),
          previousEffects,
        );
        await assertSettingRowsAndHelp(page);
        await panel.getByRole('button', { name: '游戏', exact: true }).click();
        const gameSection = panel.getByRole('region', {
          name: '游戏设置',
          exact: true,
        });
        await gameSection.waitFor();
        assert(
          !/本局设置|下一局设置|暂时无法调整/.test(
            await gameSection.innerText(),
          ),
          'Opening the game tab does not display a phase label or tooltip',
        );
        assert.equal(
          await gameSection.getByRole('button', { name: /^保存/ }).count(),
          0,
          'Read-only game settings have no save actions',
        );
        const lockedControl = gameSection
          .locator('.game-setup-settings')
          .getByRole('switch')
          .first();
        if (await lockedControl.count()) {
          assert(await lockedControl.isDisabled());
          await lockedControl.hover({ force: true });
          const hint = panel
            .getByRole('tooltip')
            .filter({ hasText: '对局进行中游戏设置暂时无法调整' });
          await hint.waitFor({ timeout: 3000 });
          const hintRect = await hint.boundingBox();
          const lockedControlRect = await lockedControl.boundingBox();
          assert(
            hintRect &&
              lockedControlRect &&
              hintRect.y + hintRect.height < lockedControlRect.y,
            'Lock hint appears above the disabled control',
          );
          if (key === 'uno' && role === 'host') {
            await captureBrowserScreenshot(page, {
              path: join(output, 'settings-uno-host-locked-hover.png'),
            });
            await hint.waitFor({ state: 'hidden', timeout: 2500 });
            await page.mouse.move(
              lockedControlRect.x + lockedControlRect.width / 2 + 3,
              lockedControlRect.y + lockedControlRect.height / 2,
            );
            assert.equal(
              await hint.count(),
              0,
              'An expired hint stays closed until the pointer leaves the row',
            );
          }
        }
        if (key === 'ra' || key === 'uno') {
          const switches = gameSection
            .locator('.game-setup-settings')
            .getByRole('switch');
          assert((await switches.count()) > 0, 'Rule switches stay visible');
          for (const control of await switches.all())
            assert(await control.isDisabled());
        }
        await panel.getByRole('button', { name: '视频', exact: true }).click();
        await panel
          .getByText('显示模式', { exact: true })
          .waitFor({ timeout: 3000 });
        assert.equal(
          await panel.getByRole('switch', { name: '射击悬浮窗' }).count(),
          0,
        );
        assert.equal(
          await panel.getByRole('switch', { name: '互动特效' }).count(),
          0,
        );
        if (role === 'host')
          await panel.getByLabel('适配方式', { exact: true }).waitFor();
        const video = panel.getByRole('region', {
          name: '视频设置',
          exact: true,
        });
        assert.deepEqual(
          await video.locator('.setting-help__label').allTextContents(),
          role === 'host'
            ? ['显示模式', '立体桌面', '当前显示器', '适配方式', '界面大小']
            : ['显示模式', '立体桌面'],
        );
        await assertSettingRowsAndHelp(page);
        await page.keyboard.press('Escape');
      });
    }
  await check('uno:host:ended:settings', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => window.renderGame('uno', 'host', 'ended'));
    const panel = await openSettings('uno');
    await panel.getByRole('button', { name: '游戏', exact: true }).click();
    assert(
      !/下一局设置|本局设置/.test(
        await panel
          .getByRole('region', { name: '游戏设置', exact: true })
          .innerText(),
      ),
    );
    await panel.getByRole('switch', { name: '补牌传递' }).click();
    await panel.getByRole('button', { name: '保存规则', exact: true }).click();
    const commands = await page.evaluate(() => window.settingsCommands);
    assert.deepEqual(
      commands.map(({ type }) => type),
      ['set-game-setup'],
    );
    await captureBrowserScreenshot(page, {
      path: join(output, 'settings-uno-host-ended.png'),
    });
    await panel.getByRole('button', { name: '关闭面板', exact: true }).click();
    await page.getByRole('button', { name: '设置', exact: true }).waitFor();
  });
  for (const [key, role, native] of [
    ['box', 'host', true],
    ['uno', 'player', false],
    ['ra', 'host', true],
  ])
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [1280, 900],
    ]) {
      await check(`${key}:${role}:${width}:settings-layout`, async () => {
        await page.setViewportSize({ width, height });
        await page.evaluate(
          ({ key, role, native }) => {
            window.configureNativeSettings(native);
            window.renderGame(key, role);
          },
          { key, role, native },
        );
        const screenshot = async (panel) => {
          await page
            .locator('.settings-panel--preferences')
            .evaluate((node) => {
              node.scrollTop = 0;
              for (const child of node.querySelectorAll('*'))
                if (child.scrollHeight > child.clientHeight)
                  child.scrollTop = 0;
            });
          const path = join(
            output,
            `settings-layout-${key}-${role}-${width}-${panel}.png`,
          );
          await captureBrowserScreenshot(page, { path, fullPage: true });
          report.screenshots.push({
            key,
            role,
            width,
            height,
            native,
            panel,
            path,
          });
        };
        try {
          const panel = await openSettings(key);
          assert(
            await panel
              .locator('.settings-tabs button')
              .evaluateAll((buttons) =>
                buttons.every(
                  (button) => button.scrollWidth <= button.clientWidth + 1,
                ),
              ),
          );
          await assertSettingRowsAndHelp(page);
          const frame = await panel.boundingBox();
          const assertSameFrame = async () => {
            const current = await panel.boundingBox();
            assert(frame && current);
            for (const key of ['x', 'y', 'width', 'height'])
              assert(
                Math.abs(current[key] - frame[key]) <= 1,
                `Settings frame ${key} stays fixed across tabs`,
              );
            assert.equal(
              await panel
                .getByRole('region', { name: /^(基本|游戏|视频)设置$/ })
                .count(),
              1,
              'Only the selected settings pane is exposed',
            );
          };
          for (const button of await panel
            .getByRole('region', { name: '基本设置', exact: true })
            .getByRole('switch')
            .all())
            assert(
              await button.evaluate(
                (node) =>
                  node.scrollWidth <= node.clientWidth &&
                  node.getBoundingClientRect().height <= 60,
              ),
              'Basic switch labels fit one line at the supported viewport',
            );
          await screenshot('basic');
          await panel
            .getByRole('button', { name: '游戏', exact: true })
            .click();
          await assertSameFrame();
          await screenshot('game');
          await panel
            .getByRole('button', { name: '视频', exact: true })
            .click();
          const mode = page.getByLabel('显示模式', { exact: true });
          await mode.waitFor({ state: 'visible' });
          await assertSameFrame();
          if (native) {
            const resolution = page.getByLabel('适配方式', { exact: true });
            const scale = page.getByLabel('界面大小', { exact: true });
            await resolution.waitFor({ state: 'visible' });
            assert.deepEqual(
              await mode
                .locator('option')
                .evaluateAll((options) =>
                  options.map((option) => option.value),
                ),
              ['fullscreen', 'borderless', 'windowed'],
            );
            await mode.selectOption('borderless');
            assert.equal(await mode.inputValue(), 'borderless');
            await mode.selectOption('fullscreen');
            assert.equal(await mode.inputValue(), 'fullscreen');
            await mode.selectOption('windowed');
            await resolution.selectOption('1920x1080');
            await scale.selectOption('125');
            assert.equal(await resolution.inputValue(), '1920x1080');
            assert.equal(await scale.inputValue(), '125');
            assert.deepEqual(
              await page.evaluate(() => window.nativeSettingsCalls),
              {
                display: [
                  { resolution: '1920x1080', interfaceScale: 100 },
                  { resolution: '1920x1080', interfaceScale: 125 },
                ],
                window: ['borderless', 'fullscreen', 'windowed'],
              },
            );
            await page
              .getByRole('button', { name: '恢复自动适配', exact: true })
              .click();
            assert.equal(await resolution.inputValue(), 'auto');
            assert.equal(await scale.inputValue(), '100');
            assert.deepEqual(
              await page.evaluate(() =>
                window.nativeSettingsCalls.display.at(-1),
              ),
              { resolution: 'auto', interfaceScale: 100 },
            );
          } else {
            assert.equal(
              await page
                .locator('#display-resolution, #display-interface-scale')
                .count(),
              0,
              'Browser player has no native display controls',
            );
            assert.equal(
              await mode.locator('option[value="borderless"]').count(),
              0,
              'Browser player has no native borderless mode',
            );
          }
          await assertSettingRowsAndHelp(page);
          await screenshot('video');
        } finally {
          await page.evaluate(() => window.configureNativeSettings(false));
        }
      });
    }
  for (const width of [320, 360, 390, 844, 1280])
    for (const key of ['box', ...games]) {
      await check(`${key}:${width}:save-layout`, async () => {
        await page.setViewportSize({
          width,
          height: width === 844 ? 390 : 844,
        });
        await page.evaluate((key) => window.renderGame(key, 'player'), key);
        await page.evaluate(() => window.setSaved(false));
        const capture = () =>
          page.evaluate(() => {
            // Compare layout after result animations, rather than sampling moving cards.
            for (const animation of document.getAnimations())
              animation.cancel();
            return [
              ...document.querySelectorAll(
                'button, header, h1, [data-latest-saved-action], .ma-latest, .uno-latest, .rk-latest, .av-saved-action',
              ),
            ]
              .filter((el) => el.getClientRects().length)
              .map((el) => {
                const r = el.getBoundingClientRect();
                return [
                  el.tagName,
                  (() => {
                    const copy = el.cloneNode(true);
                    copy
                      .querySelectorAll(
                        '.box-save-feedback,.toolbar-save-feedback',
                      )
                      .forEach((node) => node.remove());
                    return copy.textContent;
                  })(),
                  r.x,
                  r.y,
                  r.width,
                  r.height,
                ];
              });
          });
        const before = await capture();
        await page.evaluate(() => window.setSaved(true));
        assert.deepEqual(
          await capture(),
          before,
          'Saving acknowledgement must not move or resize other components',
        );
        const labels = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              '.toolbar-save-feedback[data-positioned]',
            ),
          ]
            .filter((el) => getComputedStyle(el).display !== 'none')
            .map((el) => ({
              class: el.className,
              position: getComputedStyle(el).position,
            })),
        );
        assert(
          labels.every((label) => label.position === 'fixed'),
          JSON.stringify(labels),
        );
        const overlaps = await page.evaluate(() => {
          const result = [];
          const labels = [
            ...document.querySelectorAll(
              '.toolbar-save-feedback[data-positioned]',
            ),
          ];
          for (const label of labels) {
            if (
              !label.textContent ||
              !label.getClientRects().length ||
              getComputedStyle(label).visibility === 'hidden'
            )
              continue;
            const range = document.createRange();
            range.selectNodeContents(label);
            const box = range.getBoundingClientRect();
            const container = label.closest('main') ?? label.parentElement;
            const walker = document.createTreeWalker(
              container,
              NodeFilter.SHOW_TEXT,
            );
            while (walker.nextNode()) {
              const node = walker.currentNode;
              if (!node.textContent.trim() || label.contains(node)) continue;
              const element = node.parentElement;
              if (
                !element?.getClientRects().length ||
                getComputedStyle(element).visibility === 'hidden'
              )
                continue;
              const text = document.createRange();
              text.selectNodeContents(node);
              for (const rect of text.getClientRects())
                if (
                  Math.min(box.right, rect.right) -
                    Math.max(box.left, rect.left) >
                    1 &&
                  Math.min(box.bottom, rect.bottom) -
                    Math.max(box.top, rect.top) >
                    1
                )
                  result.push({
                    label: label.className,
                    text: node.textContent.trim(),
                  });
            }
          }
          return result;
        });
        assert.deepEqual(
          overlaps,
          [],
          'Saved label must not cover existing text',
        );
        if (width === 320 || width === 1280)
          await captureBrowserScreenshot(page, {
            path: join(output, `${key}-${width}.png`),
            fullPage: true,
          });
      });
    }
  await check('sound:same-origin-window-and-frame', async () => {
    await page.evaluate(() => window.setSound(true));
    const peer = await context.newPage();
    await peer.goto(server.url);
    await peer.waitForFunction(() => typeof window.setSound === 'function');
    await page.evaluate(() => window.setSound(false));
    await peer.waitForFunction(
      () =>
        document
          .querySelector('[data-sound-probe]')
          ?.getAttribute('data-sound-probe') === 'off',
    );
    await page.evaluate((url) => {
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.dataset.soundSyncProbe = 'true';
      document.body.append(frame);
    }, server.url);
    const frame = page.frames().find((frame) => frame !== page.mainFrame());
    await frame.waitForFunction(() => typeof window.setSound === 'function');
    await frame.evaluate(() => window.setSound(true));
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-sound-probe]')
          ?.getAttribute('data-sound-probe') === 'on',
    );
    await peer.waitForFunction(
      () =>
        document
          .querySelector('[data-sound-probe]')
          ?.getAttribute('data-sound-probe') === 'on',
    );
    await peer.close();
    await page
      .locator('iframe[data-sound-sync-probe]')
      .evaluate((element) => element.remove());
  });
  await check(
    'mobile:fullscreen-success-rejection-and-unavailable',
    async () => {
      const mobile = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        userAgent:
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      });
      try {
        const phone = await mobile.newPage();
        await phone.goto(server.url);
        await phone.waitForFunction(
          () => typeof window.renderGame === 'function',
        );
        await phone.evaluate(() => window.renderGame('manila', 'player'));
        await phone.getByRole('button', { name: '菜单', exact: true }).click();
        await phone.getByRole('button', { name: '设置', exact: true }).click();
        await phone.getByRole('button', { name: '视频', exact: true }).click();
        await assertSettingRowsAndHelp(phone, { touch: true });
        const mode = phone.getByLabel('显示模式', { exact: true });
        await mode.selectOption('fullscreen');
        await phone.waitForFunction(() => Boolean(document.fullscreenElement));
        await mode.selectOption('windowed');
        await phone.waitForFunction(() => !document.fullscreenElement);
        await phone.evaluate(() => {
          document.documentElement.requestFullscreen = () =>
            Promise.reject(new Error('Fixture browser permission rejection'));
        });
        await mode.selectOption('fullscreen');
        await phone
          .getByText('显示模式切换失败，请重试', { exact: false })
          .waitFor();
        assert.equal(await mode.inputValue(), 'windowed');
        await phone.keyboard.press('Escape');
        await phone.evaluate(() => {
          Object.defineProperty(document, 'fullscreenEnabled', {
            configurable: true,
            value: false,
          });
        });
        await phone.getByRole('button', { name: '设置', exact: true }).click();
        await phone.getByRole('button', { name: '视频', exact: true }).click();
        assert(
          await phone.getByLabel('显示模式', { exact: true }).isDisabled(),
        );
        assert.equal(
          await phone
            .getByLabel('显示模式', { exact: true })
            .locator('option[value="fullscreen"]')
            .count(),
          1,
        );
      } finally {
        await mobile.close();
      }
    },
  );
  for (const key of ['pokemon-encounters']) {
    for (const reduced of [false, true])
      await check(
        `effects:${key}:${reduced ? 'reduced' : 'normal'}:saved-discard`,
        async () => {
          await page.setViewportSize({ width: 1920, height: 1080 });
          await page.emulateMedia({
            reducedMotion: reduced ? 'reduce' : 'no-preference',
          });
          await page.evaluate((key) => {
            window.setSound(false);
            window.renderDiscard(key);
          }, key);
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          const marker = '.discarded-landing';
          const trail = '.discarded-trail';
          assert.equal(
            await page.locator(marker).count(),
            0,
            'Mount does not replay historical discard',
          );
          await page.evaluate(() => window.commitDiscard());
          const painted = page.locator(reduced ? marker : trail);
          await painted.waitFor({ state: 'visible', timeout: 3000 });
          if (!reduced)
            await painted.evaluate((element) => {
              for (const animation of element.getAnimations()) {
                const timing = animation.effect.getTiming();
                if (typeof timing.duration === 'number') {
                  animation.pause();
                  animation.currentTime =
                    Number(timing.delay) + timing.duration * 0.4;
                }
              }
            });
          const style = await painted.evaluate((element) => {
            const css = getComputedStyle(element);
            return {
              stroke: css.stroke,
              opacity: Number(css.opacity),
              length:
                element.tagName.toLowerCase() === 'path'
                  ? element.getTotalLength()
                  : null,
              animation: css.animationName,
              pointer: getComputedStyle(element.closest('svg')).pointerEvents,
            };
          });
          assert.equal(style.stroke, 'rgb(22, 140, 148)');
          assert.equal(style.pointer, 'none');
          assert(style.opacity > 0.1, 'Discard feedback is painted visibly');
          if (!reduced)
            assert(style.length > 12, 'Discard path has real visible geometry');
          if (reduced) {
            assert.equal(style.animation, 'none');
            assert.equal(await page.locator(trail).isVisible(), false);
          }
          await captureBrowserScreenshot(page, {
            path: join(
              output,
              `${key}-${reduced ? 'reduced' : 'normal'}-discard.png`,
            ),
            fullPage: true,
          });
          await page.evaluate(() => window.restoreDiscard());
          assert.equal(
            await page.locator(marker).count(),
            0,
            'Restore does not replay saved landing',
          );
        },
      );
  }
  await check('icons:svg-readable-at-card-sizes', async () => {
    await page.setViewportSize({ width: 480, height: 480 });
    await page.evaluate(() => window.renderIcons());
    await page.evaluate(() =>
      Promise.all([...document.images].map((image) => image.decode())),
    );
    const icons = await page
      .locator('.ability-mark-icon')
      .evaluateAll((images) =>
        images.map((image) => ({
          loaded: image.naturalWidth === 24 && image.naturalHeight === 24,
          width: image.getBoundingClientRect().width,
          height: image.getBoundingClientRect().height,
        })),
      );
    assert(
      icons.length === 9 &&
        icons.every(
          (icon) => icon.loaded && icon.width >= 18 && icon.height >= 18,
        ),
    );
    await captureBrowserScreenshot(page, {
      path: join(output, 'ability-icons.png'),
      fullPage: true,
    });
  });
  assert.deepEqual(report.errors, [], 'Source fixture runtime errors');
  assert.deepEqual(report.failures, [], 'Targeted UI checks');
  for (const [path, hash] of Object.entries(report.inputs))
    assert.equal(
      createHash('sha256')
        .update(await readFile(path))
        .digest('hex'),
      hash,
      'Verified input changed during this run: ' + path,
    );
  report.result = 'passed';
} catch (error) {
  report.result = 'failed';
  report.error = error.stack;
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server?.close();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2));
  await writeFile(
    join(output, 'verifier-source.mjs'),
    await readFile(new URL(import.meta.url)),
  );
  console.log(
    JSON.stringify({
      result: report.result,
      passed: report.checks.length,
      failures: report.failures,
      errors: report.errors,
      report: join(output, 'report.json'),
      error: report.error,
    }),
  );
}
