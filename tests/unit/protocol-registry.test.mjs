import assert from 'node:assert/strict';
import test from 'node:test';
import * as api from '../../src/browser/shared/protocols/registry.ts';

const options = {baseURL:'/app/',shellOrigin:'https://shell.test',profileGeneration:1};
const manifest = (id='one', path='/', target={kind:'network',url:'https://web.test/',policyId:'public'}) => ({
 schemaVersion:1,id,owner:'custom',scheme:'demo',authority:'site',path,title:id,iconId:'globe',
 target,requiredCapabilities:[],availability:'available',offline:'none',overrideSlots:[]
});
const setup = () => {
 const registry=api.createProtocolRegistry(options);
 const owner=registry.bindOwner({id:'custom',kind:'custom',schemes:['demo'],networkPolicies:['public'],capabilities:[]});
 return {registry,owner};
};

test('registry factory exists',()=>assert.equal(typeof api.createProtocolRegistry,'function'));
test('unsupported input preserves the existing navigation denial and readable message',()=>{
 const {registry}=setup();
 assert.deepEqual(registry.resolveURL('unknown:thing'),{status:'denied',code:'UNSUPPORTED_SCHEME',message:'Unsupported URL scheme'});
});
test('profile registry close fences resolution, old owners and subscriptions',()=>{
 const {registry,owner}=setup();owner.register(manifest(),0);const result=registry.resolve('demo://site/');
 registry.close();registry.close();
 assert.equal(registry.isCurrent(result),false);assert.equal(registry.resolveURL('ddx://settings/').code,'OWNER_REVOKED');
 assert.equal(owner.register(manifest('late'),registry.snapshot().revision).code,'OWNER_REVOKED');
 assert.throws(()=>registry.subscribe(()=>{}),{code:'OWNER_REVOKED'});
});
test('bound owner validates schema, spoofing, grants and atomic revisions',()=>{
 const {registry,owner}=setup();
 assert.equal(owner.register({...manifest(),schemaVersion:2},0).code,'INVALID_MANIFEST');
 assert.equal(owner.register({...manifest(),owner:'browser'},0).code,'INVALID_MANIFEST');
 assert.equal(owner.register({...manifest(),scheme:'ddx'},0).code,'RESERVED_ROUTE');
 assert.equal(owner.register(manifest('bad','/',{kind:'internal',rendererId:'settings',bridgeCapabilities:['reset']}),0).code,'INVALID_MANIFEST');
 assert.equal(owner.register(manifest(),0).status,'committed');
 assert.equal(owner.register(manifest('two','/two'),0).code,'STALE_REVISION');
 assert.equal(registry.snapshot().revision,1);
 assert.equal(owner.register(manifest('two'),1).code,'COLLISION');
 assert.equal(registry.snapshot().revision,1);
 assert.equal(owner.replace(manifest('one','/new'),1).status,'committed');
 assert.equal(registry.resolve('demo://site/').status,'denied');
 assert.equal(registry.resolve('demo://site/new').target.kind,'network');
 assert.equal(owner.unregister('one',2).status,'committed');
});
test('exact and longest terminal wildcard wins; malformed routes fail closed',()=>{
 const {registry,owner}=setup();
 for(const [id,path] of [['root','/*'],['prefix','/a/*'],['exact','/a/b']])
  assert.equal(owner.register(manifest(id,path),registry.snapshot().revision).status,'committed');
 assert.equal(registry.resolve('DEMO://SITE/a/b?q=1#x').routeId,'exact');
 assert.equal(registry.resolve('demo://site/a/c').routeId,'prefix');
 assert.equal(registry.resolve('demo://site/abc').routeId,'root');
 for(const url of ['demo://user@site/a','demo://site/a/../b','demo://site/%2f','demo://site/%ZZ','demo://site/%2e%2e/b','demo://site/\\bad'])
  assert.equal(registry.resolve(url).status,'denied',url);
 assert.equal(owner.register(manifest('bad','/a*b'),3).code,'INVALID_MANIFEST');
});
test('built-ins and exact aliases share authoritative metadata without alias elevation',()=>{
 const {registry}=setup();
 assert.equal(registry.resolve('ddx://settings/appearance').target.rendererId,'settings');
 assert.equal(registry.resolveURL('/app/pages/settings.html').target.page,'settings');
 assert.equal(registry.resolveURL('chrome://newtab').target.url,'ddx://newtab/');
 assert.equal(registry.resolveURL('ddx://missing/').status,'denied');
 for(const url of ['ddx://settings/%61ppearance','ddx://settings/a/../appearance','ddx://settings:80/','ddx://@settings/'])
  assert.equal(registry.resolveURL(url).status,'denied',url);
 assert.equal(registry.resolveURL('/app/pages/../pages/settings.html').target.kind,'external');
 assert.equal(registry.snapshot().routes.filter(r=>r.owner==='browser').length,16);
});
test('revocation fences handles, old resolutions, subscriptions and selections',()=>{
 const {registry,owner}=setup();const events=[];
 registry.subscribe(e=>{events.push(e);assert.equal(registry.snapshot().revision,e.revision);});
 owner.register(manifest(),0);const result=registry.resolve('demo://site/');
 assert.equal(registry.isCurrent(result),true);
 assert.equal(owner.revoke(1).status,'committed');
 assert.equal(registry.isCurrent(result),false);
 assert.equal(owner.register(manifest(),2).code,'OWNER_REVOKED');
 assert.equal(registry.resolve('demo://site/').status,'denied');
 assert.deepEqual(events.map(e=>[e.baseRevision,e.revision]),[[0,1],[1,2]]);
 assert.throws(()=>registry.bindOwner({id:'custom',kind:'custom',schemes:['demo'],networkPolicies:[],capabilities:[]}));
});
test('slots retain defaults, user precedence, explicit unavailable and revocation fallback',()=>{
 const {registry,owner}=setup();
 assert.equal(registry.resolveSlot('home').target.rendererId,'directory');
 assert.equal(registry.resolveSlot('newtab').target.rendererId,'newtab');
 assert.equal(owner.register({...manifest(),overrideSlots:['home','newtab']},0).status,'committed');
 assert.equal(registry.selectSlot('newtab',{owner:'custom',routeId:'one'},1).status,'committed');
 const selected=registry.resolveSlot('newtab');
 assert.equal(selected.status,'unavailable');assert.equal(selected.target.kind,'network');
 assert.deepEqual(selected.bridgeCapabilities,[]);
 assert.equal(registry.resolveURL('ddx://newtab/').status,'unavailable');
 assert.equal(registry.resolveURL('ddx://settings/').target.page,'settings');
 owner.revoke(2);assert.equal(registry.resolveSlot('newtab').target.rendererId,'newtab');
});
test('extension candidates require approval, conflicts never use install order',()=>{
 const {registry}=setup();
 const add=id=>{const o=registry.bindOwner({id,kind:'extension',extensionId:id,schemes:['extdemo'],networkPolicies:[],capabilities:[]});
  o.register({...manifest(id),owner:id,scheme:'extdemo',authority:id,target:{kind:'extension',extensionId:id,resource:'/index.html'},overrideSlots:['newtab']},registry.snapshot().revision);return o;};
 const first=add('ext1');add('ext2');
 registry.approveExtensionSlot('newtab',{owner:'ext1',routeId:'ext1'},2);
 assert.equal(registry.resolveSlot('newtab').status,'unavailable');
 registry.approveExtensionSlot('newtab',{owner:'ext2',routeId:'ext2'},3);
 assert.equal(registry.resolveSlot('newtab').conflict,true);
 assert.equal(registry.resolve('ddx://newtab/').conflict,true);
 assert.equal(registry.resolveSlot('newtab').target.rendererId,'newtab');
 registry.selectSlot('newtab',{owner:'ext2',routeId:'ext2'},4);
 assert.equal(registry.resolveSlot('newtab').target.extensionId,'ext2');
 first.revoke(5);
});
test('snapshots are immutable serializable and receivers resync on restart/gaps/profile mismatch',()=>{
 const {registry,owner}=setup();const deltas=[];registry.subscribe(d=>deltas.push(d));
 const receiver=api.createProtocolSnapshotReceiver({sender:'controller',profileGeneration:1});
 assert.equal(receiver.snapshot(),null);
 assert.equal(receiver.acceptSnapshot('forged',registry.snapshot()).code,'INVALID_SENDER');
 assert.equal(receiver.acceptSnapshot('controller',JSON.parse(JSON.stringify(registry.snapshot()))).status,'synchronized');
 owner.register(manifest(),0);
 assert.equal(receiver.acceptDelta('controller',deltas[0]).status,'synchronized');
 assert.equal(receiver.snapshot().revision,1);
 assert.equal(receiver.acceptDelta('controller',deltas[0]).code,'RESYNC_REQUIRED');
 assert.equal(receiver.snapshot(),null);
 assert.equal(receiver.acceptSnapshot('controller',{...registry.snapshot(),profileGeneration:2}).code,'RESYNC_REQUIRED');
 assert.equal(receiver.acceptSnapshot('controller',{...registry.snapshot(),routes:[{bad:true}]}).code,'INVALID_SNAPSHOT');
 assert.equal(receiver.acceptSnapshot('controller',registry.snapshot()).status,'synchronized');
 receiver.restart();assert.equal(receiver.snapshot(),null);
});

test('profile bindings, fresh instance epochs and browser policy fence selections',()=>{
 const a=api.createProtocolRegistry({...options,profileId:'a',blockedSlots:['newtab']});
 const b=api.createProtocolRegistry({...options,profileId:'b'});
 assert.notEqual(a.snapshot().ownerEpoch,b.snapshot().ownerEpoch);
 const receiver=api.createProtocolSnapshotReceiver({sender:'controller',profileId:'a',profileGeneration:1});
 assert.equal(receiver.acceptSnapshot('controller',b.snapshot()).code,'RESYNC_REQUIRED');
 const owner=a.bindOwner({id:'custom',kind:'custom',schemes:['demo'],networkPolicies:['public'],capabilities:[]});
 owner.register({...manifest(),overrideSlots:['newtab']},0);
 a.selectSlot('newtab',{owner:'custom',routeId:'one'},1);
 assert.equal(a.resolveSlot('newtab').target.rendererId,'newtab');
 assert.equal(b.isCurrent(a.resolveSlot('newtab')),false);
});

test('actions and extension resources validate provider grants; no live registry authority in clones',()=>{
 const {registry,owner}=setup();
 const action={kind:'action',url:'mailto:a@web.test',handlerCapability:'send-mail',userGesture:true,confirmation:'required'};
 assert.equal(owner.register(manifest('action','/',action),0).code,'INVALID_MANIFEST');
 const actionOwner=registry.bindOwner({id:'actions',kind:'custom',schemes:['actions'],networkPolicies:[],capabilities:['send-mail']});
 assert.equal(actionOwner.register({...manifest('action','/',action),owner:'actions',scheme:'actions'},0).status,'committed');
 const result=registry.resolve('actions://site/');
 assert.equal(result.status,'unavailable');assert.equal(result.target.kind,'action');
 assert.equal(registry.isCurrent(structuredClone(result)),false);
 const ext=registry.bindOwner({id:'ext',kind:'extension',extensionId:'installed',schemes:['ext'],networkPolicies:[],capabilities:[]});
 for(const target of [{kind:'extension',extensionId:'other',resource:'/index.html'},{kind:'extension',extensionId:'installed',resource:'/../secret'}])
  assert.equal(ext.register({...manifest('ext','/',target),owner:'ext',scheme:'ext'},1).code,'INVALID_MANIFEST');
 assert.equal(registry.resolve('https://web.test/%ZZ').status,'denied');
});

test('unrelated owners cannot replace routes and observers cannot interleave atomic mutations',()=>{
 const {registry,owner}=setup();
 const other=registry.bindOwner({id:'other',kind:'custom',schemes:['demo'],networkPolicies:['public'],capabilities:[]});
 owner.register(manifest(),0);
 assert.equal(other.register({...manifest('other'),owner:'other'},1).code,'COLLISION');
 assert.equal(other.replace({...manifest(),owner:'other'},1).code,'COLLISION');
 const nested=[];const stop=registry.subscribe(()=>{
  nested.push(owner.unregister('one',registry.snapshot().revision).code);
  throw new Error('observer failure');
 });
 assert.equal(owner.replace(manifest('one','/changed'),1).status,'committed');
 assert.deepEqual(nested,['STALE_REVISION']);
 stop();assert.equal(owner.unregister('one',2).status,'committed');
 assert.equal(registry.snapshot().revision,3);
});

test('canonical manifest aliases have one target, cannot form cycles or widen reserved aliases',()=>{
 const {registry,owner}=setup();
 const alias={scheme:'demo',authority:'alias',path:'/go'};
 assert.equal(owner.register({...manifest(),aliases:[alias]},0).status,'committed');
 const result=registry.resolve('demo://alias/go?q=1#x');
 assert.equal(result.routeId,'one');assert.equal(result.logicalURL,'demo://site/?q=1#x');
 assert.equal(owner.register(manifest('two','/two'),1).status,'committed');
 assert.equal(owner.replace({...manifest('two','/two'),aliases:[alias]},2).code,'COLLISION');
 assert.equal(owner.replace({...manifest('two','/two'),aliases:[{scheme:'ddx',authority:'settings',path:'/'}]},2).code,'RESERVED_ROUTE');
 assert.equal(owner.replace({...manifest('two','/two'),aliases:[{scheme:'demo',authority:'site',path:'/two'}]},2).code,'COLLISION');
 assert.equal(owner.replace({...manifest('two','/*'),aliases:[alias]},2).code,'INVALID_MANIFEST');
 assert.equal(registry.resolveURL('chrome://home/').status,'denied');
 assert.equal(registry.resolveURL('ddx://home/').target.page,'directory');
});

test('manifest validation rejects executable or ambiguous serialized fields',()=>{
 const {registry,owner}=setup();
 for(const value of [
  {...manifest(),loader:()=>{}}, {...manifest(),target:{...manifest().target,proxy:false}},
  {...manifest(),path:'/a/%C2%80'}, {...manifest(),path:'/a/%252e%252e'},
  {...manifest(),aliases:[{scheme:'demo',authority:'alias',path:'/*'}]},
  {...manifest(),requiredCapabilities:['unknown']}, {...manifest(),title:'x\u0080'},
 ]) assert.equal(owner.register(value,0).code,'INVALID_MANIFEST');
 assert.equal(registry.snapshot().revision,0);
});

test('logical request identity stays separate from canonical alias and selected target',()=>{
 const {registry,owner}=setup();
 assert.equal(registry.resolve('/app/pages/settings.html?x=1#y').requestedURL,'/app/pages/settings.html?x=1#y');
 owner.register({...manifest(),overrideSlots:['newtab']},0);
 registry.selectSlot('newtab',{owner:'custom',routeId:'one'},1);
 const result=registry.resolve('chrome://newtab/?x=1#y');
 assert.equal(result.requestedURL,'chrome://newtab/?x=1#y');
 assert.equal(result.logicalURL,'ddx://newtab/?x=1#y');
 assert.equal(result.target.url,'https://web.test/');
 assert.equal(registry.capabilities.offlineReady,false);
 assert.equal(registry.capabilities.extensionResources,false);
});

test('restart requires full resync and validates browser declarations, subscriptions can be removed',()=>{
 const {registry,owner}=setup();const deltas=[];
 const off=registry.subscribe(delta=>deltas.push(delta));
 const receiver=api.createProtocolSnapshotReceiver({sender:'controller',profileGeneration:1});
 receiver.acceptSnapshot('controller',registry.snapshot());
 const restarted=api.createProtocolRegistry(options);
 assert.equal(receiver.acceptSnapshot('controller',restarted.snapshot()).code,'RESYNC_REQUIRED');
 assert.equal(receiver.acceptSnapshot('controller',restarted.snapshot()).status,'synchronized');
 const forged=structuredClone(restarted.snapshot());forged.routes[0].target.bridgeCapabilities=['reset'];
 assert.equal(receiver.acceptSnapshot('controller',forged).code,'INVALID_SNAPSHOT');
 off();owner.register(manifest(),0);assert.equal(deltas.length,0);
 assert.equal(Object.isFrozen(registry.snapshot().routes[0].target),true);
 assert.equal(Object.isFrozen(registry.resolve('demo://site/').target),true);
});

test('replacement removes ineligible slot selections and emits valid receiver snapshots',()=>{
 const {registry,owner}=setup();
 owner.register({...manifest(),overrideSlots:['newtab']},0);
 registry.selectSlot('newtab',{owner:'custom',routeId:'one'},1);
 owner.replace(manifest(),2);
 assert.deepEqual(registry.snapshot().selections,{});
 const receiver=api.createProtocolSnapshotReceiver({sender:'controller',profileGeneration:1});
 assert.equal(receiver.acceptSnapshot('controller',registry.snapshot()).status,'synchronized');
 assert.equal(registry.resolveSlot('newtab').target.rendererId,'newtab');
});

test('unserializable input and snapshot extras return typed validation failures',()=>{
 const {registry,owner}=setup();
 const value=manifest();value.requiredCapabilities.extra=()=>{};
 assert.equal(owner.register(value,0).code,'INVALID_MANIFEST');
 assert.equal(registry.selectSlot('newtab',{owner:'browser',routeId:'newtab',callback:()=>{}},0).code,'INVALID_MANIFEST');
 const receiver=api.createProtocolSnapshotReceiver({sender:'controller',profileGeneration:1});
 assert.equal(receiver.acceptSnapshot('controller',{...registry.snapshot(),callback:()=>{}}).code,'INVALID_SNAPSHOT');
 assert.equal(receiver.acceptSnapshot('controller',{...registry.snapshot(),baseRevision:()=>{}}).code,'INVALID_SNAPSHOT');
 assert.equal(receiver.acceptSnapshot('controller',{...registry.snapshot(),selections:{newtab:null}}).code,'INVALID_SNAPSHOT');
 const forged=structuredClone(registry.snapshot());forged.extensionApprovals.extra=()=>{};
 assert.equal(receiver.acceptSnapshot('controller',forged).code,'INVALID_SNAPSHOT');
 const aliases=[];aliases.length=1;
 assert.equal(owner.register({...manifest(),aliases},0).code,'INVALID_MANIFEST');
 assert.equal(registry.snapshot().revision,0);
});

test('accidentally asynchronous observer failures never escape a committed mutation',async()=>{
 const {registry,owner}=setup();
 registry.subscribe(async()=>{throw new Error('observer');});
 assert.equal(owner.register(manifest(),0).status,'committed');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(registry.snapshot().revision,1);
});
