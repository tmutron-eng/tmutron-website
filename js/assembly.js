/* THE PAGE IS THE ASSEMBLY LINE — home page only.
   Builds the decorative rail, the built titles, the small arms and the short cables.
   No libraries: one passive scroll listener + rAF, one IntersectionObserver for one-shot moves.
   All measurements come from offsetLeft/offsetTop, so reveal transforms never shift the wiring. */
(function(){
  'use strict';
  var doc=document, main=doc.querySelector('main');
  var stats=doc.getElementById('stats'), run=doc.getElementById('run'), join=doc.getElementById('join'),
      ev=doc.getElementById('events-preview'), footer=doc.getElementById('footer');
  if(!main||!stats||!run||!join||!ev||!footer) return;
  var reduce=false;
  try{ reduce=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
  var hasIO=typeof IntersectionObserver!=='undefined';
  var animated=!reduce&&hasIO;
  var G=14.5;                       /* wrist to plate centre */
  var fired={};
  var layer=null, svg=null, railDone=null, pulse=null, io=null;
  var railTopDoc=0, railH=1, railX=32, vh=window.innerHeight;
  var titles=[], nodes=[], built=false;
  var raf=0, resizeRaf=0, lastSy=-1, lastD=-1;

  function clamp(v,a,b){return v<a?a:v>b?b:v}
  function on(key){return !!reduce||!!fired[key]}
  function off(el){
    var x=0,y=0,e=el;
    while(e){x+=e.offsetLeft;y+=e.offsetTop;e=e.offsetParent}
    return {x:x,y:y,w:el.offsetWidth,h:el.offsetHeight};
  }
  function box(el){return el?off(el):{x:0,y:0,w:0,h:0}}

  /* ---------- titles: solid copy (real text) over an aria-hidden outline copy ---------- */
  function initTitle(h){
    if(!h) return null;
    var solid=doc.createElement('span'); solid.className='tb-solid';
    while(h.firstChild) solid.appendChild(h.firstChild);
    var wire=doc.createElement('span'); wire.className='tb-wire';
    wire.setAttribute('aria-hidden','true'); wire.innerHTML=solid.innerHTML;
    var head=doc.createElement('i'); head.className='tb-head'; head.setAttribute('aria-hidden','true');
    h.appendChild(solid); h.appendChild(wire); h.appendChild(head);
    h.classList.add('tb');
    h.style.setProperty('--p', reduce?'1':'0');
    return {el:h, solid:solid, y:0, start:0, span:1, last:-1};
  }
  function measureTitles(){
    for(var i=0;i<titles.length;i++){
      var t=titles[i];
      var r=doc.createRange(); r.selectNodeContents(t.solid);
      var w=r.getBoundingClientRect().width||t.solid.offsetWidth||300;
      t.el.style.setProperty('--tbw',(Math.ceil(w)+3)+'px');
      t.y=off(t.el).y;
      t.start=t.y-vh*.86;      /* p = 0 when the title top sits at 86% of the viewport */
      t.span=vh*.44;           /* p = 1 when it reaches 42% of the viewport */
      t.last=-1;
    }
  }

  /* ---------- tiny 2-link IK so each arm lands its plate on its mark ---------- */
  function solveArm(sx,sy,px,py,L1,L2){
    var vx=px-sx, vy=py-sy, len=Math.hypot(vx,vy)||1, ux=vx/len, uy=vy/len;
    var out=[0,0];
    for(var it=0;it<3;it++){
      var tx=px-G*ux, ty=py-G*uy;
      var dx=tx-sx, dy=ty-sy, d=Math.hypot(dx,dy)||1;
      d=clamp(d,Math.abs(L1-L2)+1.5,L1+L2-.6);
      var a=Math.atan2(dy,dx), c=(L1*L1+d*d-L2*L2)/(2*L1*d); c=clamp(c,-1,1);
      var A=Math.acos(c);
      var a1=(sx+L1*Math.cos(a-A)<=sx+L1*Math.cos(a+A))?a-A:a+A;
      var ex=sx+L1*Math.cos(a1), ey=sy+L1*Math.sin(a1);
      var wx=sx+Math.cos(a)*d, wy=sy+Math.sin(a)*d;
      var a2=Math.atan2(wy-ey,wx-ex)-a1;
      out=[a1*180/Math.PI,a2*180/Math.PI];
      ux=Math.cos(a1+a2); uy=Math.sin(a1+a2);
    }
    return out;
  }

  /* ---------- build / rebuild the decorative SVG from real layout ---------- */
  function build(){
    vh=window.innerHeight;
    if(!layer){ layer=doc.createElement('div'); layer.id='aline'; layer.setAttribute('aria-hidden','true'); main.appendChild(layer); }
    var st=box(stats), ft=box(footer), rb=box(run), jb=box(join), eb=box(ev);
    railTopDoc=st.y;
    railH=Math.max(1, ft.y+ft.h-railTopDoc);
    railX=Math.round((parseFloat(getComputedStyle(run).paddingLeft)||20)/2);
    var H=Math.round(railH), RX=railX;
    function Y(v){return Math.round((v-railTopDoc)*10)/10;}
    function esc(n){return Math.round(n*10)/10;}
    var body='', cables='', arms='', maxX=RX+24;
    function xMax(v){ if(v>maxX) maxX=v; }

    var rowEl=stats.querySelector('.stats-row'), row=box(rowEl);
    var tagEl=run.querySelector('.tag'), tag=box(tagEl);
    var megaEl=join.querySelector('.mega'), mega=box(megaEl);
    var waysEl=join.querySelector('.ways'), ways=box(waysEl);
    var actsEl=join.querySelector('.acts'), acts=box(actsEl);
    var jEl=(ways.w>10&&ways.h>10)?waysEl:actsEl, jBox=(jEl===waysEl)?ways:acts;
    var gridEl=ev.querySelector('.events-grid'), grid=box(gridEl);
    var headerEl=ev.querySelector('.section-header');
    var tEvEl=ev.querySelector('.section-title'), tEv=box(tEvEl);
    var cardEls=[].slice.call(ev.querySelectorAll('.event-card'));
    var cards=cardEls.map(box);

    var defs='<defs>'
      +'<linearGradient id="alGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="'+H+'"><stop offset="0" stop-color="#8f959d"/><stop offset=".55" stop-color="#c6cbd2"/><stop offset="1" stop-color="#e31b23"/></linearGradient>'
      +'<radialGradient id="alPG"><stop offset="0" stop-color="#ff6a6a" stop-opacity=".85"/><stop offset=".45" stop-color="#e31b23" stop-opacity=".35"/><stop offset="1" stop-color="#e31b23" stop-opacity="0"/></radialGradient>'
      +'</defs>';

    /* rail + pulse */
    body+='<path class="rail-base" d="M'+RX+' 0 V'+H+'"/>';
    body+='<path class="rail-done" d="M'+RX+' 0 V'+H+'" pathLength="1"/>';
    body+='<g transform="translate('+RX+' 0)"><g id="alPulse"><circle class="glow" r="11"/><line class="core" x1="0" y1="-9" x2="0" y2="9"/></g></g>';

    /* junction nodes where sections plug in, plus the rail end terminal */
    var nodeDefs=[['node_stats',Y(st.y)+3],['node_run',Y(rb.y)],['node_join',Y(jb.y)],['node_ev',Y(eb.y)],['node_footer',Y(ft.y)]];
    nodes=[];
    nodeDefs.forEach(function(n){
      body+='<g class="rail-node'+(on(n[0])?' on':'')+'" data-k="'+n[0]+'" transform="translate('+RX+' '+n[1]+')"><polygon points="0,-5.2 4.5,-2.6 4.5,2.6 0,5.2 -4.5,2.6 -4.5,-2.6"/><circle r="1.5"/></g>';
      nodes.push({k:n[0], docY:railTopDoc+n[1], el:null, on:on(n[0])});
    });
    body+='<g class="rail-end" transform="translate('+RX+' '+(H-6)+')"><rect x="-5" y="-1.6" width="10" height="3.2" rx=".7"/><circle r="1.6"/></g>';

    /* cables */
    function pad(x,y){ return '<circle class="pad" cx="'+esc(x)+'" cy="'+esc(y)+'" r="1.9"/>'; }
    function dot(x,y){ return '<circle class="halo" cx="'+esc(x)+'" cy="'+esc(y)+'" r="6"/><circle class="cdot" cx="'+esc(x)+'" cy="'+esc(y)+'" r="2.3"/>'; }
    function hcable(key, tx, yDoc, delay, td, withDot){
      var y=Y(yDoc), gap=tx-RX, s=Math.min(8,Math.max(2,gap*.28)), d, sy;
      if(gap<=s+2.5){ d='M'+RX+' '+esc(y)+' H'+esc(tx); sy=y; }
      else { sy=y-s; d='M'+RX+' '+esc(y-s)+' h'+esc(s*.6)+' l'+esc(s*.4)+' '+esc(s)+' H'+esc(tx); }
      var g='<g class="cable'+(on(key)?' on':'')+'" data-k="'+key+'" style="--d:'+delay+'s;--td:'+td+'s">';
      g+='<path class="line" d="'+d+'" pathLength="1"/>'+pad(RX,sy);
      if(withDot) g+=dot(tx-2,y);
      g+='</g>';
      xMax(tx+8);
      return g;
    }
    /* section links: run header, stats band, join block */
    cables+=hcable('run', Math.max(RX+14,tag.x-1), tag.y+Math.min(tag.h,16)/2, .30, .30, true);
    cables+=hcable('stats', Math.max(RX+8,row.x-1), row.y+row.h*.62, .42, .50, true);
    cables+=hcable('join', Math.max(RX+8,jBox.x-1), jBox.y+jBox.h*.5, .42, .50, true);

    /* events: a bus above the grid, then one drop per card that has clear space above it */
    var busY=grid.y-18, drops=[];
    cards.forEach(function(c,i){
      var dx=c.x+20, blocked=false;
      cards.forEach(function(o,j){
        if(j!==i && o.y<c.y && o.y+o.h>busY && dx>=o.x-4 && dx<=o.x+o.w+4) blocked=true;
      });
      if(!blocked && c.y>busY+4 && dx>RX+6) drops.push({i:i, x:dx, y:c.y});
    });
    if(drops.length){
      var dropMax=0; drops.forEach(function(d){ if(d.x>dropMax) dropMax=d.x; });
      cables+=hcable('evbus', dropMax+6, busY, .40, .50, false);
      drops.forEach(function(d){
        var k='drop'+d.i;
        var g='<g class="cable'+(on(k)?' on':'')+'" data-k="'+k+'" style="--d:.24s;--td:.34s">';
        g+='<path class="line" d="M'+esc(d.x)+' '+esc(Y(busY))+' V'+esc(Y(d.y))+' " pathLength="1"/>'+dot(d.x,Y(d.y));
        g+='</g>';
        cables+=g;
        xMax(d.x+8);
      });
    }

    /* arms */
    function armSvg(id, baseDocY, L1, L2, txDoc, tyDoc){
      var by=Y(baseDocY), t=solveArm(RX,by,txDoc,Y(tyDoc),L1,L2), k='arm_'+id;
      var s='<g class="arm arm-'+id+(on(k)?' s':'')+'" data-k="'+k+'" transform="translate('+RX+' '+esc(by)+')" style="--r1:-102deg;--r2:132deg;--t1:'+esc(t[0])+'deg;--t2:'+esc(t[1])+'deg">';
      s+='<rect class="bp" x="-8" y="3.5" width="16" height="6" rx="1"/><circle class="bolt" cx="-5" cy="6.5" r=".9"/><circle class="bolt" cx="5" cy="6.5" r=".9"/>';
      s+='<g class="arm-a1"><line x1="0" y1="0" x2="'+esc(L1)+'" y2="0"/><circle class="joint" r="3.4"/><circle class="pin" r="1.05"/>';
      s+='<g transform="translate('+esc(L1)+' 0)"><g class="arm-a2"><line x1="0" y1="0" x2="'+esc(L2)+'" y2="0"/><circle class="joint" r="2.6"/><circle class="pin" r=".9"/>';
      s+='<g transform="translate('+esc(L2)+' 0)"><path class="jaw" d="M1 -1.4 L6.4 -3.4 M1 1.4 L6.4 3.4"/><rect class="plate" x="'+(G-5.5)+'" y="-4.5" width="11" height="9" rx="1.2"/><circle class="lit" cx="'+G+'" cy="0" r="1.7"/></g>';
      s+='</g></g></g></g>';
      xMax(RX+L1+L2+G+10);
      return s;
    }
    arms+=armSvg('stats', st.y+56, 28, 22, Math.max(RX+24,row.x-6), row.y-2);
    arms+=armSvg('join', ways.y-6, 26, 20, Math.max(RX+26, ways.x+14), ways.y+16);
    var avail=tEv.x-RX-44;
    if(avail>=24 && tEv.x-RX>=86){
      var eL1=clamp(avail*.56,20,40), eL2=clamp(avail*.44,16,32), ety=tEv.y+tEv.h*.5;
      var etx=Math.min(tEv.x-44, RX+(eL1+eL2+G)*.86);
      arms+=armSvg('ev', ety+6, eL1, eL2, Math.max(RX+24,etx), ety);
    }

    var W=Math.ceil(maxX);
    layer.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true" focusable="false">'+defs+body+cables+arms+'</svg>';
    svg=layer.firstElementChild;
    svg.style.top=Math.round(railTopDoc)+'px';
    railDone=svg.querySelector('.rail-done');
    pulse=svg.querySelector('#alPulse');
    nodes.forEach(function(n){ n.el=svg.querySelector('[data-k="'+n.k+'"]'); });
    if(reduce){
      if(railDone) railDone.style.strokeDashoffset='0';
      if(pulse) pulse.style.display='none';
    }

    /* one-shot observers are attached once, to the page elements (the SVG is rebuilt on resize) */
    if(!built){
      built=true;
      if(animated){
        io=new IntersectionObserver(function(es){
          for(var i=0;i<es.length;i++){
            var e=es[i]; if(!e.isIntersecting) continue;
            var k=e.target.__alk; if(!k) continue;
            fired[k]=true; io.unobserve(e.target);
            var g=svg&&svg.querySelector('[data-k="'+k+'"]');
            if(g) g.classList.add(k.indexOf('arm_')===0?'s':'on');
          }
        },{threshold:0,rootMargin:'0px 0px -8% 0px'});
        function watch(k, el){ if(!el||el.__alk||!io) return; el.__alk=k; io.observe(el); }
        watch('run', tagEl); watch('stats', rowEl); watch('join', jEl);
        watch('evbus', gridEl);
        cardEls.forEach(function(c,i){ watch('drop'+i, c); });
        watch('arm_stats', stats); watch('arm_join', join); watch('arm_ev', headerEl);
      }
    }
  }

  /* ---------- scroll pass: rail progress, pulse, title wipes, junction nodes ---------- */
  function update(){
    raf=0;
    if(reduce) return;
    var sy=window.pageYOffset||doc.documentElement.scrollTop||0;
    if(sy===lastSy) return;
    lastSy=sy;
    var read=sy+vh*.55;
    if(railDone){
      var d=clamp((read-railTopDoc)/railH,0,1);
      if(Math.abs(d-lastD)>.0004){ lastD=d; railDone.style.strokeDashoffset=(1-d).toFixed(4); }
    }
    if(pulse){
      var py=clamp(read-railTopDoc,0,railH-2);
      pulse.style.transform='translate3d(0,'+py.toFixed(1)+'px,0)';
      var vis=(read>railTopDoc+2&&read<railTopDoc+railH-6);
      if(pulse.__v!==vis){ pulse.__v=vis; pulse.style.opacity=vis?'1':'0'; }
    }
    for(var i=0;i<titles.length;i++){
      var t=titles[i], p=clamp((sy-t.start)/t.span,0,1);
      if(t.last!==p&&(Math.abs(p-t.last)>.0025||p===0||p===1)){ t.last=p; t.el.style.setProperty('--p',p.toFixed(3)); }
    }
    for(var j=0;j<nodes.length;j++){
      var n=nodes[j], isOn=read>=n.docY;
      if(n.on!==isOn){ n.on=isOn; fired[n.k]=isOn; if(n.el) n.el.classList.toggle('on',isOn); }
    }
  }
  function onScroll(){ if(!raf) raf=window.requestAnimationFrame(update); }

  /* ---------- start ---------- */
  titles=[initTitle(run.querySelector('.h2')), initTitle(ev.querySelector('.section-title'))].filter(Boolean);
  if(!titles.length) return;
  layer=doc.createElement('div'); layer.id='aline'; layer.setAttribute('aria-hidden','true'); main.appendChild(layer);

  function remeasure(){
    build();
    measureTitles();
    lastSy=-1; lastD=-1;
    if(pulse) pulse.__v=null;
    if(animated) update();
  }
  build(); measureTitles(); lastSy=-1;
  if(animated){
    window.addEventListener('scroll', onScroll, {passive:true});
    update();
  }
  window.addEventListener('resize', function(){
    if(resizeRaf) return;
    resizeRaf=window.requestAnimationFrame(function(){ resizeRaf=0; remeasure(); });
  }, {passive:true});
  if(doc.fonts&&doc.fonts.ready) doc.fonts.ready.then(remeasure).catch(function(){});
  window.addEventListener('load', remeasure);
})();
