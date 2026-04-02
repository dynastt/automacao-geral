(function(){
'use strict';
if(document.getElementById('__suite__')) return;

// ═══════════════════════════════════════════════════════════════
//  SUITE UNIFICADA — Auto Ativos · Magalu
//  Módulos: Confirma ABA · Auto Descarte · Solicitar Ativos · Auto Expedição
//  created by joao.gmarques
// ═══════════════════════════════════════════════════════════════

const __suiteRoot=document.createElement('div');
__suiteRoot.id='__suite__';
__suiteRoot.style.cssText='display:none!important;position:fixed;top:-9999px;';
if(document.body)document.body.appendChild(__suiteRoot);
else document.addEventListener('DOMContentLoaded',()=>document.body.appendChild(__suiteRoot));

// ═══ SHARED CONFIG ════════════════════════════════════════════
const CFG = {
  API: 'https://gestao-ativos-api.magazineluiza.com.br',
  ORIGIN: '0038',
  SHEETS_URL: 'https://script.google.com/macros/s/AKfycbxXFdFfAV-Irv3iH3MIQx4XOxYWQTfA_nK6EAY7LbfaBPAyH0BvH9HI2-w_2LFMIwBYXg/exec',
  SHEETS_URL_DESCARTE: 'https://script.google.com/macros/s/AKfycbwvLpN4Fm2ht0JwiA3ZoScfA50zDORyuL_mPZXf9AeTJbnVIWZ69cn72SSdPGc28Arx/exec',
  POLL_INTERVAL: 20000,
  CDS_PADRAO: [50,94,300,350,550,590,991,1100,1800,2500,2900,5200],
  ADMIN_BRANCH: 38,
  SIMULAR_CD: false,
};

// ═══ SHARED TOKEN STATE ═══════════════════════════════════════
let _tok=null,_tokTs=0,_tokExp=null,_tokenRenovando=false,_tokenSessaoExpirou=false,_tokenUltimoErro=0;
let _userName=null,_userBranch=null,_userLogin=null,_userFullName=null;

// ═══ SHARED TOKEN FUNCTIONS ═══════════════════════════════════
function extractUserFromToken(token){try{const p=(token||'').replace('Bearer ','').split('.');if(p.length!==3)return null;const pl=JSON.parse(atob(p[1]));if(pl.exp)_tokExp=pl.exp*1000;_userBranch=pl.branch||null;_userLogin=(pl.login||pl.preferred_username||'').toUpperCase();_userFullName=pl.name||'';return pl.name||pl.nome||pl.given_name||pl.preferred_username||pl.sub||pl.email||null;}catch{return null;}}
const NOMES_ACENTOS={'joao':'João','jose':'José','maria':'Maria','antonio':'Antônio','marcos':'Marcos','ana':'Ana','paulo':'Paulo','sebastiao':'Sebastião','fabricio':'Fabrício','vinicius':'Vinícius','vitor':'Vítor','vitoria':'Vitória','patricia':'Patrícia','leticia':'Letícia','lucio':'Lúcio','ines':'Inês','helia':'Hélia','beatriz':'Beatriz','regis':'Régis','sergio':'Sérgio','monica':'Mônica','andreia':'Andréia','everton':'Éverton','emerson':'Émerson','edson':'Édson','gabriel':'Gabriel','henrique':'Henrique','guilherme':'Guilherme','caio':'Caio','julio':'Júlio','celia':'Célia','valeria':'Valéria','debora':'Débora','barbara':'Bárbara','claudia':'Cláudia','flavio':'Flávio','marcio':'Márcio','luciana':'Luciana','cesar':'César','eugenio':'Eugênio','rodrigo':'Rodrigo','cristiano':'Cristiano'};
function accentuateName(r){if(!r)return r;return NOMES_ACENTOS[r.toLowerCase()]||r.charAt(0).toUpperCase()+r.slice(1);}
function getFriendlyName(raw){if(!raw)return null;if(raw.includes('@'))raw=raw.split('@')[0];return accentuateName(raw.split(/[\s._-]/)[0]);}

// ═══ SHARED FETCH/XHR INTERCEPTOR ════════════════════════════
(function(){
  const origFetch=window.fetch;
  window.fetch=function(input,init){
    init=init||{};const h=init.headers||{};
    const auth=h.Authorization||h.authorization||'';
    if(auth){
      const full=auth.startsWith('Bearer ')?auth:'Bearer '+auth;
      if(full!==_tok){
        _tok=full;_tokTs=Date.now();window.__MGT__=_tok;window.__MGTS__=_tokTs;
        _tokenSessaoExpirou=false;_tokenUltimoErro=0;
        const u=extractUserFromToken(full);
        if(u){_userName=getFriendlyName(u);updateWelcome();}
        uiTokenAll();
      }
    }
    return origFetch.apply(this,arguments);
  };
  const origSet=XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader=function(k,v){
    if(k.toLowerCase()==='authorization'&&v){
      const full=v.startsWith('Bearer ')?v:'Bearer '+v;
      if(full!==_tok){
        _tok=full;_tokTs=Date.now();window.__MGT__=_tok;window.__MGTS__=_tokTs;
        _tokenSessaoExpirou=false;_tokenUltimoErro=0;
        const u=extractUserFromToken(full);
        if(u){_userName=getFriendlyName(u);updateWelcome();}
        uiTokenAll();
      }
    }
    return origSet.apply(this,arguments);
  };
})();

// ═══ SHARED SYNC + TOKEN LISTENER ════════════════════════════
function syncTok(){
  const t=window.__MGT__;
  if(t&&t!==_tok){
    _tok=t;_tokTs=window.__MGTS__||Date.now();
    if(_tokenSessaoExpirou){_tokenSessaoExpirou=false;_tokenUltimoErro=0;}
    const u=extractUserFromToken(t);
    if(u){_userName=getFriendlyName(u);updateWelcome();}
    uiTokenAll();
  }
}
window.addEventListener('__mgt__',e=>{
  _tok=e.detail;_tokTs=Date.now();_tokenSessaoExpirou=false;_tokenUltimoErro=0;
  const u=extractUserFromToken(e.detail);
  if(u){_userName=getFriendlyName(u);updateWelcome();}
  uiTokenAll();
});
setInterval(syncTok,800);

function getTok(){return _tok;}
function tokSecs(){
  try{const p=(_tok||'').replace('Bearer ','').split('.');if(p.length!==3)return null;
  const pl=JSON.parse(atob(p[1]));return pl.exp?Math.round((pl.exp*1000-Date.now())/1000):null;}
  catch{return null;}
}
function tokMins(){
  try{const p=(_tok||'').replace('Bearer ','').split('.');if(p.length!==3)return null;
  const pl=JSON.parse(atob(p[1]));return pl.exp?Math.round((pl.exp*1000-Date.now())/60000):null;}
  catch{return null;}
}

// ═══ SHARED updateWelcome — updates ALL modules ═══════════════
function updateWelcome(){
  // ── Launcher
  const swN=document.getElementById('sw-name');if(swN&&_userName)swN.textContent=_userName;
  const swN2=document.getElementById('sw-name2');if(swN2&&_userName)swN2.textContent=_userName;
  // ── Descarte inline
  const dscN=document.getElementById('dsc-welcome-name');
  if(dscN&&_userName){dscN.textContent=_userName;const av=document.getElementById('dsc-welcome-av');if(av)av.textContent=_userName[0].toUpperCase();}
  // ── Solicitação inline
  const solN=document.getElementById('sol-welcome-name');
  if(solN&&_userName){solN.textContent=_userName;const av=document.getElementById('sol-welcome-av');if(av)av.textContent=_userName[0].toUpperCase();}
  // ── Controle de acesso SOL
  checkSolAccess();
  // ── Expedição inline
  const expN=document.getElementById('exp-welcome-name');
  if(expN&&_userName){expN.textContent=_userName;const av=document.getElementById('exp-welcome-av');if(av)av.textContent=_userName[0].toUpperCase();}
  // ── Confirma ABA inline
  const cabaN=document.getElementById('caba-welcome-name');
  if(cabaN&&_userName){cabaN.textContent=_userName;const av=document.getElementById('caba-welcome-av');if(av)av.textContent=_userName[0].toUpperCase();}
}

// ═══ SUITE LAUNCHER — estado e funções de navegação ══════════
let _activeModule=null;

const _SUITE_MODS={
  exp:{id:'__aa__',   name:'Auto Expedição'},
  dsc:{id:'__dsc__',  name:'Auto Descarte'},
  sol:{id:'__sol__',  name:'Solicitar Ativos'},
  caba:{id:'__caba__',name:'Confirma ABA'},
};

function showModule(mod){
  _activeModule=mod;
  Object.entries(_SUITE_MODS).forEach(([k,v])=>{
    const el=document.getElementById(v.id);
    if(el)el.classList.toggle('off',k!==mod);
  });
  const lnc=document.getElementById('__suite-welcome__');
  if(lnc){lnc.classList.add('sw-out');setTimeout(()=>{lnc.style.display='none';lnc.classList.remove('sw-out');},300);}
  document.querySelectorAll('.sw-nav-label[data-mod]').forEach(l=>l.classList.toggle('active',l.dataset.mod===mod));
}

function showLauncher(){
  _activeModule=null;
  Object.values(_SUITE_MODS).forEach(v=>{const el=document.getElementById(v.id);if(el)el.classList.add('off');});
  const lnc=document.getElementById('__suite-welcome__');
  if(lnc){lnc.style.display='flex';lnc.style.animation='sw-fade-in .3s ease forwards';}
  document.querySelectorAll('.sw-nav-label[data-mod]').forEach(l=>l.classList.remove('active'));
}

// ═══ SHARED PANEL NAV ════════════════════════════════════════
const _SVG_NAV_EXP='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 20" width="14" height="14"><path fill="inherit" d="M18.9999 6.01002L12.4499 0.770018C11.1699 -0.249982 9.16988 -0.259982 7.89988 0.760018L1.34988 6.01002C0.409885 6.76002 -0.160115 8.26002 0.0398848 9.44002L1.29988 16.98C1.58988 18.67 3.15988 20 4.86988 20H15.4699C17.1599 20 18.7599 18.64 19.0499 16.97L20.3099 9.43002C20.4899 8.26002 19.9199 6.76002 18.9999 6.01002ZM10.9199 16C10.9199 16.41 10.5799 16.75 10.1699 16.75C9.75988 16.75 9.41988 16.41 9.41988 16V13C9.41988 12.59 9.75988 12.25 10.1699 12.25C10.5799 12.25 10.9199 12.59 10.9199 13V16Z"/></svg>';
const _SVG_NAV_SOL='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 20" width="14" height="14"><path fill="inherit" d="M16.8035 6.96427C16.1335 6.22427 15.1235 5.79427 13.7235 5.64427V4.88427C13.7235 3.51427 13.1435 2.19427 12.1235 1.27427C11.6202 0.812823 11.025 0.462927 10.3771 0.247511C9.72909 0.032095 9.04292 -0.0439787 8.3635 0.0242742C5.9735 0.254274 3.9635 2.56427 3.9635 5.06427V5.64427C2.5635 5.79427 1.5535 6.22427 0.883496 6.96427C-0.0865043 8.04427 -0.0565042 9.48427 0.0534958 10.4843L0.753496 16.0543C0.963496 18.0043 1.7535 20.0043 6.0535 20.0043H11.6335C15.9335 20.0043 16.7235 18.0043 16.9335 16.0643L17.6335 10.4743C17.7435 9.48427 17.7635 8.04427 16.8035 6.96427ZM8.5035 1.41427C8.98813 1.36559 9.47758 1.41913 9.94023 1.57143C10.4029 1.72372 10.8284 1.97138 11.1894 2.29841C11.5503 2.62544 11.8387 3.02456 12.0357 3.46998C12.2328 3.91539 12.3343 4.39721 12.3335 4.88427V5.58427H5.3535V5.06427C5.3535 3.28427 6.8235 1.57427 8.5035 1.41427ZM5.2635 11.1543H5.2535C4.7035 11.1543 4.2535 10.7043 4.2535 10.1543C4.2535 9.60427 4.7035 9.15427 5.2535 9.15427C5.8135 9.15427 6.2635 9.60427 6.2635 10.1543C6.2635 10.7043 5.8135 11.1543 5.2635 11.1543ZM12.2635 11.1543H12.2535C11.7035 11.1543 11.2535 10.7043 11.2535 10.1543C11.2535 9.60427 11.7035 9.15427 12.2535 9.15427C12.8135 9.15427 13.2635 9.60427 13.2635 10.1543C13.2635 10.7043 12.8135 11.1543 12.2635 11.1543Z"/></svg>';
const _SVG_NAV_DSC='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 18" width="14" height="14"><path fill="inherit" d="M14.44 0C12.63 0 11.01 0.88 10 2.23C9.48413 1.53881 8.81426 0.977391 8.04353 0.590295C7.27281 0.203198 6.42247 0.00108555 5.56 0C2.49 0 0 2.5 0 5.59C0 6.78 0.19 7.88 0.52 8.9C2.1 13.9 6.97 16.89 9.38 17.71C9.72 17.83 10.28 17.83 10.62 17.71C13.03 16.89 17.9 13.9 19.48 8.9C19.81 7.88 20 6.78 20 5.59C20 2.5 17.51 0 14.44 0Z"/></svg>';
const _SVG_NAV_CABA='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 20" width="14" height="14"><path fill="inherit" d="M15.0294 12.4902L14.0294 10.8302C13.8194 10.4602 13.6294 9.76016 13.6294 9.35016V6.82016C13.6282 5.70419 13.3111 4.61137 12.7147 3.66813C12.1183 2.72489 11.267 1.96978 10.2594 1.49016C10.0022 1.0335 9.62709 0.654303 9.17324 0.392195C8.71939 0.130087 8.20347 -0.00530784 7.6794 0.000159243C6.5894 0.000159243 5.6094 0.590159 5.0894 1.52016C3.1394 2.49016 1.7894 4.50016 1.7894 6.82016V9.35016C1.7894 9.76016 1.5994 10.4602 1.3894 10.8202L0.379396 12.4902C-0.0206039 13.1602 -0.110604 13.9002 0.139396 14.5802C0.379396 15.2502 0.949396 15.7702 1.6894 16.0202C3.6294 16.6802 5.6694 17.0002 7.7094 17.0002C9.7494 17.0002 11.7894 16.6802 13.7294 16.0302C14.4294 15.8002 14.9694 15.2702 15.2294 14.5802C15.4894 13.8902 15.4194 13.1302 15.0294 12.4902ZM10.5194 18.0102C10.3091 18.5923 9.92467 19.0956 9.41835 19.4516C8.91203 19.8077 8.30837 19.9992 7.6894 20.0002C6.8994 20.0002 6.1194 19.6802 5.5694 19.1102C5.2494 18.8102 5.0094 18.4102 4.8694 18.0002C4.9994 18.0202 5.1294 18.0302 5.2694 18.0502C5.4994 18.0802 5.7394 18.1102 5.9794 18.1302C6.5494 18.1802 7.1294 18.2102 7.7094 18.2102C8.2794 18.2102 8.8494 18.1802 9.4094 18.1302C9.6194 18.1102 9.8294 18.1002 10.0294 18.0702L10.5194 18.0102Z"/></svg>';
function _buildPanelNav(container,activeMod){
  const nav=document.createElement('nav');
  nav.className='sw-nav sw-panel-nav';
  const mods=[['exp','Expedi.',_SVG_NAV_EXP],['sol','Solicit.',_SVG_NAV_SOL],['dsc','Descarte',_SVG_NAV_DSC],['caba','ABA',_SVG_NAV_CABA]];
  mods.forEach(([mod,txt,svg])=>{
    const lbl=document.createElement('label');
    lbl.className='sw-nav-label'+(mod===activeMod?' active':'');
    lbl.dataset.mod=mod;
    lbl.title=mod==='exp'?"Expedição":mod==='sol'?"Solicitações":mod==='dsc'?"Descarte":"Confirmação CD’s";
    lbl.innerHTML=svg+'<span class="sw-nav-txt">'+txt+'</span>';
    lbl.addEventListener('click',()=>showModule(mod));
    nav.appendChild(lbl);
  });
  container.appendChild(nav);
}

function buildWelcome(){
  if(document.getElementById('__suite-welcome__'))return;
  if(!document.body)return setTimeout(buildWelcome,50);
  const n=_userName||'...';
  const ov=document.createElement('div');
  ov.id='__suite-welcome__';
  ov.innerHTML=
    '<div class="sw-card">'+
      '<div class="sw-badge">Suite Magalu · Auto Ativos</div>'+
      '<div class="sw-greeting">Boas-vindas,</div>'+
      '<div class="sw-name" id="sw-name">'+n+'</div>'+
      '<div class="sw-question">e hoje, <strong id="sw-name2" style="color:#7c3aed">'+n+'</strong>, qual script você quer usar?</div>'+
      '<div class="sw-opts">'+
        '<button class="sw-opt" data-mod="exp"><span class="sw-opt-ico"><span class="sw-ico-exp"><i></i><i></i><i></i></span></span><div class="sw-opt-name">Expedição</div><div class="sw-opt-desc">Automatiza todos os processos de expedição, desde Solicitações até criação de Cargas</div></button>'+
        '<button class="sw-opt" data-mod="dsc"><span class="sw-opt-ico"><span class="sw-ico-dsc"></span></span><div class="sw-opt-name">Descarte</div><div class="sw-opt-desc">Automatiza o processo de solicitar um descarte</div></button>'+
        '<button class="sw-opt" data-mod="sol"><span class="sw-opt-ico"><span class="sw-ico-sol"><i></i><i></i><i></i></span></span><div class="sw-opt-name">Solicitações</div><div class="sw-opt-desc">Automatiza o processo de criar uma solicitação</div></button>'+
        '<button class="sw-opt" data-mod="caba"><span class="sw-opt-ico"><span class="sw-ico-caba"></span></span><div class="sw-opt-name">Confirmação CD’s</div><div class="sw-opt-desc">Confirma se os CD’s de cargas ABA receberam a carga</div></button>'+
      '</div>'+
      '<nav class="sw-nav">'+
        '<label class="sw-nav-label" data-mod="exp" title="Expedição">'+
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 20" width="14" height="14"><path fill="inherit" d="M18.9999 6.01002L12.4499 0.770018C11.1699 -0.249982 9.16988 -0.259982 7.89988 0.760018L1.34988 6.01002C0.409885 6.76002 -0.160115 8.26002 0.0398848 9.44002L1.29988 16.98C1.58988 18.67 3.15988 20 4.86988 20H15.4699C17.1599 20 18.7599 18.64 19.0499 16.97L20.3099 9.43002C20.4899 8.26002 19.9199 6.76002 18.9999 6.01002ZM10.9199 16C10.9199 16.41 10.5799 16.75 10.1699 16.75C9.75988 16.75 9.41988 16.41 9.41988 16V13C9.41988 12.59 9.75988 12.25 10.1699 12.25C10.5799 12.25 10.9199 12.59 10.9199 13V16Z"/></svg>'+
          '<span class="sw-nav-txt">Expedi.</span>'+
        '</label>'+
        '<label class="sw-nav-label" data-mod="sol" title="Solicitações">'+
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 20" width="14" height="14"><path fill="inherit" d="M16.8035 6.96427C16.1335 6.22427 15.1235 5.79427 13.7235 5.64427V4.88427C13.7235 3.51427 13.1435 2.19427 12.1235 1.27427C11.6202 0.812823 11.025 0.462927 10.3771 0.247511C9.72909 0.032095 9.04292 -0.0439787 8.3635 0.0242742C5.9735 0.254274 3.9635 2.56427 3.9635 5.06427V5.64427C2.5635 5.79427 1.5535 6.22427 0.883496 6.96427C-0.0865043 8.04427 -0.0565042 9.48427 0.0534958 10.4843L0.753496 16.0543C0.963496 18.0043 1.7535 20.0043 6.0535 20.0043H11.6335C15.9335 20.0043 16.7235 18.0043 16.9335 16.0643L17.6335 10.4743C17.7435 9.48427 17.7635 8.04427 16.8035 6.96427ZM8.5035 1.41427C8.98813 1.36559 9.47758 1.41913 9.94023 1.57143C10.4029 1.72372 10.8284 1.97138 11.1894 2.29841C11.5503 2.62544 11.8387 3.02456 12.0357 3.46998C12.2328 3.91539 12.3343 4.39721 12.3335 4.88427V5.58427H5.3535V5.06427C5.3535 3.28427 6.8235 1.57427 8.5035 1.41427ZM5.2635 11.1543H5.2535C4.7035 11.1543 4.2535 10.7043 4.2535 10.1543C4.2535 9.60427 4.7035 9.15427 5.2535 9.15427C5.8135 9.15427 6.2635 9.60427 6.2635 10.1543C6.2635 10.7043 5.8135 11.1543 5.2635 11.1543ZM12.2635 11.1543H12.2535C11.7035 11.1543 11.2535 10.7043 11.2535 10.1543C11.2535 9.60427 11.7035 9.15427 12.2535 9.15427C12.8135 9.15427 13.2635 9.60427 13.2635 10.1543C13.2635 10.7043 12.8135 11.1543 12.2635 11.1543Z"/></svg>'+
          '<span class="sw-nav-txt">Solicit.</span>'+
        '</label>'+
        '<label class="sw-nav-label" data-mod="dsc" title="Descarte">'+
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 18" width="14" height="14"><path fill="inherit" d="M14.44 0C12.63 0 11.01 0.88 10 2.23C9.48413 1.53881 8.81426 0.977391 8.04353 0.590295C7.27281 0.203198 6.42247 0.00108555 5.56 0C2.49 0 0 2.5 0 5.59C0 6.78 0.19 7.88 0.52 8.9C2.1 13.9 6.97 16.89 9.38 17.71C9.72 17.83 10.28 17.83 10.62 17.71C13.03 16.89 17.9 13.9 19.48 8.9C19.81 7.88 20 6.78 20 5.59C20 2.5 17.51 0 14.44 0Z"/></svg>'+
          '<span class="sw-nav-txt">Descarte</span>'+
        '</label>'+
        '<label class="sw-nav-label" data-mod="caba" title="Confirmação CD’s">'+
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 20" width="14" height="14"><path fill="inherit" d="M15.0294 12.4902L14.0294 10.8302C13.8194 10.4602 13.6294 9.76016 13.6294 9.35016V6.82016C13.6282 5.70419 13.3111 4.61137 12.7147 3.66813C12.1183 2.72489 11.267 1.96978 10.2594 1.49016C10.0022 1.0335 9.62709 0.654303 9.17324 0.392195C8.71939 0.130087 8.20347 -0.00530784 7.6794 0.000159243C6.5894 0.000159243 5.6094 0.590159 5.0894 1.52016C3.1394 2.49016 1.7894 4.50016 1.7894 6.82016V9.35016C1.7894 9.76016 1.5994 10.4602 1.3894 10.8202L0.379396 12.4902C-0.0206039 13.1602 -0.110604 13.9002 0.139396 14.5802C0.379396 15.2502 0.949396 15.7702 1.6894 16.0202C3.6294 16.6802 5.6694 17.0002 7.7094 17.0002C9.7494 17.0002 11.7894 16.6802 13.7294 16.0302C14.4294 15.8002 14.9694 15.2702 15.2294 14.5802C15.4894 13.8902 15.4194 13.1302 15.0294 12.4902ZM10.5194 18.0102C10.3091 18.5923 9.92467 19.0956 9.41835 19.4516C8.91203 19.8077 8.30837 19.9992 7.6894 20.0002C6.8994 20.0002 6.1194 19.6802 5.5694 19.1102C5.2494 18.8102 5.0094 18.4102 4.8694 18.0002C4.9994 18.0202 5.1294 18.0302 5.2694 18.0502C5.4994 18.0802 5.7394 18.1102 5.9794 18.1302C6.5494 18.1802 7.1294 18.2102 7.7094 18.2102C8.2794 18.2102 8.8494 18.1802 9.4094 18.1302C9.6194 18.1102 9.8294 18.1002 10.0294 18.0702L10.5194 18.0102Z"/></svg>'+
          '<span class="sw-nav-txt">ABA</span>'+
        '</label>'+
      '</nav>'+
    '</div>';
  ov.querySelectorAll('.sw-opt[data-mod]').forEach(btn=>{
    btn.addEventListener('click',()=>showModule(btn.dataset.mod));
  });
  ov.querySelectorAll('.sw-nav-label[data-mod]').forEach(lbl=>{
    lbl.addEventListener('click',()=>showModule(lbl.dataset.mod));
  });
  document.body.appendChild(ov);
}

// ═══ SHARED TOKEN RENEWAL ════════════════════════════════════
async function _renovarTokenSilencioso(){
  if(_tokenRenovando)return false;
  if(_tokenSessaoExpirou&&Date.now()-_tokenUltimoErro<5*60*1000)return false;
  _tokenRenovando=true;
  try{
    const code=await new Promise((resolve,reject)=>{
      const state=Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
      const iframe=document.createElement('iframe');
      iframe.style.cssText='display:none;position:fixed;top:-9999px;';
      document.body.appendChild(iframe);
      const timeout=setTimeout(()=>{try{document.body.removeChild(iframe);}catch(_){}reject(new Error('Timeout ao renovar token'));},20000);
      const monitor=setInterval(()=>{
        try{
          const url=iframe.contentWindow.location.href;
          if(url.includes('baap-sso-login')||url.includes('/login')){
            clearInterval(monitor);clearTimeout(timeout);
            try{document.body.removeChild(iframe);}catch(_){}
            reject(new Error('SESSAO_EXPIROU'));return;
          }
          const c=url.match(/code=([a-f0-9-]+)/)?.[1];
          if(c){clearInterval(monitor);clearTimeout(timeout);try{document.body.removeChild(iframe);}catch(_){}resolve(c);}
        }catch(_){}
      },50);
      iframe.src=`https://baap-sso-api.magazineluiza.com.br/auth?application_id=61df0c4efa2156a81962dd3c&url_callback=https://gestaoativos.magazineluiza.com.br&state=${state}`;
    });
    const res=await fetch(`https://baap-sso-api.magazineluiza.com.br/token/${code}`,{credentials:'include',headers:{'accept':'application/json, text/plain, */*'}});
    const data=await res.json();
    if(data?.value?.access_token){
      _tok='Bearer '+data.value.access_token;
      _tokTs=Date.now();window.__MGT__=_tok;window.__MGTS__=_tokTs;
      _tokenSessaoExpirou=false;_tokenUltimoErro=0;
      const u=extractUserFromToken(_tok);
      if(u){_userName=getFriendlyName(u);updateWelcome();}
      uiTokenAll();return true;
    }
  }catch(e){
    if(e.message==='SESSAO_EXPIROU'){
      if(!_tokenSessaoExpirou)uiTokenAll();
      _tokenSessaoExpirou=true;_tokenUltimoErro=Date.now();
    }else{
      _tokenRenovando=false;
      const retry=await _renovarTokenSilencioso();
      if(!retry)_tokenUltimoErro=Date.now();
      return retry;
    }
  }finally{_tokenRenovando=false;}
  return false;
}
async function ensureToken(){const s=tokSecs();if(_tok&&s!==null&&s<120)await _renovarTokenSilencioso();}
setInterval(async()=>{const s=tokSecs();if(_tok&&s!==null&&s<=60)await _renovarTokenSilencioso();},15000);

// ═══ SHARED HELPERS ══════════════════════════════════════════
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const pad=(c,n=4)=>String(c).padStart(n,'0');
const norm=c=>(c||'').toString().replace(/\D/g,'').replace(/^0+/,'');
const ICONS={
  warn:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><circle cx="12" cy="17" r=".5" fill="#fbbf24"/></svg>',
  ok:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/></svg>',
  info:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="8"/><line x1="12" y1="12" x2="12" y2="16"/></svg>',
  err:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  search:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  clipboard:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>',
  edit:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  truck:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 5v4h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
  target:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
  lock:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>',
  sad:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
  success:'<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/></svg>',
  lightning:'<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  stop_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="#f87171" stroke="none"><rect x="3" y="3" width="18" height="18" rx="3"/></svg>',
  lightning_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  clipboard_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>',
  skip_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
  refresh_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg>',
  plus_sm:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  trash:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>',
  send:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  key:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
  calendar:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  mail:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
  doc:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',
  print:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  email:'<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4da6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
};

// ═══ SHARED MODAL ════════════════════════════════════════════
function modal(cfg){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-modal'+(cfg.wide?' '+cfg.wide:'');
    const ico=cfg.icone||(cfg.tipo==='err'?ICONS.warn:cfg.tipo==='ok'?ICONS.ok:ICONS.info);
    const tc=cfg.tipo==='err'?'var(--mg-red)':cfg.tipo==='ok'?'var(--mg-green)':cfg.tipo==='warn'?'var(--mg-orange)':'var(--mg-blue)';
    let h='<div class="aa-m-ico">'+ico+'</div><div class="aa-m-ttl" style="color:'+tc+'">'+cfg.titulo+'</div>';
    if(cfg.mensagem)h+='<div class="aa-m-msg">'+cfg.mensagem+'</div>';
    if(cfg.det)h+='<div class="aa-m-det">'+cfg.det+'</div>';
    if(cfg.html)h+=cfg.html;
    h+='<div class="aa-m-btns">';
    (cfg.btns||[]).forEach(b=>{h+='<button class="aa-mb '+(b.cls||'s')+'" data-v="'+b.v+'">'+b.t+'</button>';});
    h+='</div>';
    m.innerHTML=h;ov.appendChild(m);document.body.appendChild(ov);
    m.querySelectorAll('[data-v]').forEach(btn=>{btn.addEventListener('click',()=>{ov.remove();res(btn.dataset.v);});});
    ov.addEventListener('click',e=>{if(e.target===ov){ov.remove();res(null);}});
  });
}
function prompt2(cfg){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-modal';
    const ico=cfg.icone||ICONS.edit;
    m.innerHTML='<div class="aa-m-ico">'+ico+'</div>'+
      '<div class="aa-m-ttl" style="color:var(--mg-blue)">'+cfg.titulo+'</div>'+
      '<div class="aa-m-msg">'+(cfg.mensagem||'')+'</div>'+
      '<input class="aa-m-inp" id="__aai__" placeholder="'+(cfg.ph||'')+'" />'+
      '<div class="aa-m-btns">'+
        '<button class="aa-mb s" id="__aac__">Cancelar</button>'+
        '<button class="aa-mb p" id="__aao__">Confirmar</button>'+
      '</div>';
    ov.appendChild(m);document.body.appendChild(ov);
    const inp=m.querySelector('#__aai__');setTimeout(()=>inp.focus(),50);
    m.querySelector('#__aac__').addEventListener('click',()=>{ov.remove();res(null);});
    const ok=()=>{ov.remove();res(inp.value.trim()||null);};
    m.querySelector('#__aao__').addEventListener('click',ok);
    inp.addEventListener('keypress',e=>{if(e.key==='Enter')ok();});
  });
}
function dateTimeModal(cfg){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-modal';
    const ico=cfg.icone||ICONS.calendar;
    const amanha=new Date();amanha.setDate(amanha.getDate()+1);amanha.setHours(8,0,0,0);
    const defVal=amanha.toISOString().slice(0,16);
    m.innerHTML='<div class="aa-m-ico">'+ico+'</div>'+
      '<div class="aa-m-ttl" style="color:var(--mg-blue)">'+cfg.titulo+'</div>'+
      '<div class="aa-m-msg">'+(cfg.mensagem||'')+'</div>'+
      '<input type="datetime-local" class="aa-m-inp" id="__aadt__" value="'+defVal+'" style="cursor:pointer;color-scheme:dark;" />'+
      '<div class="aa-m-btns">'+
        '<button class="aa-mb s" id="__aadc__">Cancelar</button>'+
        '<button class="aa-mb p" id="__aado__">Confirmar</button>'+
      '</div>';
    ov.appendChild(m);document.body.appendChild(ov);
    const inp=m.querySelector('#__aadt__');setTimeout(()=>inp.focus(),50);
    m.querySelector('#__aadc__').addEventListener('click',()=>{ov.remove();res(null);});
    const ok=()=>{ov.remove();res(inp.value||null);};
    m.querySelector('#__aado__').addEventListener('click',ok);
    inp.addEventListener('keypress',e=>{if(e.key==='Enter')ok();});
  });
}
function listaModal(cfg){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-modal';m.style.maxWidth='400px';
    let h='<div class="aa-m-ico">'+(cfg.icone||ICONS.clipboard)+'</div>'+
      '<div class="aa-m-ttl" style="color:var(--mg-blue)">'+cfg.titulo+'</div>'+
      '<div style="max-height:250px;overflow-y:auto;margin-bottom:12px;">';
    cfg.itens.forEach((item,i)=>{
      h+='<button class="aa-list-item" data-i="'+i+'"><strong>'+item.t+'</strong><span style="margin-left:8px">'+(item.s||'')+'</span>'+(item.d?'<small>'+item.d+'</small>':'')+'</button>';
    });
    h+='</div><button class="aa-mb s" id="__aalc__">Cancelar</button>';
    m.innerHTML=h;ov.appendChild(m);document.body.appendChild(ov);
    m.querySelectorAll('[data-i]').forEach(btn=>{btn.addEventListener('click',()=>{ov.remove();res(parseInt(btn.dataset.i));});});
    m.querySelector('#__aalc__').addEventListener('click',()=>{ov.remove();res(null);});
  });
}

// ═══ SHARED uiTokenAll ═══════════════════════════════════════
function uiTokenAll(){
  uiTokenDsc();
  uiTokenSol();
  uiTokenExp();
  uiTokenCaba();
}

// ═══ SHARED + PER-MODULE CSS ════════════════════════════════
function injectAllCSS(){
  if(document.getElementById('__suite_css__'))return;
  if(!document.head)return setTimeout(injectAllCSS,10);
  const s=document.createElement('style');
  s.id='__suite_css__';
  s.textContent=`
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

:root {
  --mg-bg:       #0c0e16;
  --mg-panel:    #111420;
  --mg-s1:       #181b2b;
  --mg-s2:       #1e2235;
  --mg-s3:       #252840;
  --mg-s4:       #2d3050;
  --mg-b1:       rgba(255,255,255,0.08);
  --mg-b2:       rgba(255,255,255,0.14);
  --mg-t1:       #e8eaf6;
  --mg-t2:       rgba(210,215,245,0.90);
  --mg-t3:       rgba(175,182,220,0.70);
  --mg-blue:     #4da6ff;
  --mg-blue2:    #3d8fea;
  --mg-grad:     linear-gradient(90deg,#7c3aed 0%,#c026d3 30%,#e8384f 55%,#0078e6 78%,#00c896 100%);
  --mg-green:    #34d399;
  --mg-green-lt: rgba(52,211,153,0.12);
  --mg-red:      #f87171;
  --mg-red-lt:   rgba(248,113,113,0.12);
  --mg-red-btn:  #e05252;
  --mg-orange:   #fbbf24;
  --mg-purple:   #7c3aed;
  --mg-purple2:  #6d28d9;
  --mg-purple-lt:rgba(124,58,237,0.15);
  --mg-shadow:   0 2px 14px rgba(0,0,0,0.55);
  --mg-shadow-lg:0 12px 50px rgba(0,0,0,0.70),0 2px 10px rgba(0,0,0,0.40);
  --mg-radius:   14px;
  --mg-font:     'Inter',-apple-system,BlinkMacSystemFont,sans-serif;
  --mg-mono:     'JetBrains Mono',monospace;
}

/* ═══ SHARED SPINNER (pl) ═════════════════════════════════════ */
.pl{width:32px;height:32px;flex-shrink:0;overflow:visible;}
.pl__ring{animation:ringA 2s linear infinite;}
.pl__ring--a{stroke:#f42f25;}
.pl__ring--b{animation-name:ringB;stroke:#f49725;}
.pl__ring--c{animation-name:ringC;stroke:#255ff4;}
.pl__ring--d{animation-name:ringD;stroke:#f42582;}
@keyframes ringA{from,4%{stroke-dasharray:0 660;stroke-width:20;stroke-dashoffset:-330;}12%{stroke-dasharray:60 600;stroke-width:30;stroke-dashoffset:-335;}32%{stroke-dasharray:60 600;stroke-width:30;stroke-dashoffset:-595;}40%,54%{stroke-dasharray:0 660;stroke-width:20;stroke-dashoffset:-660;}62%{stroke-dasharray:60 600;stroke-width:30;stroke-dashoffset:-665;}82%{stroke-dasharray:60 600;stroke-width:30;stroke-dashoffset:-925;}90%,to{stroke-dasharray:0 660;stroke-width:20;stroke-dashoffset:-990;}}
@keyframes ringB{from,12%{stroke-dasharray:0 220;stroke-width:20;stroke-dashoffset:-110;}20%{stroke-dasharray:20 200;stroke-width:30;stroke-dashoffset:-115;}40%{stroke-dasharray:20 200;stroke-width:30;stroke-dashoffset:-195;}48%,62%{stroke-dasharray:0 220;stroke-width:20;stroke-dashoffset:-220;}70%{stroke-dasharray:20 200;stroke-width:30;stroke-dashoffset:-225;}90%{stroke-dasharray:20 200;stroke-width:30;stroke-dashoffset:-305;}98%,to{stroke-dasharray:0 220;stroke-width:20;stroke-dashoffset:-330;}}
@keyframes ringC{from{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:0;}8%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-5;}28%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-175;}36%,58%{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:-220;}66%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-225;}86%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-395;}94%,to{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:-440;}}
@keyframes ringD{from,8%{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:0;}16%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-5;}36%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-175;}44%,50%{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:-220;}58%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-225;}78%{stroke-dasharray:40 400;stroke-width:30;stroke-dashoffset:-395;}86%,to{stroke-dasharray:0 440;stroke-width:20;stroke-dashoffset:-440;}}

/* ═══ SHARED MODAL CSS ═══════════════════════════════════════ */
.aa-ov{
  position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);
  z-index:2147483647;display:flex;align-items:center;justify-content:center;
  animation:ov-in .2s ease;
}
@keyframes ov-in{from{opacity:0}to{opacity:1}}
.aa-modal{
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:18px;padding:24px 22px 20px;max-width:400px;width:92%;
  box-shadow:var(--mg-shadow-lg);
  animation:modal-pop .25s cubic-bezier(.34,1.56,.64,1);
  overflow:hidden;position:relative;
}
.aa-modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
@keyframes modal-pop{from{opacity:0;transform:scale(.92) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}
.aa-res-modal{max-width:460px;width:95%;}
.aa-m-ico{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;}.aa-m-ico svg{width:36px;height:36px;}
.aa-m-ttl{font-size:15px;font-weight:800;text-align:center;margin-bottom:7px;letter-spacing:-0.3px;}
.aa-m-msg{font-size:11.5px;color:var(--mg-t2);text-align:center;line-height:1.7;margin-bottom:16px;white-space:pre-line;}
.aa-m-btns{display:flex;gap:7px;margin-top:4px;}
.aa-mb{flex:1;padding:11px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:11px;cursor:pointer;transition:all .22s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden;letter-spacing:.3px;}
.aa-mb::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.13) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none;transition:none;}
.aa-mb:hover::after{transform:translateX(120%);transition:transform .55s ease;}
.aa-mb.p{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}
.aa-mb.p:hover{background:var(--mg-blue2);transform:translateY(-1px);box-shadow:0 5px 20px rgba(77,166,255,.38);}
.aa-mb.s{background:var(--mg-s2);border:1px solid var(--mg-b1);color:var(--mg-t2);}
.aa-mb.s:hover{border-color:var(--mg-b2);background:var(--mg-s3);box-shadow:0 2px 10px rgba(0,0,0,.25);}
.aa-mb.d{background:var(--mg-red-lt);border:1px solid rgba(220,38,38,.2);color:var(--mg-red);}
.aa-mb.d:hover{background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.45);box-shadow:0 0 0 3px rgba(248,113,113,.1),0 4px 14px rgba(248,113,113,.18);}
.aa-res-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;}
.aa-res-cell{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:10px;padding:10px 5px;text-align:center;}
.aa-res-val{font-size:22px;font-weight:800;font-family:var(--mg-mono);}
.aa-res-lbl{font-size:8px;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;font-weight:700;}
.aa-rtable{width:100%;border-collapse:collapse;font-size:10.5px;}
.aa-rtable thead th{text-align:left;color:var(--mg-t3);font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:5px 8px;border-bottom:1px solid var(--mg-b1);}
.aa-rtable tbody td{padding:6px 8px;border-bottom:1px solid var(--mg-b1);color:var(--mg-t1);}
.aa-rtable tbody tr.ok td{background:rgba(22,163,74,.04);}
.aa-rtable tbody tr.fail td{background:rgba(220,38,38,.04);}
.tag-ok{color:var(--mg-green);font-weight:700;font-size:9.5px;background:var(--mg-green-lt);padding:2px 7px;border-radius:4px;}
.tag-fail{color:var(--mg-red);font-weight:700;font-size:9.5px;background:var(--mg-red-lt);padding:2px 7px;border-radius:4px;}

/* ═══ MODAL FINAL + STARS ═══ */
.aa-final-modal{
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:18px;padding:0;max-width:460px;width:95%;
  box-shadow:0 24px 80px rgba(0,0,0,0.22);
  animation:modal-pop .3s cubic-bezier(.34,1.56,.64,1);
  overflow:hidden;color:var(--mg-t1);
}
.aa-final-header{
  background:linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%);
  padding:20px 22px 18px;text-align:center;position:relative;
}
.aa-final-header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.aa-final-emoji{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}.aa-final-emoji svg{width:40px;height:40px;}
.aa-final-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:3px;}
.aa-final-subtitle{font-size:11px;color:rgba(255,255,255,0.72);font-weight:500;}
.aa-final-name{font-weight:800;color:#fff;}
.aa-final-body{padding:18px 20px;}
.aa-rating-section{text-align:center;padding:12px 0 2px;border-top:1px solid var(--mg-b1);margin-top:8px;}
.aa-rating-label{font-size:10px;color:var(--mg-t2);margin-bottom:8px;font-weight:500;}
.aa-rating{display:inline-flex;flex-direction:row-reverse;gap:3px;}
.aa-rating input{display:none;}
.aa-rating label{
  font-size:28px;cursor:pointer;color:#9aa0b8;
  transition:color .12s ease,transform .18s cubic-bezier(.34,1.56,.64,1);
  display:inline-block;line-height:1;
}
.aa-rating label::before{content:"★";}
.aa-rating label:hover,
.aa-rating label:hover ~ label{color:#fbbf24;transform:scale(1.22);}
.aa-rating input:checked ~ label{color:#f59e0b;}
.aa-rating input:checked + label{animation:star-pop .28s cubic-bezier(.34,1.56,.64,1);}
@keyframes star-pop{0%{transform:scale(0.6);}60%{transform:scale(1.45);}100%{transform:scale(1.22);}}
.aa-rating-thanks{font-size:10px;color:var(--mg-blue);margin-top:7px;min-height:16px;font-weight:600;}
.aa-final-btns{display:flex;gap:7px;margin-top:14px;}

/* APPEAR */

/* ─── SUITE WELCOME LAUNCHER ────────────────────────────────── */
#__suite-welcome__{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:2147483647;background:rgba(10,12,18,0.90);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:sw-fade-in .35s ease forwards;}
#__suite-welcome__.sw-out{animation:sw-fade-out .28s ease forwards;pointer-events:none;}
@keyframes sw-fade-in{from{opacity:0}to{opacity:1}}
@keyframes sw-fade-out{from{opacity:1}to{opacity:0}}
.sw-card{background:#13151f;border:1px solid rgba(255,255,255,0.09);border-radius:26px;padding:36px 38px 28px;max-width:460px;width:92%;box-shadow:0 40px 120px rgba(0,0,0,0.65);position:relative;overflow:hidden;animation:sw-card-in .45s cubic-bezier(.34,1.56,.64,1);}
.sw-card::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
@keyframes sw-card-in{from{opacity:0;transform:translateY(28px) scale(0.95)}to{opacity:1;transform:none}}
.sw-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(124,58,237,0.12);border:1px solid rgba(124,58,237,0.25);border-radius:20px;padding:4px 12px;font-size:10px;font-weight:700;color:#7c3aed;letter-spacing:1px;text-transform:uppercase;margin-bottom:20px;}
.sw-greeting{font-size:13px;color:rgba(255,255,255,0.45);font-weight:500;margin-bottom:5px;}
.sw-name{font-size:28px;font-weight:800;color:#fff;letter-spacing:-0.5px;margin-bottom:2px;}
.sw-question{font-size:12px;color:rgba(255,255,255,0.4);font-weight:500;margin-bottom:22px;}
.sw-opts{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:22px;}
.sw-opt{background:rgba(255,255,255,0.03);border:1.5px solid rgba(255,255,255,0.07);border-radius:14px;padding:14px 13px 12px;cursor:pointer;transition:all .2s cubic-bezier(.4,0,.2,1);text-align:left;width:100%;font-family:var(--mg-font);}
.sw-opt:hover{background:rgba(124,58,237,0.07);border-color:rgba(124,58,237,0.45);transform:translateY(-3px);box-shadow:0 10px 30px rgba(124,58,237,0.13);}
.sw-opt:active{transform:scale(0.96);}
.sw-opt-ico{font-size:22px;margin-bottom:8px;display:block;}
/* ── CSS animated module icons ── */
.sw-opt-ico{font-size:0;display:flex;align-items:center;justify-content:center;width:36px;height:36px;margin-bottom:10px;}
.sw-ico-exp,.sw-ico-dsc,.sw-ico-sol,.sw-ico-caba{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;position:relative;}
.sw-ico-exp{background:rgba(124,58,237,0.14);}
.sw-ico-exp i{display:block;width:7px;height:7px;border-radius:2px;background:#a78bfa;animation:ico-exp 1.5s ease-in-out infinite;}
.sw-ico-exp i:nth-child(1){animation-delay:0s;}
.sw-ico-exp i:nth-child(2){width:6px;height:9px;animation-delay:.2s;}
.sw-ico-exp i:nth-child(3){width:8px;height:5px;animation-delay:.4s;}
@keyframes ico-exp{0%,100%{transform:translateY(0);opacity:.7}50%{transform:translateY(-7px);opacity:1}}
.sw-ico-dsc{background:rgba(248,113,113,0.12);}
.sw-ico-dsc::before{content:'';width:18px;height:18px;border-radius:50%;border:2.5px solid #f87171;animation:ico-dsc 2s ease-in-out infinite;}
.sw-ico-dsc::after{content:'';position:absolute;width:8px;height:8px;border-radius:50%;background:#f87171;animation:ico-dsc 2s ease-in-out infinite .4s;}
@keyframes ico-dsc{0%,100%{transform:scale(1);opacity:.8}50%{transform:scale(0.55);opacity:.3}}
.sw-ico-sol{background:rgba(77,166,255,0.12);flex-direction:column;gap:4px;}
.sw-ico-sol i{display:block;height:2px;background:#4da6ff;border-radius:2px;animation:ico-sol 2s ease-in-out infinite;}
.sw-ico-sol i:nth-child(1){width:18px;animation-delay:0s;}
.sw-ico-sol i:nth-child(2){width:13px;animation-delay:.25s;}
.sw-ico-sol i:nth-child(3){width:8px;animation-delay:.5s;}
@keyframes ico-sol{0%,100%{opacity:.3;transform:scaleX(.65);transform-origin:left}60%{opacity:1;transform:scaleX(1)}}
.sw-ico-caba{background:rgba(52,211,153,0.12);}
.sw-ico-caba::before{content:'';width:20px;height:20px;border-radius:50%;border:2.5px solid #34d399;animation:ico-caba-ring 2.2s ease-in-out infinite;}
.sw-ico-caba::after{content:'';position:absolute;width:9px;height:6px;border-left:2.5px solid #34d399;border-bottom:2.5px solid #34d399;transform:rotate(-45deg) translate(1px,1px);animation:ico-caba-chk 2.2s ease-in-out infinite;}
@keyframes ico-caba-ring{0%{opacity:.25;transform:scale(.75)}45%,65%{opacity:1;transform:scale(1)}100%{opacity:.25;transform:scale(.75)}}
@keyframes ico-caba-chk{0%{opacity:0;transform:rotate(-45deg) translate(1px,1px) scale(.4)}45%,65%{opacity:1;transform:rotate(-45deg) translate(1px,1px) scale(1)}100%{opacity:0;transform:rotate(-45deg) translate(1px,1px) scale(.4)}}
/* CSS tab icons */
.tab-ico-exp,.tab-ico-dsc,.tab-ico-sol,.tab-ico-caba{display:flex;align-items:center;justify-content:center;gap:2px;pointer-events:none;}
.tab-ico-exp i{display:block;width:5px;height:5px;border-radius:1px;background:currentColor;animation:ico-exp 1.5s ease-in-out infinite;}
.tab-ico-exp i:nth-child(2){animation-delay:.2s;}
.tab-ico-exp i:nth-child(3){animation-delay:.4s;}
.tab-ico-dsc{position:relative;width:18px;height:18px;}
.tab-ico-dsc::before{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid currentColor;animation:ico-dsc 2s ease-in-out infinite;}
.tab-ico-sol{flex-direction:column;gap:3px;}
.tab-ico-sol i{display:block;height:2px;background:currentColor;border-radius:2px;}
.tab-ico-sol i:nth-child(1){width:14px;animation:ico-sol 2s ease-in-out infinite;}
.tab-ico-sol i:nth-child(2){width:10px;animation:ico-sol 2s ease-in-out infinite .25s;}
.tab-ico-caba{position:relative;width:18px;height:18px;}
.tab-ico-caba::before{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid currentColor;animation:ico-caba-ring 2.2s ease-in-out infinite;}
.tab-ico-caba::after{content:'';position:absolute;width:7px;height:5px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg) translate(1px,1px);animation:ico-caba-chk 2.2s ease-in-out infinite;}
.sw-opt-name{font-size:12px;font-weight:700;color:#fff;margin-bottom:3px;}
.sw-opt-desc{font-size:10.5px;color:rgba(255,255,255,0.37);line-height:1.45;}
.sw-nav{display:flex;align-items:center;justify-content:space-evenly;background:#0c0f14;border-radius:30px;border:1px solid rgba(255,255,255,0.05);padding:4px 8px;}
.sw-nav-label{padding:6px 14px;transition:all 200ms;display:inline-flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;position:relative;}
.sw-nav-label::before{content:'';display:block;width:0%;height:2px;border-radius:5px;position:absolute;left:50%;bottom:2px;background:#7c3aed;transition:all 200ms;transform:translateX(-50%);}
.sw-nav-label.active::before{width:60%;}
.sw-nav-label svg{transition:300ms;fill:#52555a;width:14px;height:14px;}
.sw-nav-label.active svg{fill:#7c3aed;transform:scale(1.2) translateY(-3px);}
.sw-nav-label:not(.active):hover svg{fill:#7c3aed;opacity:0.6;}
.sw-nav-txt{font-size:9px;font-weight:600;color:#52555a;letter-spacing:0.5px;transition:200ms;text-transform:uppercase;}
.sw-nav-label.active .sw-nav-txt{color:#7c3aed;}
/* ─── PANEL BOTTOM NAV ──────────────────────────────────────── */
.sw-panel-nav{margin:0 10px 10px;border-radius:30px;flex-shrink:0;}
.sw-panel-nav .sw-nav-label{padding:5px 10px;}


/* ═══════════════════════════════════════════════════════════ */
/* MODULE: AUTO DESCARTE (__dsc__)                             */
/* ═══════════════════════════════════════════════════════════ */
#__dsc__ *,#__dsc__ *::before,#__dsc__ *::after{box-sizing:border-box;}
#__dsc__ ::-webkit-scrollbar{width:4px;}
#__dsc__ ::-webkit-scrollbar-track{background:transparent;}
#__dsc__ ::-webkit-scrollbar-thumb{background:var(--mg-s3);border-radius:10px;}

#__dsc__{
  position:fixed;top:16px;right:16px;
  width:540px;height:auto;max-height:calc(100vh - 32px);
  background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:16px;
  font-family:var(--mg-font);color:var(--mg-t1);
  z-index:2147483646;display:flex;flex-direction:column;
  box-shadow:var(--mg-shadow-lg);overflow:hidden;will-change:max-height;
  transition:max-height .34s cubic-bezier(.4,0,.2,1),opacity .28s ease,transform .28s cubic-bezier(.4,0,.2,1);
}
#__dsc__.off{opacity:0;pointer-events:none;transform:scale(0.96) translateY(8px);}
#__dsc__::before{
  content:'';position:absolute;top:0;left:0;right:0;height:3px;
  background:var(--mg-grad);z-index:5;border-radius:16px 16px 0 0;overflow:hidden;
}
#__dsc__.minimized{max-height:64px !important;border-radius:26px !important;}
#__dsc__.minimized .dsc-body,
#__dsc__.minimized .dsc-log-section,
#__dsc__.minimized .dsc-tok-bar,
#__dsc__.minimized .dsc-welcome-inline{opacity:0;pointer-events:none;}
#__dsc__.minimized .dsc-header{border-bottom:none !important;border-radius:26px !important;}
#__dsc__ .dsc-body,#__dsc__ .dsc-log-section,#__dsc__ .dsc-tok-bar,#__dsc__ .dsc-welcome-inline{transition:opacity .18s ease;}

#__dsc_tab__{
  position:fixed;bottom:24px;right:24px;width:48px;height:48px;
  background:var(--mg-blue);border:none;border-radius:50%;
  cursor:pointer;z-index:2147483645;display:none;
  align-items:center;justify-content:center;
  box-shadow:0 4px 20px rgba(0,120,230,0.38);
  transition:transform .22s cubic-bezier(.4,0,.2,1),box-shadow .22s;color:#fff;font-size:18px;
}
#__dsc_tab__:hover{transform:scale(1.1);box-shadow:0 6px 28px rgba(0,120,230,0.52);}
@keyframes tab-pop{0%{transform:scale(0.5);opacity:0;}55%{transform:scale(1.35);opacity:1;}75%{transform:scale(0.92);}100%{transform:scale(1);}}
#__dsc_tab__.popping{animation:tab-pop 1.1s cubic-bezier(.34,1.56,.64,1) forwards;}

/* SPINNER */
/* HEADER */
.dsc-header{
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 16px;border-bottom:1px solid var(--mg-b1);
  flex-shrink:0;cursor:grab;user-select:none;border-radius:16px 16px 0 0;
  background:radial-gradient(ellipse at 0% 0%,rgba(0,120,230,0.06) 0%,transparent 60%),var(--mg-panel);
}
.dsc-header:active{cursor:grabbing;}
.dsc-header-left{display:flex;align-items:center;gap:10px;flex:1;min-width:0;}
.dsc-header-info{display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;}
.dsc-header-title{font-size:15px;font-weight:700;letter-spacing:-0.2px;color:var(--mg-t1);line-height:1.2;white-space:nowrap;}
.dsc-header-sub{font-size:10px;color:var(--mg-t3);font-weight:500;line-height:1;}
.dsc-header-btns{display:flex;gap:3px;margin-left:8px;flex-shrink:0;}
.dsc-hbtn{background:none;border:none;color:var(--mg-t2);cursor:pointer;width:34px;height:34px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:16px;transition:all .18s;font-weight:600;}
.dsc-hbtn:hover{background:var(--mg-s2);color:var(--mg-t1);}
.dsc-hbtn.close-btn:hover{background:var(--mg-red-lt);color:var(--mg-red);}
#dsc-min{position:relative;}
#dsc-min::before,#dsc-min::after{content:'';position:absolute;left:50%;top:50%;border-radius:2px;transition:all .18s ease;}
#dsc-min[data-state='open']::before{width:10px;height:2px;background:currentColor;transform:translate(-50%,-50%);}
#dsc-min[data-state='open']::after{display:none;}
#dsc-min[data-state='closed']::before{width:9px;height:9px;background:transparent;border:1.8px solid currentColor;border-radius:2px;transform:translate(-50%,-50%);}
#dsc-min[data-state='closed']::after{display:none;}

/* WELCOME INLINE */
.dsc-welcome-inline{padding:9px 16px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);}
.dsc-welcome-av{width:32px;height:32px;border-radius:50%;background:var(--mg-blue);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;flex-shrink:0;}
.dsc-welcome-txt{font-size:13px;color:var(--mg-t2);font-weight:500;}
.dsc-welcome-name{font-weight:700;font-size:13px;color:var(--mg-blue);}
.dsc-welcome-sub{font-size:10px;color:var(--mg-t3);margin-top:1px;}

/* WELCOME TOAST */
@keyframes toast-enter{0%{opacity:0;transform:translate(-50%,-50%) scale(0.82) translateY(24px);}65%{opacity:1;transform:translate(-50%,-50%) scale(1.04) translateY(-4px);}100%{opacity:1;transform:translate(-50%,-50%) scale(1) translateY(0);}}
@keyframes toast-exit{0%{opacity:1;transform:translate(-50%,-50%) scale(1);}100%{opacity:0;transform:translate(-50%,-50%) scale(0.94) translateY(-20px);}}
.dsc-welcome-toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.82) translateY(24px);background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:20px;padding:28px 44px;text-align:center;z-index:2147483647;opacity:0;pointer-events:none;box-shadow:var(--mg-shadow-lg);overflow:hidden;}
.dsc-welcome-toast::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.dsc-welcome-toast.show{animation:toast-enter .55s cubic-bezier(.34,1.56,.64,1) forwards;}
.dsc-welcome-toast.hide{animation:toast-exit .4s ease-in forwards;}
.dsc-toast-greeting{font-size:13px;color:var(--mg-t2);margin-bottom:4px;font-weight:500;}
.dsc-toast-name{font-size:26px;font-weight:800;color:var(--mg-blue);letter-spacing:-0.5px;}
.dsc-toast-brand{font-size:10px;color:var(--mg-t3);margin-top:8px;letter-spacing:1px;font-weight:600;}

/* TOKEN BAR */
.dsc-tok-bar{display:flex;align-items:center;gap:8px;padding:7px 16px;font-size:11.5px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);font-weight:600;transition:color .3s;}
.dsc-tok-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;transition:background .3s,box-shadow .3s;}
.dsc-tok-label{flex-shrink:0;white-space:nowrap;font-size:11px;}
.dsc-tok-track{flex:1;height:4px;background:var(--mg-s3);border-radius:4px;overflow:hidden;min-width:30px;}
.dsc-tok-fill{height:100%;border-radius:4px;width:100%;transition:width 1s linear,background-color .4s;}
.dsc-tok-bar.ok .dsc-tok-dot{background:var(--mg-green);box-shadow:0 0 0 3px rgba(22,163,74,0.22);}
.dsc-tok-bar.ok .dsc-tok-fill{background:var(--mg-green);}
.dsc-tok-bar.ok{color:var(--mg-t2);}
.dsc-tok-bar.w .dsc-tok-dot{background:var(--mg-orange);animation:tok-blink 1.2s infinite;}
.dsc-tok-bar.w .dsc-tok-fill{background:var(--mg-orange);}
.dsc-tok-bar.w{color:var(--mg-orange);}
.dsc-tok-bar.ex .dsc-tok-dot{background:var(--mg-red);animation:tok-blink .7s infinite;}
.dsc-tok-bar.ex .dsc-tok-fill{background:var(--mg-red);}
.dsc-tok-bar.ex{color:var(--mg-red);}
@keyframes tok-blink{0%,100%{opacity:1}50%{opacity:.15}}

/* BODY */
.dsc-body{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:9px;background:var(--mg-bg);}

/* CARDS */
.dsc-card{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:11px;padding:11px 13px;transition:border-color .2s,box-shadow .2s;box-shadow:0 1px 3px rgba(0,0,0,0.08);}
.dsc-card:hover{border-color:var(--mg-b2);box-shadow:0 2px 10px rgba(0,0,0,0.12);}
.dsc-card-label{font-size:10.5px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:8px;}

/* TUTORIAL (estilo gemco-desc do solicitar) */
.dsc-tutorial{
  background:rgba(0,120,230,0.07);
  border:1px solid rgba(0,120,230,0.14);
  border-radius:8px;padding:9px 12px;margin-bottom:8px;
  font-size:11.5px;color:var(--mg-t2);line-height:1.6;
}
.dsc-tutorial strong{color:var(--mg-blue);font-weight:700;}
.dsc-tutorial-example{
  display:inline-block;margin-top:4px;font-family:var(--mg-mono);font-size:11px;
  background:var(--mg-panel);border:1px solid rgba(0,120,230,0.18);
  border-radius:5px;padding:3px 9px;color:var(--mg-t1);
}

/* HINTS */
.dsc-hints{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;}
.dsc-hint{font-size:10.5px;color:var(--mg-t3);background:var(--mg-s2);border:1px solid var(--mg-b1);border-radius:5px;padding:3px 9px;font-family:var(--mg-mono);cursor:pointer;transition:all .18s;}
.dsc-hint:hover{border-color:var(--mg-blue);color:var(--mg-blue);background:rgba(0,120,230,0.08);}

/* TEXTAREA */
.dsc-ta{width:100%;background:var(--mg-s1);border:1.5px solid var(--mg-b1);border-radius:9px;color:var(--mg-t1);font-size:12.5px;font-family:var(--mg-mono);padding:9px 11px;box-sizing:border-box;resize:vertical;outline:none;line-height:1.7;transition:border-color .2s,box-shadow .2s,background .2s;min-height:90px;}
.dsc-ta:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);background:var(--mg-panel);}
.dsc-ta::placeholder{color:var(--mg-t3);}

/* BOTÃO INICIAR */
.dsc-btn-run-wrap{position:relative;display:flex;justify-content:center;align-items:center;border:none;background:transparent;cursor:pointer;width:100%;padding:0;overflow:hidden;border-radius:999px;isolation:isolate;}
.dsc-btn-run-inner{position:relative;z-index:1;letter-spacing:1.5px;font-weight:700;font-size:13px;background:var(--mg-blue);border-radius:999px;color:white;padding:11px 20px;font-family:var(--mg-font);width:100%;text-align:center;display:flex;align-items:center;justify-content:center;gap:0;transition:background .22s,transform .15s,box-shadow .22s;box-shadow:0 2px 12px rgba(0,120,230,0.30);}
.dsc-btn-run-wrap:hover .dsc-btn-run-inner{background:var(--mg-blue2);box-shadow:0 4px 18px rgba(0,120,230,0.38);transform:translateY(-1px);}
.dsc-btn-run-wrap:active .dsc-btn-run-inner{transform:translateY(0);box-shadow:0 1px 6px rgba(0,120,230,0.18);}
.dsc-btn-run-svg{width:0;overflow:hidden;opacity:0;transition:width .25s ease,opacity .25s ease,margin-left .25s ease;flex-shrink:0;display:inline-flex;vertical-align:middle;}
.dsc-btn-run-wrap:hover .dsc-btn-run-svg{width:20px;opacity:1;margin-left:8px;}

/* BOTÃO PARAR */
.dsc-stop-section{padding:0 12px 8px;flex-shrink:0;border-bottom:1px solid var(--mg-b1);display:none;}
.dsc-stop-section.active{display:block;}
.dsc-btn-stop-wrap{position:relative;border-radius:6px;width:100%;height:40px;cursor:pointer;display:none;align-items:center;border:1px solid #cc0000;background-color:#e50000;overflow:hidden;transition:all .3s;box-sizing:border-box;flex-shrink:0;}
.dsc-btn-stop-wrap .dsc-stop-text{transform:translateX(30px);color:#fff;font-weight:600;font-size:11px;font-family:var(--mg-font);letter-spacing:1.5px;transition:all .3s;white-space:nowrap;flex:1;text-align:center;padding-right:40px;}
.dsc-btn-stop-wrap .dsc-stop-icon{position:absolute;right:0;top:0;height:100%;width:36px;background-color:#cc0000;display:flex;align-items:center;justify-content:center;transition:all .3s;}
.dsc-btn-stop-wrap .dsc-stop-svg{width:18px;height:18px;}
.dsc-btn-stop-wrap:hover{background:#cc0000;}
.dsc-btn-stop-wrap:hover .dsc-stop-text{color:transparent;}
.dsc-btn-stop-wrap:hover .dsc-stop-icon{width:100%;}
.dsc-btn-stop-wrap:active .dsc-stop-icon{background-color:#b20000;}

/* ═══ TYPEWRITER ═══ */
.dsc-typewriter-wrap{display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 0;}
.dsc-typewriter-wrap.active{display:flex;}
.dsc-typewriter{
  --blue:#5C86FF;--blue-dark:#275EFE;--key:#fff;
  --paper:#EEF0FD;--text:#D3D4EC;--tool:#FBC56C;--duration:3s;
  position:relative;
  animation:bounce05 var(--duration) linear infinite;
  transform-origin:center bottom;
}
.dsc-typewriter .tw-slide{width:92px;height:20px;border-radius:3px;margin-left:14px;transform:translateX(14px);background:linear-gradient(var(--blue),var(--blue-dark));animation:slide05 var(--duration) ease infinite;}
.dsc-typewriter .tw-slide::before,.dsc-typewriter .tw-slide::after,.dsc-typewriter .tw-slide i::before{content:"";position:absolute;background:var(--tool);}
.dsc-typewriter .tw-slide::before{width:2px;height:8px;top:6px;left:100%;}
.dsc-typewriter .tw-slide::after{left:94px;top:3px;height:14px;width:6px;border-radius:3px;}
.dsc-typewriter .tw-slide i{display:block;position:absolute;right:100%;width:6px;height:4px;top:4px;background:var(--tool);}
.dsc-typewriter .tw-slide i::before{right:100%;top:-2px;width:4px;border-radius:2px;height:14px;}
.dsc-typewriter .tw-paper{position:absolute;left:24px;top:-26px;width:40px;height:46px;border-radius:5px;background:var(--paper);transform:translateY(46px);animation:paper05 var(--duration) linear infinite;}
.dsc-typewriter .tw-paper::before{content:"";position:absolute;left:6px;right:6px;top:7px;border-radius:2px;height:4px;transform:scaleY(0.8);background:var(--text);box-shadow:0 12px 0 var(--text),0 24px 0 var(--text),0 36px 0 var(--text);}
.dsc-typewriter .tw-keyboard{width:120px;height:56px;margin-top:-10px;z-index:1;position:relative;}
.dsc-typewriter .tw-keyboard::before,.dsc-typewriter .tw-keyboard::after{content:"";position:absolute;}
.dsc-typewriter .tw-keyboard::before{top:0;left:0;right:0;bottom:0;border-radius:7px;background:linear-gradient(135deg,var(--blue),var(--blue-dark));transform:perspective(10px) rotateX(2deg);transform-origin:50% 100%;}
.dsc-typewriter .tw-keyboard::after{left:2px;top:25px;width:11px;height:4px;border-radius:2px;box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);animation:keyboard05 var(--duration) linear infinite;}
.dsc-tw-spinner{display:flex;align-items:center;justify-content:center;gap:0;font-size:11px;font-weight:600;color:var(--mg-t2);font-family:var(--mg-font);height:20px;overflow:hidden;width:100%;}
.dsc-tw-spinner-track{position:relative;overflow:hidden;height:20px;-webkit-mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);}
.dsc-tw-word{display:block;height:20px;line-height:20px;padding-left:5px;color:var(--mg-blue);font-weight:700;animation:tw-spin 4s infinite;}
@keyframes tw-spin{10%{transform:translateY(-102%);}25%{transform:translateY(-100%);}35%{transform:translateY(-202%);}50%{transform:translateY(-200%);}60%{transform:translateY(-302%);}75%{transform:translateY(-300%);}85%{transform:translateY(-402%);}100%{transform:translateY(-400%);}}
@keyframes bounce05{85%,92%,100%{transform:translateY(0);}89%{transform:translateY(-4px);}95%{transform:translateY(2px);}}
@keyframes slide05{5%{transform:translateX(14px);}15%,30%{transform:translateX(6px);}40%,55%{transform:translateX(0);}65%,70%{transform:translateX(-4px);}80%,89%{transform:translateX(-12px);}100%{transform:translateX(14px);}}
@keyframes paper05{5%{transform:translateY(46px);}20%,30%{transform:translateY(34px);}40%,55%{transform:translateY(22px);}65%,70%{transform:translateY(10px);}80%,85%{transform:translateY(0);}92%,100%{transform:translateY(46px);}}
@keyframes keyboard05{
  5%,12%,21%,30%,39%,48%,57%,66%,75%,84%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  9%{box-shadow:15px 2px 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  18%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 2px 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  27%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 12px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  36%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 12px 0 var(--key),60px 12px 0 var(--key),68px 12px 0 var(--key),83px 10px 0 var(--key);}
  45%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 2px 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  54%{box-shadow:15px 0 0 var(--key),30px 2px 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  63%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 12px 0 var(--key);}
  72%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 2px 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
  81%{box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 12px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);}
}

/* STATUS / PROGRESS */
.dsc-divider{height:1px;background:var(--mg-b1);margin:1px 0;}
.dsc-status{font-size:11.5px;color:var(--mg-t3);text-align:center;padding:5px 0;min-height:24px;transition:color .3s;font-weight:500;}
.dsc-status.on{color:var(--mg-blue);}
.dsc-progress-wrap{height:3px;background:var(--mg-s2);border-radius:4px;overflow:hidden;display:none;}
.dsc-progress-wrap.on{display:block;}
.dsc-progress-bar{height:100%;background:var(--mg-blue);border-radius:4px;transition:width .4s cubic-bezier(.4,0,.2,1);width:0%;}

/* LOG */
.dsc-log-section{border-top:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-panel);}
.dsc-log-header{display:flex;align-items:center;justify-content:space-between;padding:8px 14px 7px;cursor:pointer;user-select:none;}
.dsc-log-title{font-size:10px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;display:flex;align-items:center;gap:7px;}
.dsc-log-count{background:var(--mg-s2);color:var(--mg-blue);font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;border:1px solid rgba(0,120,230,0.12);}
.dsc-log-clear{background:none;border:none;color:var(--mg-t3);font-size:10.5px;cursor:pointer;padding:2px 8px;border-radius:5px;font-family:var(--mg-font);font-weight:600;transition:all .18s;}
.dsc-log-clear:hover{color:var(--mg-red);background:var(--mg-red-lt);}
.dsc-log-body{max-height:120px;overflow-y:auto;padding:3px 12px 10px;}
.dsc-log-entry{font-size:11px;font-family:var(--mg-mono);padding:2px 0 2px 8px;border-left:2px solid;margin-bottom:2px;line-height:1.5;animation:log-in .2s ease;}
@keyframes log-in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:translateX(0)}}
.dsc-log-entry.info{border-color:rgba(0,120,230,.35);color:#2a6fb8;}
.dsc-log-entry.ok{border-color:rgba(22,163,74,.35);color:var(--mg-green);}
.dsc-log-entry.warn{border-color:rgba(217,119,6,.35);color:var(--mg-orange);}
.dsc-log-entry.err{border-color:rgba(220,38,38,.45);color:var(--mg-red);}

/* MODAL */
.aa-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);z-index:2147483647;display:flex;align-items:center;justify-content:center;animation:ov-in .2s ease;}
@keyframes ov-in{from{opacity:0}to{opacity:1}}
.aa-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:24px 22px 20px;max-width:400px;width:92%;box-shadow:var(--mg-shadow-lg);animation:modal-pop .25s cubic-bezier(.34,1.56,.64,1);overflow:hidden;position:relative;}
.aa-modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
@keyframes modal-pop{from{opacity:0;transform:scale(.92) translateY(12px)}to{opacity:1;transform:scale(1) translateY(0)}}
.aa-res-modal{max-width:460px;width:95%;}
.aa-m-ico{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;}.aa-m-ico svg{width:36px;height:36px;}
.aa-m-ttl{font-size:15px;font-weight:800;text-align:center;margin-bottom:7px;letter-spacing:-0.3px;}
.aa-m-msg{font-size:11.5px;color:var(--mg-t2);text-align:center;line-height:1.7;margin-bottom:16px;white-space:pre-line;}
.aa-m-btns{display:flex;gap:7px;margin-top:4px;}
.aa-mb{flex:1;padding:11px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:11px;cursor:pointer;transition:all .22s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden;letter-spacing:.3px;}
.aa-mb::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.13) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none;transition:none;}
.aa-mb:hover::after{transform:translateX(120%);transition:transform .55s ease;}
.aa-mb.p{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}
.aa-mb.p:hover{background:var(--mg-blue2);transform:translateY(-1px);box-shadow:0 5px 20px rgba(77,166,255,.38);}
.aa-mb.s{background:var(--mg-s2);border:1px solid var(--mg-b1);color:var(--mg-t2);}
.aa-mb.s:hover{border-color:var(--mg-b2);background:var(--mg-s3);box-shadow:0 2px 10px rgba(0,0,0,.25);}
.aa-mb.d{background:var(--mg-red-lt);border:1px solid rgba(220,38,38,.2);color:var(--mg-red);}
.aa-mb.d:hover{background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.45);box-shadow:0 0 0 3px rgba(248,113,113,.1),0 4px 14px rgba(248,113,113,.18);}
.aa-res-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;}
.aa-res-cell{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:10px;padding:10px 5px;text-align:center;}
.aa-res-val{font-size:22px;font-weight:800;font-family:var(--mg-mono);}
.aa-res-lbl{font-size:8px;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;font-weight:700;}
.aa-rtable{width:100%;border-collapse:collapse;font-size:10.5px;}
.aa-rtable thead th{text-align:left;color:var(--mg-t3);font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:5px 8px;border-bottom:1px solid var(--mg-b1);}
.aa-rtable tbody td{padding:6px 8px;border-bottom:1px solid var(--mg-b1);color:var(--mg-t1);}
.aa-rtable tbody tr.ok td{background:rgba(22,163,74,.04);}
.aa-rtable tbody tr.fail td{background:rgba(220,38,38,.04);}
.tag-ok{color:var(--mg-green);font-weight:700;font-size:9.5px;background:var(--mg-green-lt);padding:2px 7px;border-radius:4px;}
.tag-fail{color:var(--mg-red);font-weight:700;font-size:9.5px;background:var(--mg-red-lt);padding:2px 7px;border-radius:4px;}

/* MODAL FINAL */
.aa-final-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:0;max-width:460px;width:95%;box-shadow:0 24px 80px rgba(0,0,0,0.22);animation:modal-pop .3s cubic-bezier(.34,1.56,.64,1);overflow:hidden;color:var(--mg-t1);}
.aa-final-header{background:linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%);padding:20px 22px 18px;text-align:center;position:relative;}
.aa-final-header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.aa-final-emoji{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}.aa-final-emoji svg{width:40px;height:40px;}
.aa-final-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:3px;}
.aa-final-subtitle{font-size:11px;color:rgba(255,255,255,0.72);font-weight:500;}
.aa-final-name{font-weight:800;color:#fff;}
.aa-final-body{padding:18px 20px;}
.aa-rating-section{text-align:center;padding:12px 0 2px;border-top:1px solid var(--mg-b1);margin-top:8px;}
.aa-rating-label{font-size:10px;color:var(--mg-t2);margin-bottom:8px;font-weight:500;}
.aa-rating{display:inline-flex;flex-direction:row-reverse;gap:3px;}
.aa-rating input{display:none;}
.aa-rating label{font-size:28px;cursor:pointer;color:#9aa0b8;transition:color .12s ease,transform .18s cubic-bezier(.34,1.56,.64,1);display:inline-block;line-height:1;}
.aa-rating label::before{content:"★";}
.aa-rating label:hover,.aa-rating label:hover ~ label{color:#fbbf24;transform:scale(1.22);}
.aa-rating input:checked ~ label{color:#f59e0b;}
.aa-rating input:checked + label{animation:star-pop .28s cubic-bezier(.34,1.56,.64,1);}
@keyframes star-pop{0%{transform:scale(0.6);}60%{transform:scale(1.45);}100%{transform:scale(1.22);}}
.aa-rating-thanks{font-size:10px;color:var(--mg-blue);margin-top:7px;min-height:16px;font-weight:600;}
.aa-final-btns{display:flex;gap:7px;margin-top:14px;}

@keyframes panel-appear{from{opacity:0;transform:translateY(16px) scale(0.97);}to{opacity:1;transform:translateY(0) scale(1);}}
#__dsc__:not(.off){animation:panel-appear .35s cubic-bezier(.34,1.56,.64,1);}

/* ═══════════════════════════════════════════════════════════ */
/* MODULE: SOLICITAR ATIVOS (__sol__)                          */
/* ═══════════════════════════════════════════════════════════ */
#__sol__ *,#__sol__ *::before,#__sol__ *::after{box-sizing:border-box;}
#__sol__ ::-webkit-scrollbar{width:4px;}
#__sol__ ::-webkit-scrollbar-track{background:transparent;}
#__sol__ ::-webkit-scrollbar-thumb{background:var(--mg-s3);border-radius:10px;}

/* ═══ PANEL ═══ */
#__sol__{
  position:fixed;top:16px;right:16px;
  width:540px;
  height:auto;
  max-height:calc(100vh - 32px);
  background:var(--mg-panel);
  border:1px solid var(--mg-b1);border-radius:16px;
  font-family:var(--mg-font);color:var(--mg-t1);
  z-index:2147483646;
  display:flex;flex-direction:column;
  box-shadow:var(--mg-shadow-lg);
  overflow:hidden;
  will-change:max-height;
  transition:max-height .34s cubic-bezier(.4,0,.2,1),
             opacity .28s ease,
             transform .28s cubic-bezier(.4,0,.2,1);
}
#__sol__.off{opacity:0;pointer-events:none;transform:scale(0.96) translateY(8px);}
/* Fix 1: barinha RGB fica DENTRO do border-radius */
#__sol__::before{
  content:'';position:absolute;top:0;left:0;right:0;height:3px;
  background:var(--mg-grad);z-index:5;
  border-radius:16px 16px 0 0;
  /* clip garante que não vaza para fora */
  overflow:hidden;
}

/* MINIMIZED — pill compacta, sem cortar nada */
#__sol__.minimized{
  max-height:64px !important;
  border-radius:26px !important;
}
/* esconde tudo menos header */
#__sol__.minimized .sol-body,
#__sol__.minimized .sol-log-section,
#__sol__.minimized .sol-tok-bar,
#__sol__.minimized .sol-welcome-inline{opacity:0;pointer-events:none;}
/* header vira pill: sem borda inferior, borda arredondada completa */
#__sol__.minimized .sol-header{
  border-bottom:none !important;
  border-radius:26px !important;
}
/* transições suaves */
#__sol__ .sol-body,
#__sol__ .sol-log-section,
#__sol__ .sol-tok-bar,
#__sol__ .sol-welcome-inline{
  transition:opacity .18s ease;
  will-change:opacity;
}
#__sol__::before{transition:none;}
#__sol_tab__{
  position:fixed;bottom:24px;right:24px;width:48px;height:48px;
  background:var(--mg-blue);border:none;border-radius:50%;
  cursor:pointer;z-index:2147483645;display:none;
  align-items:center;justify-content:center;
  box-shadow:0 4px 20px rgba(0,120,230,0.38);
  transition:transform .22s cubic-bezier(.4,0,.2,1),box-shadow .22s;color:#fff;font-size:18px;
}
#__sol_tab__:hover{transform:scale(1.1);box-shadow:0 6px 28px rgba(0,120,230,0.52);}
/* pulsa ao ser exibido pelo fechar */

#__sol_tab__.popping{animation:tab-pop 1.1s cubic-bezier(.34,1.56,.64,1) forwards;}

/* ═══ HEADER SPINNER — Uiverse.io by satyamchaudharydev (exato, só prefixado) ═══ */
/* ═══ HEADER — estrutura com spinner ═══ */
.sol-header{
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 16px;border-bottom:1px solid var(--mg-b1);
  flex-shrink:0;cursor:grab;user-select:none;
  border-radius:16px 16px 0 0;
  position:relative;
  background:
    radial-gradient(ellipse at 0% 0%, rgba(0,120,230,0.07) 0%, transparent 60%),
    radial-gradient(ellipse at 100% 100%, rgba(0,200,150,0.05) 0%, transparent 55%),
    var(--mg-panel);
}
.sol-header:active{cursor:grabbing;}
.sol-header-left{display:flex;align-items:center;gap:10px;flex:1;min-width:0;}

/* Fix 3: logo vai para dentro do bloco de texto, abaixo do título */
.sol-magalu-logo{
  display:flex;flex-direction:column;align-items:flex-start;
  flex-shrink:0;line-height:1;
}
.sol-magalu-logo svg{display:block;}
.sol-logo-bar{height:3px;border-radius:2px;background:var(--mg-grad);}

.sol-header-info{display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;}
.sol-header-title-row{display:flex;align-items:center;gap:6px;}
.sol-header-title{font-size:15px;font-weight:700;letter-spacing:-0.2px;color:var(--mg-t1);line-height:1.2;white-space:nowrap;}
/* Fix gear: CSS-drawn spinning gear, sempre visivel */
.sol-header-icon{
  display:inline-flex;align-items:center;justify-content:center;
  width:18px;height:18px;flex-shrink:0;
}
.sol-header-icon svg{
  animation:hdr-spin 4s linear infinite;
  transform-origin:center;
}
@keyframes hdr-spin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}
.sol-header-sub{font-size:10px;color:var(--mg-t3);font-weight:500;line-height:1;}
.sol-header-btns{display:flex;gap:3px;margin-left:8px;flex-shrink:0;}
.sol-hbtn{
  background:none;border:none;color:var(--mg-t2);cursor:pointer;
  width:34px;height:34px;border-radius:7px;
  display:flex;align-items:center;justify-content:center;
  font-size:16px;transition:all .18s;font-weight:600;
}
.sol-hbtn:hover{background:var(--mg-s2);color:var(--mg-t1);}
.sol-hbtn.close-btn:hover{background:var(--mg-red-lt);color:var(--mg-red);}

/* ícone minimizar — linha e quadrado feitos em CSS puro */
#sol-min{position:relative;}
#sol-min::before,#sol-min::after{
  content:'';position:absolute;left:50%;top:50%;
  border-radius:2px;
  transition:all .18s ease;
}
/* estado open: traço horizontal (minimizar) */
#sol-min[data-state='open']::before{
  width:10px;height:2px;
  background:currentColor;
  transform:translate(-50%,-50%);
}
#sol-min[data-state='open']::after{display:none;}
/* estado closed: quadrado (restaurar) */
#sol-min[data-state='closed']::before{
  width:9px;height:9px;
  background:transparent;
  border:1.8px solid currentColor;
  border-radius:2px;
  transform:translate(-50%,-50%);
}
#sol-min[data-state='closed']::after{display:none;}

/* ═══ WELCOME INLINE ═══ */
.sol-welcome-inline{
  padding:9px 16px;display:flex;align-items:center;gap:10px;
  border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);
}
.sol-welcome-av{
  width:32px;height:32px;border-radius:50%;background:var(--mg-blue);
  display:flex;align-items:center;justify-content:center;
  font-size:14px;font-weight:700;color:#fff;flex-shrink:0;
}
.sol-welcome-txt{font-size:13px;color:var(--mg-t2);font-weight:500;}
.sol-welcome-name{font-weight:700;font-size:13px;color:var(--mg-blue);}
.sol-welcome-sub{font-size:10px;color:var(--mg-t3);margin-top:1px;}

/* ═══ WELCOME TOAST ═══ */


.sol-welcome-toast{
  position:fixed;top:50%;left:50%;
  transform:translate(-50%,-50%) scale(0.82) translateY(24px);
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:20px;padding:28px 44px;text-align:center;
  z-index:2147483647;opacity:0;pointer-events:none;
  box-shadow:var(--mg-shadow-lg);overflow:hidden;
  /* sem transition — usamos animation pra controle total */
}
.sol-welcome-toast::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.sol-welcome-toast.show{
  animation:toast-enter .55s cubic-bezier(.34,1.56,.64,1) forwards;
}
.sol-welcome-toast.hide{
  animation:toast-exit .4s ease-in forwards;
}
.sol-toast-greeting{font-size:13px;color:var(--mg-t2);margin-bottom:4px;font-weight:500;}
.sol-toast-name{font-size:26px;font-weight:800;color:var(--mg-blue);letter-spacing:-0.5px;}
.sol-toast-brand{font-size:10px;color:var(--mg-t3);margin-top:8px;letter-spacing:1px;font-weight:600;}
.sol-toast-logo{margin:10px auto 0;display:flex;flex-direction:column;align-items:center;gap:3px;}

/* ═══ TOKEN BAR ═══ */
.sol-tok-bar{
  display:flex;align-items:center;gap:8px;
  padding:7px 16px;font-size:11.5px;
  border-bottom:1px solid var(--mg-b1);flex-shrink:0;
  background:var(--mg-s1);font-weight:600;
  transition:color .3s;
}
.sol-tok-dot{
  width:8px;height:8px;border-radius:50%;flex-shrink:0;
  transition:background .3s,box-shadow .3s;
}
.sol-tok-label{flex-shrink:0;white-space:nowrap;font-size:11px;}
.sol-tok-track{
  flex:1;height:4px;background:var(--mg-s3);border-radius:4px;
  overflow:hidden;min-width:30px;
}
.sol-tok-fill{
  height:100%;border-radius:4px;width:100%;
  transition:width 1s linear, background-color .4s;
}
/* States */
.sol-tok-bar.ok .sol-tok-dot{background:var(--mg-green);box-shadow:0 0 0 3px rgba(22,163,74,0.22);}
.sol-tok-bar.ok .sol-tok-fill{background:var(--mg-green);}
.sol-tok-bar.ok{color:var(--mg-t2);}
.sol-tok-bar.w .sol-tok-dot{background:var(--mg-orange);animation:tok-blink 1.2s infinite;}
.sol-tok-bar.w .sol-tok-fill{background:var(--mg-orange);}
.sol-tok-bar.w{color:var(--mg-orange);}
.sol-tok-bar.ex .sol-tok-dot{background:var(--mg-red);animation:tok-blink .7s infinite;}
.sol-tok-bar.ex .sol-tok-fill{background:var(--mg-red);}
.sol-tok-bar.ex{color:var(--mg-red);}


/* ═══ BODY — MELHORIA 5: mais compacto ═══ */
.sol-body{
  flex:1;overflow-y:auto;padding:10px 12px;
  display:flex;flex-direction:column;gap:9px;
  background:var(--mg-bg);
}

/* ═══ BLOQUEIO DE ACESSO ═══ */
.sol-access-block{display:none;}
#__sol__.sol-blocked .sol-access-block{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:16px;padding:40px 24px;flex:1;text-align:center;
  background:var(--mg-bg);
}
#__sol__.sol-blocked .sol-body,
#__sol__.sol-blocked .sol-stop-section,
#__sol__.sol-blocked .sol-log-section{display:none;}
.sol-access-icon-wrap{
  width:68px;height:68px;border-radius:50%;
  background:rgba(248,113,113,0.08);
  border:1.5px solid rgba(248,113,113,0.22);
  display:flex;align-items:center;justify-content:center;
  position:relative;
}
.sol-access-icon-wrap::before{
  content:'';position:absolute;inset:-6px;border-radius:50%;
  border:1px solid rgba(248,113,113,0.10);
}
.sol-access-icon-wrap svg{opacity:0.85;}
.sol-access-title{
  font-size:16px;font-weight:700;color:var(--mg-t1);
  letter-spacing:-0.3px;
}
.sol-access-msg{
  font-size:12px;color:var(--mg-t2);line-height:1.65;
  max-width:220px;
}
.sol-access-divider{
  width:40px;height:1px;background:var(--mg-b1);
}
.sol-access-label{
  font-size:10px;color:var(--mg-t3);text-transform:uppercase;
  letter-spacing:1px;font-weight:600;
}
.sol-access-users{
  font-size:11.5px;font-weight:600;color:var(--mg-blue);
  background:rgba(77,166,255,0.07);
  border:1px solid rgba(77,166,255,0.18);
  border-radius:999px;padding:7px 18px;
  font-family:var(--mg-mono);letter-spacing:0.3px;
}

/* ═══ CARDS ═══ */
.sol-card{
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:11px;padding:11px 13px;
  transition:border-color .2s,box-shadow .2s;
  box-shadow:0 1px 3px rgba(0,0,0,0.08);
}
.sol-card:hover{border-color:var(--mg-b2);box-shadow:0 2px 10px rgba(0,0,0,0.12);}
.sol-card-label{font-size:10.5px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:8px;}

/* ═══ SELETOR MODO ═══ */
.sol-modo-selector{
  position:relative;display:flex;flex-wrap:wrap;
  border-radius:7px;background:var(--mg-s2);
  box-shadow:0 0 0 1px rgba(0,0,0,0.08);
  padding:3px;margin-bottom:10px;
}
.sol-modo-radio{flex:1 1 auto;text-align:center;}
.sol-modo-radio input{display:none;}
.sol-modo-radio .sol-modo-name{
  display:flex;cursor:pointer;align-items:center;justify-content:center;
  border-radius:5px;border:none;padding:7px 0;
  font-size:11.5px;font-weight:500;color:var(--mg-t2);
  font-family:var(--mg-font);
  transition:all .15s ease-in-out;
}
.sol-modo-radio input:checked + .sol-modo-name{
  background:rgba(255,255,255,0.7);font-weight:700;color:var(--mg-blue);
  box-shadow:0 1px 6px rgba(0,0,0,0.12);
  position:relative;
  animation:modo-select .3s ease;
}
.sol-modo-radio:hover .sol-modo-name{background:rgba(255,255,255,0.35);}
@keyframes modo-select{0%{transform:scale(0.95);}50%{transform:scale(1.05);}100%{transform:scale(1);}}
.sol-modo-radio input:checked + .sol-modo-name::before,
.sol-modo-radio input:checked + .sol-modo-name::after{
  content:"";position:absolute;width:4px;height:4px;
  border-radius:50%;background:var(--mg-blue);opacity:0;
  animation:modo-particles .5s ease forwards;
}
.sol-modo-radio input:checked + .sol-modo-name::before{top:-8px;left:50%;transform:translateX(-50%);--direction:-10px;}
.sol-modo-radio input:checked + .sol-modo-name::after{bottom:-8px;left:50%;transform:translateX(-50%);--direction:10px;}
@keyframes modo-particles{0%{opacity:0;transform:translateX(-50%) translateY(0);}50%{opacity:1;}100%{opacity:0;transform:translateX(-50%) translateY(var(--direction));}}

/* ═══ GEMCO DESC — compacto ═══ */
.sol-gemco-desc{
  background:rgba(0,120,230,0.08);
  border:1px solid rgba(0,120,230,0.14);
  border-radius:8px;padding:9px 12px;margin-bottom:8px;
  font-size:11.5px;color:var(--mg-t2);line-height:1.6;
}
.sol-gemco-desc strong{color:var(--mg-blue);font-weight:700;}
.sol-gemco-example{
  display:inline-block;margin-top:4px;font-family:var(--mg-mono);font-size:11px;
  background:var(--mg-panel);border:1px solid rgba(0,120,230,0.2);
  border-radius:5px;padding:3px 9px;color:var(--mg-t1);
}

/* ═══ TEXTAREA ═══ */
.sol-ta{
  width:100%;background:var(--mg-s1);border:1.5px solid var(--mg-b1);border-radius:9px;
  color:var(--mg-t1);font-size:12.5px;font-family:var(--mg-mono);
  padding:9px 11px;box-sizing:border-box;resize:vertical;outline:none;line-height:1.7;
  transition:border-color .2s,box-shadow .2s,background .2s;
  min-height:70px;
}
.sol-ta:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);background:var(--mg-panel);}
.sol-ta::placeholder{color:var(--mg-t3);}
.sol-hints{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;}
.sol-hint{
  font-size:10.5px;color:var(--mg-t3);background:var(--mg-s2);border:1px solid var(--mg-b1);
  border-radius:5px;padding:3px 9px;font-family:var(--mg-mono);cursor:pointer;transition:all .18s;
}
.sol-hint:hover{border-color:var(--mg-blue);color:var(--mg-blue);background:rgba(0,120,230,0.1);}

/* ═══ INPUTS / SELECTS ═══ */
.sol-row{display:flex;gap:7px;margin-bottom:7px;}
.sol-row:last-child{margin-bottom:0;}
.sol-sel-wrap{flex:1;position:relative;}
.sol-sel{
  width:100%;background:var(--mg-s1);border:1.5px solid var(--mg-b1);
  border-radius:9px;color:var(--mg-t1);font-size:12.5px;
  padding:9px 30px 9px 12px;appearance:none;outline:none;cursor:pointer;
  font-family:var(--mg-font);font-weight:500;transition:border-color .2s,box-shadow .2s;
}
.sol-sel:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);}
.sol-sa{position:absolute;right:11px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--mg-t3);font-size:10px;}
.sol-inp{
  flex:1;background:var(--mg-s1);border:1.5px solid var(--mg-b1);
  border-radius:9px;color:var(--mg-t1);font-size:12.5px;
  font-family:var(--mg-mono);font-weight:500;
  padding:9px 12px;box-sizing:border-box;outline:none;
  transition:border-color .2s,box-shadow .2s;
}
.sol-inp:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);}
.sol-inp::placeholder{color:var(--mg-t3);}

/* ═══ BOTÃO INICIAR — MELHORIA 3: corrigido ═══ */
.sol-btn-run-wrap{
  position:relative;display:flex;justify-content:center;align-items:center;
  border:none;background:transparent;cursor:pointer;
  width:100%;padding:0;overflow:hidden;border-radius:999px;
  isolation:isolate;
}
.sol-btn-run-inner{
  position:relative;z-index:1;
  letter-spacing:1.5px;font-weight:700;font-size:13px;
  background:var(--mg-blue);border-radius:999px;
  color:white;padding:11px 20px;
  font-family:var(--mg-font);
  width:100%;text-align:center;
  display:flex;align-items:center;justify-content:center;gap:0;
  transition:background .22s, transform .15s, box-shadow .22s;
  box-shadow:0 2px 12px rgba(0,120,230,0.30);
}
.sol-btn-run-wrap:hover .sol-btn-run-inner{
  background:var(--mg-blue2);
  box-shadow:0 4px 18px rgba(0,120,230,0.42);
  transform:translateY(-1px);
}
.sol-btn-run-wrap:active .sol-btn-run-inner{transform:translateY(0);box-shadow:0 1px 6px rgba(0,120,230,0.22);}
/* seta aparece no hover */
.sol-btn-run-svg{
  width:0;overflow:hidden;opacity:0;
  transition:width .25s ease, opacity .25s ease, margin-left .25s ease;
  flex-shrink:0;display:inline-flex;vertical-align:middle;
}
.sol-btn-run-wrap:hover .sol-btn-run-svg{width:20px;opacity:1;margin-left:8px;}

/* ═══ BOTÃO PARAR ═══ */
.sol-stop-section{padding:0 12px 8px;flex-shrink:0;border-bottom:1px solid var(--mg-b1);display:none;}
.sol-stop-section.active{display:block;}
.sol-btn-stop-wrap{
  position:relative;border-radius:6px;width:100%;height:40px;
  cursor:pointer;display:none;align-items:center;
  border:1px solid #cc0000;background-color:#e50000;
  overflow:hidden;transition:all .3s;box-sizing:border-box;flex-shrink:0;
}
.sol-btn-stop-wrap .sol-stop-text{
  transform:translateX(30px);color:#fff;font-weight:600;font-size:11px;
  font-family:var(--mg-font);letter-spacing:1.5px;transition:all .3s;white-space:nowrap;
  flex:1;text-align:center;padding-right:40px;
}
.sol-btn-stop-wrap .sol-stop-icon{
  position:absolute;right:0;top:0;height:100%;width:36px;
  background-color:#cc0000;display:flex;align-items:center;justify-content:center;transition:all .3s;
}
.sol-btn-stop-wrap .sol-stop-icon .sol-stop-svg{width:18px;height:18px;}
.sol-btn-stop-wrap:hover{background:#cc0000;}
.sol-btn-stop-wrap:hover .sol-stop-text{color:transparent;}
.sol-btn-stop-wrap:hover .sol-stop-icon{width:100%;transform:translateX(0);}
.sol-btn-stop-wrap:active .sol-stop-icon{background-color:#b20000;}
.sol-btn-stop-wrap:active{border-color:#b20000;}

/* ═══ TYPEWRITER (Uiverse Nawsome — original) ═══ */
.sol-typewriter-wrap{display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 0;}
.sol-typewriter-wrap.active{display:flex;}
.sol-typewriter{
  --blue:#5C86FF;--blue-dark:#275EFE;--key:#fff;
  --paper:#EEF0FD;--text:#D3D4EC;--tool:#FBC56C;--duration:3s;
  position:relative;
  animation:bounce05 var(--duration) linear infinite;
  transform-origin:center bottom;
}
.sol-typewriter .tw-slide{
  width:92px;height:20px;border-radius:3px;margin-left:14px;transform:translateX(14px);
  background:linear-gradient(var(--blue),var(--blue-dark));
  animation:slide05 var(--duration) ease infinite;
}
.sol-typewriter .tw-slide::before,.sol-typewriter .tw-slide::after,
.sol-typewriter .tw-slide i::before{content:"";position:absolute;background:var(--tool);}
.sol-typewriter .tw-slide::before{width:2px;height:8px;top:6px;left:100%;}
.sol-typewriter .tw-slide::after{left:94px;top:3px;height:14px;width:6px;border-radius:3px;}
.sol-typewriter .tw-slide i{display:block;position:absolute;right:100%;width:6px;height:4px;top:4px;background:var(--tool);}
.sol-typewriter .tw-slide i::before{right:100%;top:-2px;width:4px;border-radius:2px;height:14px;}
.sol-typewriter .tw-paper{
  position:absolute;left:24px;top:-26px;width:40px;height:46px;
  border-radius:5px;background:var(--paper);transform:translateY(46px);
  animation:paper05 var(--duration) linear infinite;
}
.sol-typewriter .tw-paper::before{
  content:"";position:absolute;left:6px;right:6px;top:7px;
  border-radius:2px;height:4px;transform:scaleY(0.8);background:var(--text);
  box-shadow:0 12px 0 var(--text),0 24px 0 var(--text),0 36px 0 var(--text);
}
.sol-typewriter .tw-keyboard{width:120px;height:56px;margin-top:-10px;z-index:1;position:relative;}
.sol-typewriter .tw-keyboard::before,.sol-typewriter .tw-keyboard::after{content:"";position:absolute;}
.sol-typewriter .tw-keyboard::before{
  top:0;left:0;right:0;bottom:0;border-radius:7px;
  background:linear-gradient(135deg,var(--blue),var(--blue-dark));
  transform:perspective(10px) rotateX(2deg);transform-origin:50% 100%;
}
.sol-typewriter .tw-keyboard::after{
  left:2px;top:25px;width:11px;height:4px;border-radius:2px;
  box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);
  animation:keyboard05 var(--duration) linear infinite;
}
/* word spinner (Uiverse kennyotsu) — adaptado ao tema */
.sol-tw-spinner{
  display:flex;align-items:center;justify-content:center;
  gap:0;
  font-size:11px;font-weight:600;color:var(--mg-t2);
  font-family:var(--mg-font);
  height:20px;overflow:hidden;
  width:100%;
}
.sol-tw-spinner-track{
  position:relative;overflow:hidden;height:20px;
  /* fade top/bottom */
  -webkit-mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);
  mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);
}
.sol-tw-word{
  display:block;height:20px;line-height:20px;
  padding-left:5px;color:var(--mg-blue);font-weight:700;
  animation:tw-spin 4s infinite;
}







/* ═══ STATUS / PROGRESS ═══ */
.sol-divider{height:1px;background:var(--mg-b1);margin:1px 0;}
.sol-status{font-size:11.5px;color:var(--mg-t3);text-align:center;padding:5px 0;min-height:24px;transition:color .3s;font-weight:500;}
.sol-status.on{color:var(--mg-blue);}
.sol-progress-wrap{height:3px;background:var(--mg-s2);border-radius:4px;overflow:hidden;display:none;}
.sol-progress-wrap.on{display:block;}
.sol-progress-bar{height:100%;background:var(--mg-blue);border-radius:4px;transition:width .4s cubic-bezier(.4,0,.2,1);width:0%;}

/* ═══ LOG — compacto ═══ */
.sol-log-section{border-top:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-panel);}
.sol-log-header{display:flex;align-items:center;justify-content:space-between;padding:8px 14px 7px;cursor:pointer;user-select:none;}
.sol-log-title{font-size:10px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;display:flex;align-items:center;gap:7px;}
.sol-log-count{background:var(--mg-s2);color:var(--mg-blue);font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;border:1px solid rgba(0,120,230,0.12);}
.sol-log-clear{background:none;border:none;color:var(--mg-t3);font-size:10.5px;cursor:pointer;padding:2px 8px;border-radius:5px;font-family:var(--mg-font);font-weight:600;transition:all .18s;}
.sol-log-clear:hover{color:var(--mg-red);background:var(--mg-red-lt);}
.sol-log-body{max-height:120px;overflow-y:auto;padding:3px 12px 10px;}
.sol-log-entry{font-size:11px;font-family:var(--mg-mono);padding:2px 0 2px 8px;border-left:2px solid;margin-bottom:2px;line-height:1.5;animation:log-in .2s ease;}

.sol-log-entry.info{border-color:rgba(0,120,230,.35);color:#2a6fb8;}
.sol-log-entry.ok{border-color:rgba(22,163,74,.35);color:var(--mg-green);}
.sol-log-entry.warn{border-color:rgba(217,119,6,.35);color:var(--mg-orange);}
.sol-log-entry.err{border-color:rgba(220,38,38,.35);color:var(--mg-red);}

/* ═══ MODAL ═══ */
.aa-ov{
  position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);
  z-index:2147483647;display:flex;align-items:center;justify-content:center;
  animation:ov-in .2s ease;
}

.aa-modal{
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:18px;padding:24px 22px 20px;max-width:400px;width:92%;
  box-shadow:var(--mg-shadow-lg);
  animation:modal-pop .25s cubic-bezier(.34,1.56,.64,1);
  overflow:hidden;position:relative;
}
.aa-modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}

.aa-res-modal{max-width:460px;width:95%;}
.aa-m-ico{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;}.aa-m-ico svg{width:36px;height:36px;}
.aa-m-ttl{font-size:15px;font-weight:800;text-align:center;margin-bottom:7px;letter-spacing:-0.3px;}
.aa-m-msg{font-size:11.5px;color:var(--mg-t2);text-align:center;line-height:1.7;margin-bottom:16px;white-space:pre-line;}
.aa-m-btns{display:flex;gap:7px;margin-top:4px;}
.aa-mb{flex:1;padding:11px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:11px;cursor:pointer;transition:all .22s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden;letter-spacing:.3px;}
.aa-mb::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.13) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none;transition:none;}
.aa-mb:hover::after{transform:translateX(120%);transition:transform .55s ease;}
.aa-mb.p{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}
.aa-mb.p:hover{background:var(--mg-blue2);transform:translateY(-1px);box-shadow:0 5px 20px rgba(77,166,255,.38);}
.aa-mb.s{background:var(--mg-s2);border:1px solid var(--mg-b1);color:var(--mg-t2);}
.aa-mb.s:hover{border-color:var(--mg-b2);background:var(--mg-s3);box-shadow:0 2px 10px rgba(0,0,0,.25);}
.aa-mb.d{background:var(--mg-red-lt);border:1px solid rgba(220,38,38,.2);color:var(--mg-red);}
.aa-mb.d:hover{background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.45);box-shadow:0 0 0 3px rgba(248,113,113,.1),0 4px 14px rgba(248,113,113,.18);}
.aa-res-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;}
.aa-res-cell{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:10px;padding:10px 5px;text-align:center;}
.aa-res-val{font-size:22px;font-weight:800;font-family:var(--mg-mono);}
.aa-res-lbl{font-size:8px;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;font-weight:700;}
.aa-rtable{width:100%;border-collapse:collapse;font-size:10.5px;}
.aa-rtable thead th{text-align:left;color:var(--mg-t3);font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:5px 8px;border-bottom:1px solid var(--mg-b1);}
.aa-rtable tbody td{padding:6px 8px;border-bottom:1px solid var(--mg-b1);color:var(--mg-t1);}
.aa-rtable tbody tr.ok td{background:rgba(22,163,74,.04);}
.aa-rtable tbody tr.fail td{background:rgba(220,38,38,.04);}
.tag-ok{color:var(--mg-green);font-weight:700;font-size:9.5px;background:var(--mg-green-lt);padding:2px 7px;border-radius:4px;}
.tag-fail{color:var(--mg-red);font-weight:700;font-size:9.5px;background:var(--mg-red-lt);padding:2px 7px;border-radius:4px;}

/* ═══ MODAL FINAL + STARS ═══ */
.aa-final-modal{
  background:var(--mg-panel);border:1px solid var(--mg-b1);
  border-radius:18px;padding:0;max-width:460px;width:95%;
  box-shadow:0 24px 80px rgba(0,0,0,0.22);
  animation:modal-pop .3s cubic-bezier(.34,1.56,.64,1);
  overflow:hidden;color:var(--mg-t1);
}
.aa-final-header{
  background:linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%);
  padding:20px 22px 18px;text-align:center;position:relative;
}
.aa-final-header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.aa-final-emoji{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}.aa-final-emoji svg{width:40px;height:40px;}
.aa-final-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:3px;}
.aa-final-subtitle{font-size:11px;color:rgba(255,255,255,0.72);font-weight:500;}
.aa-final-name{font-weight:800;color:#fff;}
.aa-final-body{padding:18px 20px;}
.aa-rating-section{text-align:center;padding:12px 0 2px;border-top:1px solid var(--mg-b1);margin-top:8px;}
.aa-rating-label{font-size:10px;color:var(--mg-t2);margin-bottom:8px;font-weight:500;}
.aa-rating{display:inline-flex;flex-direction:row-reverse;gap:3px;}
.aa-rating input{display:none;}
.aa-rating label{
  font-size:28px;cursor:pointer;color:#9aa0b8;
  transition:color .12s ease,transform .18s cubic-bezier(.34,1.56,.64,1);
  display:inline-block;line-height:1;
}
.aa-rating label::before{content:"★";}
.aa-rating label:hover,
.aa-rating label:hover ~ label{color:#fbbf24;transform:scale(1.22);}
.aa-rating input:checked ~ label{color:#f59e0b;}
.aa-rating input:checked + label{animation:star-pop .28s cubic-bezier(.34,1.56,.64,1);}

.aa-rating-thanks{font-size:10px;color:var(--mg-blue);margin-top:7px;min-height:16px;font-weight:600;}
.aa-final-btns{display:flex;gap:7px;margin-top:14px;}

/* APPEAR */

#__sol__:not(.off){animation:panel-appear .35s cubic-bezier(.34,1.56,.64,1);}

/* ═══════════════════════════════════════════════════════════ */
/* MODULE: AUTO EXPEDIÇÃO (__aa__)                             */
/* ═══════════════════════════════════════════════════════════ */
#__aa__ *,#__aa__ *::before,#__aa__ *::after{box-sizing:border-box;}
#__aa__ ::-webkit-scrollbar{width:4px;}
#__aa__ ::-webkit-scrollbar-track{background:transparent;}
#__aa__ ::-webkit-scrollbar-thumb{background:var(--mg-s3);border-radius:10px;}

/* ═══ PANEL ═══ */
#__aa__{
  position:fixed;top:16px;right:16px;
  width:540px;height:auto;
  max-height:calc(100vh - 32px);
  background:var(--mg-panel);
  border:1px solid var(--mg-b1);border-radius:16px;
  font-family:var(--mg-font);color:var(--mg-t1);
  z-index:2147483646;
  display:flex;flex-direction:column;
  box-shadow:var(--mg-shadow-lg);
  overflow:hidden;
  will-change:max-height;
  transition:max-height .34s cubic-bezier(.4,0,.2,1),
             opacity .28s ease,
             transform .28s cubic-bezier(.4,0,.2,1);
}
#__aa__.off{opacity:0;pointer-events:none;transform:scale(0.96) translateY(8px);}
#__aa__::before{
  content:'';position:absolute;top:0;left:0;right:0;height:3px;
  background:var(--mg-grad);z-index:5;
  border-radius:16px 16px 0 0;
  overflow:hidden;
}
#__aa__.minimized{max-height:64px !important;border-radius:26px !important;}
#__aa__.minimized .sol-body,
#__aa__.minimized .sol-log-section,
#__aa__.minimized .sol-tok-bar,
#__aa__.minimized .sol-welcome-inline{opacity:0;pointer-events:none;}
#__aa__.minimized .sol-header{border-bottom:none !important;border-radius:26px !important;}
#__aa__ .sol-body,
#__aa__ .sol-log-section,
#__aa__ .sol-tok-bar,
#__aa__ .sol-welcome-inline{transition:opacity .18s ease;will-change:opacity;}

/* FAB */
#__aa_tab__{
  position:fixed;bottom:24px;right:24px;width:48px;height:48px;
  background:var(--mg-blue);border:none;border-radius:50%;
  cursor:pointer;z-index:2147483645;display:none;
  align-items:center;justify-content:center;
  box-shadow:0 4px 20px rgba(0,120,230,0.38);
  transition:transform .22s cubic-bezier(.4,0,.2,1),box-shadow .22s;color:#fff;font-size:18px;
}
#__aa_tab__:hover{transform:scale(1.1);box-shadow:0 6px 28px rgba(0,120,230,0.52);}

#__aa_tab__.popping{animation:tab-pop 1.1s cubic-bezier(.34,1.56,.64,1) forwards;}
#exp-min{position:relative;}
#exp-min::before,#exp-min::after{content:'';position:absolute;left:50%;top:50%;border-radius:2px;transition:all .18s ease;}
#exp-min[data-state='open']::before{width:10px;height:2px;background:currentColor;transform:translate(-50%,-50%);}
#exp-min[data-state='open']::after{display:none;}
#exp-min[data-state='closed']::before{width:9px;height:9px;background:transparent;border:1.8px solid currentColor;border-radius:2px;transform:translate(-50%,-50%);}
#exp-min[data-state='closed']::after{display:none;}

/* ═══ HEADER ═══ */
.sol-header{
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 16px;border-bottom:1px solid var(--mg-b1);
  flex-shrink:0;cursor:grab;user-select:none;
  border-radius:16px 16px 0 0;position:relative;
  background:radial-gradient(ellipse at 0% 0%,rgba(0,120,230,0.07) 0%,transparent 60%),
    radial-gradient(ellipse at 100% 100%,rgba(0,200,150,0.05) 0%,transparent 55%),var(--mg-panel);
}
.sol-header:active{cursor:grabbing;}
.sol-header-left{display:flex;align-items:center;gap:10px;flex:1;min-width:0;}
.sol-header-info{display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;}
.sol-header-title-row{display:flex;align-items:center;gap:6px;}
.sol-header-title{font-size:15px;font-weight:700;letter-spacing:-0.2px;color:var(--mg-t1);line-height:1.2;white-space:nowrap;}
.sol-header-sub{font-size:10px;color:var(--mg-t3);font-weight:500;line-height:1;}
.sol-header-btns{display:flex;gap:3px;margin-left:8px;flex-shrink:0;}
.sol-hbtn{background:none;border:none;color:var(--mg-t2);cursor:pointer;width:34px;height:34px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:16px;transition:all .18s;font-weight:600;}
.sol-hbtn:hover{background:var(--mg-s2);color:var(--mg-t1);}
.sol-hbtn.close-btn:hover{background:var(--mg-red-lt);color:var(--mg-red);}
#sol-min{position:relative;}
#sol-min::before,#sol-min::after{content:'';position:absolute;left:50%;top:50%;border-radius:2px;transition:all .18s ease;}
#sol-min[data-state='open']::before{width:10px;height:2px;background:currentColor;transform:translate(-50%,-50%);}
#sol-min[data-state='open']::after{display:none;}
#sol-min[data-state='closed']::before{width:9px;height:9px;background:transparent;border:1.8px solid currentColor;border-radius:2px;transform:translate(-50%,-50%);}
#sol-min[data-state='closed']::after{display:none;}

/* ═══ MAGALU LOGO BAR ═══ */
.sol-magalu-logo{display:flex;flex-direction:column;align-items:flex-start;flex-shrink:0;line-height:1;gap:0;}
.sol-magalu-logo svg{display:block;}
.sol-logo-bar{height:3px;border-radius:2px;background:var(--mg-grad);}

/* ═══ WELCOME INLINE ═══ */
.sol-welcome-inline{padding:9px 16px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);}
.sol-welcome-av{width:32px;height:32px;border-radius:50%;background:var(--mg-blue);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;flex-shrink:0;}
.sol-welcome-txt{font-size:13px;color:var(--mg-t2);font-weight:500;}
.sol-welcome-name{font-weight:700;font-size:13px;color:var(--mg-blue);}
.sol-welcome-sub{font-size:10px;color:var(--mg-t3);margin-top:1px;}

/* ═══ WELCOME TOAST ═══ */


.sol-welcome-toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.82) translateY(24px);background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:20px;padding:28px 44px;text-align:center;z-index:2147483647;opacity:0;pointer-events:none;box-shadow:var(--mg-shadow-lg);overflow:hidden;}
.sol-welcome-toast::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.sol-welcome-toast.show{animation:toast-enter .55s cubic-bezier(.34,1.56,.64,1) forwards;}
.sol-welcome-toast.hide{animation:toast-exit .4s ease-in forwards;}
.sol-toast-greeting{font-size:13px;color:var(--mg-t2);margin-bottom:4px;font-weight:500;}
.sol-toast-name{font-size:26px;font-weight:800;color:var(--mg-blue);letter-spacing:-0.5px;}
.sol-toast-brand{font-size:10px;color:var(--mg-t3);margin-top:8px;letter-spacing:1px;font-weight:600;}
.sol-toast-logo{margin:10px auto 0;display:flex;flex-direction:column;align-items:center;gap:3px;}

/* ═══ TOKEN BAR ═══ */
.sol-tok-bar{display:flex;align-items:center;gap:8px;padding:7px 16px;font-size:11.5px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);font-weight:600;transition:color .3s;}
.sol-tok-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;transition:background .3s,box-shadow .3s;}
.sol-tok-label{flex-shrink:0;white-space:nowrap;font-size:11px;}
.sol-tok-track{flex:1;height:4px;background:var(--mg-s3);border-radius:4px;overflow:hidden;min-width:30px;}
.sol-tok-fill{height:100%;border-radius:4px;width:100%;transition:width 1s linear,background-color .4s;}
.sol-tok-bar.ok .sol-tok-dot{background:var(--mg-green);box-shadow:0 0 0 3px rgba(22,163,74,0.22);}
.sol-tok-bar.ok .sol-tok-fill{background:var(--mg-green);}
.sol-tok-bar.ok{color:var(--mg-t2);}
.sol-tok-bar.w .sol-tok-dot{background:var(--mg-orange);animation:tok-blink 1.2s infinite;}
.sol-tok-bar.w .sol-tok-fill{background:var(--mg-orange);}
.sol-tok-bar.w{color:var(--mg-orange);}
.sol-tok-bar.ex .sol-tok-dot{background:var(--mg-red);animation:tok-blink .7s infinite;}
.sol-tok-bar.ex .sol-tok-fill{background:var(--mg-red);}
.sol-tok-bar.ex{color:var(--mg-red);}


/* ═══ BODY ═══ */
.sol-body{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:9px;background:var(--mg-bg);}

/* ═══ CARDS ═══ */
.sol-card{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:11px;padding:11px 13px;transition:border-color .2s,box-shadow .2s;box-shadow:0 1px 3px rgba(0,0,0,0.08);}
.sol-card:hover{border-color:var(--mg-b2);box-shadow:0 2px 10px rgba(0,0,0,0.12);}
.sol-card-label{font-size:10.5px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:8px;}

/* ═══ MODO SELECTOR (pills) ═══ */
.sol-modo-selector{position:relative;display:flex;flex-wrap:wrap;border-radius:7px;background:var(--mg-s2);box-shadow:0 0 0 1px rgba(0,0,0,0.08);padding:3px;margin-bottom:10px;}
.sol-modo-radio{flex:1 1 auto;text-align:center;}
.sol-modo-radio input{display:none;}
.sol-modo-radio .sol-modo-name{display:flex;cursor:pointer;align-items:center;justify-content:center;border-radius:5px;border:none;padding:7px 0;font-size:11.5px;font-weight:500;color:var(--mg-t2);font-family:var(--mg-font);transition:all .15s ease-in-out;}
.sol-modo-radio input:checked + .sol-modo-name{background:rgba(255,255,255,0.7);font-weight:700;color:var(--mg-blue);box-shadow:0 1px 6px rgba(0,0,0,0.12);position:relative;animation:modo-select .3s ease;}
.sol-modo-radio:hover .sol-modo-name{background:rgba(255,255,255,0.35);}
@keyframes modo-select{0%{transform:scale(0.95);}50%{transform:scale(1.05);}100%{transform:scale(1);}}
.sol-modo-radio input:checked + .sol-modo-name::before,.sol-modo-radio input:checked + .sol-modo-name::after{content:"";position:absolute;width:4px;height:4px;border-radius:50%;background:var(--mg-blue);opacity:0;animation:modo-particles .5s ease forwards;}
.sol-modo-radio input:checked + .sol-modo-name::before{top:-8px;left:50%;transform:translateX(-50%);--direction:-10px;}
.sol-modo-radio input:checked + .sol-modo-name::after{bottom:-8px;left:50%;transform:translateX(-50%);--direction:10px;}
@keyframes modo-particles{0%{opacity:0;transform:translateX(-50%) translateY(0);}50%{opacity:1;}100%{opacity:0;transform:translateX(-50%) translateY(var(--direction));}}

/* ═══ MODO DESC ═══ */
.sol-modo-desc{background:rgba(0,120,230,0.08);border:1px solid rgba(0,120,230,0.14);border-radius:8px;padding:9px 12px;margin-bottom:8px;font-size:11.5px;color:var(--mg-t2);line-height:1.6;}
.sol-modo-desc strong{color:var(--mg-blue);font-weight:700;}
.sol-gemco-example{display:inline-block;margin-top:4px;font-family:var(--mg-mono);font-size:11px;background:var(--mg-panel);border:1px solid rgba(0,120,230,0.2);border-radius:5px;padding:3px 9px;color:var(--mg-t1);}

/* ═══ TEXTAREA ═══ */
.sol-ta{width:100%;background:var(--mg-s1);border:1.5px solid var(--mg-b1);border-radius:9px;color:var(--mg-t1);font-size:12.5px;font-family:var(--mg-mono);padding:9px 11px;box-sizing:border-box;resize:vertical;outline:none;line-height:1.7;transition:border-color .2s,box-shadow .2s,background .2s;min-height:70px;}
.sol-ta:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);background:var(--mg-panel);}
.sol-ta::placeholder{color:var(--mg-t3);}

/* ═══ BOTÃO INICIAR ═══ */
.sol-btn-run-wrap{position:relative;display:flex;justify-content:center;align-items:center;border:none;background:transparent;cursor:pointer;width:100%;padding:0;overflow:hidden;border-radius:999px;isolation:isolate;}
.sol-btn-run-inner{position:relative;z-index:1;letter-spacing:1.5px;font-weight:700;font-size:13px;background:var(--mg-blue);border-radius:999px;color:white;padding:11px 20px;font-family:var(--mg-font);width:100%;text-align:center;display:flex;align-items:center;justify-content:center;gap:0;transition:background .22s,transform .15s,box-shadow .22s;box-shadow:0 2px 12px rgba(0,120,230,0.30);}
.sol-btn-run-wrap:hover .sol-btn-run-inner{background:var(--mg-blue2);box-shadow:0 4px 18px rgba(0,120,230,0.42);transform:translateY(-1px);}
.sol-btn-run-wrap:active .sol-btn-run-inner{transform:translateY(0);box-shadow:0 1px 6px rgba(0,120,230,0.22);}
.sol-btn-run-svg{width:0;overflow:hidden;opacity:0;transition:width .25s ease,opacity .25s ease,margin-left .25s ease;flex-shrink:0;display:inline-flex;vertical-align:middle;}
.sol-btn-run-wrap:hover .sol-btn-run-svg{width:20px;opacity:1;margin-left:8px;}

/* ═══ BOTÃO PARAR ═══ */
.sol-stop-section{padding:0 0 8px;flex-shrink:0;display:none;}
.sol-stop-section.active{display:block;}
.sol-btn-stop-wrap{position:relative;border-radius:6px;width:100%;height:40px;cursor:pointer;display:flex;align-items:center;border:1px solid #cc0000;background-color:#e50000;overflow:hidden;transition:all .3s;box-sizing:border-box;flex-shrink:0;}
.sol-btn-stop-wrap .sol-stop-text{transform:translateX(30px);color:#fff;font-weight:600;font-size:11px;font-family:var(--mg-font);letter-spacing:1.5px;transition:all .3s;white-space:nowrap;flex:1;text-align:center;padding-right:40px;}
.sol-btn-stop-wrap .sol-stop-icon{position:absolute;right:0;top:0;height:100%;width:36px;background-color:#cc0000;display:flex;align-items:center;justify-content:center;transition:all .3s;}
.sol-btn-stop-wrap .sol-stop-icon .sol-stop-svg{width:18px;height:18px;}
.sol-btn-stop-wrap:hover{background:#cc0000;}
.sol-btn-stop-wrap:hover .sol-stop-text{color:transparent;}
.sol-btn-stop-wrap:hover .sol-stop-icon{width:100%;transform:translateX(0);}
.sol-btn-stop-wrap:active .sol-stop-icon{background-color:#b20000;}
.sol-btn-stop-wrap:active{border-color:#b20000;}

/* ═══ TYPEWRITER ═══ */
.sol-typewriter-wrap{display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 0;}
.sol-typewriter-wrap.active{display:flex;}
.sol-typewriter{--blue:#5C86FF;--blue-dark:#275EFE;--key:#fff;--paper:#EEF0FD;--text:#D3D4EC;--tool:#FBC56C;--duration:3s;position:relative;animation:bounce05 var(--duration) linear infinite;transform-origin:center bottom;}
.sol-typewriter .tw-slide{width:92px;height:20px;border-radius:3px;margin-left:14px;transform:translateX(14px);background:linear-gradient(var(--blue),var(--blue-dark));animation:slide05 var(--duration) ease infinite;}
.sol-typewriter .tw-slide::before,.sol-typewriter .tw-slide::after,.sol-typewriter .tw-slide i::before{content:"";position:absolute;background:var(--tool);}
.sol-typewriter .tw-slide::before{width:2px;height:8px;top:6px;left:100%;}
.sol-typewriter .tw-slide::after{left:94px;top:3px;height:14px;width:6px;border-radius:3px;}
.sol-typewriter .tw-slide i{display:block;position:absolute;right:100%;width:6px;height:4px;top:4px;background:var(--tool);}
.sol-typewriter .tw-slide i::before{right:100%;top:-2px;width:4px;border-radius:2px;height:14px;}
.sol-typewriter .tw-paper{position:absolute;left:24px;top:-26px;width:40px;height:46px;border-radius:5px;background:var(--paper);transform:translateY(46px);animation:paper05 var(--duration) linear infinite;}
.sol-typewriter .tw-paper::before{content:"";position:absolute;left:6px;right:6px;top:7px;border-radius:2px;height:4px;transform:scaleY(0.8);background:var(--text);box-shadow:0 12px 0 var(--text),0 24px 0 var(--text),0 36px 0 var(--text);}
.sol-typewriter .tw-keyboard{width:120px;height:56px;margin-top:-10px;z-index:1;position:relative;}
.sol-typewriter .tw-keyboard::before,.sol-typewriter .tw-keyboard::after{content:"";position:absolute;}
.sol-typewriter .tw-keyboard::before{top:0;left:0;right:0;bottom:0;border-radius:7px;background:linear-gradient(135deg,var(--blue),var(--blue-dark));transform:perspective(10px) rotateX(2deg);transform-origin:50% 100%;}
.sol-typewriter .tw-keyboard::after{left:2px;top:25px;width:11px;height:4px;border-radius:2px;box-shadow:15px 0 0 var(--key),30px 0 0 var(--key),45px 0 0 var(--key),60px 0 0 var(--key),75px 0 0 var(--key),90px 0 0 var(--key),22px 10px 0 var(--key),37px 10px 0 var(--key),52px 10px 0 var(--key),60px 10px 0 var(--key),68px 10px 0 var(--key),83px 10px 0 var(--key);animation:keyboard05 var(--duration) linear infinite;}
.sol-tw-spinner{display:flex;align-items:center;justify-content:center;gap:0;font-size:11px;font-weight:600;color:var(--mg-t2);font-family:var(--mg-font);height:20px;overflow:hidden;width:100%;}
.sol-tw-spinner-track{position:relative;overflow:hidden;height:20px;-webkit-mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);mask-image:linear-gradient(transparent 0%,#000 20%,#000 80%,transparent 100%);}
.sol-tw-word{display:block;height:20px;line-height:20px;padding-left:5px;color:var(--mg-blue);font-weight:700;animation:tw-spin 4s infinite;}






/* ═══ STATUS / PROGRESS ═══ */
.sol-divider{height:1px;background:var(--mg-b1);margin:1px 0;}
.sol-status{font-size:11.5px;color:var(--mg-t3);text-align:center;padding:5px 0;min-height:24px;transition:color .3s;font-weight:500;}
.sol-status.on{color:var(--mg-blue);}
.sol-progress-wrap{height:3px;background:var(--mg-s2);border-radius:4px;overflow:hidden;display:none;}
.sol-progress-wrap.on{display:block;}
.sol-progress-bar{height:100%;background:var(--mg-blue);border-radius:4px;transition:width .4s cubic-bezier(.4,0,.2,1);width:0%;}

/* ═══ BOTÃO E-MAILS ═══ */
.sol-btn-email{width:100%;padding:9px;border-radius:9px;border:1.5px solid var(--mg-b1);background:var(--mg-s1);color:var(--mg-t2);font-family:var(--mg-font);font-size:12px;font-weight:600;cursor:pointer;transition:all .18s;}
.sol-btn-email:hover{border-color:var(--mg-b2);color:var(--mg-t1);background:var(--mg-s2);}

/* ═══ LOG ═══ */
.sol-log-section{border-top:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-panel);}
.sol-log-header{display:flex;align-items:center;justify-content:space-between;padding:8px 14px 7px;cursor:pointer;user-select:none;}
.sol-log-title{font-size:10px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;display:flex;align-items:center;gap:7px;}
.sol-log-count{background:var(--mg-s2);color:var(--mg-blue);font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;border:1px solid rgba(0,120,230,0.12);}
.sol-log-clear{background:none;border:none;color:var(--mg-t3);font-size:10.5px;cursor:pointer;padding:2px 8px;border-radius:5px;font-family:var(--mg-font);font-weight:600;transition:all .18s;}
.sol-log-clear:hover{color:var(--mg-red);background:var(--mg-red-lt);}
.sol-log-body{max-height:120px;overflow-y:auto;padding:3px 12px 10px;}
.sol-log-entry{font-size:11px;font-family:var(--mg-mono);padding:2px 0 2px 8px;border-left:2px solid;margin-bottom:2px;line-height:1.5;animation:log-in .2s ease;}

.sol-log-entry.info{border-color:rgba(0,120,230,.35);color:#2a6fb8;}
.sol-log-entry.ok{border-color:rgba(22,163,74,.35);color:var(--mg-green);}
.sol-log-entry.warn{border-color:rgba(217,119,6,.35);color:var(--mg-orange);}
.sol-log-entry.err{border-color:rgba(220,38,38,.35);color:var(--mg-red);}

/* ═══ MODAL ═══ */
.aa-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);z-index:2147483647;display:flex;align-items:center;justify-content:center;animation:ov-in .2s ease;}

.aa-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:24px 22px 20px;max-width:400px;width:92%;box-shadow:var(--mg-shadow-lg);animation:modal-pop .25s cubic-bezier(.34,1.56,.64,1);overflow:hidden;position:relative;}
.aa-modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}

.aa-res-modal{max-width:460px;width:95%;}
.aa-m-ico{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;}.aa-m-ico svg{width:36px;height:36px;}
.aa-m-ttl{font-size:15px;font-weight:800;text-align:center;margin-bottom:7px;letter-spacing:-0.3px;}
.aa-m-msg{font-size:11.5px;color:var(--mg-t2);text-align:center;line-height:1.7;margin-bottom:16px;white-space:pre-line;}
.aa-m-det{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:7px;padding:8px 10px;font-size:10.5px;font-family:var(--mg-mono);color:var(--mg-t3);margin-bottom:14px;max-height:80px;overflow-y:auto;white-space:pre-wrap;}
.aa-m-inp{width:100%;padding:10px 11px;background:var(--mg-s1);border:1.5px solid var(--mg-b1);border-radius:8px;color:var(--mg-t1);font-size:13px;font-family:var(--mg-mono);margin-bottom:13px;box-sizing:border-box;outline:none;transition:border-color .2s;}
.aa-m-inp:focus{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);}
.aa-m-btns{display:flex;gap:7px;margin-top:4px;}
.aa-mb{flex:1;padding:11px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:11px;cursor:pointer;transition:all .22s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden;letter-spacing:.3px;}
.aa-mb::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.13) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none;transition:none;}
.aa-mb:hover::after{transform:translateX(120%);transition:transform .55s ease;}
.aa-mb.p{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}
.aa-mb.p:hover{background:var(--mg-blue2);transform:translateY(-1px);box-shadow:0 5px 20px rgba(77,166,255,.38);}
.aa-mb.s{background:var(--mg-s2);border:1px solid var(--mg-b1);color:var(--mg-t2);}
.aa-mb.s:hover{border-color:var(--mg-b2);background:var(--mg-s3);box-shadow:0 2px 10px rgba(0,0,0,.25);}
.aa-mb.d{background:var(--mg-red-lt);border:1px solid rgba(220,38,38,.2);color:var(--mg-red);}
.aa-mb.d:hover{background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.45);box-shadow:0 0 0 3px rgba(248,113,113,.1),0 4px 14px rgba(248,113,113,.18);}
.aa-res-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;}
.aa-res-cell{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:10px;padding:10px 5px;text-align:center;}
.aa-res-val{font-size:22px;font-weight:800;font-family:var(--mg-mono);}
.aa-res-lbl{font-size:8px;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;font-weight:700;}
.aa-rtable{width:100%;border-collapse:collapse;font-size:10.5px;}
.aa-rtable thead th{text-align:left;color:var(--mg-t3);font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:5px 8px;border-bottom:1px solid var(--mg-b1);}
.aa-rtable tbody td{padding:6px 8px;border-bottom:1px solid var(--mg-b1);color:var(--mg-t1);}
.aa-rtable tbody tr.ok td{background:rgba(22,163,74,.04);}
.aa-rtable tbody tr.fail td{background:rgba(220,38,38,.04);}
.tag-ok{color:var(--mg-green);font-weight:700;font-size:9.5px;background:var(--mg-green-lt);padding:2px 7px;border-radius:4px;}
.tag-fail{color:var(--mg-red);font-weight:700;font-size:9.5px;background:var(--mg-red-lt);padding:2px 7px;border-radius:4px;}
.aa-res-tip{font-size:11px;color:var(--mg-t2);text-align:center;margin-bottom:12px;line-height:1.5;}
.aa-list-item{padding:10px 12px;border-radius:8px;border:1px solid var(--mg-b1);background:var(--mg-s1);color:var(--mg-t1);cursor:pointer;text-align:left;font-family:var(--mg-font);font-size:12.5px;transition:all .15s;width:100%;box-sizing:border-box;margin-bottom:5px;}
.aa-list-item:hover{border-color:var(--mg-b2);background:var(--mg-s2);}
.aa-list-item strong{color:var(--mg-blue);}
.aa-list-item span{color:var(--mg-t3);font-size:11px;}
.aa-list-item small{display:block;color:var(--mg-t3);font-size:10.5px;font-family:var(--mg-mono);margin-top:2px;}

/* ═══ MODAL FINAL + STARS ═══ */
.aa-final-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:0;max-width:460px;width:95%;box-shadow:0 24px 80px rgba(0,0,0,0.22);animation:modal-pop .3s cubic-bezier(.34,1.56,.64,1);overflow:hidden;color:var(--mg-t1);}
.aa-final-header{background:linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%);padding:20px 22px 18px;text-align:center;position:relative;}
.aa-final-header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.aa-final-emoji{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}.aa-final-emoji svg{width:40px;height:40px;}
.aa-final-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:3px;}
.aa-final-subtitle{font-size:11px;color:rgba(255,255,255,0.72);font-weight:500;}
.aa-final-body{padding:18px 20px;}
.aa-final-sec{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:12px;}
.aa-final-row{display:flex;justify-content:space-between;align-items:center;padding:3px 0;border-bottom:1px solid rgba(0,0,0,0.06);}
.aa-final-row:last-child{border-bottom:none;}
.aa-final-k{color:var(--mg-t3);}
.aa-final-v{font-weight:600;color:var(--mg-t1);}
.aa-rating-section{text-align:center;padding:12px 0 2px;border-top:1px solid var(--mg-b1);margin-top:8px;}
.aa-rating-label{font-size:10px;color:var(--mg-t2);margin-bottom:8px;font-weight:500;}
.aa-rating{display:inline-flex;flex-direction:row-reverse;gap:3px;}
.aa-rating input{display:none;}
.aa-rating label{font-size:28px;cursor:pointer;color:#9aa0b8;transition:color .12s ease,transform .18s cubic-bezier(.34,1.56,.64,1);display:inline-block;line-height:1;}
.aa-rating label::before{content:"★";}
.aa-rating label:hover,.aa-rating label:hover ~ label{color:#fbbf24;transform:scale(1.22);}
.aa-rating input:checked ~ label{color:#f59e0b;}
.aa-rating input:checked + label{animation:star-pop .28s cubic-bezier(.34,1.56,.64,1);}

.aa-rating-thanks{font-size:10px;color:var(--mg-blue);margin-top:7px;min-height:16px;font-weight:600;}
.aa-final-btns{display:flex;gap:7px;margin-top:14px;}

/* APPEAR */

#__aa__:not(.off){animation:panel-appear .35s cubic-bezier(.34,1.56,.64,1);}

/* ═══════════════════════════════════════════════════════════ */
/* MODULE: CONFIRMA ABA (__caba__)                             */
/* ═══════════════════════════════════════════════════════════ */
#__caba__ *,#__caba__ *::before,#__caba__ *::after{box-sizing:border-box;}#__caba__ ::-webkit-scrollbar{width:5px;}#__caba__ ::-webkit-scrollbar-track{background:transparent;}#__caba__ ::-webkit-scrollbar-thumb{background:var(--mg-s3);border-radius:10px;}
#__caba__{position:fixed;top:16px;right:16px;width:540px;max-height:calc(100vh - 32px);background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:16px;font-family:var(--mg-font);color:var(--mg-t1);z-index:2147483646;display:flex;flex-direction:column;box-shadow:var(--mg-shadow-lg);overflow:hidden;transition:max-height .34s,opacity .28s,transform .28s;}
#__caba__.off{opacity:0;pointer-events:none;transform:scale(0.96) translateY(8px);}#__caba__::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);z-index:5;border-radius:16px 16px 0 0;overflow:hidden;}
#__caba__.minimized{max-height:64px!important;border-radius:26px!important;}#__caba__.minimized .caba-body,#__caba__.minimized .caba-log-section,#__caba__.minimized .sol-tok-bar,#__caba__.minimized .sol-welcome-inline{opacity:0;pointer-events:none;}#__caba__.minimized .sol-header{border-bottom:none!important;border-radius:26px!important;}
#__caba__ .caba-body,#__caba__ .caba-log-section,#__caba__ .sol-tok-bar,#__caba__ .sol-welcome-inline{transition:opacity .18s ease;}
#__caba_tab__{position:fixed;bottom:24px;right:24px;width:48px;height:48px;background:var(--mg-blue);border:none;border-radius:50%;cursor:pointer;z-index:2147483645;display:none;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(0,120,230,0.38);transition:transform .22s,box-shadow .22s;color:#fff;font-size:18px;}#__caba_tab__:hover{transform:scale(1.1);}#__caba_tab__.popping{animation:tab-pop 1.1s cubic-bezier(.34,1.56,.64,1) forwards;}
.sol-header{display:flex;align-items:center;justify-content:space-between;padding:10px 16px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;cursor:grab;user-select:none;border-radius:16px 16px 0 0;position:relative;background:radial-gradient(ellipse at 0% 0%,rgba(0,120,230,0.07) 0%,transparent 60%),radial-gradient(ellipse at 100% 100%,rgba(0,200,150,0.05) 0%,transparent 55%),var(--mg-panel);}.sol-header:active{cursor:grabbing;}.sol-header-left{display:flex;align-items:center;gap:10px;flex:1;}.sol-header-info{display:flex;flex-direction:column;gap:3px;}.sol-header-title{font-size:15px;font-weight:700;letter-spacing:-0.2px;}.sol-header-sub{font-size:10px;color:var(--mg-t3);font-weight:500;}.sol-header-btns{display:flex;gap:3px;margin-left:8px;flex-shrink:0;}.sol-hbtn{background:none;border:none;color:var(--mg-t2);cursor:pointer;width:34px;height:34px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:16px;transition:all .18s;font-weight:600;}.sol-hbtn:hover{background:var(--mg-s2);color:var(--mg-t1);}.sol-hbtn.close-btn:hover{background:var(--mg-red-lt);color:var(--mg-red);}#caba-min{position:relative;}#caba-min::before,#caba-min::after{content:'';position:absolute;left:50%;top:50%;border-radius:2px;transition:all .18s ease;}#caba-min[data-state='open']::before{width:10px;height:2px;background:currentColor;transform:translate(-50%,-50%);}#caba-min[data-state='open']::after{display:none;}#caba-min[data-state='closed']::before{width:9px;height:9px;background:transparent;border:1.8px solid currentColor;border-radius:2px;transform:translate(-50%,-50%);}#caba-min[data-state='closed']::after{display:none;}
.sol-welcome-inline{padding:9px 16px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);}.sol-welcome-av{width:32px;height:32px;border-radius:50%;background:var(--mg-blue);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;flex-shrink:0;}.sol-welcome-txt{font-size:13px;color:var(--mg-t2);font-weight:500;}.sol-welcome-name{font-weight:700;color:var(--mg-blue);}.sol-welcome-sub{font-size:10px;color:var(--mg-t3);margin-top:1px;}
.caba-welcome-toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(0.82) translateY(24px);background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:20px;padding:28px 44px;text-align:center;z-index:2147483647;opacity:0;pointer-events:none;box-shadow:var(--mg-shadow-lg);overflow:hidden;}.caba-welcome-toast::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}.caba-welcome-toast.show{animation:toast-enter .55s cubic-bezier(.34,1.56,.64,1) forwards;}.caba-welcome-toast.hide{animation:toast-exit .4s ease-in forwards;}
.sol-tok-bar{display:flex;align-items:center;gap:8px;padding:7px 16px;font-size:11.5px;border-bottom:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-s1);font-weight:600;transition:color .3s;}.sol-tok-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;transition:background .3s,box-shadow .3s;}.sol-tok-label{flex-shrink:0;white-space:nowrap;font-size:11px;}.sol-tok-track{flex:1;height:4px;background:var(--mg-s3);border-radius:4px;overflow:hidden;min-width:30px;}.sol-tok-fill{height:100%;border-radius:4px;width:100%;transition:width 1s linear,background-color .4s;}.sol-tok-bar.ok .sol-tok-dot{background:var(--mg-green);box-shadow:0 0 0 3px rgba(22,163,74,0.22);}.sol-tok-bar.ok .sol-tok-fill{background:var(--mg-green);}.sol-tok-bar.ok{color:var(--mg-t2);}.sol-tok-bar.w .sol-tok-dot{background:var(--mg-orange);animation:tok-blink 1.2s infinite;}.sol-tok-bar.w .sol-tok-fill{background:var(--mg-orange);}.sol-tok-bar.w{color:var(--mg-orange);}.sol-tok-bar.ex .sol-tok-dot{background:var(--mg-red);animation:tok-blink .7s infinite;}.sol-tok-bar.ex .sol-tok-fill{background:var(--mg-red);}.sol-tok-bar.ex{color:var(--mg-red);}
.caba-body{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px;background:var(--mg-bg);}.caba-card{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:12px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,0.08);}.caba-card-label{font-size:12px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:10px;display:flex;align-items:center;gap:6px;}
.caba-ico{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex-shrink:0;}.caba-ico.blue{color:var(--mg-blue);}.caba-ico.green{color:var(--mg-green);}.caba-ico.orange{color:var(--mg-orange);}.caba-ico.muted{color:var(--mg-t3);}
.caba-cd-list{display:flex;flex-direction:column;gap:7px;}.caba-cd-item{display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-radius:10px;cursor:pointer;background:var(--mg-s1);border:1px solid var(--mg-b1);transition:all .18s;}.caba-cd-item:hover{border-color:var(--mg-blue);background:rgba(0,120,230,0.06);}.caba-cd-name{font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px;}.caba-cd-badge{font-size:11px;font-weight:700;padding:4px 10px;border-radius:12px;}.caba-cd-badge.pending{background:var(--mg-orange);color:#fff;}.caba-cd-badge.ok{background:var(--mg-green);color:#fff;}.caba-cd-badge.none{background:var(--mg-s3);color:#fff;}
.caba-back{font-size:12px;color:var(--mg-blue);cursor:pointer;font-weight:600;display:flex;align-items:center;gap:4px;margin-bottom:6px;}.caba-back:hover{text-decoration:underline;}.caba-empty{text-align:center;padding:24px 10px;color:var(--mg-t3);font-size:13px;font-weight:500;}.caba-empty-icon{margin-bottom:8px;}.caba-loading{text-align:center;padding:20px;color:var(--mg-t3);font-size:12px;font-weight:600;}@keyframes caba-pulse{0%,100%{opacity:0.4}50%{opacity:1}}.caba-loading span{animation:caba-pulse 1.2s infinite;}
.caba-acc{border:1px solid var(--mg-b1);border-radius:10px;overflow:hidden;margin-bottom:6px;background:var(--mg-panel);}.caba-acc-header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;cursor:pointer;transition:background .15s;user-select:none;}.caba-acc-header:hover{background:rgba(0,120,230,0.04);}.caba-acc-left{display:flex;align-items:center;gap:8px;flex:1;min-width:0;}.caba-acc-id{font-size:14px;font-weight:700;}.caba-acc-date{font-size:10.5px;color:var(--mg-t3);font-weight:500;}.caba-acc-right{display:flex;align-items:center;gap:8px;}.caba-acc-summary{font-size:10px;font-weight:700;padding:3px 10px;border-radius:12px;}.caba-acc-summary.complete{background:var(--mg-green-lt);color:var(--mg-green);}.caba-acc-summary.partial{background:rgba(0,120,230,0.1);color:var(--mg-blue);}.caba-acc-summary.pending{background:rgba(217,119,6,0.12);color:var(--mg-orange);}.caba-acc-chevron{transition:transform .2s;color:var(--mg-t3);}.caba-acc.open .caba-acc-chevron{transform:rotate(180deg);}.caba-acc-body{display:none;padding:0 14px 14px;border-top:1px solid var(--mg-b1);}.caba-acc.open .caba-acc-body{display:block;}
.caba-fil{background:var(--mg-s1);border:1px solid var(--mg-b1);border-radius:9px;padding:11px 13px;margin-top:8px;}.caba-fil-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;}.caba-fil-num{font-size:13px;font-weight:700;display:flex;align-items:center;gap:6px;}.caba-fil-badge{font-size:10px;font-weight:700;padding:3px 10px;border-radius:10px;display:flex;align-items:center;gap:4px;}.caba-fil-badge.pendente{background:rgba(217,119,6,0.15);color:var(--mg-orange);}.caba-fil-badge.recebido{background:rgba(0,120,230,0.12);color:var(--mg-blue);}.caba-fil-badge.enviado{background:var(--mg-green-lt);color:var(--mg-green);}.caba-fil-user{font-size:10.5px;color:var(--mg-t3);display:flex;align-items:center;gap:4px;margin-top:3px;font-weight:500;}
.caba-asset{font-size:12px;color:var(--mg-t2);line-height:1.7;padding:5px 0;border-bottom:1px solid rgba(0,0,0,0.05);}.caba-asset:last-child{border-bottom:none;}.caba-asset-name{font-weight:600;color:var(--mg-t1);font-size:13px;}.caba-asset-cat{font-size:10px;color:var(--mg-t3);}.caba-asset-meta{font-size:11px;color:var(--mg-t3);font-family:var(--mg-mono);}
.caba-status-bar{padding:10px 14px;border-radius:9px;margin:8px 0;font-size:12px;font-weight:600;display:flex;align-items:center;gap:8px;}.caba-status-bar.green{background:var(--mg-green-lt);border:1px solid rgba(22,163,74,0.2);color:var(--mg-green);}.caba-status-bar.blue{background:rgba(0,120,230,0.08);border:1px solid rgba(0,120,230,0.18);color:var(--mg-blue);}.caba-status-bar.orange{background:rgba(217,119,6,0.08);border:1px solid rgba(217,119,6,0.18);color:var(--mg-orange);}
.caba-btn{padding:10px 16px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:12px;cursor:pointer;transition:all .18s;width:100%;text-align:center;}.caba-btn.primary{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}.caba-btn.primary:hover{background:var(--mg-blue2);transform:translateY(-1px);}.caba-btn.success{background:var(--mg-green);color:#fff;}.caba-btn.success:hover{background:#15803d;transform:translateY(-1px);}.caba-btn.ghost{background:var(--mg-s2);color:var(--mg-t2);border:1px solid var(--mg-b1);}.caba-btn.ghost:hover{border-color:var(--mg-b2);}.caba-btn.sm{padding:7px 12px;font-size:10.5px;width:auto;border-radius:7px;}.caba-btn:disabled{opacity:0.5;cursor:not-allowed;transform:none!important;}
.caba-search{display:flex;align-items:center;gap:8px;margin-bottom:10px;background:var(--mg-s1);border:1.5px solid var(--mg-b1);border-radius:9px;padding:0 12px;transition:border-color .2s;}.caba-search:focus-within{border-color:var(--mg-blue);box-shadow:0 0 0 3px rgba(0,120,230,0.12);}.caba-search input{border:none;background:none;outline:none;font-family:var(--mg-font);font-size:12.5px;padding:9px 0;flex:1;color:var(--mg-t1);font-weight:500;}.caba-search input::placeholder{color:var(--mg-t3);}
.caba-log-section{border-top:1px solid var(--mg-b1);flex-shrink:0;background:var(--mg-panel);}.caba-log-header{display:flex;align-items:center;justify-content:space-between;padding:8px 14px 7px;cursor:pointer;user-select:none;}.caba-log-title{font-size:10px;font-weight:700;color:var(--mg-t3);text-transform:uppercase;letter-spacing:1.5px;display:flex;align-items:center;gap:7px;}.caba-log-count{background:var(--mg-s2);color:var(--mg-blue);font-size:10px;font-weight:700;padding:1px 7px;border-radius:10px;}.caba-log-clear{background:none;border:none;color:var(--mg-t3);font-size:10.5px;cursor:pointer;padding:2px 8px;border-radius:5px;font-family:var(--mg-font);font-weight:600;transition:all .18s;}.caba-log-clear:hover{color:var(--mg-red);background:var(--mg-red-lt);}.caba-log-body{max-height:90px;overflow-y:auto;padding:3px 12px 10px;}.caba-log-entry{font-size:11px;font-family:var(--mg-mono);padding:2px 0 2px 8px;border-left:2px solid;margin-bottom:2px;line-height:1.5;animation:log-in .2s ease;}.caba-log-entry.info{border-color:rgba(0,120,230,.35);color:#2a6fb8;}.caba-log-entry.ok{border-color:rgba(22,163,74,.35);color:var(--mg-green);}.caba-log-entry.warn{border-color:rgba(217,119,6,.35);color:var(--mg-orange);}.caba-log-entry.err{border-color:rgba(220,38,38,.35);color:var(--mg-red);}
#__caba__:not(.off){animation:panel-appear .35s cubic-bezier(.34,1.56,.64,1);}
.caba-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);z-index:2147483647;display:flex;align-items:center;justify-content:center;animation:ov-in .2s ease;}
.caba-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:24px 22px 20px;max-width:400px;width:92%;box-shadow:var(--mg-shadow-lg);animation:modal-pop .25s cubic-bezier(.34,1.56,.64,1);overflow:hidden;position:relative;}
.caba-modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--mg-grad);}

.caba-m-ico{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;}.caba-m-ico svg{width:36px;height:36px;}.caba-m-ttl{font-size:15px;font-weight:800;text-align:center;margin-bottom:7px;letter-spacing:-0.3px;}.caba-m-msg{font-size:11.5px;color:var(--mg-t2);text-align:center;line-height:1.7;margin-bottom:16px;white-space:pre-line;}.caba-m-btns{display:flex;gap:7px;margin-top:4px;}
.caba-mb{flex:1;padding:11px;border-radius:9px;border:none;font-family:var(--mg-font);font-weight:700;font-size:11.5px;cursor:pointer;transition:all .18s;}.caba-mb.p{background:var(--mg-blue);color:#fff;box-shadow:0 2px 10px rgba(0,120,230,0.22);}.caba-mb.p:hover{background:var(--mg-blue2);transform:translateY(-1px);}.caba-mb.s{background:var(--mg-s2);border:1px solid var(--mg-b1);color:var(--mg-t2);}.caba-mb.s:hover{border-color:var(--mg-b2);background:var(--mg-s3);}.caba-mb.g{background:var(--mg-green);color:#fff;}.caba-mb.g:hover{background:#15803d;transform:translateY(-1px);}
.caba-final-modal{background:var(--mg-panel);border:1px solid var(--mg-b1);border-radius:18px;padding:0;max-width:420px;width:94%;box-shadow:0 24px 80px rgba(0,0,0,0.22);animation:modal-pop .3s cubic-bezier(.34,1.56,.64,1);overflow:hidden;}
.caba-final-header{background:linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%);padding:20px 22px 18px;text-align:center;position:relative;}.caba-final-header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:var(--mg-grad);}
.caba-final-emoji{height:44px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}.caba-final-emoji svg{width:40px;height:40px;}.caba-final-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:3px;}.caba-final-subtitle{font-size:11px;color:rgba(255,255,255,0.72);font-weight:500;}.caba-final-name{font-weight:800;color:#fff;}.caba-final-body{padding:18px 20px;}
.caba-rating-section{text-align:center;padding:12px 0 2px;border-top:1px solid var(--mg-b1);margin-top:8px;}.caba-rating-label{font-size:10px;color:var(--mg-t2);margin-bottom:8px;font-weight:500;}.caba-rating{display:inline-flex;flex-direction:row-reverse;gap:3px;}.caba-rating input{display:none;}.caba-rating label{font-size:28px;cursor:pointer;color:#9aa0b8;transition:color .12s ease,transform .18s cubic-bezier(.34,1.56,.64,1);display:inline-block;line-height:1;}.caba-rating label::before{content:"★";}.caba-rating label:hover,.caba-rating label:hover~label{color:#fbbf24;transform:scale(1.22);}.caba-rating input:checked~label{color:#f59e0b;}.caba-rating input:checked+label{animation:star-pop .28s cubic-bezier(.34,1.56,.64,1);}.caba-rating-thanks{font-size:10px;color:var(--mg-blue);margin-top:7px;min-height:16px;font-weight:600;}.caba-final-btns{display:flex;gap:7px;margin-top:14px;}
`;
  document.head.appendChild(s);
}

// ═══════════════════════════════════════════════════════════════
//  MODULE: AUTO DESCARTE (__dsc__)
// ═══════════════════════════════════════════════════════════════

// ─── DSC State + injector API ─────────────────────────────────
const API='https://gestao-ativos-api.magazineluiza.com.br';
const S={running:false,stop:false,results:[],startTime:null};

// ═══ API — delega pro injector.js (world: MAIN) ═══════
function cmdInjector(cmd,payload){
  return new Promise(function(resolve,reject){
    const id='cmd_'+Math.random().toString(36).slice(2);
    function handler(e){
      if(e.detail.id!==id)return;
      window.removeEventListener('__dsc_cmd_res__',handler);
      if(e.detail.error)reject(new Error(e.detail.error));
      else resolve(e.detail.data);
    }
    window.addEventListener('__dsc_cmd_res__',handler);
    window.dispatchEvent(new CustomEvent('__dsc_cmd__',{detail:{id,cmd,payload}}));
    setTimeout(()=>{
      window.removeEventListener('__dsc_cmd_res__',handler);
      reject(new Error('Timeout na comunicação com injector'));
    },30000);
  });
}

async function buscarAtivo(serial,placa,branch){
  return cmdInjector('buscar',{serial,placa,branch});
}


// ─── DSC Parse + Logic ────────────────────────────────────────
function parseLinhas(text){
  const result=[];
  text.split('\n').forEach(function(line){
    line=line.trim();if(!line)return;
    const parts=line.split(/\s+/);
    if(parts.length>=2){
      result.push({placa:parts[0],serial:parts[1],raw:line});
    } else if(parts.length===1){
      const v=parts[0];
      if(/^\d{1,8}$/.test(v)){result.push({placa:v,serial:'',raw:line});}
      else{result.push({placa:'',serial:v,raw:line});}
    }
  });
  return result;
}

// ═══ LÓGICA PRINCIPAL ════════════════════════════════
async function startDsc(){
  const raw=document.getElementById('dsc-ta').value||'';
  const branch='0038';
  const linhas=parseLinhas(raw);

  if(!getTok()){
    await modal({tipo:'err',icone:ICONS.lock,titulo:'Token não capturado',mensagem:'Faça qualquer ação no site primeiro.',btns:[{t:'Ok',v:'ok',cls:'p'}]});return;
  }
  if(!linhas.length){
    await modal({tipo:'err',icone:ICONS.edit,titulo:'Lista vazia',mensagem:'Informe ao menos um ativo:\n244927 BE091410100011215858',btns:[{t:'Ok',v:'ok',cls:'p'}]});return;
  }

  logDsc(`Buscando ${linhas.length} ativo(s)...`,'info');
  setStDsc('Buscando ativos...');setProgDsc(5);
  const encontrados=[];
  const naoEncontrados=[];

  for(let i=0;i<linhas.length;i++){
    if(S.stop)break;
    const l=linhas[i];
    setStDsc(`Buscando ${i+1}/${linhas.length}...`);
    setProgDsc(5+Math.round(i/linhas.length*40));
    const _lbl=l.placa&&l.serial?`placa+serial: ${l.placa} / ${l.serial}`:l.placa?`placa: ${l.placa}`:`serial: ${l.serial}`;
    logDsc(`Buscando ${_lbl}`,'info');
    try{
      const res=await buscarAtivo(l.serial,l.placa,branch.padStart(4,'0'));
      if(res){
        const {itemCode,asset,modo}=res;
        encontrados.push({
          itemCode:String(itemCode),
          assetId:asset.assetId,
          description:asset.description||'—',
          plateNumber:asset.plateNumber||l.placa||'',
          serialNumber:asset.serialNumber||l.serial||'',
          username:asset.username||null,
          netBookValue:asset.netBookValue||0,
          acquisitionDate:asset.acquisitionDate||null,
          modo:modo,rawLine:l.raw
        });
        logDsc(`✓ Encontrado: ${asset.description||'?'} (${modo})`,'ok');
      }else{
        naoEncontrados.push(l);
        logDsc(`✗ Não encontrado: "${l.raw}"`,'err');
      }
    }catch(e){
      naoEncontrados.push(l);
      logDsc(`✗ Erro ao buscar "${l.raw}": ${e.message}`,'err');
    }
    await sleep(150);
  }

  if(S.stop){setStDsc('Interrompido.',false);S.running=false;showBtns(false);showWorkingDsc(false);return;}

  // REMOVIDO: Envio prematuro de não-encontrados (Bug #1)
  // Agora enviado junto com os encontrados DEPOIS da confirmação

  if(!encontrados.length && !naoEncontrados.length){
    await modal({tipo:'err',icone:ICONS.search,titulo:'Nenhum ativo encontrado',mensagem:'Nenhum dos ativos informados foi localizado no sistema.',btns:[{t:'Ok',v:'ok',cls:'p'}]});
    setStDsc('Pronto.',false);setProgDsc(null);S.running=false;showBtns(false);showWorkingDsc(false);return;
  }

  let tabHtml='<table class="aa-rtable"><thead><tr><th>Patrimônio</th><th>Serial</th><th>Descrição</th><th>Encontrado por</th></tr></thead><tbody>';
  encontrados.forEach(function(a){
    tabHtml+=`<tr class="ok"><td>${a.plateNumber||'—'}</td><td style="font-size:10px">${a.serialNumber||'—'}</td><td>${a.description}</td><td><span class="tag-ok">${a.modo}</span></td></tr>`;
  });
  if(naoEncontrados.length){
    naoEncontrados.forEach(function(n){
      tabHtml+=`<tr class="fail"><td>${n.placa||'—'}</td><td style="font-size:10px">${n.serial||'—'}</td><td style="color:var(--mg-red)">Não encontrado</td><td><span class="tag-fail">—</span></td></tr>`;
    });
  }
  tabHtml+='</tbody></table>';

  const conf=await modal({
    icone:ICONS.trash,tipo:'warn',titulo:'Confirmar Descarte',wide:'aa-res-modal',
    html:`<div class="aa-res-sum">
      <div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-blue)">${linhas.length}</div><div class="aa-res-lbl">Total</div></div>
      <div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-green)">${encontrados.length}</div><div class="aa-res-lbl">Encontrados</div></div>
      <div class="aa-res-cell"><div class="aa-res-val" style="color:${naoEncontrados.length?'var(--mg-red)':'var(--mg-green)'}">${naoEncontrados.length}</div><div class="aa-res-lbl">Não achou</div></div>
    </div>
    <div style="font-size:10.5px;color:var(--mg-t3);text-align:center;margin-bottom:10px">CD${branch} · Descrição: "itens que não chegaram ao cd${branch}"</div>
    <div style="max-height:220px;overflow-y:auto;border:1px solid var(--mg-b1);border-radius:8px;margin-bottom:12px;">${tabHtml}</div>`,
    btns:[{t:'Cancelar',v:'n',cls:'d'},{t:`Descartar ${encontrados.length} ativo(s)`,v:'s',cls:'p'}]
  });
  if(conf!=='s'){setStDsc('Cancelado.',false);setProgDsc(null);S.running=false;showBtns(false);showWorkingDsc(false);return;}

  const solicitationBody={};
  encontrados.forEach(function(a){
    const key=String(a.itemCode);
    if(!solicitationBody[key])solicitationBody[key]=[];
    solicitationBody[key].push({
      assetId:a.assetId,description:a.description,
      plateNumber:a.plateNumber||'',serialNumber:a.serialNumber||'',
      username:a.username||null,netBookValue:a.netBookValue||0,
      acquisitionDate:a.acquisitionDate||null
    });
  });

  setStDsc('Criando solicitação de descarte...');setProgDsc(80);
  logDsc('Enviando solicitação de descarte...','info');
  try{
    const solId=await cmdInjector('descartar',{solicitationBody,branch});
    logDsc(`Solicitação criada #${solId} ✓`,'ok');
    S.results.push({solId,qtd:encontrados.length,status:'ok'});

    // ── Envia DESCARTADOS e NÃO ENCONTRADOS para Google Sheets (com solId real) ──
    // FIX #1: Envia TODOS os itens em uma única chamada DEPOIS da confirmação
    if(encontrados.length || naoEncontrados.length){
      await enviarDescarteParaSheets(encontrados, naoEncontrados, solId, branch);
    }

    setProgDsc(100);setTimeout(()=>setProgDsc(null),600);
    setStDsc('Descarte finalizado!',false);
    await modalResultado(solId,encontrados,naoEncontrados,branch);
  }catch(e){
    logDsc(`ERRO ao criar descarte: ${e.message}`,'err');
    await modal({tipo:'err',icone:ICONS.err,titulo:'Erro ao criar descarte',mensagem:e.message,btns:[{t:'Ok',v:'ok',cls:'p'}]});
    setStDsc('Erro.',false);setProgDsc(null);
  }
  S.running=false;showBtns(false);showWorkingDsc(false);
  const _dscTa=document.getElementById('dsc-ta');if(_dscTa)_dscTa.value='';
}

// ─── ENVIA DESCARTE PARA GOOGLE SHEETS (descarte.txt) ────────
async function enviarDescarteParaSheets(encontrados, naoEncontrados, solId, branch) {
  if (!CFG.SHEETS_URL_DESCARTE || CFG.SHEETS_URL_DESCARTE.includes('SEU_DEPLOY_ID_AQUI')) {
    logDsc('⚠ URL do Sheets de descarte não configurada. Pule esta etapa.', 'warn');
    return;
  }

  const timestamp = new Date().toISOString();
  const itens = [];

  // Itens descartados com sucesso
  encontrados.forEach(a => {
    const ident = a.serialNumber || a.plateNumber || a.serial || a.placa || '—';
    itens.push({
      identificador: ident,
      nomeItem: a.description || '—',
      status: 'DESCARTADO',
      solicitacaoId: String(solId),
      timestamp: timestamp,
      branch: branch.replace(/^0+/, '') || '38',
    });
  });

  // Itens não encontrados
  naoEncontrados.forEach(n => {
    const ident = n.raw || n.placa || n.serial || '—';
    itens.push({
      identificador: ident,
      nomeItem: '—',
      status: 'NÃO ENCONTRADO',
      solicitacaoId: '—',
      timestamp: timestamp,
      branch: branch.replace(/^0+/, '') || '38',
    });
  });

  if (itens.length === 0) {
    logDsc('Nenhum item para registrar no Sheets.', 'info');
    return;
  }

  logDsc(`📤 Enviando ${itens.length} item(s) para o Sheets...`, 'info');

  // Envia via Beacon (não espera resposta, não dá erro de CORS)
  try {
    const jsonString = JSON.stringify(itens);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = CFG.SHEETS_URL_DESCARTE.replace('/exec', '/exec?cmd=registrar');

    // Usa fetch com keepalive para requisição cross-origin
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const r = await fetch(url, {
      method: 'POST',
      mode: 'no-cors', // Ignora CORS
      headers: { 'Content-Type': 'application/json' },
      body: jsonString,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    logDsc(`✓ Requisição enviada! (${itens.length} itens)`, 'ok');
  } catch (e) {
    logDsc(`⚠ Falha ao enviar: ${e.message} (continuando...)`, 'warn');
  }
}

async function modalResultado(solId,encontrados,naoEncontrados,branch){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-final-modal aa-res-modal';
    const nome=_userName||'usuário';
    const allOk=naoEncontrados.length===0;

    let tab='<table class="aa-rtable"><thead><tr><th>Patrimônio</th><th>Serial</th><th>Descrição</th><th>Status</th></tr></thead><tbody>';
    encontrados.forEach(function(a){
      tab+=`<tr class="ok"><td>${a.plateNumber||'—'}</td><td style="font-size:10px">${a.serialNumber||'—'}</td><td>${a.description}</td><td><span class="tag-ok">Descartado</span></td></tr>`;
    });
    naoEncontrados.forEach(function(n){
      tab+=`<tr class="fail"><td>${n.placa||'—'}</td><td style="font-size:10px">${n.serial||'—'}</td><td style="color:var(--mg-red)">Não encontrado</td><td><span class="tag-fail">Pulado</span></td></tr>`;
    });
    tab+='</tbody></table>';

    m.innerHTML=
      '<div class="aa-final-header">'+
        '<span class="aa-final-emoji">'+(allOk?ICONS.success:ICONS.warn)+'</span>'+
        '<div class="aa-final-title">Finalizado, <span class="aa-final-name">'+nome+'</span>!</div>'+
        '<div class="aa-final-subtitle">Aqui está o resultado de todos os ativos descartados.</div>'+
      '</div>'+
      '<div class="aa-final-body">'+
        '<div class="aa-res-sum">'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-blue)">'+(encontrados.length+naoEncontrados.length)+'</div><div class="aa-res-lbl">Total</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-green)">'+encontrados.length+'</div><div class="aa-res-lbl">Descartados</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:'+(naoEncontrados.length?'var(--mg-red)':'var(--mg-green)')+'">'+naoEncontrados.length+'</div><div class="aa-res-lbl">Pulados</div></div>'+
        '</div>'+
        '<div style="font-size:9.5px;color:var(--mg-t3);text-align:center;margin-bottom:10px;font-weight:600">Sol. #'+solId+' · CD'+branch+'</div>'+
        '<div style="max-height:190px;overflow-y:auto;border:1px solid var(--mg-b1);border-radius:10px;margin-bottom:4px;">'+tab+'</div>'+
        '<div class="aa-rating-section">'+
          '<div class="aa-rating-label">Como foi a sua experiência?</div>'+
          '<div class="aa-rating" id="aa-stars">'+
            '<input type="radio" id="dsc-star5" name="aa-rating" value="5"><label for="dsc-star5"></label>'+
            '<input type="radio" id="dsc-star4" name="aa-rating" value="4"><label for="dsc-star4"></label>'+
            '<input type="radio" id="dsc-star3" name="aa-rating" value="3"><label for="dsc-star3"></label>'+
            '<input type="radio" id="dsc-star2" name="aa-rating" value="2"><label for="dsc-star2"></label>'+
            '<input type="radio" id="dsc-star1" name="aa-rating" value="1"><label for="dsc-star1"></label>'+
          '</div>'+
          '<div class="aa-rating-thanks" id="aa-rating-thanks"></div>'+
        '</div>'+
        '<div class="aa-final-btns">'+
          '<button class="aa-mb p" data-v="close" style="font-size:12px;padding:13px;letter-spacing:.5px;">Fechar</button>'+
        '</div>'+
      '</div>';

    ov.appendChild(m);document.body.appendChild(ov);
    const msgs=['Vamos melhorar!','Obrigado.','Valeu!','Que bom!','Arrasou!'];
    m.querySelectorAll('#aa-stars input').forEach(inp=>{
      inp.addEventListener('change',()=>{
        const th=document.getElementById('aa-rating-thanks');
        if(th)th.textContent=msgs[parseInt(inp.value)-1]||'Obrigado!';
      });
    });
    m.querySelectorAll('[data-v]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        ov.remove();
        if(btn.dataset.v==='__NEVER__'){
          const lines=[
            `DESCARTE - ${new Date().toLocaleString('pt-BR')}`,
            `Solicitação: #${solId} · CD${branch}`,
            `Total: ${encontrados.length+naoEncontrados.length} | Descartados: ${encontrados.length} | Pulados: ${naoEncontrados.length}`,''
          ];
          encontrados.forEach(a=>lines.push(`OK  ${a.plateNumber||'—'}  ${a.serialNumber||'—'}  ${a.description}`));
          naoEncontrados.forEach(n=>lines.push(`NÃO ENCONTRADO  ${n.placa||'—'}  ${n.serial||'—'}`));
          navigator.clipboard.writeText(lines.join('\n'));
        }
        res(btn.dataset.v);
      });
    });
    ov.addEventListener('click',e=>{if(e.target===ov){ov.remove();res('close');}});
  });
}

// ─── DSC uiToken ─────────────────────────────────────────────
function uiTokenDsc(){
  const el=document.getElementById('dsc-tok');
  const tx=document.getElementById('dsc-tok-txt');
  const fill=document.getElementById('dsc-tok-fill');
  if(!el||!tx)return;
  if(!getTok()){el.className='dsc-tok-bar w';tx.textContent='Aguardando token...';if(fill){fill.style.transition='none';fill.style.width='0%';}return;}
  if(_tokenSessaoExpirou){el.className='dsc-tok-bar ex';tx.textContent='Sessão expirou';if(fill){fill.style.transition='none';fill.style.width='0%';}return;}
  const s=tokSecs();const maxSec=300;
  const pct=s!==null?Math.min(100,Math.max(0,(s/maxSec)*100)):100;
  if(s!==null&&s<=60){
    el.className='dsc-tok-bar ex';tx.textContent=s<=0?'Renovando...':s+'s restantes';
    if(fill){fill.style.transition='width 1s linear';fill.style.width=pct+'%';}
  } else if(s!==null&&s<=180){
    el.className='dsc-tok-bar w';tx.textContent=Math.ceil(s/60)+'min restantes';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  } else {
    el.className='dsc-tok-bar ok';tx.textContent=(s!==null?Math.ceil(s/60):5)+'min · Token ativo';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  }
}


// ─── DSC buildPanel ──────────────────────────────────────────
function buildPanel_dsc(){
  if(document.getElementById('__dsc__'))return;
  if(!document.body)return setTimeout(buildPanel_dsc,10);

  const root=document.createElement('div');
  root.id='__dsc__';
  root.classList.add('off');
  root.innerHTML=
    '<div class="dsc-header" id="dsc-drag-handle">'+
      '<div class="dsc-header-left">'+
        '<svg class="pl" viewBox="0 0 240 240"><circle class="pl__ring pl__ring--a" cx="120" cy="120" r="105" fill="none" stroke-width="20" stroke-dasharray="0 660" stroke-dashoffset="-330" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--b" cx="120" cy="120" r="35" fill="none" stroke-width="20" stroke-dasharray="0 220" stroke-dashoffset="-110" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--c" cx="85" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--d" cx="155" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle></svg>'+
        '<div class="dsc-header-info">'+
          '<div class="dsc-header-title">Descarte</div>'+
          '<div class="dsc-header-sub">created by joao.gmarques</div>'+
        '</div>'+
      '</div>'+
      '<div class="dsc-header-btns">'+
        '<button class="dsc-hbtn" id="dsc-switch" title="Trocar script" style="font-size:11px;">⊞</button>'+
        '<button class="dsc-hbtn" id="dsc-min" title="Minimizar"></button>'+
        '<button class="dsc-hbtn close-btn" id="dsc-close" title="Fechar">✕</button>'+
      '</div>'+
    '</div>'+

    '<div class="dsc-welcome-inline" id="dsc-welcome-wrap">'+
      '<div class="dsc-welcome-av" id="dsc-welcome-av">?</div>'+
      '<div>'+
        '<div class="dsc-welcome-txt">Olá, <span class="dsc-welcome-name" id="dsc-welcome-name">usuário</span></div>'+
        '<div class="dsc-welcome-sub">Painel de descartes ativo</div>'+
      '</div>'+
    '</div>'+

    '<div class="dsc-tok-bar w" id="dsc-tok">'+
      '<div class="dsc-tok-dot"></div>'+
      '<span class="dsc-tok-label" id="dsc-tok-txt">Aguardando token...</span>'+
      '<div class="dsc-tok-track"><div class="dsc-tok-fill" id="dsc-tok-fill" style="width:0%"></div></div>'+
    '</div>'+

    '<div class="dsc-body">'+
      '<div class="dsc-card">'+
        '<div class="dsc-card-label">Ativos para descartar</div>'+
        '<div class="dsc-tutorial">'+
          'Informe o <strong>nº de patrimônio</strong> e o <strong>número de série</strong> por linha, separados por espaço.'+
          '<br><span class="dsc-tutorial-example">211769 183561 &nbsp;→&nbsp; patrimônio, série</span>'+
          '<br><span class="dsc-tutorial-example">BE0914101000112 &nbsp;→&nbsp; só o serial</span>'+
        '</div>'+
        '<textarea class="dsc-ta" id="dsc-ta" rows="5" placeholder="211769 183561&#10;282440 BE091410100011215858&#10;123456&#10;BE091410100011215858"></textarea>'+

      '</div>'+

      '<div class="dsc-typewriter-wrap" id="dsc-typewriter">'+
        '<div class="dsc-typewriter">'+
          '<div class="tw-slide"><i></i></div>'+
          '<div class="tw-paper"></div>'+
          '<div class="tw-keyboard"></div>'+
        '</div>'+
        '<div class="dsc-tw-spinner">'+
          'Processando'+
          '<div class="dsc-tw-spinner-track">'+
            '<span class="dsc-tw-word">descarte...</span>'+
            '<span class="dsc-tw-word">ativos...</span>'+
            '<span class="dsc-tw-word">patrimônio...</span>'+
            '<span class="dsc-tw-word">confirmação...</span>'+
            '<span class="dsc-tw-word">descarte...</span>'+
          '</div>'+
        '</div>'+
      '</div>'+

      '<button class="dsc-btn-run-wrap" id="dsc-run">'+
        '<div class="dsc-btn-run-inner">'+
          'INICIAR DESCARTE'+
          '<svg class="dsc-btn-run-svg" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">'+
            '<path d="M11.6801 14.62L14.2401 12.06L11.6801 9.5" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M4 12.0601H14.17" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M12 4C16.42 4 20 7 20 12C20 17 16.42 20 12 20" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
          '</svg>'+
        '</div>'+
      '</button>'+

      '<div class="dsc-divider"></div>'+
      '<div class="dsc-status" id="dsc-st">Pronto para iniciar.</div>'+
      '<div class="dsc-progress-wrap" id="dsc-pw"><div class="dsc-progress-bar" id="dsc-pb"></div></div>'+
    '</div>'+

    '<div class="dsc-stop-section" id="dsc-stop-section">'+
      '<div class="dsc-btn-stop-wrap" id="dsc-stop">'+
        '<span class="dsc-stop-text">Parar</span>'+
        '<span class="dsc-stop-icon">'+
          '<svg class="dsc-stop-svg" height="512" viewBox="0 0 512 512" width="512" xmlns="http://www.w3.org/2000/svg">'+
            '<path d="M112,112l20,320c.95,18.49,14.4,32,32,32H348c17.67,0,30.87-13.51,32-32l20-320" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
            '<line style="stroke:#fff;stroke-linecap:round;stroke-miterlimit:10;stroke-width:32px" x1="80" x2="432" y1="112" y2="112"/>'+
            '<path d="M192,112V72h0a23.93,23.93,0,0,1,24-24h80a23.93,23.93,0,0,1,24,24h0v40" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
          '</svg>'+
        '</span>'+
      '</div>'+
    '</div>'+

    '<div class="dsc-log-section">'+
      '<div class="dsc-log-header" id="dsc-lh">'+
        '<span class="dsc-log-title">Logs <span class="dsc-log-count" id="dsc-lc">0</span></span>'+
        '<button class="dsc-log-clear" id="dsc-lclr">limpar</button>'+
      '</div>'+
      '<div class="dsc-log-body" id="dsc-lb"><div class="dsc-log-entry info">Aguardando...</div></div>'+
    '</div>';

  document.body.appendChild(root);
  _buildPanelNav(root,'dsc');

  const tab=document.createElement('button');
  tab.id='__dsc_tab__';tab.innerHTML='<span class="tab-ico-dsc"></span>';
  document.body.appendChild(tab);

  // DRAG
  let isDragging=false,dragOffX=0,dragOffY=0;
  const handle=document.getElementById('dsc-drag-handle');
  handle.addEventListener('mousedown',e=>{
    if(e.target.closest('.dsc-hbtn'))return;
    isDragging=true;const r=root.getBoundingClientRect();
    dragOffX=e.clientX-r.left;dragOffY=e.clientY-r.top;document.body.style.userSelect='none';
  });
  document.addEventListener('mousemove',e=>{
    if(!isDragging)return;
    let x=e.clientX-dragOffX,y=e.clientY-dragOffY;
    x=Math.max(0,Math.min(x,window.innerWidth-root.offsetWidth));
    y=Math.max(0,Math.min(y,window.innerHeight-60));
    root.style.left=x+'px';root.style.top=y+'px';root.style.right='auto';
  });
  document.addEventListener('mouseup',()=>{if(isDragging){isDragging=false;document.body.style.userSelect='';}});

  // SWITCH SCRIPT
  document.getElementById('dsc-switch').onclick=e=>{e.stopPropagation();showLauncher();};

  // CLOSE
  document.getElementById('dsc-close').onclick=e=>{
    e.stopPropagation();root.classList.add('off');tab.style.display='flex';
    tab.classList.remove('popping');void tab.offsetWidth;tab.classList.add('popping');
    setTimeout(()=>tab.classList.remove('popping'),1200);
  };
  tab.onclick=()=>{root.classList.remove('off');tab.style.display='none';};

  // MINIMIZE
  const minBtn=document.getElementById('dsc-min');
  minBtn.setAttribute('data-state','open');
  let mini=false;
  minBtn.onclick=e=>{
    e.stopPropagation();mini=!mini;
    root.classList.toggle('minimized',mini);
    minBtn.setAttribute('data-state',mini?'closed':'open');
    minBtn.title=mini?'Restaurar':'Minimizar';
  };

  // RUN / STOP
  document.getElementById('dsc-run').onclick=()=>{
    if(S.running)return;
    S.running=true;S.stop=false;S.results=[];S.startTime=Date.now();
    showBtns(true);showWorkingDsc(true);startDsc();
  };
  document.getElementById('dsc-stop').onclick=()=>{S.stop=true;setStDsc('Parando...');logDsc('Interrompido pelo usuário.','warn');};

  // LOG
  let logOpen=true;
  document.getElementById('dsc-lh').onclick=()=>{logOpen=!logOpen;document.getElementById('dsc-lb').style.display=logOpen?'':'none';};
  document.getElementById('dsc-lclr').onclick=e=>{e.stopPropagation();document.getElementById('dsc-lb').innerHTML='';_lc_dsc=0;document.getElementById('dsc-lc').textContent='0';};

  if(_userName)updateWelcome();
  uiTokenDsc();
  setInterval(uiTokenDsc,5000);
}

// ─── DSC helpers ─────────────────────────────────────────────
function showWorkingDsc(show){
  const tw=document.getElementById('dsc-typewriter');
  if(tw)tw.classList.toggle('active',show);
}

function showBtns(running){
  const runBtn=document.getElementById('dsc-run');
  const stopSec=document.getElementById('dsc-stop-section');
  const stopBtn=document.getElementById('dsc-stop');
  if(!runBtn||!stopSec||!stopBtn)return;
  runBtn.style.display=running?'none':'';
  stopSec.classList.toggle('active',running);
  stopBtn.style.display=running?'flex':'none';
}

function setStDsc(t,on){const el=document.getElementById('dsc-st');if(!el)return;el.textContent=t;el.className='dsc-status'+(on!==false?' on':'');}
function setProgDsc(p){const w=document.getElementById('dsc-pw'),b=document.getElementById('dsc-pb');if(!w||!b)return;if(p===null){w.classList.remove('on');return;}w.classList.add('on');b.style.width=p+'%';}
let _lc_dsc=0;
function logDsc(msg,type){
  type=type||'info';const lb=document.getElementById('dsc-lb');if(!lb)return;
  _lc_dsc++;const lc=document.getElementById('dsc-lc');if(lc)lc.textContent=_lc_dsc;
  const t=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const d=document.createElement('div');d.className='dsc-log-entry '+type;
  d.textContent=t+'  '+msg;lb.appendChild(d);lb.scrollTop=lb.scrollHeight;
  if(lb.children.length>200)lb.removeChild(lb.children[0]);
}




// ═══════════════════════════════════════════════════════════════
//  MODULE: SOLICITAR ATIVOS (__sol__)
// ═══════════════════════════════════════════════════════════════

// ─── SOL State + API ──────────────────────────────────────────

// ═══ CONTROLE DE ACESSO ═══════════════════════════════
const SOL_ALLOWED=['RA_MURIGGI','LUI_ANDRADE'];
function checkSolAccess(){
  const panel=document.getElementById('__sol__');
  if(!panel)return;
  if(_userLogin&&!SOL_ALLOWED.includes(_userLogin)){
    panel.classList.add('sol-blocked');
  }else{
    panel.classList.remove('sol-blocked');
  }
}

// ═══ STATE ════════════════════════════════════════════
const S_sol={running:false,stop:false,results:[],startTime:null};

// ═══ API ══════════════════════════════════════════════
async function _refresh401Sol(){logSol('Token 401 - renovando...','warn');await _renovarTokenSilencioso();}
async function reqSol(method,ep,body,retry){
  retry=retry||0;await ensureToken();
  const auth=getTok();if(!auth)throw new Error('Token nao capturado.');
  const opts={method,headers:{'Content-Type':'application/json','Authorization':auth}};
  if(body)opts.body=JSON.stringify(body);
  const res=await fetch(API+ep,opts);
  if(res.status>=200&&res.status<300){const t=await res.text();try{return JSON.parse(t);}catch{return t;}}
  if(res.status===401&&retry<3){await _refresh401Sol();return reqSol(method,ep,body,retry+1);}
  const txt=await res.text().catch(()=>'');
  throw new Error('HTTP '+res.status+': '+txt.slice(0,120));
}

// ─── SOL magaluBrandBlock ─────────────────────────────────────
// ═══ LOGO BLOCK ═══════════════════════════════════════
function magaluBrandBlock(size){
  const isLg=size==='lg';
  // Fonte oficial Magalu é arredondada — usamos a mais próxima disponível
  // sm: ao lado de "by joao.gmarques" no header; lg: destaque no toast
  const fs=isLg?24:16;
  // largura real de "Magalu" em rounded black ≈ fs * 3.2
  const textW=Math.round(fs*3.25);
  const svgH=Math.round(fs*1.25);
  // SVG com overflow:visible pra não cortar descenders
  const svg=`<svg width="${textW}" height="${svgH}" viewBox="0 0 ${textW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible;"><text x="0" y="${svgH-2}" font-family="'Nunito','Varela Round','Arial Rounded MT Bold','Arial Black',Arial,sans-serif" font-size="${fs}" font-weight="900" fill="#0f1120" letter-spacing="-0.5">Magalu</text></svg>`;
  // barra cola direto no SVG, gap:0
  return `<div class="sol-magalu-logo" style="gap:0;">${svg}<div class="sol-logo-bar" style="width:${textW}px;margin-top:2px;"></div></div>`;
}


// ─── SOL uiToken ─────────────────────────────────────────────
// ═══ TOKEN UI — MELHORIA 4: baseado em 5 minutos reais ═══
function uiTokenSol(){
  const el=document.getElementById('sol-tok');
  const tx=document.getElementById('sol-tok-txt');
  const fill=document.getElementById('sol-tok-fill');
  if(!el||!tx)return;

  if(!getTok()){
    el.className='sol-tok-bar w';
    tx.textContent='Aguardando token...';
    if(fill){fill.style.transition='none';fill.style.width='0%';}
    return;
  }
  if(_tokenSessaoExpirou){
    el.className='sol-tok-bar ex';
    tx.textContent='Sessão expirou';
    if(fill){fill.style.transition='none';fill.style.width='0%';}
    return;
  }

  const s=tokSecs();
  // token de 5 minutos = 300s
  const maxSec=300;
  const pct=s!==null?Math.min(100,Math.max(0,(s/maxSec)*100)):100;

  if(s!==null&&s<=60){
    // vermelho: último minuto
    el.className='sol-tok-bar ex';
    tx.textContent=s<=0?'Renovando...':s+'s restantes';
    if(fill){fill.style.transition='width 1s linear';fill.style.width=pct+'%';}
  } else if(s!==null&&s<=180){
    // laranja/amarelo: menos de 3 minutos
    el.className='sol-tok-bar w';
    const m=Math.ceil(s/60);
    tx.textContent=m+'min restantes';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  } else {
    // verde: ok
    el.className='sol-tok-bar ok';
    const m=s!==null?Math.ceil(s/60):5;
    tx.textContent=m+'min · Token ativo';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  }
  checkSolAccess();
}

// ─── SOL buildPanel ──────────────────────────────────────────
// ═══ PAINEL ═══════════════════════════════════════════
function buildPanel_sol(){
  if(document.getElementById('__sol__'))return;
  if(!document.body)return setTimeout(buildPanel_sol,10);

  const root=document.createElement('div');
  root.id='__sol__';
  root.classList.add('off');
  root.innerHTML=
    '<div class="sol-header" id="sol-drag-handle">'+
      '<div class="sol-header-left">'+
        '<svg class="pl" viewBox="0 0 240 240"><circle class="pl__ring pl__ring--a" cx="120" cy="120" r="105" fill="none" stroke-width="20" stroke-dasharray="0 660" stroke-dashoffset="-330" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--b" cx="120" cy="120" r="35" fill="none" stroke-width="20" stroke-dasharray="0 220" stroke-dashoffset="-110" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--c" cx="85" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--d" cx="155" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle></svg>'+
        '<div class="sol-header-info">'+
          '<div class="sol-header-title-row">'+
            '<div class="sol-header-title">Solicitações</div>'+
          '</div>'+
          '<div class="sol-header-sub">created by joao.gmarques</div>'+
        '</div>'+
      '</div>'+
      '<div class="sol-header-btns">'+
        '<button class="sol-hbtn" id="sol-switch" title="Trocar script" style="font-size:11px;">⊞</button>'+
        '<button class="sol-hbtn" id="sol-min" title="Minimizar"></button>'+
        '<button class="sol-hbtn close-btn" id="sol-close" title="Fechar">✕</button>'+
      '</div>'+
    '</div>'+

    '<div class="sol-welcome-inline" id="sol-welcome-wrap">'+
      '<div class="sol-welcome-av" id="sol-welcome-av">?</div>'+
      '<div>'+
        '<div class="sol-welcome-txt">Olá, <span class="sol-welcome-name" id="sol-welcome-name">usuário</span></div>'+
        '<div class="sol-welcome-sub">Painel de solicitações ativo</div>'+
      '</div>'+
    '</div>'+

    '<div class="sol-tok-bar w" id="sol-tok">'+
      '<div class="sol-tok-dot"></div>'+
      '<span class="sol-tok-label" id="sol-tok-txt">Aguardando token...</span>'+
      '<div class="sol-tok-track"><div class="sol-tok-fill" id="sol-tok-fill" style="width:0%"></div></div>'+
    '</div>'+

    '<div class="sol-access-block" id="sol-access-block">'+
      '<div class="sol-access-icon-wrap">'+
        '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none">'+
          '<rect x="3" y="11" width="18" height="12" rx="2" stroke="#f87171" stroke-width="1.8" stroke-linejoin="round"/>'+
          '<path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#f87171" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'+
          '<circle cx="12" cy="16" r="1.5" fill="#f87171"/>'+
          '<line x1="12" y1="17.5" x2="12" y2="20" stroke="#f87171" stroke-width="1.8" stroke-linecap="round"/>'+
        '</svg>'+
      '</div>'+
      '<div class="sol-access-title">Acesso Restrito</div>'+
      '<div class="sol-access-msg">A cria\u00e7\u00e3o de solicita\u00e7\u00f5es \u00e9 exclusiva para usu\u00e1rios autorizados.</div>'+
      '<div class="sol-access-divider"></div>'+
      '<div class="sol-access-label">Usu\u00e1rios permitidos</div>'+
      '<div class="sol-access-users">ra_muriggi &nbsp;\u00b7&nbsp; lui_andrade</div>'+
    '</div>'+

    '<div class="sol-body">'+

      '<div class="sol-card">'+
        '<div class="sol-card-label">Modo de execução</div>'+
        '<div class="sol-modo-selector">'+
          '<label class="sol-modo-radio">'+
            '<input type="radio" name="sol-modo" id="sol-modo-unico" checked/>'+
            '<span class="sol-modo-name">Gemco Único</span>'+
          '</label>'+
          '<label class="sol-modo-radio">'+
            '<input type="radio" name="sol-modo" id="sol-modo-filial"/>'+
            '<span class="sol-modo-name">Gemco por Filial</span>'+
          '</label>'+
        '</div>'+
        '<div class="sol-gemco-desc" id="sol-modo-desc">'+
          'Informe a <strong>filial</strong> e a <strong>quantidade</strong> por linha. O gemco base será aplicado a todas as filiais.'+
          '<br><span class="sol-gemco-example">550 1 &nbsp;→&nbsp; filial 550, qtd 1</span>'+
        '</div>'+
        '<div class="sol-card-label">Filiais + quantidade</div>'+
        '<textarea class="sol-ta" id="sol-ta" rows="4" placeholder="550 1&#10;350 2&#10;123 3"></textarea>'+
      '</div>'+

      '<div class="sol-card">'+
        '<div class="sol-card-label">Configuração</div>'+
        '<div class="sol-gemco-wrap" id="sol-gemco-wrap">'+
          '<div class="sol-row"><input class="sol-inp" id="sol-gemco" placeholder="Gemco base (ex: 2936932)"/></div>'+
        '</div>'+
        '<div class="sol-row">'+
          '<div class="sol-sel-wrap">'+
            '<select class="sol-sel" id="sol-origin">'+
              '<option value="0038">Origem: CD38</option>'+
              '<option value="0991">Origem: CD991</option>'+
            '</select>'+
            '<span class="sol-sa">▾</span>'+
          '</div>'+
        '</div>'+
      '</div>'+

      // Typewriter original Uiverse Nawsome + word spinner kennyotsu
      '<div class="sol-typewriter-wrap" id="sol-typewriter">'+
        '<div class="sol-typewriter">'+
          '<div class="tw-slide"><i></i></div>'+
          '<div class="tw-paper"></div>'+
          '<div class="tw-keyboard"></div>'+
        '</div>'+
        '<div class="sol-tw-spinner">'+
          'Processando'+
          '<div class="sol-tw-spinner-track">'+
            '<span class="sol-tw-word">solicitação...</span>'+
            '<span class="sol-tw-word">ativos...</span>'+
            '<span class="sol-tw-word">CD de origem...</span>'+
            '<span class="sol-tw-word">confirmação...</span>'+
            '<span class="sol-tw-word">solicitação...</span>'+
          '</div>'+
        '</div>'+
      '</div>'+

      '<button class="sol-btn-run-wrap" id="sol-run">'+
        '<div class="sol-btn-run-inner">'+
          'INICIAR'+
          '<svg class="sol-btn-run-svg" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">'+
            '<path d="M11.6801 14.62L14.2401 12.06L11.6801 9.5" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M4 12.0601H14.17" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M12 4C16.42 4 20 7 20 12C20 17 16.42 20 12 20" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
          '</svg>'+
        '</div>'+
      '</button>'+

      '<div class="sol-divider"></div>'+
      '<div class="sol-status" id="sol-st">Pronto para iniciar.</div>'+
      '<div class="sol-progress-wrap" id="sol-pw"><div class="sol-progress-bar" id="sol-pb"></div></div>'+

    '</div>'+

    '<div class="sol-stop-section" id="sol-stop-section">'+
      '<div class="sol-btn-stop-wrap" id="sol-stop">'+
        '<span class="sol-stop-text">Parar</span>'+
        '<span class="sol-stop-icon">'+
          '<svg class="sol-stop-svg" height="512" viewBox="0 0 512 512" width="512" xmlns="http://www.w3.org/2000/svg">'+
            '<path d="M112,112l20,320c.95,18.49,14.4,32,32,32H348c17.67,0,30.87-13.51,32-32l20-320" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
            '<line style="stroke:#fff;stroke-linecap:round;stroke-miterlimit:10;stroke-width:32px" x1="80" x2="432" y1="112" y2="112"/>'+
            '<path d="M192,112V72h0a23.93,23.93,0,0,1,24-24h80a23.93,23.93,0,0,1,24,24h0v40" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
            '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="256" x2="256" y1="176" y2="400"/>'+
            '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="184" x2="192" y1="176" y2="400"/>'+
            '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="328" x2="320" y1="176" y2="400"/>'+
          '</svg>'+
        '</span>'+
      '</div>'+
    '</div>'+

    '<div class="sol-log-section">'+
      '<div class="sol-log-header" id="sol-lh">'+
        '<span class="sol-log-title">Logs <span class="sol-log-count" id="sol-lc">0</span></span>'+
        '<button class="sol-log-clear" id="sol-lclr">limpar</button>'+
      '</div>'+
      '<div class="sol-log-body" id="sol-lb"><div class="sol-log-entry info">Aguardando...</div></div>'+
    '</div>';

  document.body.appendChild(root);
  _buildPanelNav(root,'sol');

  const tab=document.createElement('button');
  tab.id='__sol_tab__';tab.innerHTML='<span class="tab-ico-sol"><i></i><i></i></span>';
  document.body.appendChild(tab);

  // DRAG
  let isDragging=false,dragOffX=0,dragOffY=0;
  const handle=document.getElementById('sol-drag-handle');
  handle.addEventListener('mousedown',e=>{
    if(e.target.closest('.sol-hbtn'))return;
    isDragging=true;
    const r=root.getBoundingClientRect();
    dragOffX=e.clientX-r.left;dragOffY=e.clientY-r.top;
    document.body.style.userSelect='none';
  });
  document.addEventListener('mousemove',e=>{
    if(!isDragging)return;
    let x=e.clientX-dragOffX,y=e.clientY-dragOffY;
    x=Math.max(0,Math.min(x,window.innerWidth-root.offsetWidth));
    y=Math.max(0,Math.min(y,window.innerHeight-60));
    root.style.left=x+'px';root.style.top=y+'px';root.style.right='auto';
  });
  document.addEventListener('mouseup',()=>{if(isDragging){isDragging=false;document.body.style.userSelect='';}});

  // SWITCH SCRIPT
  document.getElementById('sol-switch').onclick=e=>{e.stopPropagation();showLauncher();};

  // CLOSE — com animação de pop no FAB
  document.getElementById('sol-close').onclick=e=>{
    e.stopPropagation();
    root.classList.add('off');
    tab.style.display='flex';
    tab.classList.remove('popping');
    void tab.offsetWidth;
    tab.classList.add('popping');
    setTimeout(()=>tab.classList.remove('popping'),1200);
  };
  tab.onclick=()=>{root.classList.remove('off');tab.style.display='none';};

  // MINIMIZE — ícones CSS puro, sem SVG
  const minBtn=document.getElementById('sol-min');
  minBtn.setAttribute('data-state','open');
  let mini=false;
  minBtn.onclick=e=>{
    e.stopPropagation();
    mini=!mini;
    root.classList.toggle('minimized',mini);
    minBtn.setAttribute('data-state',mini?'closed':'open');
    minBtn.title=mini?'Restaurar':'Minimizar';
  };

  // MODO
  function setModo(unico){
    document.getElementById('sol-modo-unico').checked=unico;
    document.getElementById('sol-modo-filial').checked=!unico;
    document.getElementById('sol-gemco-wrap').style.display=unico?'':'none';
    const ta=document.getElementById('sol-ta');
    const desc=document.getElementById('sol-modo-desc');
    if(unico){
      ta.placeholder='550 1\n350 2\n123 3';
      desc.innerHTML='Informe a <strong>filial</strong> e a <strong>quantidade</strong> por linha. O gemco base será aplicado a todas as filiais.<br><span class="sol-gemco-example">550 1 &nbsp;→&nbsp; filial 550, qtd 1</span>';
    }else{
      ta.placeholder='550 1 2936932\n350 2 1234567\n123 3 9876543';
      desc.innerHTML='Informe <strong>filial</strong>, <strong>quantidade</strong> e <strong>gemco</strong> por linha.<br><span class="sol-gemco-example">550 1 2936932 &nbsp;→&nbsp; filial, qtd, gemco</span>';
    }
  }
  document.getElementById('sol-modo-unico').addEventListener('change',()=>setModo(true));
  document.getElementById('sol-modo-filial').addEventListener('change',()=>setModo(false));

  document.getElementById('sol-run').onclick=startSol;
  document.getElementById('sol-stop').onclick=()=>{S_sol.stop=true;setStSol('Parando...');logSol('Interrompido pelo usuário.','warn');};

  let logOpen=true;
  document.getElementById('sol-lh').onclick=()=>{logOpen=!logOpen;document.getElementById('sol-lb').style.display=logOpen?'':'none';};
  document.getElementById('sol-lclr').onclick=e=>{e.stopPropagation();document.getElementById('sol-lb').innerHTML='';_lc_sol=0;document.getElementById('sol-lc').textContent='0';};
  if(_userName)updateWelcome();
  uiTokenSol();
  setInterval(uiTokenSol,5000);
}

// ─── SOL logic + start ───────────────────────────────────────
function setStSol(t,on){const el=document.getElementById('sol-st');if(!el)return;el.textContent=t;el.className='sol-status'+(on!==false?' on':'');}
function setProgSol(p){
  const w=document.getElementById('sol-pw'),b=document.getElementById('sol-pb');
  if(!w||!b)return;
  if(p===null){w.classList.remove('on');return;}
  w.classList.add('on');b.style.width=p+'%';
}
let _lc_sol=0;
function logSol(msg,type){
  type=type||'info';
  const lb=document.getElementById('sol-lb');if(!lb)return;
  _lc_sol++;const lc=document.getElementById('sol-lc');if(lc)lc.textContent=_lc_sol;
  const t=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const d=document.createElement('div');d.className='sol-log-entry '+type;
  d.textContent=t+'  '+msg;lb.appendChild(d);lb.scrollTop=lb.scrollHeight;
  if(lb.children.length>200)lb.removeChild(lb.children[0]);
}


function modalFinal(oks,fails,gemcoLabel,origin){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-final-modal aa-res-modal';
    const nome=_userName||'usuário';const allOk=fails.length===0;

    let tab='<table class="aa-rtable"><thead><tr><th>Filial</th><th>Itens</th><th>Sol.</th><th>Status</th></tr></thead><tbody>';
    [...oks,...fails].forEach(r=>{
      const itens=r.assets.map(a=>'<span style="font-size:9px;color:var(--mg-t2)">'+a.itemCode+' x'+a.amount+'</span>').join('<br>');
      tab+='<tr class="'+(r.status==='ok'?'ok':'fail')+'"><td><strong>'+r.filial+'</strong></td><td>'+itens+'</td><td style="font-size:9.5px">'+(r.solId||'—')+'</td><td>'+(r.status==='ok'?'<span class="tag-ok">OK</span>':'<span class="tag-fail">Falhou</span>')+'</td></tr>';
      if(r.status==='fail')tab+='<tr class="fail"><td colspan="4" style="font-size:9px;color:var(--mg-red);padding:2px 8px 5px">'+r.motivo+'</td></tr>';
    });
    tab+='</tbody></table>';

    m.innerHTML=
      '<div class="aa-final-header">'+
        '<span class="aa-final-emoji">'+(allOk?ICONS.success:ICONS.warn)+'</span>'+
        '<div class="aa-final-title">Finalizamos, <span class="aa-final-name">'+nome+'</span>!</div>'+
        '<div class="aa-final-subtitle">Aqui está o resultado de todos os ativos solicitados.</div>'+
      '</div>'+
      '<div class="aa-final-body">'+
        '<div class="aa-res-sum">'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-blue)">'+S_sol.results.length+'</div><div class="aa-res-lbl">Total</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-green)">'+oks.length+'</div><div class="aa-res-lbl">Sucesso</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:'+(fails.length?'var(--mg-red)':'var(--mg-green)')+'">'+fails.length+'</div><div class="aa-res-lbl">Falhas</div></div>'+
        '</div>'+
        '<div style="font-size:9.5px;color:var(--mg-t3);text-align:center;margin-bottom:10px;font-weight:600">Gemco: '+gemcoLabel+' · Origem: CD'+norm(origin)+'</div>'+
        '<div style="max-height:190px;overflow-y:auto;border:1px solid var(--mg-b1);border-radius:10px;margin-bottom:4px;">'+tab+'</div>'+
        '<div class="aa-rating-section">'+
          '<div class="aa-rating-label">Como foi a sua experiência?</div>'+
          '<div class="aa-rating" id="aa-stars">'+
            '<input type="radio" id="star5" name="aa-rating" value="5"><label for="star5"></label>'+
            '<input type="radio" id="star4" name="aa-rating" value="4"><label for="star4"></label>'+
            '<input type="radio" id="star3" name="aa-rating" value="3"><label for="star3"></label>'+
            '<input type="radio" id="star2" name="aa-rating" value="2"><label for="star2"></label>'+
            '<input type="radio" id="star1" name="aa-rating" value="1"><label for="star1"></label>'+
          '</div>'+
          '<div class="aa-rating-thanks" id="aa-rating-thanks"></div>'+
        '</div>'+
        '<div class="aa-final-btns">'+
          '<button class="aa-mb s" data-v="copy">Copiar</button>'+
          '<button class="aa-mb p" data-v="close">Fechar</button>'+
        '</div>'+
      '</div>';

    ov.appendChild(m);document.body.appendChild(ov);
    const msgs=['Vamos melhorar!','Obrigado.','Valeu!','Que bom!','Arrasou!'];
    m.querySelectorAll('#aa-stars input').forEach(inp=>{
      inp.addEventListener('change',()=>{
        const th=document.getElementById('aa-rating-thanks');
        if(th)th.textContent=msgs[parseInt(inp.value)-1]||'Obrigado!';
      });
    });
    m.querySelectorAll('[data-v]').forEach(btn=>{btn.addEventListener('click',()=>{ov.remove();res(btn.dataset.v);});});
    ov.addEventListener('click',e=>{if(e.target===ov){ov.remove();res('close');}});
  });
}

function parseFilialsSol(text,modoGemcoPorFilial){
  const result=[];
  text.split('\n').forEach(line=>{
    line=line.trim();if(!line||line.startsWith('#'))return;
    if(modoGemcoPorFilial){
      const m=line.match(/^(\d+)\s+(\d+)\s+(\d+)$/);
      if(m){result.push({filial:m[1],filialPad:pad(m[1]),qtd:parseInt(m[2]),gemco:m[3]});return;}
      const m2=line.match(/^(\d+)\s+(\d{5,})$/);
      if(m2){result.push({filial:m2[1],filialPad:pad(m2[1]),qtd:1,gemco:m2[2]});return;}
    }else{
      const m=line.match(/^(\d+)\s+(\d+)$/);
      if(m){result.push({filial:m[1],filialPad:pad(m[1]),qtd:parseInt(m[2])});return;}
      const m2=line.match(/^(\d+)$/);
      if(m2){result.push({filial:m2[1],filialPad:pad(m2[1]),qtd:1});}
    }
  });
  return result;
}

function showWorkingSol(show){
  const tw=document.getElementById('sol-typewriter');
  if(tw)tw.classList.toggle('active',show);
}

async function startSol(){
  const raw=document.getElementById('sol-ta').value||'';
  const origin=document.getElementById('sol-origin').value||'0038';
  const modoUnico=document.getElementById('sol-modo-unico').checked;
  const modoPorFilial=!modoUnico;
  const jobs=parseFilialsSol(raw,modoPorFilial);
  let gemcoUnico='';
  if(modoUnico){
    gemcoUnico=(document.getElementById('sol-gemco').value||'').trim();
    if(!gemcoUnico){await modal({tipo:'err',icone:ICONS.search,titulo:'Gemco não informado',mensagem:'Informe o código Gemco do produto.',btns:[{t:'Ok',v:'ok',cls:'p'}]});return;}
  }
  if(!getTok()){await modal({tipo:'err',icone:ICONS.lock,titulo:'Token não capturado',mensagem:'Faça qualquer ação no site primeiro.',btns:[{t:'Ok',v:'ok',cls:'p'}]});return;}
  if(!jobs.length){
    const ex=modoPorFilial?'550 1 2936932\n350 2 1234567':'550 1\n350 2';
    await modal({tipo:'err',icone:ICONS.edit,titulo:'Nenhuma filial',mensagem:'Informe ao menos uma filial:\n'+ex,btns:[{t:'Ok',v:'ok',cls:'p'}]});return;
  }
  if(modoPorFilial){
    const semGemco=jobs.filter(j=>!j.gemco);
    if(semGemco.length){await modal({tipo:'err',icone:ICONS.search,titulo:'Gemco ausente',mensagem:'Sem Gemco:\n'+semGemco.map(j=>'Filial '+j.filial).join('\n'),btns:[{t:'Ok',v:'ok',cls:'p'}]});return;}
  }
  const gruposMap={};const gruposOrdem=[];
  jobs.forEach(j=>{
    const key=j.filialPad;
    if(!gruposMap[key]){gruposMap[key]={filial:j.filial,filialPad:j.filialPad,assets:[]};gruposOrdem.push(key);}
    const gemco=modoUnico?gemcoUnico:j.gemco;
    const existing=gruposMap[key].assets.find(a=>a.itemCode===gemco);
    if(existing)existing.amount+=j.qtd;else gruposMap[key].assets.push({itemCode:gemco,amount:j.qtd});
  });
  const grupos=gruposOrdem.map(k=>gruposMap[k]);
  const preview=grupos.slice(0,5).map(g=>'· CD'+g.filial+': '+g.assets.map(a=>'Gemco '+a.itemCode+' x'+a.amount).join(', ')).join('\n')+(grupos.length>5?'\n... e mais '+(grupos.length-5):'');
  const agrupouLabel=grupos.length<jobs.length?' ('+jobs.length+' linhas → '+grupos.length+' sols)':'';
  const conf=await modal({icone:ICONS.send,tipo:'info',titulo:'Confirmar Solicitações',mensagem:'Origem: CD'+norm(origin)+'\nSolicitações: '+grupos.length+agrupouLabel+'\n\n'+preview,btns:[{t:'Cancelar',v:'n',cls:'d'},{t:'Iniciar',v:'s',cls:'p'}]});
  if(conf!=='s')return;

  Object.assign(S,{running:true,stop:false,results:[],startTime:Date.now()});
  document.getElementById('sol-run').style.display='none';
  document.getElementById('sol-stop-section').classList.add('active');
  document.getElementById('sol-stop').style.display='flex';
  showWorkingSol(true);setProgSol(5);
  logSol('Iniciando '+grupos.length+' solicitações','info');

  for(let i=0;i<grupos.length;i++){
    if(S_sol.stop)break;
    const grupo=grupos[i];
    setStSol('Solicitação '+(i+1)+'/'+grupos.length+' — Filial '+grupo.filial);
    setProgSol(5+Math.round(i/grupos.length*88));
    logSol('Filial '+grupo.filial+'...','info');
    try{
      const criada=await reqSol('POST','/v1/solicitations/branch',{origin:'',destiny:grupo.filialPad,receivingBranch:{code:'',complement:'',number:'',postalCode:'',publicPlace:''},observation:''});
      if(!criada||!criada.solicitationId)throw new Error('API não retornou solicitationId');
      const solId=criada.solicitationId;
      await reqSol('POST','/v1/solicitations/branch/'+solId+'/asset',{assets:grupo.assets});
      await reqSol('PATCH','/v1/solicitations/branch/'+solId,{observation:'',origin:origin,status:'CREATED'});
      S_sol.results.push({filial:grupo.filial,assets:grupo.assets,solId,status:'ok'});
      logSol('OK Filial '+grupo.filial+' — Sol #'+solId,'ok');
    }catch(e){
      S_sol.results.push({filial:grupo.filial,assets:grupo.assets,solId:null,status:'fail',motivo:e.message});
      logSol('ERRO Filial '+grupo.filial+': '+e.message,'err');
      const d=await modal({tipo:'err',titulo:'Erro — Filial '+grupo.filial,mensagem:e.message+'\n\nO que deseja fazer?',btns:[{t:'Parar',v:'stop',cls:'d'},{t:'Pular',v:'skip',cls:'s'},{t:'Tentar novamente',v:'retry',cls:'p'}]});
      if(d==='stop'){S_sol.stop=true;break;}
      if(d==='retry'){i--;continue;}
    }
    await sleep(600);
  }

  S_sol.running=false;
  document.getElementById('sol-run').style.display='';
  document.getElementById('sol-stop-section').classList.remove('active');
  document.getElementById('sol-stop').style.display='none';
  showWorkingSol(false);
  setProgSol(100);setTimeout(()=>setProgSol(null),600);
  setStSol(S_sol.stop?'Interrompido.':'Concluído!',false);

  const oks=S_sol.results.filter(r=>r.status==='ok');
  const fails=S_sol.results.filter(r=>r.status==='fail');
  const gemcoLabel=modoPorFilial?'(por filial)':gemcoUnico;
  const v=await modalFinal(oks,fails,gemcoLabel,origin);
  if(v==='copy'){
    const lines=['SOLICITAÇÕES — '+new Date().toLocaleString('pt-BR'),'Gemco: '+gemcoLabel+' | Origem: CD'+norm(origin),'Total: '+S_sol.results.length+' | OK: '+oks.length+' | Falhas: '+fails.length,''];
    S_sol.results.forEach(r=>{
      const itens=r.assets.map(a=>a.itemCode+' x'+a.amount).join(', ');
      lines.push(r.status==='ok'?'OK Filial '+r.filial+' ['+itens+'] Sol#'+r.solId:'ERRO Filial '+r.filial+' ['+itens+'] '+r.motivo);
    });
    navigator.clipboard.writeText(lines.join('\n'));
  }
}


// ═══════════════════════════════════════════════════════════════
//  MODULE: AUTO EXPEDIÇÃO (__aa__)
// ═══════════════════════════════════════════════════════════════

// ─── EXP Helpers + State ─────────────────────────────────────

// ═══ PARSE FILIAIS ════════════════════════════════════
function parseFilaisExp(text){
  return text.split('\n').map(l=>l.trim()).filter(Boolean).flatMap(line=>{
    let filial,prod,qtd=1;
    if(line.includes(',')){const[a,b,c]=line.split(',').map(s=>s.trim());filial=a;prod=b||'TC500';qtd=parseInt(c)||1;}
    else if(/\sx\s*\d+/i.test(line)){const m=line.match(/^(\d+)\s*-\s*(.+?)\s*x\s*(\d+)/i);if(m){filial=m[1];prod=m[2].trim();qtd=parseInt(m[3])||1;}}
    else if(line.split('-').length===3){const[a,b,c]=line.split('-').map(s=>s.trim());filial=a;prod=b;qtd=parseInt(c)||1;}
    else if(line.includes('-')){const[a,b]=line.split('-').map(s=>s.trim());filial=a;prod=b||'TC500';}
    else if(/^\d+$/.test(line)){filial=line;prod='TC500';}
    if(!filial)return[];
    return[{filial:norm(filial),filialPad:pad(filial),prod:(prod||'TC500').toUpperCase().trim(),qtd}];
  });
}

// ═══ CONFIG & STATE ═══════════════════════════════════
const C={API:'https://gestao-ativos-api.magazineluiza.com.br',OC:'38',OID:'38',RET:3,RD:1200};
const S_exp={running:false,stop:false,jobs:[],results:{},sentItems:[],sepFiliais:[],jobsOk:[],sepAssets:[],
  cargaId:null,cargaOk:false,freight:null,depDate:null,
  confOk:0,confErr:0,confFilOk:[],confFilErr:[],tracks:{},
  nfeOk:false,nfeSucess:[],nfeFail:[],startTime:null,modo:null};
function setRes(f,p,status,motivo='',qtd=0){S_exp.results[norm(f)+'::'+p.toUpperCase().trim()]={f:norm(f),p:p.toUpperCase().trim(),status,motivo,qtd};}

// ─── EXP API ─────────────────────────────────────────────────
// ═══ API ══════════════════════════════════════════════
async function _refresh401Exp(){
  logExp('Token expirou (401) — renovando...','warn');
  const ok=await _renovarTokenSilencioso();
  if(ok)return;
  if(!document.querySelector('.aa-ov')){
    const v=await modal({tipo:'warn',icone:ICONS.key,titulo:'Token expirado',mensagem:'Não foi possível renovar automaticamente.\nClique em qualquer menu do site e depois clique em Pronto.',btns:[{t:'Pronto',v:'ok',cls:'p'},{t:'Cancelar',v:'cancel',cls:'d'}]});
    if(v==='cancel')throw new Error('Processo cancelado: token expirado');
    syncTok();
  }
}
async function reqExp(method,ep,body=null,retry=0){
  await ensureToken();
  const auth=getTok();
  if(!auth)throw new Error('Token não capturado — faça qualquer ação no site.');
  const res=await fetch(C.API+ep,{method,headers:{'Content-Type':'application/json','Authorization':auth},body:body?JSON.stringify(body):null});
  if(res.status>=200&&res.status<300){const t=await res.text();return t?JSON.parse(t):{};}
  if(res.status===404)return null;
  if(res.status===401&&retry<C.RET){await _refresh401Exp();return reqExp(method,ep,body,retry+1);}
  const e=await res.text().catch(()=>'');throw new Error(`HTTP ${res.status}: ${e.slice(0,120)}`);
}
const yr=()=>new Date().getFullYear();
const A_exp={
  sols:bc=>reqExp('GET',`/v1/expedition/solicitations?offset=1&limit=1000&branchCode=${bc}&status=CREATED,CREATING,IN_SEPARATION,PARTIAL_SHIPPING,PENDING&startDate=${yr()}-01-01&endDate=${yr()}-12-31&originCode=${C.OC}`),
  solDet:id=>reqExp('GET',`/v1/solicitations/solicitation-detail/${id}`),
  envSep:(sid,ic,q)=>reqExp('POST','/v1/separation',{solicitationBranchAssetId:sid,itemCode:ic,qntdSolicitation:q}),
  sepAsset:(aid,bd)=>reqExp('POST','/v1/separation/asset',{assetId:String(aid),branchDestinyId:Number(bd),branchOriginId:String(C.OC),qtd:0}),
  listSep:()=>reqExp('GET',`/v1/expedition/separateds/items?originId=${C.OID}`),
  detSep:(ids,ic)=>reqExp('GET',`/v1/expedition/separateds/assets?solicitationsBranchAssetIds=${Array.isArray(ids)?ids.join(','):ids}&itemCode=${ic}`),
  criarCarga:(bid,assets)=>reqExp('POST','/v1/expedition/load',{branchId:bid,loadAsset:assets}),
  addCarga:(lid,bid,assets)=>reqExp('PUT',`/v1/expedition/load/${lid}`,{branchId:bid,loadAsset:assets}),
  listarCargas:()=>reqExp('GET',`/v1/expedition/loads?offset=1&limit=20&status=PENDING,CREATED,HAS_NF,NF_ERROR&startDate=${yr()}-01-01&endDate=${yr()}-12-31&originCode=${C.OC}`),
  enviarCarga:(id,tp,dt)=>reqExp('PUT',`/v1/expedition/load/address/${id}`,{departureDate:dt,freightType:tp}),
  filsCarga:id=>reqExp('GET',`/v1/expedition/load/${id}/conference/branches`),
  itensBranch:(lid,bid)=>reqExp('GET',`/v1/expedition/load/${lid}/conference/branch/${bid}/items?originId=${C.OID}`),
  conferir:(lid,aid,tr)=>reqExp('PUT','/v1/expedition/load/conference',{loadId:lid,assetId:aid,trackingNumber:tr||''}),
  nfe:(lid,did)=>reqExp('POST','/v1/expedition/load/invoice',{loadId:lid,destinyId:did,originId:C.OID}),
  detCarga:id=>reqExp('GET',`/v1/expedition/load/${id}`),
};

// ─── EXP uiToken ─────────────────────────────────────────────
function uiTokenExp(){
  const el=document.getElementById('exp-tok');
  const tx=document.getElementById('exp-tok-txt');
  const fill=document.getElementById('exp-tok-fill');
  if(!el||!tx)return;
  if(!getTok()){
    el.className='sol-tok-bar w';
    tx.textContent='Aguardando token...';
    if(fill){fill.style.transition='none';fill.style.width='0%';}
    return;
  }
  if(_tokenSessaoExpirou){
    el.className='sol-tok-bar ex';
    tx.textContent='Sessão expirou — clique em qualquer menu';
    if(fill){fill.style.transition='none';fill.style.width='0%';}
    return;
  }
  const s=tokSecs();
  const maxSec=300;
  const pct=s!==null?Math.min(100,Math.max(0,(s/maxSec)*100)):100;
  if(s!==null&&s<=60){
    el.className='sol-tok-bar ex';
    tx.textContent=s<=0?'Renovando...':s+'s restantes';
    if(fill){fill.style.transition='width 1s linear';fill.style.width=pct+'%';}
  }else if(s!==null&&s<=180){
    el.className='sol-tok-bar w';
    tx.textContent=Math.ceil(s/60)+'min restantes';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  }else{
    el.className='sol-tok-bar ok';
    tx.textContent=(s!==null?Math.ceil(s/60):5)+'min · Token ativo';
    if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}
  }
}

// ─── EXP buildPanel ──────────────────────────────────────────
// ═══ PAINEL ═══════════════════════════════════════════
function buildPanel_exp(){
  if(document.getElementById('__aa__'))return;
  if(!document.body)return setTimeout(buildPanel_exp,10);

  const root=document.createElement('div');
  root.id='__aa__';
  root.classList.add('off');
  root.innerHTML=
    '<div class="sol-header" id="exp-drag-handle">'+
      '<div class="sol-header-left">'+
        '<svg class="pl" viewBox="0 0 240 240">'+
          '<circle class="pl__ring pl__ring--a" cx="120" cy="120" r="105" fill="none" stroke-width="20" stroke-dasharray="0 660" stroke-dashoffset="-330" stroke-linecap="round"></circle>'+
          '<circle class="pl__ring pl__ring--b" cx="120" cy="120" r="35" fill="none" stroke-width="20" stroke-dasharray="0 220" stroke-dashoffset="-110" stroke-linecap="round"></circle>'+
          '<circle class="pl__ring pl__ring--c" cx="85" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle>'+
          '<circle class="pl__ring pl__ring--d" cx="155" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle>'+
        '</svg>'+
        '<div class="sol-header-info">'+
          '<div class="sol-header-title">Expedição</div>'+
          '<div class="sol-header-sub">created by joao.gmarques</div>'+
        '</div>'+
      '</div>'+
      '<div class="sol-header-btns">'+
        '<button class="sol-hbtn" id="exp-switch" title="Trocar script" style="font-size:11px;">⊞</button>'+
        '<button class="sol-hbtn" id="exp-min" title="Minimizar"></button>'+
        '<button class="sol-hbtn close-btn" id="exp-close" title="Fechar">✕</button>'+
      '</div>'+
    '</div>'+

    '<div class="sol-welcome-inline">'+
      '<div class="sol-welcome-av" id="exp-welcome-av">?</div>'+
      '<div>'+
        '<div class="sol-welcome-txt">Olá, <span class="sol-welcome-name" id="exp-welcome-name">usuário</span></div>'+
        '<div class="sol-welcome-sub">Automação de ativos ativa</div>'+
      '</div>'+
    '</div>'+

    '<div class="sol-tok-bar w" id="exp-tok">'+
      '<div class="sol-tok-dot"></div>'+
      '<span class="sol-tok-label" id="exp-tok-txt">Aguardando token...</span>'+
      '<div class="sol-tok-track"><div class="sol-tok-fill" id="exp-tok-fill" style="width:0%"></div></div>'+
    '</div>'+

    '<div class="sol-body">'+

      // MODO DE EXECUÇÃO — no topo, igual ao content_ui
      '<div class="sol-card">'+
        '<div class="sol-card-label">Modo de Execução</div>'+
        '<div class="sol-modo-selector">'+
          '<label class="sol-modo-radio">'+
            '<input type="radio" name="aa-mode" id="aa-mode-full" value="full" checked/>'+
            '<span class="sol-modo-name">Completo</span>'+
          '</label>'+
          '<label class="sol-modo-radio">'+
            '<input type="radio" name="aa-mode" id="aa-mode-sep" value="sep"/>'+
            '<span class="sol-modo-name">Separação</span>'+
          '</label>'+
          '<label class="sol-modo-radio">'+
            '<input type="radio" name="aa-mode" id="aa-mode-carga" value="carga"/>'+
            '<span class="sol-modo-name">Carga</span>'+
          '</label>'+
        '</div>'+
        '<div class="sol-modo-desc" id="aa-modo-desc">'+
          'Executa o fluxo <strong>completo</strong>: solicitação → separação → carga → conferência → NF-e → e-mails.'+
          '<br><span class="sol-gemco-example">Recomendado para início do processo</span>'+
          '<br><span class="sol-gemco-example" style="margin-top:4px;opacity:.8;">550 - Monitor x1 &nbsp;→&nbsp; filial, produto, qtd</span>'+
        '</div>'+
      '</div>'+

      // FILIAIS
      '<div class="sol-card">'+
        '<div class="sol-card-label">Filiais e Produtos</div>'+
        '<textarea class="sol-ta" id="aa-ta" rows="5" placeholder="790&#10;1321 - TC500 x2&#10;452 - Cadeira - 3&#10;500,microcomputador,1"></textarea>'+
      '</div>'+

      // TYPEWRITER
      '<div class="sol-typewriter-wrap" id="exp-typewriter">'+
        '<div class="sol-typewriter">'+
          '<div class="tw-slide"><i></i></div>'+
          '<div class="tw-paper"></div>'+
          '<div class="tw-keyboard"></div>'+
        '</div>'+
        '<div class="sol-tw-spinner">Processando'+
          '<div class="sol-tw-spinner-track">'+
            '<span class="sol-tw-word">solicitação...</span>'+
            '<span class="sol-tw-word">separação...</span>'+
            '<span class="sol-tw-word">carga...</span>'+
            '<span class="sol-tw-word">conferência...</span>'+
            '<span class="sol-tw-word">NF-e...</span>'+
          '</div>'+
        '</div>'+
      '</div>'+

      // INICIAR
      '<button class="sol-btn-run-wrap" id="aa-run">'+
        '<div class="sol-btn-run-inner">INICIAR PROCESSO'+
          '<svg class="sol-btn-run-svg" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">'+
            '<path d="M11.6801 14.62L14.2401 12.06L11.6801 9.5" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M4 12.0601H14.17" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
            '<path d="M12 4C16.42 4 20 7 20 12C20 17 16.42 20 12 20" stroke="white" stroke-width="2" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>'+
          '</svg>'+
        '</div>'+
      '</button>'+

      // PARAR
      '<div class="sol-stop-section" id="sol-stop-section">'+
        '<div class="sol-btn-stop-wrap" id="aa-stop" style="display:flex">'+
          '<span class="sol-stop-text">Parar Processo</span>'+
          '<span class="sol-stop-icon">'+
            '<svg class="sol-stop-svg" height="512" viewBox="0 0 512 512" width="512" xmlns="http://www.w3.org/2000/svg">'+
              '<path d="M112,112l20,320c.95,18.49,14.4,32,32,32H348c17.67,0,30.87-13.51,32-32l20-320" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
              '<line style="stroke:#fff;stroke-linecap:round;stroke-miterlimit:10;stroke-width:32px" x1="80" x2="432" y1="112" y2="112"/>'+
              '<path d="M192,112V72h0a23.93,23.93,0,0,1,24-24h80a23.93,23.93,0,0,1,24,24h0v40" style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px"/>'+
              '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="256" x2="256" y1="176" y2="400"/>'+
              '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="184" x2="192" y1="176" y2="400"/>'+
              '<line style="fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-width:32px" x1="328" x2="320" y1="176" y2="400"/>'+
            '</svg>'+
          '</span>'+
        '</div>'+
      '</div>'+

      // E-MAILS (único botão secundário mantido)
      '<button class="sol-btn-email" id="aa-email">Enviar e-mails p/ carga</button>'+

      // STATUS + PROGRESS
      '<div class="sol-divider"></div>'+
      '<div class="sol-status" id="aa-st">Pronto para iniciar.</div>'+
      '<div class="sol-progress-wrap" id="aa-pw"><div class="sol-progress-bar" id="aa-pb"></div></div>'+

    '</div>'+

    '<div class="sol-log-section">'+
      '<div class="sol-log-header" id="aa-lh">'+
        '<span class="sol-log-title">Logs <span class="sol-log-count" id="aa-lc">0</span></span>'+
        '<button class="sol-log-clear" id="aa-lclr">limpar</button>'+
      '</div>'+
      '<div class="sol-log-body" id="aa-lb"><div class="sol-log-entry info">Aguardando...</div></div>'+
    '</div>';

  document.body.appendChild(root);
  _buildPanelNav(root,'exp');

  const tab=document.createElement('button');
  tab.id='__aa_tab__';tab.innerHTML='<span class="tab-ico-exp"><i></i><i></i><i></i></span>';
  document.body.appendChild(tab);

  // DRAG
  let isDragging=false,dragOffX=0,dragOffY=0;
  const handle=document.getElementById('exp-drag-handle');
  handle.addEventListener('mousedown',e=>{
    if(e.target.closest('.sol-hbtn'))return;
    isDragging=true;
    const r=root.getBoundingClientRect();
    dragOffX=e.clientX-r.left;dragOffY=e.clientY-r.top;
    document.body.style.userSelect='none';
  });
  document.addEventListener('mousemove',e=>{
    if(!isDragging)return;
    let x=e.clientX-dragOffX,y=e.clientY-dragOffY;
    x=Math.max(0,Math.min(x,window.innerWidth-root.offsetWidth));
    y=Math.max(0,Math.min(y,window.innerHeight-60));
    root.style.left=x+'px';root.style.top=y+'px';root.style.right='auto';
  });
  document.addEventListener('mouseup',()=>{if(isDragging){isDragging=false;document.body.style.userSelect='';}});

  // SWITCH SCRIPT
  document.getElementById('exp-switch').onclick=e=>{e.stopPropagation();showLauncher();};

  // CLOSE
  root.querySelector('#exp-close').onclick=e=>{
    e.stopPropagation();
    root.classList.add('off');
    tab.style.display='flex';
    tab.classList.remove('popping');
    void tab.offsetWidth;
    tab.classList.add('popping');
    setTimeout(()=>tab.classList.remove('popping'),1200);
  };
  tab.onclick=()=>{root.classList.remove('off');tab.style.display='none';};

  // MINIMIZE
  const minBtn=root.querySelector('#exp-min');
  minBtn.setAttribute('data-state','open');
  let mini=false;
  minBtn.onclick=e=>{
    e.stopPropagation();mini=!mini;
    root.classList.toggle('minimized',mini);
    minBtn.setAttribute('data-state',mini?'closed':'open');
    minBtn.title=mini?'Restaurar':'Minimizar';
  };

  // MODO — descrições por modo
  const fmt='<br><span class="sol-gemco-example" style="margin-top:4px;opacity:.8;">550 - Monitor x1 &nbsp;→&nbsp; filial, produto, qtd</span>';
  const modoDescs={
    full:'Executa o fluxo <strong>completo</strong>: solicitação → separação → carga → conferência → NF-e → e-mails.<br><span class="sol-gemco-example">Recomendado para início do processo</span>'+fmt,
    sep:'Inicia a partir da <strong>separação</strong>, pulando solicitação.<br><span class="sol-gemco-example">Use quando a solicitação já foi feita</span>'+fmt,
    carga:'Inicia a partir da <strong>carga</strong>, pulando solicitação e separação.<br><span class="sol-gemco-example">Use quando separação já foi concluída</span>'+fmt
  };
  document.querySelectorAll('input[name="aa-mode"]').forEach(r=>{
    r.addEventListener('change',()=>{
      const desc=document.getElementById('aa-modo-desc');
      if(desc)desc.innerHTML=modoDescs[r.value]||'';
    });
  });

  document.getElementById('aa-run').onclick=startExp;
  document.getElementById('aa-stop').onclick=()=>{S_exp.stop=true;setStExp('Parada solicitada...');logExp('Interrompido pelo usuário.','warn');};
  document.getElementById('aa-email').addEventListener('click',testarEmails);

  let logOpen=true;
  document.getElementById('aa-lh').onclick=()=>{logOpen=!logOpen;document.getElementById('aa-lb').style.display=logOpen?'':'none';};
  document.getElementById('aa-lclr').onclick=e=>{e.stopPropagation();document.getElementById('aa-lb').innerHTML='';_lc_exp=0;document.getElementById('aa-lc').textContent='0';};

  if(_userName)updateWelcome();
  uiTokenExp();
  setInterval(uiTokenExp,5000);
}

// ─── EXP UI helpers + modals ─────────────────────────────────
function showWorkingExp(show){
  const tw=document.getElementById('exp-typewriter');
  if(tw)tw.classList.toggle('active',show);
}
function getMode(){
  const r=document.querySelector('input[name="aa-mode"]:checked');
  return r?r.value:'full';
}

// ═══ UI HELPERS ════════════════════════════════════════
function setStExp(t,on=true){
  const el=document.getElementById('aa-st');
  if(!el)return;el.textContent=t;el.className='sol-status'+(on?' on':'');
}
function setProgExp(p){
  const w=document.getElementById('aa-pw'),b=document.getElementById('aa-pb');
  if(!w||!b)return;
  if(p===null){w.classList.remove('on');return;}
  w.classList.add('on');b.style.width=p+'%';
}
let _lc_exp=0;
function logExp(msg,type='info'){
  const lb=document.getElementById('aa-lb');if(!lb)return;
  _lc_exp++;
  const lc=document.getElementById('aa-lc');if(lc)lc.textContent=_lc_exp;
  const t=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const d=document.createElement('div');d.className='sol-log-entry '+type;
  d.textContent=t+'  '+msg;lb.appendChild(d);lb.scrollTop=lb.scrollHeight;
  if(lb.children.length>200)lb.removeChild(lb.children[0]);
}

// ═══ MODAIS ════════════════════════════════════════════


// ─── EXP Logic (start, steps, NF-e, emails, final) ───────────
// ═══ MODAL RESUMO SOLICITAÇÃO ══════════════════════════
async function modalResumoSolicitacao(){
  const results=Object.values(S_exp.results);
  const oks=results.filter(r=>r.status==='ok');
  const fails=results.filter(r=>r.status==='fail');
  let tabHTML='<table class="aa-rtable"><thead><tr><th>Filial</th><th>Produto</th><th>Qtd</th><th>Status</th></tr></thead><tbody>';
  for(const r of[...oks,...fails]){
    const tag=r.status==='ok'?'<span class="tag-ok">✓ OK</span>':'<span class="tag-fail">✗ Falhou</span>';
    tabHTML+='<tr class="'+(r.status==='ok'?'ok':'fail')+'"><td><strong>'+r.f+'</strong></td><td style="font-family:var(--mg-mono);font-size:10.5px">'+r.p+'</td><td style="font-family:var(--mg-mono)">'+( r.status==='ok'?'×'+r.qtd:'—')+'</td><td>'+tag+'</td></tr>';
    if(r.status==='fail')tabHTML+='<tr class="fail"><td colspan="4" style="font-size:9px;color:var(--mg-red);padding:2px 8px 5px">↳ '+r.motivo+'</td></tr>';
  }
  tabHTML+='</tbody></table>';
  const tip=fails.length>0
    ?'<div class="aa-res-tip">Filiais com erro: <strong style="color:var(--mg-orange)">'+fails.map(f=>f.f).join(', ')+'</strong></div>'
    :'<div class="aa-res-tip" style="color:var(--mg-green)">✓ Todas as filiais foram solicitadas com sucesso!</div>';
  return await modal({
    icone:oks.length>0&&fails.length===0?ICONS.target:ICONS.clipboard,
    titulo:'Resultado das Solicitações',
    tipo:fails.length>0?'warn':'ok',
    wide:'aa-res-modal',
    html:'<div class="aa-res-sum">'+
      '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-blue)">'+results.length+'</div><div class="aa-res-lbl">Total</div></div>'+
      '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-green)">'+oks.length+'</div><div class="aa-res-lbl">OK</div></div>'+
      '<div class="aa-res-cell"><div class="aa-res-val" style="color:'+(fails.length?'var(--mg-red)':'var(--mg-green)')+'">'+fails.length+'</div><div class="aa-res-lbl">Falhas</div></div>'+
      '</div>'+tip+
      '<div style="max-height:200px;overflow-y:auto;border:1px solid var(--mg-b1);border-radius:8px;margin-bottom:12px;">'+tabHTML+'</div>',
    btns:[{t:'Parar aqui',v:'stop',cls:'d'},{t:'Continuar separação',v:'go',cls:'p'}]
  });
}

// ═══ PROCESS — START ══════════════════════════════════
async function startExp(){
  const raw=document.getElementById('aa-ta')?.value||'';
  const jobs=parseFilaisExp(raw);
  const mode=getMode();
  if(!getTok()){
    await modal({tipo:'err',icone:ICONS.lock,titulo:'Token não capturado',mensagem:'Faça qualquer ação no site (clique em Recebimento, Expedição, etc.) para o token ser capturado.',btns:[{t:'Entendido',v:'ok',cls:'p'}]});
    return;
  }
  if(!jobs.length){
    await modal({tipo:'err',icone:ICONS.edit,titulo:'Nenhuma filial',mensagem:'Informe ao menos uma filial no campo acima.',btns:[{t:'Ok',v:'ok',cls:'p'}]});
    return;
  }
  const mLabel={full:'COMPLETO',sep:'SEPARAÇÃO',carga:'CARGA'};
  Object.assign(S_exp,{running:true,stop:false,jobs,results:{},sentItems:[],sepFiliais:[],jobsOk:[],sepAssets:[],
    cargaId:null,cargaOk:false,freight:null,depDate:null,
    confOk:0,confErr:0,confFilOk:[],confFilErr:[],tracks:{},
    nfeOk:false,nfeSucess:[],nfeFail:[],startTime:Date.now(),modo:mLabel[mode]||mode});
  for(const j of jobs)setRes(j.filial,j.prod,'pending','Em processamento');

  document.getElementById('aa-run').style.display='none';
  document.getElementById('sol-stop-section').classList.add('active');
  showWorkingExp(true);
  setProgExp(5);
  logExp(`Modo ${mLabel[mode]} · ${jobs.length} job(s)`,'info');

  try{
    if(mode==='full'){
      setStExp('Etapa 1 — Solicitações');setProgExp(10);
      await stepSolicitacao();
      if(!S_exp.stop){
        const oks=Object.values(S_exp.results).filter(r=>r.status==='ok');
        if(oks.length>0){
          const dec=await modalResumoSolicitacao();
          if(dec==='stop'||dec===null){S_exp.stop=true;}
        }else{
          await modal({tipo:'err',icone:ICONS.sad,titulo:'Nenhuma solicitação processada',mensagem:'Nenhuma filial teve itens enviados para separação.\n\nVerifique os dados e tente novamente.',btns:[{t:'Ok',v:'ok',cls:'p'}]});
          S_exp.stop=true;
        }
      }
      if(!S_exp.stop&&S_exp.jobsOk.length){setStExp('Etapa 2 — Separação');setProgExp(28);await stepSeparacao();if(!S_exp.stop)await stepBuscarSep();}
      if(!S_exp.stop&&S_exp.sepAssets.length){setStExp('Etapa 3 — Carga');setProgExp(70);await stepCarga();}
      // REMOVIDO: Não faz mais conferência automaticamente
      // if(!S_exp.stop&&S_exp.cargaId&&S_exp.cargaOk){setStExp('Etapa 4 — Conferência');setProgExp(68);await stepConferencia();}
    }else if(mode==='sep'){
      S_exp.jobsOk=[...jobs];S_exp.sepFiliais=[...new Set(jobs.map(j=>j.filial))];
      await stepSeparacao();if(!S_exp.stop)await stepBuscarSep();
      if(!S_exp.stop&&S_exp.sepAssets.length){setProgExp(70);await stepCarga();}
      // REMOVIDO: Não faz mais conferência automaticamente
      // if(!S_exp.stop&&S_exp.cargaId&&S_exp.cargaOk)await stepConferencia();
    }else if(mode==='carga'){
      S_exp.sepFiliais=[...new Set(jobs.map(j=>j.filial))];
      await stepBuscarSep();
      if(!S_exp.stop&&S_exp.sepAssets.length){setProgExp(70);await stepCarga();}
      // REMOVIDO: Não faz mais conferência automaticamente
      // if(!S_exp.stop&&S_exp.cargaId&&S_exp.cargaOk)await stepConferencia();
    }
  }catch(e){
    logExp(`Erro fatal: ${e.message}`,'err');
    setStExp(`Erro: ${e.message}`,true);
  }finally{
    // Email automático removido - só pelo botão quando necessário
    // Não faz mais conferência, NF-e automática ou emails após criar carga
  }

  showWorkingExp(false);
  S_exp.running=false;
  document.getElementById('aa-run').style.display='';
  if(!S_exp.stop){const _expTa=document.getElementById('aa-ta');if(_expTa)_expTa.value='';}
  document.getElementById('sol-stop-section').classList.remove('active');
  setProgExp(100);setTimeout(()=>setProgExp(null),600);
  setStExp(S_exp.stop?'Interrompido.':'Processo finalizado ✓',false);
  if(!S_exp.stop){logExp('Finalizado.','ok');await finalModal();}
}
async function stepSolicitacao(){
  logExp('── SOLICITAÇÕES ──','info');
  for(let i=0;i<S_exp.jobs.length;i++){
    if(S_exp.stop)break;
    const job=S_exp.jobs[i];
    const pu=job.prod.toUpperCase();
    setStExp(`Solicitação ${i+1}/${S_exp.jobs.length} — Filial ${job.filial}`);
    logExp(`Buscando filial ${job.filial} · "${job.prod}"`,'info');
    try{
      const resp=await A_exp.sols(job.filial);
      const sols=Array.isArray(resp)?resp:(resp?.records||resp?.content||[]);
      if(!sols.length){setRes(job.filial,job.prod,'fail','Nenhuma solicitação encontrada para esta filial');logExp(`Filial ${job.filial}: sem solicitações.`,'warn');continue;}
      let total=0,found=false;
      for(const sol of sols){
        if(S_exp.stop)break;
        const solId=sol.id||sol.solicitationId;if(!solId)continue;
        const det=await A_exp.solDet(solId);if(!det)continue;
        const assets=det.solicitationAssets?.pending?.assets||det.assets?.filter(a=>a.status==='PENDING')||det.solicitationBranchAssets?.filter(a=>a.status==='PENDING')||[];
        for(const asset of assets){
          const rn=[asset.itemName,asset.name,asset.description,asset.productDescription,asset.assetName].find(v=>typeof v==='string'&&v.trim());
          const iname=(rn||'').toUpperCase();
          const icode=asset.itemCode||asset.code||asset.sku||asset.productCode;
          const sbaid=asset.solicitationBranchAssetId||asset.id;
          const qtd=asset.pending||asset.amount||asset.quantity||1;
          if(!iname.includes(pu))continue;
          found=true;
          try{
            await A_exp.envSep(sbaid,icode,qtd);total+=qtd;
            S_exp.sentItems.push({filial:job.filial,product:iname,quantidade:qtd,solicitationBranchAssetId:sbaid,itemCode:icode});
            logExp(`✓ Filial ${job.filial}: "${iname}" ×${qtd}`,'ok');
          }catch(e){logExp(`Erro asset ${sbaid}: ${e.message}`,'err');}
          await sleep(300);
        }
      }
      if(total>0){
        S_exp.jobsOk.push(job);if(!S_exp.sepFiliais.includes(job.filial))S_exp.sepFiliais.push(job.filial);
        setRes(job.filial,job.prod,'ok',`${total} item(s) enviados`,total);
        logExp(`✓ Filial ${job.filial}: ${total} item(s) ok.`,'ok');
      }else if(!found){
        setRes(job.filial,job.prod,'fail',`"${job.prod}" não encontrado nas solicitações pendentes`);
        logExp(`Filial ${job.filial}: "${job.prod}" não encontrado.`,'warn');
      }else{
        setRes(job.filial,job.prod,'fail','Produto encontrado mas falhou ao enviar');
        logExp(`Filial ${job.filial}: erro ao enviar.`,'err');
      }
    }catch(e){
      setRes(job.filial,job.prod,'fail',`Erro de API: ${e.message}`);
      logExp(`Erro filial ${job.filial}: ${e.message}`,'err');
      const d=await modal({tipo:'err',titulo:'Erro na Solicitação',mensagem:`Filial ${job.filial} falhou.`,det:e.message,btns:[{t:'Parar',v:'stop',cls:'d'},{t:'Pular',v:'skip',cls:'p'}]});
      if(d==='stop'){S_exp.stop=true;break;}
    }
    await sleep(500);
  }
}

async function stepSeparacao(){
  logExp('── SEPARAÇÃO ──','info');
  const plan={};
  for(const d of S_exp.sentItems){
    const fn=norm(d.filial),ic=(d.itemCode||'').toString().trim(),qtd=Number(d.quantidade||1);
    if(!fn||!ic||!qtd)continue;
    plan[fn]=plan[fn]||{};
    if(!plan[fn][ic])plan[fn][ic]={ic,desc:d.product||`Item ${ic}`,qtd:0};
    plan[fn][ic].qtd+=qtd;
  }
  const flist=(S_exp.sepFiliais.length?S_exp.sepFiliais:Object.keys(plan)).map(f=>norm(f)).filter(Boolean);
  for(let i=0;i<flist.length;i++){
    if(S_exp.stop)break;
    const fn=flist[i];const fp=plan[fn];
    if(!fp||!Object.keys(fp).length){logExp(`Filial ${fn}: sem plano.`,'warn');continue;}
    setStExp(`Separação ${i+1}/${flist.length} — Filial ${fn}`);
    logExp(`Bipagem — Filial ${fn}`,'warn');
    const used=new Set();
    for(const item of Object.values(fp)){
      if(S_exp.stop)break;
      const{ic,desc,qtd:total}=item;if(!total)continue;
      logExp(`Filial ${fn}: "${desc}" → bipar ${total}`,'info');
      let bip=0;
      while(bip<total&&!S_exp.stop){
        const inp=await prompt2({icone:ICONS.search,titulo:`Bipagem — Filial ${fn}`,mensagem:`${desc}\nItemCode: ${ic}\n\nProgresso: ${bip}/${total}\n\nBipe ou cole o assetId:`,ph:'assetId...'});
        if(inp===null){
          const d=await modal({tipo:'err',titulo:'Bipagem cancelada',mensagem:'O que deseja fazer?',btns:[{t:'Abortar',v:'abort',cls:'d'},{t:'Continuar',v:'retry',cls:'p'}]});
          if(d==='abort')throw new Error(`Separação cancelada filial ${fn}`);
          continue;
        }
        const ids=String(inp).split(/[\s,;]+/).map(x=>norm(x)).filter(Boolean);
        for(const aid of ids){
          if(bip>=total)break;
          if(used.has(aid)){logExp(`Ativo ${aid} já bipado.`,'warn');continue;}
          try{
            await A_exp.sepAsset(aid,fn);used.add(aid);bip++;
            logExp(`✓ Ativo ${aid} (${bip}/${total})`,'ok');
          }catch(e){
            logExp(`Erro bipar ${aid}: ${e.message}`,'err');
            const d=await modal({tipo:'err',titulo:'Erro ao bipar',mensagem:`Ativo ${aid} falhou.`,det:e.message,btns:[{t:'Parar',v:'stop',cls:'d'},{t:'Pular',v:'skip'},{t:'Tentar',v:'retry',cls:'p'}]});
            if(d==='stop'){S_exp.stop=true;throw new Error('Interrompido');}
            if(d==='skip')bip++;
          }
          await sleep(150);
        }
      }
    }
  }
  logExp('Separação concluída.','ok');
}

async function stepBuscarSep(){
  logExp('── BUSCANDO SEPARADOS ──','info');
  setStExp('Buscando ativos separados...');
  const sep=await A_exp.listSep();
  if(!sep?.length){logExp('Nenhum ativo separado.','warn');return;}
  for(const g of sep){
    for(const b of(g.solicitationsBranch||[])){
      const bid=b.branchId,fn=norm(bid);
      const match=!S_exp.sepFiliais.length||S_exp.sepFiliais.some(f=>norm(f)===fn);
      if(!match)continue;
      const ids=(b.solicitationsAssets||[]).map(sa=>sa.id);
      for(const item of(b.items||[])){
        const{itemCode:ic,description:desc}=item;
        if(!ic||!ids.length)continue;
        try{
          const dets=await A_exp.detSep(ids,ic);
          if(dets?.length)for(const a of dets){const id=a.separatedAssetId||a.id;if(id)S_exp.sepAssets.push({separatedAssetId:id,branchId:bid,itemCode:ic,description:desc});}
          logExp(`Filial ${bid}: ${dets?.length||0} "${desc}" prontos.`,'info');
        }catch(e){logExp(`Erro item ${ic}: ${e.message}`,'err');}
        await sleep(200);
      }
    }
  }
  logExp(`Total: ${S_exp.sepAssets.length} ativo(s).`,'ok');
}

async function stepCarga(){
  logExp('── CARGA ──','info');
  if(!S_exp.sepAssets.length)throw new Error('Nenhum ativo para a carga');
  const la=S_exp.sepAssets.map(a=>({separatedAssetId:a.separatedAssetId}));
  const op=await modal({icone:ICONS.truck,titulo:'Opção de Carga',mensagem:`${la.length} ativo(s) prontos.\n\nComo deseja prosseguir?`,btns:[{t:'Nova Carga',v:'new',cls:'p'},{t:'Carga Existente',v:'ex'}]});
  if(!op)return;
  try{
    if(op==='ex')await addCargaEx(la);
    else await novaCarga(la);
  }catch(e){
    logExp(`Erro carga: ${e.message}`,'err');
    const id=await prompt2({icone:ICONS.warn,titulo:'Erro na API',mensagem:'Digite o ID da carga manualmente:',ph:'ID...'});
    if(id&&!isNaN(parseInt(id))){S_exp.cargaId=parseInt(id);logExp(`Carga ${id} manual.`,'warn');}
    else throw e;
  }
}

async function addCargaEx(la){
  const r=await A_exp.listarCargas();const cs=r?.records||(Array.isArray(r)?r:[]);
  if(!cs.length)return novaCarga(la);
  const idx=await listaModal({icone:ICONS.clipboard,titulo:'Selecionar Carga',itens:cs.map(c=>({t:`Carga #${c.id}`,s:`${c.freightType||'?'} · ${c.date?c.date.split('T')[0]:'?'}`,d:c.destinationsCode||''}))});
  if(idx===null)return;
  const cargaSel=cs[idx];
  S_exp.cargaId=cargaSel.id;
  // Pega os dados da carga existente pra usar no e-mail
  S_exp.freight=cargaSel.freightType||'DEDICATED';
  S_exp.depDate=cargaSel.departureDate||cargaSel.date||'';
  await A_exp.addCarga(S_exp.cargaId,C.OC,la);
  logExp(`✓ ${la.length} ativo(s) → carga #${S_exp.cargaId}`,'ok');
  const c=await modal({tipo:'ok',titulo:'Ativos adicionados!',mensagem:`Carga #${S_exp.cargaId}\n${la.length} ativos.\n\nConferir agora?`,btns:[{t:'Não',v:'n'},{t:'Sim',v:'s',cls:'p'}]});
  S_exp.cargaOk=c==='s';
}

async function novaCarga(la){
  const r=await A_exp.criarCarga(C.OC,la);
  S_exp.cargaId=r?.loadId||r?.id;if(!S_exp.cargaId)throw new Error('API não retornou loadId');
  logExp(`✓ Carga #${S_exp.cargaId} criada!`,'ok');
  // Tipo de frete — agora com ABA
  const tp=await prompt2({icone:ICONS.truck,titulo:'Tipo de Frete',mensagem:'D = DEDICADO\nC = CORREIOS\nA = ABA',ph:'D, C ou A'});
  if(!tp){logExp('Carga criada, não enviada.','warn');return;}
  let ft='DEDICATED';
  const tpu=tp.trim().toUpperCase();
  if(tpu.startsWith('C'))ft='CORREIOS';
  else if(tpu.startsWith('A'))ft='ABA';
  else ft='DEDICATED';
  S_exp.freight=ft;
  const dh=await dateTimeModal({icone:ICONS.calendar,titulo:'Data e Hora da Saída',mensagem:'Selecione a data e hora prevista para saída da carga:'});
  let dd;
  if(!dh){const t=new Date();t.setDate(t.getDate()+1);t.setHours(8,0,0,0);dd=t.toISOString().slice(0,19);}
  else{dd=dh+':00';}
  S_exp.depDate=dd;
  const freteLabel=ft==='CORREIOS'?'Correios':ft==='ABA'?'ABA':'Dedicado';
  const c=await modal({tipo:'info',icone:ICONS.send,titulo:'Confirmar Envio',mensagem:`Carga: #${S_exp.cargaId}\nTipo: ${freteLabel}\nSaída: ${dd.replace('T',' ')}\nAtivos: ${la.length}`,btns:[{t:'Cancelar',v:'n'},{t:'Enviar',v:'s',cls:'p'}]});
  if(c!=='s'){logExp('Envio cancelado.','warn');return;}
  await A_exp.enviarCarga(S_exp.cargaId,ft,dd);S_exp.cargaOk=true;logExp(`✓ Carga #${S_exp.cargaId} enviada!`,'ok');
}

// Funções removidas: stepConferencia, stepNFe, emitirEtiquetas
// O fluxo agora para na criação de carga
// Manter _fetchItensCarga e envEmails apenas para o botão de e-mails manual

// Busca itens por filial da carga atual
async function _fetchItensCarga(fils){
  const ipf={};
  if(!S_exp.cargaId)return ipf;
  for(const f of fils){
    try{
      const its=await A_exp.itensBranch(S_exp.cargaId,f);
      const lst=[];
      if(its?.length)for(const g of its)for(const it of(g.items||[]))lst.push({produto:it.itemName||it.description||'Produto',qtd:(it.separatedAssets||[]).length||1});
      ipf[f]=lst.length?lst:[{produto:'Produto não identificado',qtd:1}];
    }catch(_){ipf[f]=[];}
  }
  return ipf;
}

async function envEmails(fils,itensPorFilial={},rastreiosOverride=null){
  if(!fils?.length)return;
  logExp(`E-mails para ${fils.length} filial(is)...`,'info');
  const APPS_URL='https://script.google.com/macros/s/AKfycbyLb40poG0mpnlC_1l8S7UeDlwvUrRfq69cqSw-8fdkVWvQrsKC8Db1tjtv_EaOz_Ki/exec';
  const rastreiosNorm={};
  for(const f of fils){
    const fn=String(f).replace(/\D/g,'').replace(/^0+/,'')||'0';
    let tr=null;
    if(rastreiosOverride){
      tr=rastreiosOverride[fn]||rastreiosOverride[f]||null;
    }else{
      tr=S_exp.tracks[f]||S_exp.tracks[fn]
        ||S_exp.tracks[fn.padStart(3,'0')]||S_exp.tracks[fn.padStart(4,'0')]
        ||S_exp.tracks[fn.padStart(5,'0')]||S_exp.tracks['0'+fn]||null;
    }
    if(tr)rastreiosNorm[fn]=tr;
  }
  const params=new URLSearchParams({
    acao:'enviarEmails',
    filiais:fils.join(','),
    carga:String(S_exp.cargaId||''),
    freightType:S_exp.freight||'DEDICATED',
    departureDate:S_exp.depDate||'',
    cd:C.OC,
    itensPorFilial:JSON.stringify(itensPorFilial),
    rastreios:JSON.stringify(rastreiosNorm)
  });
  return new Promise(resolve=>{
    const xhr=new XMLHttpRequest();
    xhr.open('GET',APPS_URL+'?'+params.toString(),true);
    xhr.onload=()=>{
      try{
        const j=JSON.parse(xhr.responseText);
        if(j.ok){
          const envStr=(j.enviados||[]).length?`✓ E-mails enviados: ${(j.enviados||[]).join(', ')}`:'(nenhum enviado)';
          logExp(envStr, (j.enviados||[]).length?'ok':'warn');
          if(j.erros?.length) j.erros.forEach(e=>logExp(`✗ Filial ${e.filial}: ${e.erro||'erro desconhecido'}`,'err'));
        }else logExp(`Apps Script erro: ${j.erro}`,'err');
      }catch(e){
        logExp(`Erro ao processar resposta: ${e.message}`,'err');
        logExp(`Resposta bruta: ${xhr.responseText}`,'info');
      }
      resolve();
    };
    xhr.onerror=()=>{
      logExp(`Erro de rede: ${xhr.status} ${xhr.statusText}`,'err');
      resolve();
    };
    xhr.send();
  });
}

async function testarEmails(){
  logExp('Buscando cargas...','info');
  let cs=[];try{const r=await A_exp.listarCargas();cs=r?.records||(Array.isArray(r)?r:[]);}catch(e){logExp(`Erro: ${e.message}`,'err');return;}
  if(!cs.length){logExp('Nenhuma carga.','warn');return;}
  const idx=await listaModal({icone:ICONS.email,titulo:'Selecione a Carga',itens:cs.map(c=>({t:`Carga #${c.id}`,s:`${c.freightType||'?'} · ${c.date?c.date.split('T')[0]:'?'}`,d:c.destinationsCode||''}))});
  if(idx===null)return;
  const ch=cs[idx];S_exp.cargaId=ch.id;S_exp.freight=ch.freightType;S_exp.depDate=ch.departureDate||ch.date||'';
  const ci=await A_exp.filsCarga(ch.id);
  let fils=[];for(const s of(ci?.stockCd||[]))for(const b of(s.branches||[])){const id=b.number||b.branchId;if(id){const _n=String(id).replace(/\D/g,'').replace(/^0+/,'')||'0';fils.push(_n);}}fils=[...new Set(fils)];
  if(!fils.length){logExp('Sem filiais.','warn');return;}
  const ipf=await _fetchItensCarga(fils);
  const c=await modal({tipo:'info',icone:ICONS.email,titulo:'Confirmar',mensagem:`Carga #${ch.id} · ${ch.freightType}\nFiliais (${fils.length}): ${fils.join(', ')}\n\nIsso enviará e-mails REAIS.`,btns:[{t:'Cancelar',v:'n'},{t:'Enviar',v:'s',cls:'p'}]});
  if(c!=='s')return;

  const rastreiosEmail={};
  if(ch.freightType==='CORREIOS'){
    logExp('Buscando códigos de rastreio automaticamente...','info');
    for(const f of fils){
      const fn=String(f).replace(/\D/g,'').replace(/^0+/,'')||'0';
      let trEncontrado=null;
      try{
        const its=await A_exp.itensBranch(ch.id,f);
        if(its?.length){
          outer:for(const g of its){
            for(const it of(g.items||[])){
              for(const asset of(it.separatedAssets||[])){
                const tr=asset.trackingNumber||asset.tracking||asset.trackCode||null;
                if(tr&&String(tr).trim()&&String(tr).trim()!=='null'){trEncontrado=String(tr).trim();break outer;}
              }
            }
          }
        }
      }catch(e){logExp(`Erro ao buscar rastreio filial ${fn}: ${e.message}`,'warn');}
      if(trEncontrado){
        rastreiosEmail[fn]=trEncontrado;
        logExp(`✓ Rastreio filial ${fn}: ${trEncontrado}`,'ok');
      }else{
        logExp(`Rastreio não encontrado para filial ${fn}, solicitando manualmente...`,'warn');
        let tr=null;
        while(!tr){
          tr=await prompt2({icone:ICONS.mail,titulo:`Rastreio — Filial ${fn}`,mensagem:`Digite o código para filial ${fn}:`,ph:'AA123456789BR'});
          if(!tr){
            const d=await modal({tipo:'err',titulo:'Rastreio obrigatório',mensagem:`Sem rastreio a filial ${fn} não receberá o código no e-mail.`,btns:[{t:'Pular esta filial',v:'skip',cls:'d'},{t:'Digitar',v:'retry',cls:'p'}]});
            if(d==='skip'){tr='(não informado)';break;}
          }
        }
        rastreiosEmail[fn]=tr;
        logExp(`Rastreio filial ${fn}: ${tr} (manual)`,'info');
      }
    }
  }
  await envEmails(fils,ipf,rastreiosEmail);
}

// ═══ RESUMO FINAL ══════════════════════════════════════
async function finalModal(){
  const results=Object.values(S_exp.results);
  const oks=results.filter(r=>r.status==='ok');
  const fails=results.filter(r=>r.status==='fail');
  const dur=S_exp.startTime?Math.round((Date.now()-S_exp.startTime)/1000):0;
  const mm=Math.floor(dur/60),ss=dur%60;
  const nome=_userName||'usuário';
  const rks=Object.keys(S_exp.tracks||{});

  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='aa-ov';
    const m=document.createElement('div');m.className='aa-final-modal aa-res-modal';

    // tabela de resultados
    let tab='';
    if(results.length>0){
      tab='<div style="max-height:180px;overflow-y:auto;border:1px solid var(--mg-b1);border-radius:10px;margin-bottom:10px;">'+
        '<table class="aa-rtable"><thead><tr><th>Filial</th><th>Produto</th><th>Status</th></tr></thead><tbody>';
      for(const r of[...oks,...fails]){
        const tag=r.status==='ok'?'<span class="tag-ok">✓ ×'+r.qtd+'</span>':'<span class="tag-fail">✗ Falhou</span>';
        tab+='<tr class="'+(r.status==='ok'?'ok':'fail')+'"><td><strong>'+r.f+'</strong></td>'+
          '<td style="font-family:var(--mg-mono);font-size:10px">'+r.p+'</td><td>'+tag+'</td></tr>';
        if(r.status==='fail')tab+='<tr class="fail"><td colspan="3" style="font-size:9px;color:var(--mg-red);padding:2px 8px 5px">↳ '+r.motivo+'</td></tr>';
      }
      tab+='</tbody></table></div>';
    }

    // info da carga
    let cargaInfo='';
    if(S_exp.cargaId){
      const freteLabel=S_exp.freight==='CORREIOS'?'Correios':S_exp.freight==='ABA'?'ABA':'Dedicado';
      cargaInfo='<div class="aa-final-sec">'+
        '<div class="aa-final-row"><span class="aa-final-k">Carga</span><span class="aa-final-v">#'+S_exp.cargaId+'</span></div>'+
        '<div class="aa-final-row"><span class="aa-final-k">Tipo</span><span class="aa-final-v">'+freteLabel+'</span></div>'+
        '<div class="aa-final-row"><span class="aa-final-k">Conferidos</span><span class="aa-final-v" style="color:'+(S_exp.confErr?'var(--mg-red)':'var(--mg-green)')+'">'+S_exp.confOk+(S_exp.confErr?' · '+S_exp.confErr+' erros':' ✓')+'</span></div>'+
        '<div class="aa-final-row"><span class="aa-final-k">NF-e</span><span class="aa-final-v" style="color:'+(S_exp.nfeOk?'var(--mg-green)':'var(--mg-orange)')+'">'+( S_exp.nfeOk?'✓ Solicitada':'Pendente')+'</span></div>'+
        '</div>';
    }

    // rastreios — deduplica (evita 212/0212 duplicado)
    let rast='';
    if(rks.length){
      const seen=new Set();
      const uniq=rks.filter(k=>{const v=S_exp.tracks[k];if(seen.has(v))return false;seen.add(v);return true;});
      rast='<div class="aa-final-sec">'+
        '<div style="font-size:9.5px;color:var(--mg-t3);margin-bottom:6px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Rastreios</div>'+
        uniq.map(k=>'<div style="font-family:var(--mg-mono);font-size:11px;color:var(--mg-blue);margin-bottom:2px">'+k+' → '+S_exp.tracks[k]+'</div>').join('')+
        '</div>';
    }

    const allFail=fails.length>0&&oks.length===0;
    const partial=fails.length>0&&oks.length>0;
    const hdrBg=allFail?'linear-gradient(135deg,#7f1d1d 0%,#991b1b 100%)':partial?'linear-gradient(135deg,#78350f 0%,#92400e 100%)':'linear-gradient(135deg,var(--mg-blue) 0%,#0055c8 100%)';
    const hdrEmoji=allFail?ICONS.sad:partial?ICONS.lightning:ICONS.success;
    const hdrTitle=allFail?'Ops, '+nome+'. Nada foi processado.':partial?'Quase lá, '+nome+'!':'Deu certo, '+nome+'!';
    const hdrSub=allFail?'Nenhuma filial foi encontrada ou processada. Verifique os dados e tente novamente.':(mm>0?mm+'m ':'')+ss+'s · '+( S_exp.modo||'');
    m.innerHTML=
      '<div class="aa-final-header" style="background:'+hdrBg+'">'+
        '<span class="aa-final-emoji">'+hdrEmoji+'</span>'+
        '<div class="aa-final-title">'+hdrTitle+'</div>'+
        '<div class="aa-final-subtitle">'+hdrSub+'</div>'+
      '</div>'+
      '<div class="aa-final-body">'+
        '<div class="aa-res-sum">'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-blue)">'+S_exp.jobs.length+'</div><div class="aa-res-lbl">Filiais</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:var(--mg-green)">'+oks.length+'</div><div class="aa-res-lbl">OK</div></div>'+
          '<div class="aa-res-cell"><div class="aa-res-val" style="color:'+(fails.length?'var(--mg-red)':'var(--mg-green)')+'">'+fails.length+'</div><div class="aa-res-lbl">Falhas</div></div>'+
        '</div>'+
        tab+cargaInfo+rast+
        '<div class="aa-rating-section">'+
          '<div class="aa-rating-label">Como foi a sua experiência?</div>'+
          '<div class="aa-rating" id="aa-stars">'+
            '<input type="radio" id="star5" name="aa-rating" value="5"><label for="star5"></label>'+
            '<input type="radio" id="star4" name="aa-rating" value="4"><label for="star4"></label>'+
            '<input type="radio" id="star3" name="aa-rating" value="3"><label for="star3"></label>'+
            '<input type="radio" id="star2" name="aa-rating" value="2"><label for="star2"></label>'+
            '<input type="radio" id="star1" name="aa-rating" value="1"><label for="star1"></label>'+
          '</div>'+
          '<div class="aa-rating-thanks" id="aa-rating-thanks"></div>'+
        '</div>'+
        '<div class="aa-final-btns">'+
          '<button class="aa-mb p" data-v="close" style="font-size:12px;padding:13px;letter-spacing:.5px;">Fechar</button>'+
        '</div>'+
      '</div>';

    ov.appendChild(m);document.body.appendChild(ov);

    const msgs=['Vamos melhorar!','Obrigado.','Valeu!','Que bom!','Arrasou!'];
    m.querySelectorAll('#aa-stars input').forEach(inp=>{
      inp.addEventListener('change',()=>{
        const th=document.getElementById('aa-rating-thanks');
        if(th)th.textContent=msgs[parseInt(inp.value)-1]||'Obrigado!';
      });
    });
    m.querySelectorAll('[data-v]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        if(btn.dataset.v==='copy'){
          const lines=['AUTO ATIVOS — '+new Date().toLocaleString('pt-BR'),'Modo: '+S_exp.modo+' · '+mm+'m'+ss+'s','','=== RESULTADO ==='];
          for(const r of results){lines.push('  '+r.f.padEnd(6)+' '+r.p.padEnd(20)+' '+(r.status==='ok'?'✓ OK (×'+r.qtd+')':'✗ FALHOU'));if(r.status==='fail')lines.push('         '+r.motivo);}
          if(S_exp.cargaId){lines.push('','=== CARGA #'+S_exp.cargaId+' ===','Tipo: '+(S_exp.freight||'N/A'),'Conferidos: '+S_exp.confOk+' | Erros: '+S_exp.confErr,'NF-e: '+(S_exp.nfeOk?'Solicitada':'Pendente'));}
          if(rks.length){lines.push('','=== RASTREIOS ===');rks.forEach(k=>lines.push('  '+k+': '+S_exp.tracks[k]));}
          navigator.clipboard.writeText(lines.join('\n'));
          return;
        }
        ov.remove();res(btn.dataset.v);
      });
    });
    ov.addEventListener('click',e=>{if(e.target===ov){ov.remove();res('close');}});
  });
}






// ═══════════════════════════════════════════════════════════════
//  MODULE: CONFIRMA ABA (__caba__)
// ═══════════════════════════════════════════════════════════════

// ─── CABA State ───────────────────────────────────────────────
let _cargasABA=[],_selectedCD=null,_pollTimer=null;
const _cargasRegistradas=new Set();
const _sheetsCacheMap=new Map();
let _lc_caba=0;

// ─── CABA logCaba ─────────────────────────────────────────────
function logCaba(msg,type){type=type||'info';const lb=document.getElementById('caba-lb');if(!lb)return;_lc_caba++;const lc=document.getElementById('caba-lc');if(lc)lc.textContent=_lc_caba;const t=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});const d=document.createElement('div');d.className='caba-log-entry '+type;d.textContent=t+'  '+msg;lb.appendChild(d);lb.scrollTop=lb.scrollHeight;if(lb.children.length>200)lb.removeChild(lb.children[0]);}

// ─── CABA Helpers + API ──────────────────────────────────────
function getEffectiveBranch(){return CFG.SIMULAR_CD||_userBranch;}
function isAdmin(){return getEffectiveBranch()===CFG.ADMIN_BRANCH;}
function isCD(){return getEffectiveBranch()&&getEffectiveBranch()!==CFG.ADMIN_BRANCH;}
function fmtDate(d){if(!d)return '—';try{const dt=new Date(d);if(isNaN(dt)){const s=String(d);return s.replace(/,\s*/g,' ');}return dt.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch{return String(d);}}
function userStr(){return (_userFullName||'')+' ('+(_userLogin||'')+')';}

const ICO={warehouse:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21V12h6v9"/></svg>',package:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.89 1.45l8 4A2 2 0 0 1 22 7.24v9.53a2 2 0 0 1-1.11 1.79l-8 4a2 2 0 0 1-1.79 0l-8-4a2 2 0 0 1-1.1-1.8V7.24a2 2 0 0 1 1.11-1.79l8-4a2 2 0 0 1 1.78 0z"/><polyline points="2.32 6.16 12 11 21.68 6.16"/><line x1="12" y1="22.76" x2="12" y2="11"/></svg>',mapPin:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',check:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',clock:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',user:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',inbox:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',search:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',chevron:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',archive:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>'};

async function _refresh401Caba(){logCaba('Token 401','warn');await _renovarTokenSilencioso();}
async function cabaReq(method,ep,body,retry){retry=retry||0;await ensureToken();const auth=getTok();if(!auth)throw new Error('Token não capturado.');const opts={method,headers:{'Content-Type':'application/json','Authorization':auth}};if(body)opts.body=JSON.stringify(body);const res=await fetch(CFG.API+ep,opts);if(res.status>=200&&res.status<300){const t=await res.text();try{return JSON.parse(t);}catch{return t;}}if(res.status===401&&retry<3){await _refresh401Caba();return cabaReq(method,ep,body,retry+1);}const txt=await res.text().catch(()=>'');throw new Error('HTTP '+res.status+': '+txt.slice(0,120));}
const A_caba={listarCargas:()=>cabaReq('GET','/v1/expedition/loads?offset=1&limit=100&status=PENDING,CREATED,HAS_NF,NF_ERROR&startDate='+yr()+'-01-01&endDate='+yr()+'-12-31&originCode='+CFG.ORIGIN),filsCarga:id=>cabaReq('GET','/v1/expedition/load/'+id+'/conference/branches'),itensBranch:(lid,bid)=>cabaReq('GET','/v1/expedition/load/'+lid+'/conference/branch/'+bid+'/items?originId='+CFG.ORIGIN)};
async function SH(acao,dados){
  const WRITES=['registrarCarga','confirmarRecebimento','confirmarEnvioFilial','arquivarCarga'];
  const key=acao+'|'+JSON.stringify(dados||{});
  if(acao==='listarStatus'){const c=_sheetsCacheMap.get(key);if(c&&Date.now()-c.ts<25000)return c.data;}
  try{
    const controller=new AbortController();
    const timeoutId=setTimeout(()=>controller.abort(),15000);
    const r=await fetch(CFG.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({acao:acao,...dados}),signal:controller.signal});
    clearTimeout(timeoutId);
    const result=await r.json();
    if(acao==='listarStatus'&&result?.ok)_sheetsCacheMap.set(key,{data:result,ts:Date.now()});
    if(WRITES.includes(acao))_sheetsCacheMap.clear();
    return result;
  }catch(e){
    if(e.name==='AbortError')return{ok:false,erro:'Timeout ao conectar com Sheets'};
    return{ok:false,erro:e.message||'Erro ao conectar com Sheets'};
  }
}

async function detectAndRegister() {
  try {
    const r = await A_caba.listarCargas();
    const all = r?.records || (Array.isArray(r) ? r : []);
    _cargasABA = all.filter(c => c.freightType === 'ABA');
    
    if (!_cargasABA.length) {
      logCaba('Nenhuma carga ABA ativa', 'info');
      return;
    }

    // --- TRAVA PARA NÃO VOLTAR CARGA APÓS F5 ---
    const statusAtual = await SH('listarStatus', {});
    const idsNoSheets = new Set(statusAtual.dados?.map(d => String(d.cargaId)));
    // -------------------------------------------

    logCaba(_cargasABA.length + ' ABA ativa(s)', 'info');
    
    for (const c of _cargasABA) {
      const cid = String(c.id);

      if (_cargasRegistradas.has(cid) || idsNoSheets.has(cid)) {
        _cargasRegistradas.add(cid);
        continue;
      }

      try {
        const br = await A_caba.filsCarga(c.id);
        logCaba('Carga #' + cid + ' stockCd recebido', 'info');
        
        const cds = [];
        for (const cd of (br?.stockCd || [])) {
          const cdNum = cd.number ?? cd.cd ?? cd.code ?? cd.id ?? null;
          if (!cdNum) continue;
          const filiais = (cd.branches || []).map(b => b.number ?? b.branchNumber ?? b.branchId ?? b.id ?? b).filter(Boolean);
          cds.push({ cd: cdNum, filiais });
        }

        if (!cds.length) continue;

        const shRes = await SH('registrarCarga', { cargaId: c.id, cds, departureDate: c.departureDate || '' });
        
        if (shRes?.ok) {
          _cargasRegistradas.add(cid);
          logCaba('Carga #' + cid + ' registrada', 'ok');
        }
      } catch (err) {
        logCaba('Erro na carga #' + cid + ': ' + err.message, 'err');
      }
    }
  } catch (e) {
    logCaba('Erro geral detectAndRegister: ' + e.message, 'err');
  }
}
async function fetchItensFilial(cargaId,filial){try{const raw=await A_caba.itensBranch(cargaId,filial);const itens=[];for(const grp of(raw||[]))for(const item of(grp.items||[]))for(const asset of(item.separatedAssets||[]))itens.push({desc:item.description||item.itemCode,category:grp.category||item.category||'',plate:asset.plateNumber||'',serial:asset.serialNumber||'',assetId:asset.assetId,tracking:asset.tracking||''});return itens;}catch{return[];}}

function renderFilBadge(conf){if(!conf)return '<span class="caba-fil-badge pendente"><span class="caba-ico">'+ICO.clock+'</span> Pendente</span>';if(conf.statusEnvio==='ENVIADO')return '<span class="caba-fil-badge enviado"><span class="caba-ico">'+ICO.check+'</span> Enviado</span>';if(conf.statusRecebimento==='RECEBIDO')return '<span class="caba-fil-badge recebido"><span class="caba-ico">'+ICO.clock+'</span> Aguard. envio</span>';return '<span class="caba-fil-badge pendente"><span class="caba-ico">'+ICO.clock+'</span> Pendente</span>';}
function renderUserLine(label,u,d){if(!u&&!d)return '';return '<div class="caba-fil-user"><span class="caba-ico muted">'+ICO.user+'</span> '+label+': '+u+' · '+fmtDate(d)+'</div>';}
function renderAsset(it){const id=it.plate?'Patrimônio: '+it.plate:'Ativo #'+it.assetId;const sr=it.serial?' · Serial: '+it.serial:'';return '<div class="caba-asset"><div class="caba-asset-name">'+it.desc+' <span class="caba-asset-cat">'+it.category+'</span></div><div class="caba-asset-meta">'+id+sr+'</div></div>';}
function cargaSummary(confs,total){const env=confs.filter(c=>c.statusEnvio==='ENVIADO').length;const rec=confs.filter(c=>c.statusRecebimento==='RECEBIDO').length;if(env>=total&&total>0)return{cls:'complete',txt:env+'/'+total+' enviadas'};if(rec>0)return{cls:'partial',txt:env+'/'+total+' enviadas'};return{cls:'pending',txt:'Aguardando'};}

// ─── CABA uiToken ────────────────────────────────────────────
function uiTokenCaba(){const el=document.getElementById('caba-tok'),tx=document.getElementById('caba-tok-txt'),fill=document.getElementById('caba-tok-fill'),ws=document.getElementById('caba-welcome-sub');if(!el||!tx)return;if(!getTok()){el.className='sol-tok-bar w';tx.textContent='Aguardando token...';if(ws)ws.textContent='Aguardando token...';if(fill){fill.style.transition='none';fill.style.width='0%';}return;}if(_tokenSessaoExpirou){el.className='sol-tok-bar ex';tx.textContent='Sessão expirou';if(ws)ws.textContent='Sessão expirada';if(fill){fill.style.transition='none';fill.style.width='0%';}return;}if(ws)ws.textContent='Confirmação CD\'s ativa';const s=tokSecs(),mx=300,pct=s!==null?Math.min(100,Math.max(0,(s/mx)*100)):100;if(s!==null&&s<=60){el.className='sol-tok-bar ex';tx.textContent=s<=0?'Renovando...':s+'s';if(fill){fill.style.transition='width 1s linear';fill.style.width=pct+'%';}}else if(s!==null&&s<=180){el.className='sol-tok-bar w';tx.textContent=Math.ceil(s/60)+'min';if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}}else{el.className='sol-tok-bar ok';tx.textContent=(s!==null?Math.ceil(s/60):5)+'min · Token ativo';if(fill){fill.style.transition='width 5s linear';fill.style.width=pct+'%';}}}

// ─── CABA render functions ────────────────────────────────────
async function renderAdminCDList(){
  const body=document.getElementById('caba-content');
  if(!body)return;
  body.innerHTML='<div class="caba-loading"><span>Carregando...</span></div>';
  let allConfs=[];
  let shErro=null;
  try{
    const r=await SH('listarStatus',{});
    if(r?.ok){
      allConfs=r.dados||[];
    }else if(r?.erro){
      shErro=r.erro;
      logCaba('Sheets: '+r.erro,'warn');
    }
  }catch(e){
    shErro=e.message;
    logCaba('Sheets: '+e.message,'warn');
  }
  if(shErro){
    body.innerHTML='<div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">'+ICO.warning+'</span></div>Erro ao conectar com Sheets<br><span style="font-size:10px;">'+shErro+'</span><br><button class="caba-btn ghost" style="margin-top:8px;" onclick="startPolling()">Tentar novamente</button></div>';
    return;
  }
  const cdMap={};
  for(const cd of CFG.CDS_PADRAO)cdMap[cd]=[];
  for(const c of allConfs){
    if(!cdMap[c.cd])cdMap[c.cd]=[];
    cdMap[c.cd].push(c);
  }
  for(const c of _cargasABA){
    const stockCd=Array.isArray(c.stockCd)?c.stockCd:[];
    for(const cd of stockCd.map(x=>String(x.number??x.cd??x.code??x.id??'')).filter(Boolean)){
      if(!cdMap[cd])cdMap[cd]=[];
    }
  }
  let html='<div class="caba-card"><div class="caba-card-label"><span class="caba-ico blue">'+ICO.warehouse+'</span> CDs Intermediários</div><div class="caba-cd-list">';
  const sorted=Object.keys(cdMap).sort((a,b)=>Number(a)-Number(b));
  for(const cd of sorted){
    const confs=cdMap[cd];
    const ids=[...new Set(confs.map(c=>c.cargaId))];
    const pend=ids.filter(id=>confs.filter(c=>c.cargaId===id).some(c=>c.statusEnvio!=='ENVIADO'));
    const bc=pend.length>0?'pending':ids.length>0?'ok':'none';
    const bt=pend.length>0?pend.length+' pendente'+(pend.length>1?'s':''):ids.length>0?ids.length+' concluída'+(ids.length>1?'s':''):'—';
    html+='<div class="caba-cd-item" data-cd="'+cd+'"><span class="caba-cd-name"><span class="caba-ico blue">'+ICO.warehouse+'</span> CD'+cd+'</span><span class="caba-cd-badge '+bc+'">'+bt+'</span></div>';
  }
  html+='</div></div><button class="caba-btn ghost" id="caba-show-archived" style="display:flex;align-items:center;justify-content:center;gap:6px;"><span class="caba-ico muted">'+ICO.archive+'</span> Cargas Arquivadas</button>';
  body.innerHTML=html;
  body.querySelectorAll('.caba-cd-item').forEach(el=>{
    el.onclick=()=>{
      _selectedCD=el.dataset.cd;
      renderAdminCDDetail();
    };
  });
  document.getElementById('caba-show-archived').onclick=()=>renderArchivedView();
}

async function renderAdminCDDetail(){const body=document.getElementById('caba-content');if(!body||!_selectedCD)return;body.innerHTML='<div class="caba-loading"><span>Carregando CD'+_selectedCD+'...</span></div>';let confs=[];let shErro=null;try{const r=await SH('listarStatus',{cd:_selectedCD});if(r?.ok){confs=r.dados||[];}else if(r?.erro){shErro=r.erro;logCaba('Sheets: '+r.erro,'warn');}}catch(e){shErro=e.message;logCaba('Sheets: '+e.message,'warn');}if(shErro){body.innerHTML='<div class="caba-back" id="caba-back">\u2190 Voltar</div><div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">'+ICO.warning+'</span></div>Erro ao conectar com Sheets<br><span style="font-size:10px;">'+shErro+'</span><br><button class="caba-btn ghost" style="margin-top:8px;" onclick="startPolling()">Tentar novamente</button></div>';document.getElementById('caba-back').onclick=()=>{_selectedCD=null;renderAdminCDList();};return;}const apiC=_cargasABA.filter(c=>Array.isArray(c.stockCd)&&c.stockCd.map(x=>String(x.number??x.cd??x.code??x.id??'')).includes(_selectedCD));const cids=[...new Set(confs.map(c=>c.cargaId))];if(!cids.length){body.innerHTML='<div class="caba-back" id="caba-back">\u2190 Voltar</div><div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">'+ICO.inbox+'</span></div>Nenhuma carga para CD'+_selectedCD+'</div>';document.getElementById('caba-back').onclick=()=>{_selectedCD=null;renderAdminCDList();};return;}let html='<div class="caba-back" id="caba-back">\u2190 Voltar</div><div class="caba-card"><div class="caba-card-label"><span class="caba-ico blue">'+ICO.warehouse+'</span> CD'+_selectedCD+' \u2014 '+cids.length+' carga(s)</div>';for(const cid of cids){const cf=confs.filter(c=>c.cargaId===cid);const sum=cargaSummary(cf,cf.length);const dep=apiC.find(c=>String(c.id)===cid)?.departureDate||cf.find(c=>c.dataSaida)?.dataSaida||'';const allSent=cf.every(c=>c.statusEnvio==='ENVIADO');const rec=cf.some(c=>c.statusRecebimento==='RECEBIDO');html+='<div class="caba-acc" data-carga="'+cid+'"><div class="caba-acc-header"><div class="caba-acc-left"><span class="caba-ico blue">'+ICO.package+'</span><span class="caba-acc-id">Carga #'+cid+'</span><span class="caba-acc-date">'+fmtDate(dep)+'</span></div><div class="caba-acc-right"><span class="caba-acc-summary '+sum.cls+'">'+sum.txt+'</span><span class="caba-acc-chevron">'+ICO.chevron+'</span></div></div><div class="caba-acc-body">';if(rec){const ru=cf.find(c=>c.usuarioRecebimento)?.usuarioRecebimento||'';const rd=cf.find(c=>c.dataRecebimento)?.dataRecebimento||'';html+='<div class="caba-status-bar blue"><span class="caba-ico">'+ICO.check+'</span> Recebido no CD'+_selectedCD+'</div>'+renderUserLine('Recebido',ru,rd);}else{html+='<div class="caba-status-bar orange"><span class="caba-ico">'+ICO.clock+'</span> Aguardando recebimento</div>';}for(const f of cf){html+='<div class="caba-fil"><div class="caba-fil-head"><span class="caba-fil-num"><span class="caba-ico muted">'+ICO.mapPin+'</span> Filial '+pad(f.filial)+'</span>'+renderFilBadge(f)+'</div>';if(f.statusEnvio==='ENVIADO')html+=renderUserLine('Enviado',f.usuarioEnvio,f.dataEnvio);html+='<div class="caba-fil-items" data-carga="'+cid+'" data-filial="'+f.filial+'"><div class="caba-loading" style="padding:6px;font-size:10px;"><span>Expandir para ver itens</span></div></div></div>';}if(allSent&&cf.length>0){html+='<div class="caba-status-bar green" style="margin-top:10px;"><span class="caba-ico">'+ICO.check+'</span> Todas enviadas <button class="caba-btn sm ghost" style="margin-left:auto;" data-action="arquivar" data-carga="'+cid+'"><span class="caba-ico muted">'+ICO.archive+'</span> Arquivar</button></div>';}html+='</div></div>';}html+='</div>';body.innerHTML=html;document.getElementById('caba-back').onclick=()=>{_selectedCD=null;renderAdminCDList();};body.querySelectorAll('.caba-acc-header').forEach(h=>{h.onclick=()=>{const acc=h.parentElement;acc.classList.toggle('open');if(acc.classList.contains('open'))acc.querySelectorAll('.caba-fil-items').forEach(async el=>{if(el.dataset.loaded)return;el.dataset.loaded='1';const itens=await fetchItensFilial(el.dataset.carga,el.dataset.filial);el.innerHTML=itens.length?itens.map(renderAsset).join(''):'<div style="font-size:11px;color:var(--mg-t3);padding:4px 0;">Sem itens</div>';});};});body.querySelectorAll('[data-action="arquivar"]').forEach(btn=>{btn.onclick=async e=>{e.stopPropagation();btn.disabled=true;btn.textContent='Arquivando...';try{await SH('arquivarCarga',{cargaId:btn.dataset.carga});logCaba('Carga #'+btn.dataset.carga+' arquivada','ok');renderAdminCDDetail();}catch(e){btn.disabled=false;logCaba('Erro: '+e.message,'err');}};});}

async function renderArchivedView(){const body=document.getElementById('caba-content');if(!body)return;body.innerHTML='<div class="caba-loading"><span>Carregando...</span></div>';let data=[];let shErro=null;try{const r=await SH('listarArquivadas',{});if(r?.ok){data=r.dados||[];}else if(r?.erro){shErro=r.erro;logCaba('Sheets: '+r.erro,'err');}}catch(e){shErro=e.message;logCaba('Erro: '+e.message,'err');}if(shErro){body.innerHTML='<div class="caba-back" id="caba-back-arch">\u2190 Voltar</div><div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">'+ICO.warning+'</span></div>Erro ao conectar com Sheets<br><span style="font-size:10px;">'+shErro+'</span><br><button class="caba-btn ghost" style="margin-top:8px;" onclick="startPolling()">Tentar novamente</button></div>';document.getElementById('caba-back-arch')?.addEventListener('click',()=>renderAdminCDList());return;}const grouped={};for(const d of data){if(!grouped[d.cargaId])grouped[d.cargaId]=[];grouped[d.cargaId].push(d);}const allIds=Object.keys(grouped);let html='<div class="caba-back" id="caba-back-arch">\u2190 Voltar</div><div class="caba-card"><div class="caba-card-label"><span class="caba-ico muted">'+ICO.archive+'</span> Arquivadas ('+allIds.length+')</div><div class="caba-search"><span class="caba-ico muted">'+ICO.search+'</span><input type="text" id="caba-arch-search" placeholder="Buscar por n\u00ba da carga..."></div><div id="caba-arch-list">';if(!allIds.length){html+='<div class="caba-empty">Nenhuma carga arquivada</div>';}else{for(const cid of allIds){const rows=grouped[cid];html+='<div class="caba-acc caba-arch-item" data-carga-id="'+cid+'"><div class="caba-acc-header"><div class="caba-acc-left"><span class="caba-ico green">'+ICO.check+'</span><span class="caba-acc-id">Carga #'+cid+'</span><span class="caba-acc-date">Conclu\u00edda</span></div><div class="caba-acc-right"><span class="caba-acc-chevron">'+ICO.chevron+'</span></div></div><div class="caba-acc-body">';for(const r of rows){html+='<div class="caba-fil" style="padding:8px 12px;margin-top:6px;"><div style="display:flex;justify-content:space-between;align-items:center;"><span style="font-size:12px;font-weight:600;">CD'+r.cd+' \u2192 Filial '+pad(r.filial)+'</span><span class="caba-fil-badge enviado"><span class="caba-ico">'+ICO.check+'</span> Enviado</span></div>'+renderUserLine('Enviado',r.usuarioEnvio,r.dataEnvio)+renderUserLine('Recebido',r.usuarioRecebimento,r.dataRecebimento)+'</div>';}html+='</div></div>';}}html+='</div></div>';body.innerHTML=html;document.getElementById('caba-back-arch').onclick=()=>renderAdminCDList();body.querySelectorAll('.caba-acc-header').forEach(h=>{h.onclick=()=>h.parentElement.classList.toggle('open');});const se=document.getElementById('caba-arch-search');if(se)se.oninput=()=>{const q=se.value.trim();body.querySelectorAll('.caba-arch-item').forEach(el=>{el.style.display=(!q||el.dataset.cargaId.includes(q))?'':'none';});};}

async function renderCDView() {
    const myCD = getEffectiveBranch();
    const body = document.getElementById('caba-content');
    if (!body) return;
    
    body.innerHTML = '<div class="caba-loading"><span>Buscando CD' + myCD + '...</span></div>';
    const apiC = _cargasABA.filter(c => Array.isArray(c.stockCd) && c.stockCd.map(x => String(x.number ?? x.cd ?? x.code ?? x.id ?? '')).includes(String(myCD)));
    let confs = [];
    let shErro = null;
    try {
        const r = await SH('listarStatus', { cd: String(myCD) });
        if (r?.ok) {
            confs = r.dados || [];
        } else if (r?.erro) {
            shErro = r.erro;
            logCaba('Sheets: ' + r.erro, 'warn');
        }
    } catch (e) {
        shErro = e.message;
        logCaba('Sheets: ' + e.message, 'warn');
    }
    
    const cids = [...new Set(confs.map(c => c.cargaId))];
    const active = cids.filter(id => confs.filter(c => c.cargaId === id).some(c => c.statusEnvio !== 'ENVIADO'));
    if (shErro) {
        body.innerHTML = '<div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">' + ICO.warning + '</span></div>Erro ao conectar com Sheets<br><span style="font-size:10px;">' + shErro + '</span><br><button class="caba-btn ghost" style="margin-top:8px;" onclick="startPolling()">Tentar novamente</button></div>';
        return;
    }
    if (!active.length) {
        body.innerHTML = '<div class="caba-empty"><div class="caba-empty-icon"><span class="caba-ico muted">' + ICO.inbox + '</span></div>Nenhuma carga pendente para CD' + myCD + '<br><span style="font-size:10px;">Consultando a cada ' + Math.round(CFG.POLL_INTERVAL / 1000) + 's</span></div>';
        return;
    }
    let html = '<div class="caba-card"><div class="caba-card-label"><span class="caba-ico blue">' + ICO.package + '</span> Cargas para CD' + myCD + ' (' + active.length + ')</div>';
    for (const cid of active) {
        const cf = confs.filter(c => c.cargaId === cid);
        const sum = cargaSummary(cf, cf.length);
        const dep = apiC.find(c => String(c.id) === cid)?.departureDate || cf.find(c => c.dataSaida)?.dataSaida || '';
        const jaRec = cf.some(c => c.statusRecebimento === 'RECEBIDO');
        html += '<div class="caba-acc" data-carga="' + cid + '"><div class="caba-acc-header"><div class="caba-acc-left"><span class="caba-ico blue">' + ICO.package + '</span><span class="caba-acc-id">Carga #' + cid + '</span><span class="caba-acc-date">Sa\u00edda: ' + fmtDate(dep) + '</span></div><div class="caba-acc-right"><span class="caba-acc-summary ' + sum.cls + '">' + sum.txt + '</span><span class="caba-acc-chevron">' + ICO.chevron + '</span></div></div><div class="caba-acc-body">';
        if (jaRec) {
            html += '<div class="caba-status-bar blue"><span class="caba-ico">' + ICO.check + '</span> Recebimento confirmado</div>';
        } else {
            html += '<button class="caba-btn primary" style="margin-bottom:10px;color:#fff;" data-action="receber" data-carga="' + cid + '">CONFIRMAR RECEBIMENTO</button>';
        }
        for (const f of cf) {
            const je = f.statusEnvio === 'ENVIADO';
            html += '<div class="caba-fil"><div class="caba-fil-head"><span class="caba-fil-num"><span class="caba-ico muted">' + ICO.mapPin + '</span> Filial ' + pad(f.filial) + '</span>';
            if (je) {
                html += '<span class="caba-fil-badge enviado"><span class="caba-ico">' + ICO.check + '</span> Enviado</span>';
            } else {
                html += '<button class="caba-btn success sm" style="color:#fff;" data-action="enviar" data-carga="' + cid + '" data-filial="' + f.filial + '">Confirmar Envio</button>';
            }
            html += '</div><div class="caba-fil-items" data-carga="' + cid + '" data-filial="' + f.filial + '"><div class="caba-loading" style="padding:4px;font-size:10px;"><span>Expandir para ver itens</span></div></div></div>';
        }
        html += '</div></div>';
    }
    html += '</div>';
    body.innerHTML = html;
    
    body.querySelectorAll('.caba-acc-header').forEach(h => {
        h.onclick = () => {
            const acc = h.parentElement;
            acc.classList.toggle('open');
            if (acc.classList.contains('open')) {
                acc.querySelectorAll('.caba-fil-items').forEach(async el => {
                    if (el.dataset.loaded) return;
                    el.dataset.loaded = '1';
                    const itens = await fetchItensFilial(el.dataset.carga, el.dataset.filial);
                    el.innerHTML = itens.length ? itens.map(renderAsset).join('') : '<div style="font-size:11px;color:var(--mg-t3)">Sem itens</div>';
                });
            }
        };
    });
    
    body.querySelectorAll('[data-action="receber"]').forEach(btn => {
        btn.onclick = async () => {
            const msg = `Confirmar o recebimento da Carga #${btn.dataset.carga} no CD${myCD}?\n\nEsta ação ficará registrada com seu nome.`;
            const ok = await showModal({ ico: '📦', title: 'Confirmar Recebimento', msg: msg, confirmLabel: 'Confirmar Recebimento', danger: false });
            if (!ok) return;
            btn.disabled = true;
            btn.textContent = 'Confirmando...';
            try {
                await SH('confirmarRecebimento', { cargaId: btn.dataset.carga, cd: myCD, usuario: userStr() });
                btn.outerHTML = '<div class="caba-status-bar blue"><span class="caba-ico">' + ICO.check + '</span> Recebimento confirmado</div>';
                logCaba('Recebimento #' + btn.dataset.carga + ' OK', 'ok');
            } catch (e) {
                btn.disabled = false;
                btn.textContent = 'CONFIRMAR RECEBIMENTO';
                logCaba('Erro: ' + e.message, 'err');
            }
        };
    });
    
    body.querySelectorAll('[data-action="enviar"]').forEach(btn => {
        btn.onclick = async () => {
            const msg = `Confirmar o envio para a Filial ${pad(btn.dataset.filial)}?\n\nCarga #${btn.dataset.carga}`;
            const ok = await showModal({ ico: '🚚', title: 'Confirmar Envio', msg: msg, confirmLabel: 'Confirmar Envio', danger: false });
            if (!ok) return;
            btn.disabled = true;
            btn.textContent = '...';
            try {
                await SH('confirmarEnvioFilial', { cargaId: btn.dataset.carga, cd: myCD, filial: btn.dataset.filial, usuario: userStr() });
                const cargaId = btn.dataset.carga;
                btn.outerHTML = '<span class="caba-fil-badge enviado"><span class="caba-ico">' + ICO.check + '</span> Enviado</span>';
                logCaba('Envio ' + btn.dataset.filial + ' OK', 'ok');
                const acc = document.querySelector('.caba-acc[data-carga="' + cargaId + '"]');
                if (acc && !acc.querySelector('[data-action="enviar"]')) {
                    const totalFils = acc.querySelectorAll('.caba-fil').length;
                    const card = acc.closest('.caba-card');
                    SH('arquivarCarga', { cargaId: cargaId }).catch(() => {});
                    setTimeout(() => showFinalModal(myCD, totalFils, cargaId), 300);
                    acc.style.transition = 'opacity .6s';
                    acc.style.opacity = '0';
                    setTimeout(() => {
                        acc.remove();
                        if (card) {
                            const remaining = card.querySelectorAll('.caba-acc').length;
                            const label = card.querySelector('.caba-card-label');
                            if (label) {
                                const numMatch = label.textContent.match(/\((\d+)\)/);
                                if (numMatch) {
                                    const oldNum = parseInt(numMatch[1]);
                                    if (remaining < oldNum) {
                                        label.innerHTML = label.innerHTML.replace(/\(\d+\)/, '(' + remaining + ')');
                                    }
                                }
                            }
                        }
                    }, 700);
                }
            } catch (e) {
                btn.disabled = false;
                btn.textContent = 'Confirmar Envio';
            }
        };
    });
}

// ─── CABA showModal ──────────────────────────────────────────
function showModal(cfg){return new Promise(resolve=>{const ov=document.createElement('div');ov.className='caba-ov';const m=document.createElement('div');m.className='caba-modal';m.innerHTML='<div class="caba-m-ico">'+cfg.ico+'</div><div class="caba-m-ttl">'+cfg.title+'</div><div class="caba-m-msg">'+cfg.msg+'</div><div class="caba-m-btns"><button class="caba-mb s">Cancelar</button><button class="caba-mb '+(cfg.danger?'p':'g')+'">'+cfg.confirmLabel+'</button></div>';ov.appendChild(m);document.body.appendChild(ov);m.querySelector('.caba-mb.s').onclick=()=>{ov.remove();resolve(false);};m.querySelector('.caba-mb'+(cfg.danger?'.p':'.g')).onclick=()=>{ov.remove();resolve(true);};ov.onclick=e=>{if(e.target===ov){ov.remove();resolve(false);}};});}

// ─── CABA showFinalModal ─────────────────────────────────────
function showFinalModal(cd,totalFiliais,cargaId){const ov=document.createElement('div');ov.className='caba-ov';const m=document.createElement('div');m.className='caba-final-modal';const nome=_userName||('CD'+cd);const msgs=['','Vamos melhorar!','Pode ser melhor','Boa experiência!','Muito bom!','Perfeito!'];m.innerHTML='<div class="caba-final-header"><span class="caba-final-emoji">'+ICONS.success+'</span><div class="caba-final-title">Missão cumprida, <span class="caba-final-name">'+nome+'</span>!</div><div class="caba-final-subtitle">'+totalFiliais+' filia'+(totalFiliais===1?'l enviada':'is enviadas')+' com sucesso — Carga #'+cargaId+'</div></div><div class="caba-final-body"><div class="caba-rating-section"><div class="caba-rating-label">Como foi sua experiência?</div><div class="caba-rating" id="caba-stars-'+cargaId+'"><input type="radio" id="caba-s5-'+cargaId+'" name="caba-r-'+cargaId+'" value="5"><label for="caba-s5-'+cargaId+'"></label><input type="radio" id="caba-s4-'+cargaId+'" name="caba-r-'+cargaId+'" value="4"><label for="caba-s4-'+cargaId+'"></label><input type="radio" id="caba-s3-'+cargaId+'" name="caba-r-'+cargaId+'" value="3"><label for="caba-s3-'+cargaId+'"></label><input type="radio" id="caba-s2-'+cargaId+'" name="caba-r-'+cargaId+'" value="2"><label for="caba-s2-'+cargaId+'"></label><input type="radio" id="caba-s1-'+cargaId+'" name="caba-r-'+cargaId+'" value="1"><label for="caba-s1-'+cargaId+'"></label></div><div class="caba-rating-thanks" id="caba-rtk-'+cargaId+'"></div></div><div class="caba-final-btns"><button class="caba-mb g" id="caba-fc-'+cargaId+'">Fechar</button></div></div>';ov.appendChild(m);document.body.appendChild(ov);m.querySelectorAll('[name="caba-r-'+cargaId+'"]').forEach(inp=>{inp.onchange=()=>{const el=document.getElementById('caba-rtk-'+cargaId);if(el)el.textContent=msgs[Number(inp.value)]||'';};});document.getElementById('caba-fc-'+cargaId).onclick=()=>ov.remove();ov.onclick=e=>{if(e.target===ov)ov.remove();};}

// ─── CABA buildPanel ─────────────────────────────────────────
function buildPanel_caba(){if(document.getElementById('__caba__'))return;if(!document.body)return setTimeout(buildPanel_caba,10);
const root=document.createElement('div');root.id='__caba__';root.classList.add('off');root.innerHTML='<div class="sol-header" id="caba-drag-handle"><div class="sol-header-left"><svg class="pl" viewBox="0 0 240 240"><circle class="pl__ring pl__ring--a" cx="120" cy="120" r="105" fill="none" stroke-width="20" stroke-dasharray="0 660" stroke-dashoffset="-330" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--b" cx="120" cy="120" r="35" fill="none" stroke-width="20" stroke-dasharray="0 220" stroke-dashoffset="-110" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--c" cx="85" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle><circle class="pl__ring pl__ring--d" cx="155" cy="120" r="70" fill="none" stroke-width="20" stroke-dasharray="0 440" stroke-linecap="round"></circle></svg><div class="sol-header-info"><div class="sol-header-title">Confirmação CD’s</div><div class="sol-header-sub">created by joao.gmarques</div></div></div><div class="sol-header-btns"><button class="sol-hbtn" id="caba-launcher" title="Trocar script" style="font-size:11px;">\u229E</button><button class="sol-hbtn" id="caba-switch" title="Alternar Admin/CD50" style="font-size:11px;">\uD83D\uDD04</button><button class="sol-hbtn" id="caba-refresh" title="Atualizar">\u27F3</button><button class="sol-hbtn" id="caba-min" title="Minimizar"></button><button class="sol-hbtn close-btn" id="caba-close" title="Fechar">\u2715</button></div></div><div class="sol-welcome-inline"><div class="sol-welcome-av" id="caba-welcome-av">?</div><div><div class="sol-welcome-txt">Ol\u00e1, <span class="sol-welcome-name" id="caba-welcome-name">usu\u00e1rio</span></div><div class="sol-welcome-sub" id="caba-welcome-sub">Aguardando token...</div></div></div><div class="sol-tok-bar w" id="caba-tok"><div class="sol-tok-dot"></div><span class="sol-tok-label" id="caba-tok-txt">Aguardando token...</span><div class="sol-tok-track"><div class="sol-tok-fill" id="caba-tok-fill" style="width:0%"></div></div></div><div class="caba-body" id="caba-content"><div class="caba-loading"><span>Aguardando token...</span></div></div><div class="caba-log-section"><div class="caba-log-header" id="caba-lh"><span class="caba-log-title">Logs <span class="caba-log-count" id="caba-lc">0</span></span><button class="caba-log-clear" id="caba-lclr">limpar</button></div><div class="caba-log-body" id="caba-lb"><div class="caba-log-entry info">Aguardando...</div></div></div>';document.body.appendChild(root);
_buildPanelNav(root,'caba');
const tab=document.createElement('button');tab.id='__caba_tab__';tab.innerHTML='<span class="tab-ico-caba"></span>';document.body.appendChild(tab);
let isDragging=false,dx=0,dy=0;document.getElementById('caba-drag-handle').addEventListener('mousedown',e=>{if(e.target.closest('.sol-hbtn'))return;isDragging=true;const r=root.getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.top;document.body.style.userSelect='none';});document.addEventListener('mousemove',e=>{if(!isDragging)return;let x=e.clientX-dx,y=e.clientY-dy;x=Math.max(0,Math.min(x,window.innerWidth-root.offsetWidth));y=Math.max(0,Math.min(y,window.innerHeight-60));root.style.left=x+'px';root.style.top=y+'px';root.style.right='auto';});document.addEventListener('mouseup',()=>{if(isDragging){isDragging=false;document.body.style.userSelect='';}});
document.getElementById('caba-launcher').onclick=e=>{e.stopPropagation();showLauncher();};
document.getElementById('caba-close').onclick=e=>{e.stopPropagation();root.classList.add('off');tab.style.display='flex';tab.classList.remove('popping');void tab.offsetWidth;tab.classList.add('popping');setTimeout(()=>tab.classList.remove('popping'),1200);};tab.onclick=()=>{root.classList.remove('off');tab.style.display='none';};
const minBtn=document.getElementById('caba-min');minBtn.setAttribute('data-state','open');let mini=false;minBtn.onclick=e=>{e.stopPropagation();mini=!mini;root.classList.toggle('minimized',mini);minBtn.setAttribute('data-state',mini?'closed':'open');};
document.getElementById('caba-refresh').onclick=e=>{e.stopPropagation();startPolling();};
document.getElementById('caba-switch').onclick=async e=>{e.stopPropagation();if(CFG.SIMULAR_CD){CFG.SIMULAR_CD=false;logCaba('Modo: Admin','info');updateWelcome();startPolling();}else{const idx=await listaModal({icone:ICONS.info,titulo:'Simular qual CD?',itens:CFG.CDS_PADRAO.map(cd=>({t:'CD '+cd}))});if(idx===null)return;CFG.SIMULAR_CD=CFG.CDS_PADRAO[idx];logCaba('Modo: CD'+CFG.SIMULAR_CD,'info');updateWelcome();startPolling();}};
let logOpen=true;document.getElementById('caba-lh').onclick=()=>{logOpen=!logOpen;document.getElementById('caba-lb').style.display=logOpen?'':'none';};document.getElementById('caba-lclr').onclick=e=>{e.stopPropagation();document.getElementById('caba-lb').innerHTML='';_lc_caba=0;document.getElementById('caba-lc').textContent='0';};
if(_userName)updateWelcome();uiTokenCaba();setInterval(uiTokenCaba,5000);const check=setInterval(()=>{if(getTok()){clearInterval(check);logCaba('Token capturado','ok');startPolling();}},1000);}

// ─── CABA startPolling ───────────────────────────────────────
async function startPolling() {
    logCaba('Consultando...', 'info');
    await detectAndRegister();
    if (isAdmin()) {
        await renderAdminCDList();
    } else if (isCD()) {
        await renderCDView();
    } else {
        const b = document.getElementById('caba-content');
        if (b) b.innerHTML = '<div class="caba-empty">Branch ' + getEffectiveBranch() + ' não reconhecido</div>';
    }
}
    
// ═══════════════════════════════════════════════════════════════
//  INIT — inject CSS + build all module panels
// ═══════════════════════════════════════════════════════════════
injectAllCSS();

function _initAll(){
  buildWelcome();
  setTimeout(()=>{ buildPanel_dsc(); },400);
  setTimeout(()=>{ buildPanel_sol(); },500);
  setTimeout(()=>{ buildPanel_exp(); },600);
  setTimeout(()=>{ buildPanel_caba(); },700);
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',_initAll);
}else{
  _initAll();
}
syncTok();

})();