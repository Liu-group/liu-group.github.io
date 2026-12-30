(function () {
'use strict';
// Pyodide is loaded on demand in a module worker. One runtime per page.
function pythonWorker() {
  const send = (status, extra = {}) => postMessage({status, ...extra});
  let runtime;
  async function boot() {
    const mirrors = [
      'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/',
      'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/'
    ];
    let lastError;
    for (const indexURL of mirrors) {
      try {
        send('Loading Python in this browser…');
        const {loadPyodide} = await import(indexURL + 'pyodide.mjs');
        const py = await loadPyodide({indexURL});
        send('Loading NumPy and Matplotlib…');
        await py.loadPackage(['numpy', 'matplotlib']);
        py.runPython('import matplotlib\nmatplotlib.use("Agg", force=True)\nimport matplotlib.pyplot as plt');
        return py;
      } catch (error) {
        lastError = error;
      }
    }
    throw Error('Could not load Python. Check the network, then try again. The live plot works independently.\n' + lastError);
  }
  const driver = [
    'import io, base64, traceback, contextlib, json, warnings',
    'def _run_cell(source):',
    '    stream = io.StringIO()',
    '    pictures = []',
    '    failure = None',
    '    def capture(*args, **kwargs):',
    '        for n in plt.get_fignums():',
    '            buf = io.BytesIO()',
    '            plt.figure(n).savefig(buf, format="png", dpi=132, bbox_inches="tight", facecolor="white")',
    '            pictures.append(base64.b64encode(buf.getvalue()).decode("ascii"))',
    '            plt.close(n)',
    '    original = plt.show',
    '    plt.close("all")',
    '    try:',
    '        plt.show = capture',
    '        with contextlib.redirect_stdout(stream), contextlib.redirect_stderr(stream), plt.rc_context(), warnings.catch_warnings():',
    '            warnings.filterwarnings("ignore", message="The (width|height|[xy][01]?) parameter as float.*", category=matplotlib.MatplotlibDeprecationWarning)',
    '            namespace = {"__name__": "__main__"}',
    '            exec(compile(source, "tutorial.py", "exec"), namespace)',
    '            capture()',
    '    except BaseException as exc:',
    '        failure = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__.tb_next))',
    '    finally:',
    '        plt.show = original',
    '        plt.close("all")',
    '    return json.dumps({"images": pictures, "text": stream.getvalue(), "error": failure})',
    '_run_cell(_lesson_source)'
  ].join('\n');
  self.onmessage = async ({data}) => {
    try {
      if (!runtime) runtime = await boot();
      if (/^\s*(?:from|import)\s+scipy\b/m.test(data.code)) {
        send('Loading SciPy…');
        await runtime.loadPackage('scipy');
      }
      send('Running Python…');
      runtime.globals.set('_lesson_source',data.code);
      const result = JSON.parse(runtime.runPython(driver));
      runtime.globals.delete('_lesson_source');
      send('done',result);
    } catch (error) {
      send('done',{error:String(error),text:'',images:[]});
    }
  };
}
function makeWorker() {
  const source = '(' + pythonWorker.toString() + ')();';
  const url = URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  const worker = new Worker(url, {type:'module',name:'Chemistry tutorial'});
  URL.revokeObjectURL(url);
  return worker;
}

const ink=['#173e73','#b54419','#067773','#81489b','#876714'];
function esc(s='') {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
const power=n=>'10'+String(n).split('').map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('');
function ticks([lo,hi],n) {
  const d=(hi-lo)/n,base=10**Math.floor(Math.log10(d));
  const step=base*[1,2,2.5,5,10].find(k=>k>=d/base-1e-9);
  const arr=[];
  for(let i=Math.ceil(lo/step-1e-9);i<=hi/step+1e-9&&arr.length<15;++i)arr.push(i*step);
  return arr;
}
function chart(g,id,count) {
  const heading='<div class="lab-caption">'+esc(g.title)+'</div>';
  const note=g.note?'<div class="lab-note">'+esc(g.note)+'</div>':'';
  if(g.svg)return heading+g.svg+note;
  const H=count===1?345:count===2?238:186, left=77,right=537,top=14,bottom=H-54;
  const X=v=>left+(right-left)*(v-g.x[0])/(g.x[1]-g.x[0]);
  const Y=v=>bottom-(bottom-top)*(v-g.y[0])/(g.y[1]-g.y[0]);
  const num=x=>Number(x.toFixed(2));
  const path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+num(X(x))+' '+num(Y(y))).join('');
  const text=(x,y,str,extra='')=>'<text x="'+x+'" y="'+y+'" '+extra+'>'+esc(str)+'</text>';
  function axis(limits,vert) {
    const log=!vert&&g.log;
    const e=Math.floor(Math.log10(Math.max(...limits.map(Math.abs))));
    const exp=!log&&(e>=5||e<=-3)?e:0;
    const values=log?[12,13,14,15,16]:ticks(limits,vert?(count===1?6:4):6);
    let s='';
    for(const v of values) {
      const label=log?power(v):String(Number((v/10**exp).toPrecision(6))).replace('-','−');
      const d=vert?'M'+left+' '+Y(v)+'H'+right:'M'+X(v)+' '+top+'V'+bottom;
      s+='<path stroke="'+(v===0?'#99b0c1':'#dce6ed')+'" d="'+d+'"/>';
      s+=vert?text(left-10,Y(v)+5,label,'style="text-anchor:end"'):text(X(v),bottom+20,label);
    }
    const label=(vert?g.ylabel:g.xlabel)+(exp?' × '+power(exp):'');
    return s+(vert?text(0,0,label,'transform="translate(17 '+(top+bottom)/2+') rotate(-90)" font-size="'+Math.min(15,(bottom-top+18)*1.85/label.length)+'"'):text((left+right)/2,H-7,label));
  }
  let svg='<svg viewBox="0 0 568 '+H+'" role="img" aria-label="'+esc(g.title)+'" fill="#3c5465" font-family="system-ui,sans-serif" font-size="15" text-anchor="middle">'+
    '<defs><clipPath id="'+id+'"><rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"/></clipPath></defs>';
  svg+=axis(g.x,false)+axis(g.y,true)+'<g clip-path="url(#'+id+')">';
  let labels='';
  for(const item of g.series) {
    const {points,label,dash,fill,dots,width=2.4,opacity=1}=item;
    const col=ink[item.color||0];
    if(label)labels+='<span><i style="border-top:3px '+(dash?'dashed':'solid')+' '+col+'"></i>'+esc(label)+'</span>';
    const line=path(points);
    if(fill===true||typeof fill==='number') {
      const y=num(Y(fill===true?0:fill));
      svg+='<path fill="'+col+'" opacity=".15" d="'+line+'V'+y+'H'+num(X(points[0][0]))+'Z"/>';
    }
    svg+='<path fill="none" stroke="'+col+'" stroke-width="'+width+'" opacity="'+opacity+'" stroke-linejoin="round" '+(dash?'stroke-dasharray="7 5"':'')+' d="'+line+'"/>';
    if(dots)for(const [x,y] of points)svg+='<circle cx="'+num(X(x))+'" cy="'+num(Y(y))+'" r="3.3" fill="'+col+'"/>';
  }
  return heading+(labels?'<div class="lab-legend">'+labels+'</div>':'')+svg+'</g></svg>'+note;
}

const hSI=6.62607015e-34, kSI=1.380649e-23, cSI=299792458;
const planck=(f,T)=>8*Math.PI*hSI*(f/cSI)**3/Math.expm1(hSI*f/(kSI*T));
const linear=(lo,hi,n)=>Array.from({length:n+1},(_,i)=>lo+(hi-lo)*i/n);
const energy='Energy density (J m⁻³ Hz⁻¹)';
function radiation(t,log,compare) {
  const nu=linear(12,16,1200).map(p=>10**p);
  const X=f=>log?Math.log10(f):f;
  const points=nu.map(f=>[X(f),planck(f,t)]);
  const series=[{points,color:0,label:compare?'Planck':''}];
  if(compare)series.push({label:'Rayleigh–Jeans',color:1,dash:true,
    points:nu.map(f=>[X(f),8*Math.PI*kSI*t*f*f/(cSI**3)])});
  return {x:[X(1e12),X(1e16)],y:[0,(compare?1.6:1.05)*Math.max(...points.map(p=>p[1]))],
    log,xlabel:'Frequency (Hz)'+(log?' · logarithmic scale':''),ylabel:energy,title:'Frequency at '+t+' K',series};
}
function blackbody({T}) {
  return [{...radiation(T,true,true),note:'The classical curve continues above the plotted range. Where do the two curves begin to diverge?'}];
}
function axesDemo({T_freq,T_wave,scale}) {
  const points=linear(100,10000,1600).map(nm=>[nm,planck(cSI/(nm*1e-9),T_wave)]);
  return [radiation(T_freq,scale==='Log',false),{x:[100,10000],y:[0,1.05*Math.max(...points.map(p=>p[1]))],
    title:'Wavelength at '+T_wave+' K',xlabel:'Wavelength (nm)',ylabel:energy,series:[{points,color:2}]}];
}
function box1D({n,L}) {
  const a=Math.sqrt(2/L);
  const points=linear(0,L,Math.max(600,32*n)).map(x=>[x,a*Math.sin(n*Math.PI*x/L)]);
  const panel=(title,ylabel,y,line)=>({x:[-0.045*L,L*1.045],y,xlabel:'Position (bohr)',ylabel,title,
    series:[line,...[0,L].map(wall=>({points:y.map(e=>[wall,e]),color:1,dash:true,width:1.6}))]});
  return [panel('Wave function','ψ(x)',[-1.1*a,1.1*a],{points,color:0}),
    panel('Probability density','|ψ(x)|²',[0,2.2/L],{points:points.map(([x,p])=>[x,p*p]),color:2,fill:true})];
}

// Tutorials 13 and 17. Atomic units, with hbar = 1.
function vibState(v,m,omega,x) {
  const alpha=m*omega,z=Math.sqrt(alpha)*x;
  // Physicists' Hermite recurrence with the factor 1/sqrt(2^v v!)
  // included at each step.
  let prev=0, h=1;
  for(let j=1;j<=v;j++){
    const next=Math.sqrt(2/j)*z*h-Math.sqrt((j-1)/j)*prev;
    prev=h; h=next;
  }
  const psi=(alpha/Math.PI)**0.25*h*Math.exp(-z*z/2);
  return [h,psi,psi*psi];
}
function vibSingle({v,m,omega}){
  const alpha=m*omega,turn=Math.sqrt((2*v+1)/alpha);
  const r=turn+3/Math.sqrt(alpha),x=[-r,r],xlabel='x (bohr)';
  const samples=Array.from({length:901},(_,i)=>{
    const a=r*(i/450-1);
    return [a,...vibState(v,m,omega,a)];
  });
  const peak=Math.max(...samples.map(p=>Math.abs(p[2])));
  const wave=[-1.12*peak,1.12*peak],density=[0,1.12*peak*peak];
  const markers=y=>[-turn,turn].map(a=>({points:[[a,y[0]],[a,y[1]]],color:2,dash:true}));
  const curve=i=>samples.map(p=>[p[0],p[i]]);
  return [
    {x,y:[-1.65,1.65],xlabel,ylabel:'Scaled Hᵥ',title:'Hermite polynomial',
      series:[{points:curve(1),color:0}],
      note:'Hᵥ(√α x) is divided by √(2ᵛ v!). The vertical window keeps the zeros visible.'},
    {x,y:wave,xlabel,ylabel:'ψᵥ(x)',title:'Wave function',
      series:[...markers(wave),{points:curve(2),color:0}],
      note:'Dashed lines mark the classical turning points at x = ±'+Number(turn.toPrecision(4))+' bohr.'},
    {x,y:density,xlabel,ylabel:'|ψᵥ(x)|²',title:'Probability density',
      series:[...markers(density),{points:curve(3),color:1,fill:true}],
      note:'The state has '+v+' '+(v===1?'node':'nodes')+' and energy '+Number((omega*(v+0.5)).toPrecision(6))+' Eₕ.'}
  ];
}
function vibLevels({vmax,m,omega}){
  const a=m*omega,r=(Math.sqrt(2*vmax+1)+2.3)/Math.sqrt(a);
  const grid=Array.from({length:641},(_,i)=>r*(i/320-1));
  const factor=0.76*omega/Math.sqrt(a/Math.PI),series=[];
  for(let v=0;v<=vmax;v++){
    const e=omega*(v+0.5),t=Math.sqrt((2*v+1)/a);
    series.push({label:v===0?'Shifted density':'',color:1,fill:e,
      points:grid.map(x=>[x,e+factor*vibState(v,m,omega,x)[2]])});
    series.push({label:v===0?'Energy level':'',color:2,points:[[-t,e],[t,e]]});
  }
  series.push({label:'Potential',color:0,points:grid.map(x=>[x,0.5*m*omega**2*x*x])});
  return [{x:[-r,r],y:[0,omega*(vmax+1.5)],xlabel:'x (bohr)',ylabel:'Energy (Eₕ)',
    title:'Vibrational levels and probability densities',series,
    note:'The horizontal lines end at classical turning points. Each density uses the same scale and starts at its own energy.'}];
}

// The quadratic form has conic sections as its constant-energy curves.
// Diagonalize the 2 × 2 matrix, trace both branches and clip to the square.
function vibContour(p,space){
  const {k11:a,k22:b,k12:c}=p;
  const phi=0.5*Math.atan2(2*c,a-b),cp=Math.cos(phi),sp=Math.sin(phi);
  const major=(a+b+Math.hypot(a-b,2*c))/2;
  const det=a*b-c*c,minor=Math.abs(det)<1e-10?0:det/major;
  const V=(x,y)=>0.5*a*x*x+0.5*b*y*y+c*x*y;
  const confine=u=>Math.max(-6,Math.min(6,u));
  const lo=Math.min(0,V(6,confine(-6*c/b)),V(confine(-6*c/a),6));
  const hi=18*(a+b+2*Math.abs(c));
  const zmin=Math.abs(lo)<1e-9?0:lo;
  const zfrac=z=>(z-zmin)/(hi-zmin);
  const fmt=n=>Math.abs(n)<1e-9?'0':String(+n.toFixed(2)).replace('-','−');
  const pt=q=>q.map(n=>Number(n.toFixed(2))).join(',');
  const palette=[[58,47,116],[37,95,153],[4,133,139],[44,156,99],[193,146,16]];
  function color(z){
    const u=Math.max(0,Math.min(4,4*zfrac(z))),i=Math.min(3,Math.floor(u));
    return 'rgb('+palette[i].map((x,j)=>Math.round(x+(u-i)*(palette[i+1][j]-x)))+')';
  }
  const angle=(p.azimuth||55)*Math.PI/180,s=Math.sin(angle),t=Math.cos(angle);
  const scale=196/(6*(s+t)),tilt=Math.sin(25*Math.PI/180);
  // Orthographic projection at the same azimuth and elevation as in the Python example.
  const project=space?
    (x,y,z)=>[239+scale*(s*x+t*y),306-196*tilt+scale*tilt*(t*x-s*y)-128*zfrac(z)]:
    (x,y,z)=>[245+23*x,161-23*y];
  function path(level){
    let d='';
    const swap=level<0, width=6*Math.SQRT2;
    const span=minor>0?Math.min(width,Math.sqrt(2*level/minor)):width;
    for(const sign of [-1,1]){
      if(level===0&&minor===0&&sign===1)continue;
      let last=null,pen=false;
      for(let j=0;j<=128;j++){
        const f=span*Math.sin((j/128-0.5)*Math.PI);
        const other=sign*Math.sqrt(Math.max(0,swap?(2*level-major*f*f)/minor:(2*level-minor*f*f)/major));
        const u=swap?f:other,v=swap?other:f;
        const x=cp*u-sp*v,y=sp*u+cp*v;
        if(last){
          const [x0,y0]=last,dx=x-x0,dy=y-y0;
          let start=0,end=1;
          for(const [o,delta] of [[x0,dx],[y0,dy]]){
            if(Math.abs(delta)<1e-12){if(Math.abs(o)>6+1e-10)end=-1;continue}
            const f0=(-6-o)/delta,f1=(6-o)/delta;
            start=Math.max(start,Math.min(f0,f1));end=Math.min(end,Math.max(f0,f1));
          }
          if(end>start){
            if(!pen||start>0)d+='M'+pt(project(x0+start*dx,y0+start*dy,level));
            d+='L'+pt(project(x0+end*dx,y0+end*dy,level));
            pen=end===1;
          }else pen=false;
        }
        last=[x,y];
      }
    }
    return d;
  }
  const title=space?'Potential contours in three dimensions':'Contours in the x–y plane';
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 366" style="width:100%;height:auto;display:block" role="img" aria-label="'+title+'" font-family="system-ui,sans-serif" font-size="16" fill="#173e63">';
  const line=(a,b,col='#a4b4c4',width=1,dash='')=>{svg+='<path d="M'+pt(a)+'L'+pt(b)+'" stroke="'+col+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'};
  const label=([x,y],title,anchor='middle',bold=false)=>{svg+='<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="'+anchor+'"'+(bold?' font-weight="600"':'')+'>'+title+'</text>'};
  const shift=([x,y],dx,dy)=>[x+dx,y+dy];
  const point=(x,y)=>project(x,y,zmin);
  const tick='#4c657d',grid='#e0e8ee';
  if(space){
    for(let i=-6;i<=6;i+=2){
      line(point(i,-6),point(i,6),grid);line(point(-6,i),point(6,i),grid);
    }
    const a=point(-6,-6),b=point(6,-6),c=point(6,6),d=point(-6,6);
    line(d,a);line(d,c);line(a,b,tick,1.4);line(b,c,tick,1.4);
    for(const value of [-4,0,4]){
      label(shift(point(value,-6),-6,21),fmt(value));
      label(shift(point(6,value),6,21),fmt(value));
    }
    label(shift(point(0,-6),-13,45),'x','middle',true);
    label(shift(point(6,0),13,45),'y','middle',true);
    const top=project(-6,-6,hi);
    line(a,top,tick,1.4);
    label(shift(top,0,-12),'V(x,y)','middle',true);
    for(let i=0;i<=4;i++){
      const pos=shift(a,0,-32*i);
      line(shift(pos,-5,0),pos,tick);
    }
  }else{
    for(let i=-6;i<=6;i+=2){
      line(point(i,-6),point(i,6),i===0?tick:grid,1,i===0?'3 4':'');
      line(point(-6,i),point(6,i),i===0?tick:grid,1,i===0?'3 4':'');
      label(shift(point(i,-6),0,22),fmt(i));label(shift(point(-6,i),-12,5),fmt(i),'end');
    }
    svg+='<rect x="107" y="23" width="276" height="276" fill="none" stroke="#617b90"/>';
    label([245,349],'x','middle',true);label([54,166],'y','middle',true);
  }
  const levels=[];
  for(let i=1;i<=24;i++){
    const z=zmin+(hi-zmin)*i/25;
    if(Math.abs(z)>1e-8)levels.push(z);
  }
  if(minor<=0)levels.push(0);
  levels.sort((x,y)=>x-y);
  for(const z of levels){
    const d=path(z);
    if(d)svg+='<path d="'+d+'" fill="none" stroke="'+color(z)+'" stroke-width="'+(z===0?2.2:1.6)+'" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  const bx=space?467:420;
  label([bx+6,35],'V(x,y)','middle',true);
  for(let i=0;i<80;i++){
    const z=zmin+(hi-zmin)*i/79;
    line([bx,298-3.1*i],[bx+15,298-3.1*i],color(z),3.3);
  }
  for(let i=0;i<=4;i++)label([bx+23,303-3.1*79*i/4],fmt(zmin+(hi-zmin)*i/4),'start');
  svg+='</svg>';
  const shape=minor>0?'The origin is a minimum.':minor===0?'The potential is flat along one direction.':'The origin is a saddle point.';
  return [{title,svg,note:'k₁₁k₂₂ − k₁₂² = '+fmt(det)+'. '+shape}];
}
function vibSurface(p){return vibContour(p,true)}
function vibMap(p){return vibContour(p,false)}
function vibSlice({k11,k22,k12,theta}){
  const angle=theta*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  let k=k11*c*c+k22*s*s+2*k12*c*s;
  if(Math.abs(k)<1e-11)k=0;
  const points=Array.from({length:301},(_,i)=>{const v=i/25-6;return [v,0.5*k*v*v]});
  return [{x:[-6,6],y:[Math.min(-0.8,19.8*k),Math.max(0.8,19.8*k)],xlabel:'Displacement v',ylabel:'V(x,y)',
    title:'Cross section at θ = '+theta+'°',series:[{points,color:0}],
    note:'Along this line, V = ½ kₑff v² with kₑff = '+Number(k.toFixed(4))+'.'}];
}

// Tutorial 15. Propagate the two solutions independently at E = pi²/2.
function numerovBox(params, stage) {
  const N = Number(params.npoints), h = 1/(N-1), q = (Math.PI*h)**2;
  const c = params.method === 'Finite difference' ? 2-q : 2*(1-5*q/12)/(1+q/12);
  const left = new Float64Array(N), right = new Float64Array(N);
  function propagate() {
    left[1] = right[N-2] = 0.01;
    for (let j=1; j<N-1; ++j) {
      left[j+1] = c*left[j]-left[j-1];
      right[N-2-j] = c*right[N-1-j]-right[N-j];
    }
  }
  const clock = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
  const trials = stage === 1 ? 500 : 1;
  const before = clock();
  for (let k=0; k<trials; ++k) propagate();
  const us = (clock()-before)*1000/trials;
  function integral(y) {
    let sum = (y[0]**2 + y[N-1]**2)/2;
    for (let j=1; j<N-1; ++j) sum += y[j]**2;
    return sum*h;
  }
  if (stage === 3) {
    for (const y of [left,right]) {
      const norm = Math.sqrt(integral(y));
      for (let j=0; j<N; ++j) y[j] /= norm;
    }
  }
  const points = y => Array.from(y, (v,j) => [j*h, v]);
  const series = [];
  const exact = x => Math.SQRT2*Math.sin(Math.PI*x);
  if (stage === 3) {
    series.push({label:'Exact',color:2,points:Array.from({length:401},(_,j)=>[j/400,exact(j/400)])});
  }
  series.push({label:'From left',color:0,points:points(left),dots:N<=35});
  series.push({label:'From right',color:1,points:points(right),dots:N<=35,dash:true});
  const peak = Math.max(...left,...right,stage===3 ? Math.SQRT2 : 0);
  const low = Math.min(0,...left,...right);
  const time = us>0 ? us.toPrecision(3)+' µs per pair' : 'Below timer resolution';
  const title = stage === 1 ? N+' points · '+time :
    '∫ |ψ|² dx   ·   Left '+integral(left).toPrecision(5)+'   ·   Right '+integral(right).toPrecision(5);
  const error = Math.max(...left.map((v,j)=>Math.abs(v-exact(j*h))));
  const note = stage===1 ? 'Time is the mean for 500 pairs of sweeps. Browser timing varies.' :
      stage===2 ? 'Both sweeps start with amplitude 0.01 one step inside the wall.' :
      'Largest absolute error at a grid point for the left sweep = '+error.toExponential(3)+'.';
  return [{title, x:[0,1],y:[low-0.07*peak,peak*1.1], xlabel:'Position x (bohr)',
           ylabel:stage===3 ? 'ψ(x) (1/√bohr)' : 'ψ(x) (arbitrary units)',series,note}];
}
function numerovA(params) { return numerovBox(params,1); }
function numerovB(params) { return numerovBox(params,2); }
function numerovC(params) { return numerovBox(params,3); }

// Tutorial 19. Use the symmetric tridiagonal Hamiltonian on interior grid points.
function oscillatorFD(params) {
  const N=Number(params.npoints), v=Number(params.v), n=N-2;
  const mu=0.5, omega=2, h=20/(N-1), t=1/(2*mu*h*h);
  const d=Float64Array.from({length:n}, (_,j) => 2*t+0.5*mu*omega**2*((j+1)*h-10)**2);
  // Negative LDL pivots count eigenvalues below the trial energy.
  function below(E) {
    let pivot=0, count=0;
    for (let j=0; j<n; j++) {
      pivot=d[j]-E-(j===0 ? 0 : t*t/pivot);
      if (Math.abs(pivot)<1e-14) pivot=-1e-14;
      if (pivot<0) count++;
    }
    return count;
  }
  let lo=0, hi=2*t+Math.max(...d);
  for (let k=0; k<56; ++k) {
    const mid=(lo+hi)/2;
    if (below(mid)>v) hi=mid;
    else lo=mid;
  }
  const E=(lo+hi)/2;
  // Inverse iteration at a small offset keeps the tridiagonal solve nonsingular.
  const z=Float64Array.from({length:n},(_,j)=>Math.sin(Math.PI*(v+1)*(j+1)/(n+1)));
  const g=new Float64Array(n), shift=E-1e-6;
  for (let pass=0;pass<3;pass++) {
    for (let j=0; j<n; ++j) {
      let pivot=d[j]-shift-(j===0 ? 0 : t*g[j-1]);
      if (Math.abs(pivot)<1e-14) pivot=1e-14;
      g[j]=t/pivot;
      z[j]=(z[j]+(j===0 ? 0 : t*z[j-1]))/pivot;
    }
    for (let j=n-2; j>=0; --j) z[j]+=g[j]*z[j+1];
    const norm=Math.sqrt(h*z.reduce((sum,a)=>sum+a*a,0));
    for (let j=0;j<n;++j) z[j]/=norm;
  }
  const ymax=Math.max(...z.map(Math.abs));
  const sign=Math.sign(z.find(value=>Math.abs(value)>0.001*ymax));
  const points=[[-10,0],...Array.from(z,(a,j)=>[(j+1)*h-10,sign*a]),[10,0]];
  const exact=omega*(v+0.5);
  return [{title:'v = '+v+'   ·   E = '+E.toFixed(6)+' Eₕ',x:[-10,10],y:[-1.12*ymax,1.12*ymax],
           xlabel:'Position x (bohr)',ylabel:'ψᵥ(x) (1/√bohr)',
           series:[{points,label:'Finite difference',color:0,dots:N<=75}],
           note:'Exact energy = '+exact+' Eₕ. Absolute error = '+Math.abs(E-exact).toExponential(3)+' Eₕ. Grid spacing = '+h.toFixed(4)+' bohr.'}];
}

function morse(parameters) {
  const {mol,levels}=parameters;
  const hc=6.62607015e-34*299792458*100, hbar=6.62607015e-34/(2*Math.PI);
  const toEV=hc/1.602176634e-19, u=1.66053906892e-27;
  const curves=[], bars=[];
  let xmin=Infinity, xmax=0, ymin=Infinity, ymax=0;
  // Data adapted from Liu et al., J. Cheminform. 12, 31 (2020).
  // https://doi.org/10.1186/s13321-020-00433-8
  // DMSD snapshot 2025-05-18, https://github.com/hlslxy/DMSD/tree/7ebff97fa9e3f11f5ad1a4865ecbfe86aefa899e
  // Constants include K. P. Huber and G. Herzberg, Molecular Spectra and
  // Molecular Structure IV, Constants of Diatomic Molecules (1979).
  // Complete rows only. Identical records are collapsed.
  // Three inconsistent masses are recomputed as m1*m2/(m1+m2) for
  // 197Au32S, 24Mg16O and 45Sc35Cl. Isotope masses from NIST:
  // https://physics.nist.gov/PhysRefData/Compositions/index.html
  // Duplicate term labels show Te (LiH and LiD instead show we), in cm^-1.
  // Each row contains [term, reduced mass in u, Te, we, we*xe, re].
  // Te, we and we*xe are wavenumbers in cm^-1. Bond lengths are in Å.
  const constants={
  "AgAl": [["X ¹Σ⁺",21.5440781,0,254.34,1.13,2.4728],["B ¹Σ⁺",21.5440781,27459.17,199.85,1.66,2.5854]],
  "AgBi": [["X 0⁺",71.5949106,0,152.14,0.405,3.45],["X′ 1",71.5949106,4185,148.5,0.5,3.44],["A 0⁺",71.5949106,16364,144,0.53,3.43]],
  "AgBr": [["X ¹Σ⁺",46.4235609,0,247.72,0.679,2.3931]],
  "AgCl": [["X ¹Σ",26.3497888,0,343.49,1.17,2.2808],["B 0⁺",26.3497888,31602.65,278.36,4.047,2.3174]],
  "AgD": [["X ¹Σ⁺",1.97685802,0,1250.7,17.17,1.618],["A ¹Σ⁺",1.97685802,29960.04,1160.82,31.73,1.6443]],
  "AgF": [["X ¹Σ⁺",16.1316107,0,513.45,2.593,1.9832]],
  "AgH": [["X ¹Σ⁺",0.99841289,0,1759.9,34.06,1.6181],["A ¹Σ⁺",0.99841289,29959,1489.6,87,1.665]],
  "AgI": [["X ¹Σ⁺",58.0247195,0,206.52,0.445,2.5446],["B 0⁺",58.0247195,31194.06,127.14,4.255,2.6712]],
  "AlBr": [["X ¹Σ⁺",20.1070892,0,378,1.28,2.294807],["a ³Π₁",20.1070892,23779.3,410.32,1.75,2.26],["A ¹Π",20.1070892,35879.5,297.2,6.4,2.322]],
  "AlCl": [["X ¹Σ⁺",15.2301459,0,481.3,1.95,2.130113],["a ³Π · 24528",15.2301459,24528,524.35,2.175,2.1],["a ³Π · 24593.84",15.2301459,24593.84,524.35,2.175,2.1],["a ³Π · 24658",15.2301459,24658,524.35,2.175,2.1],["A ¹Π",15.2301459,38254,449.96,4.37,2.124]],
  "AlD": [["X ¹Σ⁺",1.87419817,0,1211.95,15.14,1.6463],["A ¹Π",1.87419817,23653,1014.6,86,1.667]],
  "AlF": [["X ¹Σ⁺",11.148474,0,802.26,4.77,1.654369],["a ³Π · 27239.4529",11.148474,27239.4529,830.807,4.64364,1.64708],["a ³Π · 27241",11.148474,27241,827.8,3.9,1.6476],["A ¹Π",11.148474,43949.2,803.94,5.99,1.6485],["b ³ Σ⁺",11.148474,44813.2,786.37,7.64,1.6391],["c ³Σ⁺",11.148474,54957.72,933.66,4.81,1.6028],["d ³Π",11.148474,62434.6,944.5,5.21,1.594]],
  "AlH": [["X ¹Σ⁺",0.97153602,0,1682.56,29.09,1.6478],["A ¹Π",0.97153602,23638.32905,1416.49564,166.86,1.6483],["C ¹Σ⁺ · 44675.3711",0.97153602,44675.3711,1575.3357,125.5,1.613132],["C ¹Σ⁺ · 44676",0.97153602,44676,1575.3,125.5,1.6136]],
  "AlO": [["X ²Σ⁺",10.04195071,0,979.23,6.97,1.6179],["A ²Π · 5341.7",10.04195071,5341.7,728.5,4.15,1.7708],["A ²Π · 5470.6",10.04195071,5470.6,728.5,4.15,1.7708]],
  "AlS": [["X ²Σ⁺",14.6327889,0,617.12,3.33,2.164],["A ²Σ⁺",14.6327889,23433.8,510.91,1.45,2.029]],
  "AsF": [["X₁ ³Σ⁻",15.1553535,0,685.78,3.12,1.736],["X₂ ³Σ⁻",15.1553535,138.7,685.5,2.95,1.736],["a ¹Δ",15.1553535,7053.5,694.44,3.06,1.7322],["b ¹Σ⁺",15.1553535,13648.6,697.34,3.08,1.7294],["A ³Π₀⁻",15.1553535,25719,412.21,1.32,1.954],["A ³Π₁",15.1553535,26348,412.13,1.44,1.954],["A ³Π₂",15.1553535,27152,412.28,1.43,1.954]],
  "AsN": [["X ¹Σ⁺",11.7979936,0,1068.54,5.41,1.6184],["A ¹Π",11.7979936,35999.7,853.3,8.24,1.687]],
  "AsO": [["X ²Π · 0",13.18093446,0,967.08,4.85,1.6236],["X ²Π · 1025.97",13.18093446,1025.97,965.9,4.909,1.6236],["A′ ²Π · 26168.4",13.18093446,26168.4,633.23,2.895,1.8553],["A′ ²Π · 26485.2",13.18093446,26485.2,630.3,3.006,1.8553],["A ²Σ⁺",13.18093446,31652.45,686.68,10.78,1.6631]],
  "AsP": [["X ¹Σ⁺",21.914122,0,604.02,1.98,1.999],["A ¹Π",21.914122,32417.05,475.52,2.12,2.1]],
  "AuAl": [["X ¹Σ⁺",23.7307715,0,333,1.163,2.3384],["A 0⁺",23.7307715,16265.06,347.96,1.854,2.2816]],
  "AuBe": [["X ²Σ⁺",8.617873,0,607.68,3.53,2.0605],["A ²Σ⁺",8.617873,17171.04,655.44,3.595,1.9927]],
  "AuD": [["X ¹Σ⁺",1.99371527,0,1634.98,21.655,1.5238],["A 0⁺",1.99371527,27644.1,1195.24,34.813,1.6691]],
  "AuH": [["X ¹Σ⁺",1.0026947,0,2305.1,43.12,1.5239],["A 0⁺",1.0026947,27665.7,1669.55,55.06,1.673]],
  "AuMg": [["X ²Σ⁺",21.3813864,0,307.9,1.1,2.4427],["A ²Σ⁺",21.3813864,18392.7,341.7,3.3,2.3562]],
  "AuS": [["X ²Π₃⁄₂",27.507061094,0,410.19,1.65,2.156]],
  "BaD": [["X ²Σ⁺",1.98510975,0,829.77,7.32,2.2304],["A ²Π₁⁄₂",1.98510975,9456.2,788.85,7.67,2.259],["A ²Π₃⁄₂",1.98510975,9938.34,791.23,7.8,2.259]],
  "BaF": [["X ²Σ⁺",16.6980158,0,468.9,1.79,2.1627],["A ²Π · 11646.9",16.6980158,11646.9,435.5,1.68,2.183],["A ²Π · 12278.2",16.6980158,12278.2,436.7,1.82,2.183]],
  "BaH": [["X ²Σ⁺",1.00051337,0,1168.31,14.5,2.23175],["A ²Π₁⁄₂",1.00051337,9457.45,1110.55,15.29,2.249],["A ²Π₃⁄₂",1.00051337,9939.82,1109.98,13.59,2.249]],
  "BaO": [["X ¹Σ⁺",14.33256,0,669.76,2.028,1.939692],["A ¹Σ⁺",14.3325598,16807.2,499.7,1.64,2.1338],["a ³Π₁",14.3325598,17442,445,4.5,2.289],["a ³Π₂",14.3325598,17586.5,449,2.5,2.289]],
  "BaS": [["X ¹Σ⁺",25.9547097,0,379.42,0.8842,2.5074],["A ¹Σ⁺",25.9547097,14493,294.3,3.08,2.635]],
  "BBr": [["X ¹Σ⁺",9.66150161,0,684.31,3.52,1.8882],["a ³Π₁",9.66150161,18851.48,757.1,4.81,1.853],["A ¹Π",9.66150161,33935.3,637.63,17.58,1.87]],
  "BCl": [["X ¹Σ⁺",8.37316664,0,839.12,5.11,1.7159],["a ³Π₁",8.37316664,20200,911,5.7,1.698],["A ¹Π",8.37316664,36750.92,849.04,11.37,1.6894]],
  "BD": [["X ¹Σ⁺",1.70262163,0,1703.26,28,1.2302],["A ¹Π",1.70262163,23142,1594.08,43,1.2204],["B ¹Σ⁺",1.70262163,52348,1700.34,46.6,1.2124]],
  "BeBr": [["X ²Σ⁺",8.0885053,0,715,3.8,1.953],["A ²Π · 26353",8.0885053,26353,702,4.4,1.976],["A ²Π · 26554",8.0885053,26554,695,5.2,1.976]],
  "BeCl": [["X ²Σ⁺",7.1654906,0,846.7,4.85,1.7971],["A ²Π",7.1654906,27992,822.11,5.24,1.8211]],
  "BeD": [["X ²Σ⁺",1.64619882,0,1530.32,20.71,1.3419],["A ²Π",1.64619882,20036.11,1551.13,23,1.3332],["B ¹Π",1.64619882,50906,1646.22,25.15,1.3068]],
  "BeF": [["X ²Σ⁺",6.112585,0,1247.36,9.12,1.361],["A ²Π",6.112585,33233.7,1154.67,8.78,1.3935],["B ²Σ⁺",6.112585,49563.9,1350.8,9.9,1.325]],
  "BeH": [["X ²Σ⁺",0.90645687,0,2060.78,36.31,1.3426],["A ²Π",0.90645687,20033.19,2088.58,40.14,1.3336],["B ¹Π",0.90645687,50882,2265.94,71.52,1.3092]],
  "BeI": [["X ²Σ⁺",8.4146148,0,611.7,1.6,2.1791],["A ²Π₁⁄₂",8.4146148,23544.7,603.8,2.1,2.1799]],
  "BeO": [["X ¹Σ⁺",5.76432735,0,1487.32,11.83,1.3309],["A ¹Π",5.76432735,9405.61,1144.24,8.415,1.4631]],
  "BeS": [["X ¹Σ",7.0304599,0,997.94,6.137,1.74153],["A ¹Π",7.0304599,7960.1,762.46,4.12,1.9075],["B ¹Σ",7.0304599,25941.6,851.35,4.85,1.81368]],
  "BeT": [["X ²Σ⁺",2.25978267,0,1305,15,1.342],["A ²Π",2.25978267,20037.91,1322,16,1.334]],
  "BF": [["X ¹Σ⁺",6.97018325,0,1402.13,11.84,1.26259],["a ³Π",6.97018325,29144.3,1323.86,9.2,1.3081],["A ¹Π",6.97018325,51157.45,1264.96,12.53,1.3038]],
  "BH": [["X ¹Σ⁺",0.92330324,0,2366.9,49.395,1.2324],["A ¹Π",0.92330324,23135.8,2250.99,56.665,1.2186]],
  "BiBr": [["X 0⁺",57.2853673,0,209.5,0.45,2.609503],["A 0⁺",57.2853673,20532,135.91,0.534,2.84]],
  "BiCl": [["X 0⁺",29.9562508,0,308.4,0.96,2.472],["A 0⁺",29.9562508,21801.8,220.3,2.47,2.664]],
  "BiD": [["X 0⁺",1.994887609,0,1173.32,16.1,1.804],["A 1",1.994887609,4916,1206.9,19,1.79],["B 0⁺",1.994887609,21263.7,1185.1,25,1.7795]],
  "BiH": [["X 0⁺",1.00298823,0,1635.73,31.6,1.805],["A 1",1.00298823,4917.1,1669.16,35.4,1.7912],["B 0⁺",1.00298823,21263,1643.07,47,1.7795]],
  "BiO": [["X ²Π₁⁄₂",14.85773557,0,692.4,4.34,1.934],["A ²Π₁⁄₂",14.85773557,14187,508.8,2.78,2.1426],["B ⁴Σ⁻₁⁄₂",14.85773557,28738.2,483,5,2.09]],
  "BiS": [["X ²Π",27.7296867,0,408.71,1.46,2.3194],["A ²Π",27.7296867,13343.9,303.74,1.159,2.563]],
  "BN": [["X ³Π",6.16351276,0,1514.6,12.3,1.281],["A ³Π",6.16351276,27875,1317.6,14.9,1.326]],
  "BO": [["X ²Σ⁺",6.52094009,0,1885.69,11.81,1.2045],["A ²Π",6.52094009,23958.76,1260.7,11.157,1.3533],["B ²Σ⁺",6.52094009,43174.05,1281.69,10.66,1.3054]],
  "BrCl": [["X ¹Σ⁺",24.2317306,0,444.276,1.843,2.136065],["B ³Π₀⁺",24.2317306,16879.91,222.68,2.884,2.5415]],
  "BS": [["X ²Σ⁺",8.18936774,0,1180.17,6.31,1.6092],["A ²Π · 15876",8.18936774,15876,753.16,4.67,1.8182],["A ²Π · 16209.7",8.18936774,16209.7,753.61,4.67,1.8182],["B ²Σ⁺",8.18936774,36223.4,770,4,1.806]],
  "CaF": [["X ²Σ⁺",12.8767412,0,581.1,2.74,1.967],["A ²Π · 16489.8",12.8767412,16489.8,586.8,3.427,1.952],["A ²Π · 16562.3",12.8767412,16562.3,593.4,3.113,1.952]],
  "CaH": [["X ²Σ⁺",0.98303388,0,1298.34,19.1,2.0025],["A ²Π",0.98303388,14413,1333,20,1.974],["B ²Σ⁺",0.98303388,15762,1285,20,1.9744]],
  "CaO": [["X ¹Σ⁺",11.42292245,0,732.11,4.81,1.8221],["a ³Π",11.42292245,8313,556,3.3,2.099],["A′ ¹Π",11.42292245,8433,545.7,2.54,2.093],["A ¹Σ⁺",11.42292245,11554.8,718.9,2.11,1.9067]],
  "CaS": [["X ¹Σ⁺",17.761769,0,462.23,1.78,2.3178],["A ¹Σ⁺",17.761769,15220.79,409.04,0.818,2.3864]],
  "CD": [["X ²Π",1.7246361,0,2099.75,34.02,1.119],["A ²Δ",1.7246361,23184.4,2203.3,78.5,1.1032],["B ²Σ⁻",1.7246361,26043,1625.5,123.8,1.173]],
  "CF": [["X ²Π",7.35459964,0,1308.1,11.1,1.2718],["A ²Σ⁺",7.35459964,42692.9,1780.4,30.73,1.1535],["B ²Δ",7.35459964,49399.6,1153.34,19.4,1.3174]],
  "CH": [["X ²Π",0.92974056,0,2858.5,63.02,1.1199],["a ⁴Σ⁻",0.92974056,5844,3145,72,1.085],["A ²Δ",0.92974056,23189.8,2930.7,96.65,1.1019]],
  "ClF": [["X ¹Σ⁺",12.3102869,0,786.15,6.161,1.628313],["B ³Π₀⁺",12.3102869,18826.4,363.1,8.64,2.031]],
  "ClO": [["X ²Π · 0",10.97493095,0,853.8,5.5,1.56963],["X ²Π · 318",10.97493095,318,853.8,5.5,1.56963],["A ²Π · 31650",10.97493095,31650,519.5,7.2,1.858],["A ²Π · 32169",10.97493095,32169,519.5,7.2,1.858]],
  "CN": [["X ²Σ⁺",6.46219329,0,2068.59,13.087,1.17182],["A ²Π",6.46219329,9245.28,1812.56,12.609,1.2333],["B ²Σ⁺",6.46219329,25752,2163.9,20.2,1.15]],
  "CO": [["X ¹Σ⁺",6.85620871,0,2169.81538,13.28831,1.128323],["a ³Π",6.85620871,48686.7,1743.41,14.36,1.20574],["a′ ³Σ⁺",6.85620871,55825.49,1228.6,10.468,1.3523],["d ³Δ",6.85620871,61120.1,1171.94,10.635,1.3696],["e ³Σ⁺",6.85620871,64230.24,1117.72,10.686,1.384],["A ¹Π",6.85620871,65075.77,1518.24,19.4,1.2353]],
  "CoD": [["X₁ 4",1.94754294,0,1373.22,17.59,1.51785],["A₁ 4",1.94754294,22367.4,1180.9,32.7,1.597]],
  "CP": [["X ²Σ⁺",8.64911823,0,1239.67,6.86,1.5622],["A ²Π · 6894.9",8.64911823,6894.9,1061.99,6.035,1.653],["A ²Π · 7053.2",8.64911823,7053.2,1061.99,6.035,1.653],["B ²Σ⁺",8.64911823,29100.4,836.32,5.917,1.6894]],
  "CrH": [["X ⁶Σ⁺",0.98864215,0,1581.2,32,1.6557],["A ⁶Σ⁺",0.98864215,11611,1479.4,21.5,1.787]],
  "CrO": [["X ⁵Π",12.22902549,0,898.4,6.75,1.615],["B ⁵Π",12.22902549,16586,750.5,9.4,1.703]],
  "CS": [["X ¹Σ⁺",8.72519418,0,1285.08,6.46,1.534941],["a ³Π",8.72519418,27661,1135.1,7.73,1.5687],["a′ ³Σ⁺",8.72519418,31331.4,830.7,5.04,1.7255],["d ³Δ",8.72519418,35675,795.6,4.91,1.742],["e ³Σ⁻",8.72519418,38683,752,4.7,1.766],["A ¹Π",8.72519418,38904.4,1073.4,10.1,1.5739]],
  "CsH": [["X ¹Σ⁺",1.00024037,0,891,12.93,2.4938]],
  "CuBr": [["X ¹Σ⁺",35.0114277,0,314.8,0.96,2.261],["C ¹Σ⁺",35.0114277,23460.9,294.7,1.06,2.173441]],
  "CuD": [["X ¹Σ⁺",1.95163876,0,1384.14,18.97,1.46255],["A ¹Π",1.95163876,23412.9,1210.9,19.5,1.5663],["B ³Π₀⁺",1.95163876,26381.8,1222,35.7,1.6137]],
  "CuF": [["X ¹Σ⁺",14.5928363,0,622.65,3.95,1.74493],["B ¹Σ⁺",14.5928363,1917.5,657,3.92,1.7632],["A ¹Π",14.5928363,17543.4,649.2,4,1.773]],
  "CuH": [["X ¹Σ⁺",0.99193919,0,1941.26,37.51,1.46263],["A ¹Σ⁺",0.99193919,23434.2,1698.4,44,1.5724],["B ³Π₀⁺",0.99193919,26420.9,1669.7,51.2,1.6069]],
  "CuI": [["X ¹Σ⁺",42.0685643,0,264.5,0.6,2.338324],["A ¹Π",42.0685643,19734.2,213.3,2.22,2.435]],
  "CuO": [["X₁ ²Π",12.75337037,0,640.17,4.43,1.72437],["X₂ ²Π",12.75337037,279.02,636.18,4.36,1.72513],["A ²Σ⁺",12.75337037,16491.3,631.02,6,1.74543]],
  "CuS": [["X ²Π",21.2007816,0,415,1.75,2.051],["A ²Σ⁺",21.2007816,17946.1,375.2,3.66,2.099]],
  "CuSe": [["X ²Π · 0",35.2065168,0,302.37,0.99,2.1081],["X ²Π · 1590.9",35.2065168,1590.9,302.37,0.99,2.1081],["A ²Σ⁺",35.2065168,17960.4,253,2.74,2.1699]],
  "CuTe": [["X",42.3933,0,252.67,0.701,2.349],["A",42.3933,15991.92,200.58,2.009,2.431]],
  "DF": [["X ¹Σ⁺",1.8210454,0,2998.192,45.761,0.91694],["B ¹Σ⁺",1.8210454,84824,839.4,8.9,2.0891]],
  "GaCl": [["X ¹Σ⁺",23.1990149,0,365.3,1.2,2.20169],["A ³Π₀⁺",23.1990149,29527.2,395.3,2.3,2.146],["B ³Π₁",23.1990149,29859.4,395.3,2.5,2.1523]],
  "GaF": [["X ¹Σ⁺",14.8932747,0,622.2,3.2,1.774369],["A ³Π₀⁺",14.8932747,33105.5,663.02,2.18,1.7467],["B ³Π₁",14.8932747,33427.8,662.1,1.45,1.68167]],
  "GaH": [["X ¹Σ⁺",0.99330124,0,1604.52,28.77,1.663],["a ³Π₀⁺",0.99330124,17337.08,1640.54,62.72,1.6292],["a ³Π₁",0.99330124,17622.01,1631.17,58.22,1.5925]],
  "GaO": [["X ²Σ⁺",12.98224643,0,767.5,6.24,1.7436],["B ²Σ⁺",12.98224643,25706.9,762.9,3.44,1.7988]],
  "GeD": [["X ²Π",1.95923588,0,1320.09,19,1.5874],["A ²Δ",1.95923588,25460,1027.82,65.73,1.6182]],
  "GeF": [["X ²Π₁⁄₂",15.1139772,0,665.67,3.15,1.7452],["X ²Π₃⁄₂",15.1139772,934.33,667.33,3.15,1.7452],["A ²Σ⁺",15.1139772,23316.65,413.03,1.124,1.86582],["B ²Σ⁺",15.1139772,35010.85,796.99,3.613,1.86582]],
  "GeH": [["X ²Π",0.99389799,0,1833.77,37,1.588],["A ²Δ",0.99389799,25454,1185.15,127,1.611]],
  "GeO": [["X ¹Σ⁺",13.14962564,0,985.5,4.29,1.624648],["a′ ³Σ⁺",13.14962564,27733,633.3,2.7,1.815],["a ³Π₁",13.14962564,32132,734.9,5.3,1.711],["A ¹Π",13.14962564,37766.9,650.4,4.21,1.761]],
  "HF": [["X ¹Σ⁺",0.95705545,0,4138.32,89.88,0.916808],["B ¹Σ⁺",0.95705545,84776.65,1159.18,18.005,2.09086]],
  "HfO": [["X ¹Σ⁺",14.68923287,0,974.09,3.228,1.723071],["A ¹Σ⁺",14.68923287,16616.92,914.24,3.38,1.742454],["B ¹Π₀",14.68923287,17562.22,907.01,3.38,1.7429]],
  "HoF": [["X",17.0360178,0,645.28,2.603,1.9399],["A",17.0360178,19152.77,539.45,4.39,2.006]],
  "ICl": [["X ¹Σ⁺",27.4146708,0,384.293,1.501,2.320878],["A ³Π₁",27.4146708,13742,212.3,2.39,2.6923],["B ³Π₀⁺",27.4146708,17363.1,221.1,9.62,2.66]],
  "IF": [["X ¹Σ⁺",16.5245715,0,610.24,3.123,1.9098],["B ³Π₀⁺",16.52457,19052.2,411.34,2.825,2.1189]],
  "InCl": [["X ¹Σ⁺",26.8097927,0,317.4,1.01,2.401169],["A ³Π₀⁺",26.8097927,27764.7,340.3,2,2.333],["B ³Π₁",26.8097927,28560.2,339.4,2.1,2.336]],
  "InF": [["X ¹Σ⁺",16.3028614,0,535.35,2.64,1.985396],["A ³Π₀⁺ · 30445.86",16.3028614,30445.86,575.2,3.676,1.9455],["A ³Π₀⁺ · 31255.74",16.3028614,31255.74,575.25,2.63,1.944]],
  "InH": [["X ¹Σ⁺",0.99906241,0,1476.04,25.61,1.838],["a ³Π₀⁺",0.99906241,16278.15,1458.57,61.03,1.7794],["a ³Π₁",0.99906241,16941.61,1415.11,43.55,1.7678]],
  "IO": [["X ²Π₃⁄₂",14.20458333,0,681.47,4.29,1.8676],["A ²Π₃⁄₂",14.20458333,21557.81,514.57,5.52,2.0723]],
  "IrC": [["X₁ ²Δ₅⁄₂",11.29743405,0,1060.1,4.53,1.683],["D ²Φ₇⁄₂",11.29743405,14413.5,935.7,5.96,1.7184],["E1 ²Δ₅⁄₂",11.29743405,15149.2,963.9,5.44,1.7052]],
  "KD": [["X ¹Σ⁺",1.91510699,0,706.6,7.73,2.2403]],
  "KH": [["X ¹Σ⁺",0.98241434,0,983.6,14.32,2.2425]],
  "LaO": [["X ²Σ⁺",14.3433002,0,812.75,2.22,1.8257],["a′ ²Δ · 7493.4",14.3433002,7493.4,768,2.17,1.8485],["a′ ²Δ · 8191.2",14.3433002,8191.2,771.6,2.3,1.8485],["A ²Π · 12663.3",14.3433002,12663.3,761.8,2.12,1.8422],["A ²Π · 13525.6",14.3433002,13525.6,757.17,2.01,1.8422]],
  "LaS": [["X ²Σ⁺",25.9899651,0,456.7,0.965,2.3552],["B ²Σ⁺",25.9899651,13790.17,410.075,0.94,2.4174]],
  "LiD": [["X ¹Σ⁺ · 1074.41",1.50887167,0,1074.40587,13.67905,1.595304],["X ¹Σ⁺ · 1055.01",1.56487053,0,1055.00696,13.18954,1.595304],["X ¹Σ⁺ · 1054.8",1.56487081,0,1054.8,12.935,1.5941],["B ¹Π · 200.77",1.50887167,34906.1,200.767,46.621,2.3821],["B ¹Π · 197.14",1.56487053,34906.13,197.142,44.953,2.3821],["B ¹Π · 178.7",1.56487081,34908.8,178.7,29.13,2.379]],
  "LiH": [["X ¹Σ⁺ · 1419.68",0.86319755,0,1419.68479,23.15436,1.595584],["X ¹Σ⁺ · 1405.08",0.88123818,0,1405.07781,22.68035,1.595584],["B ¹Π · 262.47",0.88123818,34902.48,262.474,79.904,2.3834],["B ¹Π · 265.2",0.86319755,34902.5,265.202,81.574,2.3834]],
  "LiO": [["X ²Π",4.8768325,0,851.5,12.5,1.695],["A ²Σ⁺",4.8768325,2330,866.7,6.7,1.599]],
  "LuD": [["X ¹Σ⁺",1.99117769,0,1075.35,10.3,1.9102],["B ¹Π",1.99117769,15306.3,988.54,12.1,1.932]],
  "LuF": [["X ¹Σ⁺",17.1373091,0,611.79,2.54,1.9171],["A ¹Σ",17.1373091,16164.66,587.9,2.58,1.9319],["B ¹Π",17.1373091,16799.9,576.08,2.5,1.9361]],
  "MgBr": [["X ²Σ⁺",18.3945343,0,373.8,1.34,2.36],["A ²Π · 25766.9",18.3945343,25766.9,393.9,2.04,2.332],["A ²Π · 25877",18.3945343,25877,393.9,2.04,2.332]],
  "MgCl": [["X ²Σ⁺",14.226871,0,462.12,2.1,2.1991],["A ²Π₃⁄₂",14.226871,26469.4,491.6,2.54,2.1808],["A ²Π₁⁄₂",14.226871,26523.4,491.6,2.54,2.172]],
  "MgD": [["X ²Σ⁺",1.85807372,0,1077.89,16.12,1.7302],["A ²Π",1.85807372,19235.5,1154.75,16.675,1.6778],["B′ ²Σ⁺",1.85807372,22410.3,597.5,6.05,2.596]],
  "MgF": [["X ²Σ⁺",10.6012334,0,711.69,4.94,1.75],["A ²Π",10.6012334,27816.1,746,3.97,1.7469],["B ²Σ⁺",10.6012334,37167.3,750.94,5.6,1.7185]],
  "MgH": [["X ²Σ⁺",0.96718516,0,1495.2,31.889,1.7297],["A ²Π",0.96718516,19226.8,1598.17,31.085,1.6778],["B′ ²Σ⁺",0.96718516,22410.5,828,11.6,2.597]],
  "MgO": [["X ¹Σ⁺",9.59577572,0,785.06,5.18,1.749],["A ¹Π",9.59577572,3563.3,664.44,3.91,1.864],["B ¹Σ⁺",9.59577572,19984,824.08,4.76,1.7371]],
  "MgS": [["X ¹Σ⁺",13.7042725,0,528.74,2.704,2.1425],["B ¹Σ⁺",13.7042725,23052.59,497.34,2.333,2.1956]],
  "MnD": [["X ⁷Σ",1.94287387,0,1102.5,13.9,1.731],["A ⁷Π",1.94287387,17602,1205,17,1.635]],
  "MnH": [["X ⁷Σ",0.98966996,0,1548,28.8,1.7311],["A ⁷Π",0.98966996,17597,1623,33,1.628]],
  "MnO": [["X ⁶Σ",12.38816716,0,839.6,4.7,1.769],["A ⁶Σ",12.38816716,17949,762.8,9.6,1.868]],
  "NBr": [["X ³Σ⁻",11.89283845,0,691.75,4.72,1.787],["b ¹Σ⁺",11.89283845,14787.3,785.5,4.363,1.7306]],
  "NCl": [["X ³Σ⁻",9.99902349,0,827,5.1,1.6144],["b ¹Σ⁺",9.99902349,14984.6,935.6,5.4,1.5713]],
  "ND": [["X ³Σ⁻",1.76083613,0,2398,42,1.03612],["a ¹Δ",1.76083613,12596,2356.17,36,1.034],["b ¹Σ⁺",1.76083613,21198,2371.81,38.8,1.0344],["A ³Π",1.76083613,29820,2361,53,1.0372]],
  "NF": [["X ³Σ⁻",8.06133789,0,1141.37,8.99,1.31698],["b ¹Σ⁺",8.06133789,18877.05,1197.49,8.64,1.2998]],
  "NH": [["X ³Σ⁻",0.9416028,0,3282.27,78.35,1.03621],["a ¹Δ",0.9416028,12566,3188,68,1.0341],["b ¹Σ⁺",0.9416028,21202,3352.4,74.24,1.036],["A ³Π",0.9416028,29807.4,3231.2,98.6,1.03698]],
  "NO": [["X ²Π · 0",7.46643323,0,1904.204,14.075,1.15077],["X ²Π · 119.82",7.46643323,119.82,1904.04,14.1,1.15077],["A ²Σ⁺",7.46643323,43965.7,2374.31,16.106,1.0634],["B ²Π · 45913.6",7.46643323,45913.6,1037.2,7.7,1.4167],["B ²Π · 45942.6",7.46643323,45942.6,1039.8,8.32,1.4167]],
  "NS": [["X ²Π · 0",9.73802894,0,1218.7,7.28,1.49402],["X ²Π · 221.5",9.73802894,221.5,1218.7,7.28,1.49402],["B ²Π · 30294.9",9.73802894,30294.9,797.31,3.72,1.697],["B ²Π · 30384.1",9.73802894,30384.1,798.78,3.59,1.697]],
  "NSe": [["X ²Π₁⁄₂",11.91526639,0,956.81,5.643,1.6518],["X ²Π₃⁄₂",11.91526639,891.8,954.96,5.648,1.6518],["a ⁴Π",11.91526639,19700,710.7,10.3,1.98]],
  "OD": [["X ²Π",1.78884797,0,2720.24,44.055,0.96975],["A ²Σ⁺",1.78884797,32680.85,2316.17,50.433,1.0124]],
  "OH": [["X ²Π",0.9480871,0,3737.761,84.8813,0.96966],["A ²Σ⁺",0.9480871,32684.1,3178.86,92.917,1.0121]],
  "PbF": [["X ²Π₁⁄₂",17.4081886,0,502.73,2.28,2.0575],["X ²Π₃⁄₂",17.4081886,8263.5,528.73,1.5,2.0342],["A ²Σ⁺",17.4081886,22556.5,394.73,1.77,2.1597],["B ²Σ⁺",17.4081886,35644.4,605.75,3.42,1.9756]],
  "PbH": [["X ²Π₁⁄₂",1.002965,0,1564.1,29.75,1.8388],["A",1.002965,17590,500,10,2.36]],
  "PbO": [["X ¹Σ⁺",14.85263923,0,721,3.54,1.921813],["a 1",14.85263923,16024.9,481.5,2.45,2.12],["A 0⁺",14.85263923,19862.6,444.3,0.54,2.0946],["B 1",14.85263923,22285,2.2,0.54,2.071]],
  "PbS": [["X ¹Σ⁺",27.7119401,0,429.4,1.3,2.286863],["a 1",27.7119401,14892.9,285.9,0.88,2.562],["A 0⁺",27.7119401,18853,260.83,0.363,2.513],["B 1",27.7119401,21847.4,282.17,0.856,2.467]],
  "PD": [["X ³Σ⁻",1.89112949,0,1699.2,23,1.422],["A ³Π₂",1.89112949,29505,1357.54,50.8,1.4617],["A ³Π₀⁺",1.89112949,29505,1357.4,50.8,1.4617],["A ³Π₁",1.89112949,29505,1357.21,50.8,1.4617],["A ³Π₀⁻",1.89112949,29505,1357.14,50.8,1.4617]],
  "PF": [["X ³Σ⁻",11.7755965,0,846.75,4.489,1.5897],["a ¹Δ",11.7755965,7090.43,858.79,4.438,1.5849],["b ¹Σ⁺",11.7755965,13353.9,866.14,4.51,1.5813]],
  "PH": [["X ³Σ⁻",0.97606596,0,2365.2,44.5,1.42234],["A ³Π₂",0.97606596,29498,1834.38,98.5,1.46728],["A ³Π₀⁺",0.97606596,29498,1833.78,98.5,1.46728],["A ³Π₁",0.97606596,29498,1833.74,98.5,1.46728],["A ³Π₀⁻",0.97606596,29498,1833.39,98.5,1.46728]],
  "PN": [["X ¹Σ⁺",9.64336165,0,1337.24,6.983,1.490866],["A ¹Π",9.64336165,39805.66,1103.09,7.222,1.5467]],
  "PO": [["X ²Π",10.54793811,0,1233.34,6.56,1.4759],["B ²Σ⁺",10.54793811,30730.88,1164.51,13.46,1.4634],["B′ ²Π",10.54793811,33120.7,759.2,3.85,1.7172],["b ⁴Σ⁻",10.54793811,34837,889,6.62,1.575],["A ²Σ⁺",10.54793811,40406.89,1390.94,6.91,1.4313]],
  "PS": [["X ²Π · 0",15.7325008,0,739.1,2.96,1.9009],["X ²Π · 320.8",15.7325008,320.8,739.1,2.96,1.9009],["C ²Σ",15.7325008,34686.5,534.8,3.31,2.013]],
  "PtC": [["X ¹Σ⁺",11.30422952,0,1051.13,4.86,1.67672],["A′′ ¹Σ⁺",11.30422952,12697.19,943.4,5.28,1.71071],["A′ ¹Π",11.30422952,13262.8,906.93,5.6,1.717],["A ¹Π",11.30422952,18627.01,818.74,5.44,1.76219]],
  "PtD": [["X ²Δ₅⁄₂",1.9935081,0,1644.3,23,1.5242],["A ²Δ₅⁄₂",1.9935081,22287,1198.5,26.5,1.6974],["B ²Δ₅⁄₂",1.9935081,26497,1211.8,40.3,1.6681]],
  "PtH": [["X ²Δ₅⁄₂",1.00264229,0,2294.68,46,1.52852],["A ²Δ₅⁄₂",1.00264229,22311,1690.6,55.3,1.743],["B′ ²Φ₇⁄₂",1.00264229,24218,1428.7,74,1.7088],["B ²Δ₅⁄₂",1.00264229,26962,1548.18,80,1.6736]],
  "PtO": [["X ¹Σ",14.78218442,0,851.11,4.98,1.72726],["A ¹Σ",14.78218442,16995.12,727.07,5.42,1.79523]],
  "RbH": [["X ¹Σ⁺",0.99600357,0,936.94,14.21,2.367]],
  "RhC": [["X ²Σ⁺",10.74679641,0,1049.87,4.937,1.6133],["A ²Π · 9462.94",10.74679641,9462.94,949.41,5.357,1.6554],["A ²Π · 10242.75",10.74679641,10242.75,939.12,5.48,1.6554]],
  "SbF": [["X₁ ³Σ⁻ 0⁺",16.4184644,0,605,2.62,1.9177],["X₂ ³Σ⁻ 1",16.4184644,796.3,612.6,2.61,1.9132],["a ¹Δ",16.4184644,6816,616.3,2.7,1.9129],["b ¹Σ⁺",16.4184644,13651.1,615.5,2.8,1.9098],["A",16.4184644,21407.5,416,2.1,2.0747]],
  "ScCl": [["X ¹Σ⁺",19.669205324,0,447.4,1.8,2.229],["A ¹Σ⁺",19.669205324,12431.2,373.9,0.9,2.333],["B ¹Π",19.669205324,17613.3,374.3,2.3,2.351]],
  "ScF": [["X ¹Σ⁺",13.3546988,0,735.6,3.8,1.7877],["B ¹Π",13.3547,10735.4,586.25,2.015,1.9181]],
  "ScO": [["X ²Σ⁺",11.79747757,0,964.95,4.2,1.66826],["A ²Π",11.79747757,16547,876,5,1.68585],["B ²Σ⁺",11.79747757,20645.1,825.47,4.21,1.71986]],
  "SD": [["X ²Π",1.89474169,0,1885.5,30.9,1.3406],["A ²Σ⁺",1.89474169,31039,1417,48.85,1.4233],["B ²Σ",1.89474169,59581,1859.16,29.3,1.4011]],
  "SeO": [["X₁ ³Σ⁻ 0⁻",13.32748238,0,914.69,4.52,1.6484],["X₂ ³Σ⁻ 1",13.32748238,165.9,915.43,4.52,1.6339],["b ¹Σ⁺",13.32748238,9723.5,838.83,5.11,1.6655],["A₁ ³Π₀",13.32748238,16144,994,6.5,1.64],["A₂ ³Π₁",13.32748238,16458,996,7,1.64]],
  "SeS": [["X₁ 0⁺",22.66987689,0,555.56,1.848,2.0367],["X₂ 1",22.66987689,205,556.26,1.831,2.0257],["A 0⁺",22.66987689,27328.4,332.1,2.66,2.504],["B₁ 0⁺",22.66987689,28248.2,330.82,2.92,2.331]],
  "SH": [["X ²Π",0.97702732,0,2711.6,59.9,1.3409],["A ²Σ⁺",0.97702732,31038,1979.8,97.65,1.423],["B ²Σ",0.97702732,59641,2557.03,56.8,1.4014]],
  "SiCl": [["X ²Π · 0",15.5422824,0,535.6,2.168,2.058],["X ²Π · 206.6",15.5422824,206.6,535.6,2.16,2.058],["A ²Σ",15.5422824,23113.9,294.95,0.73,2.337],["B ²Σ⁺",15.54228,34108.6,706.6,3.9,1.971]],
  "SiD": [["X ²Π",1.87884152,0,1469.32,18.23,1.51989],["A ²Δ",1.87884152,2413.8,1328.08,48.11,1.52304]],
  "SiF": [["X ²Π",11.3148108,0,857.19,4.735,1.6011],["A ²Σ⁺",11.3148108,22858.3,718.58,10.167,1.6011],["a ⁴Σ⁻",11.3148108,29805.06,863.1,5.37,1.6046],["B ²Σ⁺",11.3148108,34561.5,1011.23,4.825,1.5414]],
  "SiH": [["X ²Π",0.97278226,0,2041.8,35.51,1.5201],["A ²Δ",0.97278226,24300.4,1858.9,99.175,1.52347]],
  "SiN": [["X ²Σ⁺",9.33213399,0,1151.36,6.47,1.5719],["A ²Π",9.33213399,8000,1044.41,6.2,1.6357],["B ²Σ⁺",9.33213399,24299.2,1031.03,16.85,1.5798]],
  "SiO": [["X ¹Σ⁺",10.17670761,0,1241.557,5.966,1.509739],["a ³Σ⁺",10.17670761,33630,790,4.1,1.7],["b ³Π₀",10.17670761,33874.8,1013.8,7.5,1.5624],["b ³Π₁",10.17670761,33947.4,1013.8,7.5,1.5624],["b ³Π₂",10.17670761,34018.5,1013.8,7.5,1.5624],["d ³Δ",10.17670761,36487,767,4.1,1.715],["e ³Σ⁻",10.17670761,38309,748,4.19,1.726],["C ¹Σ⁻",10.17670761,38624,740,4.27,1.727],["D ¹Δ",10.17670761,38823,730,3.9,1.729],["A ¹Π",10.17670761,42835.4,825.8,6.43,1.6206]],
  "SiS": [["X ¹Σ⁺",14.9206889,0,749.64,2.577,1.929321],["D ¹Π",14.9206889,35026.86,513.12,2.93,2.0591]],
  "SnCl": [["X₁ ²Π₁⁄₂",27.0731195,0,351.1,1.06,2.361],["X₂ ²Π₃⁄₂",27.0731195,2356.6,354.4,1.05,2.356],["A′ ²Σ⁺",27.0731195,19418.4,232.3,0.71,2.619],["A ²Δ · 26695",27.0731195,26695,169.1,6.8,2.619],["A ²Δ · 27063",27.0731195,27063,263.6,6.8,2.619],["B ²Σ⁺",27.0731195,33583.3,431.8,1.25,2.263]],
  "SnF": [["X ²Π₁⁄₂",16.3618865,0,577.64,2.69,1.944],["X ²Π₃⁄₂",16.3618865,2316.9,582.67,2.82,1.94],["A ²Σ⁺",16.3618865,20136.9,415.76,2.206,2.042]],
  "SO": [["X ³Σ⁻",10.66130292,0,1149.22,5.63,1.481087],["b ¹Σ⁺",10.66130292,10510,1068.6,7.25,1.5001],["A ³Π₀",10.66130292,38306,415.2,1.6,1.6144],["A ³Π₁",10.66130292,38462,413.3,1.6,1.6091],["A ³Π₂",10.66130292,38622,412.7,1.7,1.6016],["B ³Σ⁻",10.66130292,41629,630.4,4.79,1.775]],
  "SrCl": [["X ²Σ⁺",25.2402,0,302.63,0.966,2.57],["A ²Π",25.2402,14966.727,309.625,0.996,2.55]],
  "SrD": [["X ²Σ⁺",1.96898856,0,841,8.6,2.1449],["B ²Σ⁺",1.96898856,14335,857,10,2.0994]],
  "SrF": [["X ²Σ⁺",15.6221112,0,502.4,2.27,2.07537],["A ²Π₁⁄₂",15.6221112,15072.09,509.38,2.18,2.062729143],["B ²Σ⁺",15.6221112,17267.42,495.8,2.34,2.0801]],
  "SrH": [["X ²Σ⁺",0.99640162,0,1206.2,17,2.1456],["A ²Π",0.99640162,13500.571,1253.908,18.025,2.1461],["B ²Σ⁺",0.99640162,14340,1193,19,2.0885]],
  "SrO": [["X ¹Σ⁺",13.53258615,0,653.49,3.96,1.91983],["a ³Π",13.53258615,9149,463.5,1.61,2.196],["A′ ¹Π",13.53258615,9400,472.8,2.06,2.204],["A ¹Σ⁺",13.53258615,10886.59,619.58,0.89,2.0219],["B ¹Π",13.53258615,24701,519.91,3.24,2.059]],
  "SrS": [["X ¹Σ⁺",23.444937,0,388.38,1.31,2.4405],["B ¹Σ⁺",23.444937,39332.1,286.8,0.84,2.6087]],
  "TeS": [["X₁ 0⁺",25.6573697,0,471.18,1.57,2.2297],["A 0⁺",25.6573697,23549,204.23,1.018,2.594],["B 0⁺",25.6573697,24530,250.3,3.37,2.529]],
  "ThO": [["X ¹Σ⁺",14.96345018,0,895.77,2.39,1.84032],["H ¹Φ",14.96345018,5321,864,2.4,1.85776],["A ¹Σ⁺",14.96345018,10625.54,841.48,2.44,1.86746],["B ¹Π",14.96345018,11155.57,842.8,2.18,1.8638]],
  "TiH": [["X ⁴Φ",0.987,0,1548.9,20.2,1.779],["A ⁴Φ",0.987,10595,1342.6,21.3,1.867]],
  "TiO": [["X ³Δ · 0",11.99388519,0,1009.02,4.498,1.62022],["X ³Δ · 96.4",11.99388519,96.4,1009.02,4.498,1.62022],["X ³Δ · 197.5",11.99388519,197.5,1009.02,4.498,1.62022],["A ³Φ · 14089.91",11.99388519,14089.91,867.78,3.942,1.66436],["A ³Φ · 14262.8",11.99388519,14262.8,867.78,3.942,1.66436],["A ³Φ · 14431",11.99388519,14431,867.78,3.942,1.66436],["B ³Π · 16293.5",11.99388519,16293.5,875,5,1.66636],["B ³Π · 16331.3",11.99388519,16331.3,875,5,1.66636],["B ³Π · 16345.1",11.99388519,16345.1,875,5,1.66636]],
  "TiS": [["X ³Δ₁",19.1816179,0,558.37,1.95,2.0825],["X ³Δ₂",19.1816179,90,558.3,1.95,2.0825],["X ³Δ₃",19.1816179,185,558.17,1.95,2.0825]],
  "TlCl": [["X ¹Σ⁺",29.8725631,0,283.75,0.818,2.484826],["A ³Π₀⁺",29.8725631,31049.4,223.1,11.4,2.473]],
  "TlF": [["X ¹Σ⁺",17.3868727,0,477.3,2.3,2.084438],["A ³Π₀⁺",17.3868727,35186.02,436.3,7.1,2.0491],["B ³Π₁",17.38687,36863.08,366.64,10.22,2.0762]],
  "VO": [["X ⁴Σ⁻",12.17296119,0,1011.3,4.86,1.58932],["B ⁴Π",12.17296119,12760.8,910.9,5,1.625]],
  "XeCl": [["B ²Σ⁺",27.6410016,32405,195.2,0.54,2.94]],
  "YbD": [["X ²Σ⁺",1.99104715,0,886.6,10.57,2.0516],["a ⁴Σ⁺₃⁄₂",1.99104715,13008.5,1084.4,9.84,1.8975],["D ²Π₁⁄₂",1.99104715,15326.4,957.9,9.7,1.997],["D ²Π₃⁄₂",1.99104715,16778.6,945.5,15.6,2.0003]],
  "YbF": [["X ²Σ⁺",17.1275,0,506.6674,2.2451,2.0161],["A ²Π₁⁄₂",17.1275,18788.6502,531.35,2.721,1.996]],
  "YCl": [["X ¹Σ",25.0974229,0,380.7,1.3,2.406],["C ¹Σ",25.0974229,14907.6,324.5,1.14,2.484]],
  "YF": [["X ¹Σ⁺",15.6534084,0,631.29,2.5,1.9257],["B ¹Π",15.6534084,15934.2,534.67,2.35,2.008]],
  "YO": [["X ²Σ⁺",13.55606469,0,861,2.93,1.79],["A ²Πᵣ · 16315",13.55606469,16315,820.7,3.5,1.7956],["A ²Πᵣ · 16742.2",13.55606469,16742.2,822.7,3.97,1.7956],["B ²Σ⁺",13.55606469,20791,765.5,8,1.8279]],
  "ZnH": [["X ²Σ⁺",0.99218372,0,1607.6,55.14,1.5949],["A ¹Π",0.99218372,23276.9,1910.2,40.8,1.5119],["B ²Σ⁺",0.99218372,27587.7,120.7,16.5,2.273]],
  "ZrO": [["X ¹Σ⁺",13.57906789,0,969.76,4.9,1.7116],["B ¹Π",13.57906789,15443,859,3,1.7583]]
};
  const records=constants[mol];
  records.forEach(([label,mass,Te,we,wexe,re],index)=>{
    const color=index%5;
    const D=we*we/(4*wexe), a=Math.sqrt(2*mass*u*hc*wexe)/hbar*1e-10;
    const left=Math.max(0,re-Math.LN2/a),right=re+6/a;
    xmin=Math.min(xmin,left); xmax=Math.max(xmax,right);
    ymin=Math.min(ymin,Te*toEV); ymax=Math.max(ymax,(Te+D)*toEV);
    const points=Array.from({length:501},(_,i)=>{
      const r=i<100?left+i*(re-left)/100:re+(i-100)*(right-re)/400;
      return [r,(Te+D*Math.expm1(-a*(r-re))**2)*toEV];
    });
    curves.push({label,points,color,width:2.35,dash:index>=5});
    const bound=Math.max(0,Math.ceil(we/(2*wexe)-0.5));
    const count=levels==='All'?bound:Math.min(bound,Number(levels));
    for(let v=0;v<count;v++){
      const q=v+0.5,E=we*q-wexe*q*q,b=Math.sqrt(E/D),y=(Te+E)*toEV;
      const r1=Math.max(left,re-Math.log1p(b)/a),r2=Math.min(right,re-Math.log1p(-b)/a);
      bars.push({color,width:.8,opacity:.62,points:[[r1,y],[r2,y]]});
    }
  });
  const dx=(xmax-xmin)*.035,dy=(ymax-ymin)*.045;
  const repeat = records.some(([label])=>label.includes(' · '));
  const suffix = repeat?' Repeated terms give '+(['LiH','LiD'].includes(mol)?'ωₑ':'Tₑ')+' in cm⁻¹.':'';
  const note=Number(levels)===0?'The minimum of each curve lies at its electronic term energy Tₑ.':'Horizontal lines mark bound vibrational energies. Closely spaced levels merge near dissociation.';
  return [{title:mol+' · Morse potentials and vibrational levels',x:[Math.max(0,xmin-dx),xmax+dx],y:[ymin-dy,ymax+dy],
    xlabel:'Bond length (Å)',ylabel:'Energy (eV)',series:bars.concat(curves),note:note+suffix}];
}

const lessons={
"11a": {"id": "11a", "title": "Blackbody radiation", "controls": [{"key": "T", "label": "Temperature (K)", "min": 98, "max": 3000, "step": 1, "value": 298}], "draw": blackbody},
"12a": {"id": "12a", "title": "Particle in a one-dimensional box", "controls": [{"key": "n", "label": "Quantum number n", "min": 1, "max": 100, "step": 1, "value": 1}, {"key": "L", "label": "Box length L (bohr)", "min": 0.1, "max": 100, "step": 0.1, "value": 1}], "draw": box1D},
"13a": {"id": "13a", "title": "Hermite polynomials and oscillator states", "controls": [{"key": "v", "label": "Vibrational state v", "min": 0, "max": 20, "step": 1, "value": 0}, {"key": "m", "label": "Mass m (a.u.)", "min": 0.01, "max": 10, "step": 0.01, "value": 0.5}, {"key": "omega", "label": "Angular frequency ω (a.u.)", "min": 0.01, "max": 10, "step": 0.01, "value": 2}], "draw": vibSingle},
"13b": {"id": "13b", "title": "Probability densities at their energy levels", "controls": [{"key": "vmax", "label": "Highest state", "min": 0, "max": 20, "step": 1, "value": 4}, {"key": "m", "label": "Mass m (a.u.)", "min": 0.01, "max": 10, "step": 0.01, "value": 0.5}, {"key": "omega", "label": "Angular frequency ω (a.u.)", "min": 0.01, "max": 10, "step": 0.01, "value": 2}], "draw": vibLevels},
"15a": {"id": "15a", "title": "Propagation from each wall", "controls": [{"key": "npoints", "label": "Grid points", "min": 3, "max": 101, "value": 10, "step": 1}, {"key": "method", "label": "Method", "value": "Numerov", "options": ["Numerov", "Finite difference"]}], "draw": numerovA},
"15b": {"id": "15b", "title": "Integrated probability", "controls": [{"key": "npoints", "label": "Grid points", "min": 3, "max": 101, "value": 10, "step": 1}, {"key": "method", "label": "Method", "value": "Numerov", "options": ["Numerov", "Finite difference"]}], "draw": numerovB},
"15c": {"id": "15c", "title": "Normalized solutions and the exact state", "controls": [{"key": "npoints", "label": "Grid points", "min": 3, "max": 101, "value": 10, "step": 1}, {"key": "method", "label": "Method", "value": "Numerov", "options": ["Numerov", "Finite difference"]}], "draw": numerovC},
"16a": {"id": "16a", "title": "Morse potentials of diatomic molecules", "controls": [{"key": "mol", "label": "Molecule", "value": "OH", "options": ["AgAl", "AgBi", "AgBr", "AgCl", "AgD", "AgF", "AgH", "AgI", "AlBr", "AlCl", "AlD", "AlF", "AlH", "AlO", "AlS", "AsF", "AsN", "AsO", "AsP", "AuAl", "AuBe", "AuD", "AuH", "AuMg", "AuS", "BaD", "BaF", "BaH", "BaO", "BaS", "BBr", "BCl", "BD", "BeBr", "BeCl", "BeD", "BeF", "BeH", "BeI", "BeO", "BeS", "BeT", "BF", "BH", "BiBr", "BiCl", "BiD", "BiH", "BiO", "BiS", "BN", "BO", "BrCl", "BS", "CaF", "CaH", "CaO", "CaS", "CD", "CF", "CH", "ClF", "ClO", "CN", "CO", "CoD", "CP", "CrH", "CrO", "CS", "CsH", "CuBr", "CuD", "CuF", "CuH", "CuI", "CuO", "CuS", "CuSe", "CuTe", "DF", "GaCl", "GaF", "GaH", "GaO", "GeD", "GeF", "GeH", "GeO", "HF", "HfO", "HoF", "ICl", "IF", "InCl", "InF", "InH", "IO", "IrC", "KD", "KH", "LaO", "LaS", "LiD", "LiH", "LiO", "LuD", "LuF", "MgBr", "MgCl", "MgD", "MgF", "MgH", "MgO", "MgS", "MnD", "MnH", "MnO", "NBr", "NCl", "ND", "NF", "NH", "NO", "NS", "NSe", "OD", "OH", "PbF", "PbH", "PbO", "PbS", "PD", "PF", "PH", "PN", "PO", "PS", "PtC", "PtD", "PtH", "PtO", "RbH", "RhC", "SbF", "ScCl", "ScF", "ScO", "SD", "SeO", "SeS", "SH", "SiCl", "SiD", "SiF", "SiH", "SiN", "SiO", "SiS", "SnCl", "SnF", "SO", "SrCl", "SrD", "SrF", "SrH", "SrO", "SrS", "TeS", "ThO", "TiH", "TiO", "TiS", "TlCl", "TlF", "VO", "XeCl", "YbD", "YbF", "YCl", "YF", "YO", "ZnH", "ZrO"]}, {"key": "levels", "label": "Levels per state", "value": "All", "options": ["All", "0", "1", "3", "5", "10", "20", "40"]}], "draw": morse},
"17a": {"id": "17a", "title": "A three-dimensional view of the potential", "controls": [{"key": "k11", "label": "k₁₁", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k22", "label": "k₂₂", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k12", "label": "k₁₂", "min": -1, "max": 1, "step": 0.1, "value": 0}, {"key": "azimuth", "label": "View angle (°)", "min": 15, "max": 75, "step": 1, "value": 55}], "draw": vibSurface},
"17b": {"id": "17b", "title": "Constant-energy contours", "controls": [{"key": "k11", "label": "k₁₁", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k22", "label": "k₂₂", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k12", "label": "k₁₂", "min": -1, "max": 1, "step": 0.1, "value": 0}], "draw": vibMap},
"17c": {"id": "17c", "title": "A line through the origin", "controls": [{"key": "k11", "label": "k₁₁", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k22", "label": "k₂₂", "min": 0.1, "max": 2, "step": 0.1, "value": 1}, {"key": "k12", "label": "k₁₂", "min": -1, "max": 1, "step": 0.1, "value": 0}, {"key": "theta", "label": "Direction θ (°)", "min": 0, "max": 180, "step": 1, "value": 0}], "draw": vibSlice},
"19a": {"id": "19a", "title": "Harmonic oscillator on a finite grid", "controls": [{"key": "npoints", "label": "Grid points", "min": 50, "max": 501, "value": 100, "step": 1}, {"key": "v", "label": "State v", "min": 0, "max": 10, "value": 0, "step": 1}], "draw": oscillatorFD},
"20a": {"id": "20a", "title": "One spectrum, two horizontal axes", "controls": [{"key": "T_freq", "label": "Frequency plot (K)", "min": 200, "max": 8000, "step": 1, "value": 298}, {"key": "T_wave", "label": "Wavelength plot (K)", "min": 200, "max": 8000, "step": 1, "value": 5000}, {"key": "scale", "label": "Frequency scale", "options": ["Log", "Linear"], "value": "Log"}], "draw": axesDemo}
};
let worker=null, active=null;
const buttons=[];
function finish(result) {
  const runner=active;
  if(!runner)return;
  active=null;
  buttons.forEach(b=>{b.disabled=false;b.textContent='Run Python';});
  runner.done(result);
}
function stop(reason) {
  if(worker)worker.terminate();
  worker=null;
  finish({stopped:reason});
}
function run(runner,code) {
  if(active===runner)return stop('Stopped. Edit the code or run again.');
  if(active)return;
  active=runner;
  buttons.forEach(b=>{b.disabled=b!==runner.btn;});
  runner.btn.textContent='Stop';
  runner.status.textContent='Starting Python…';
  try {
    if(!worker){
      const current=worker=makeWorker();
      current.onmessage=({data})=>{
        if(worker!==current||!active)return;
        if(data.status==='done')finish(data);
        else active.status.textContent=data.status;
      };
      current.onerror=()=>{if(worker===current)stop('Python could not start. Check your network or download the script.');};
    }
    worker.postMessage({code});
  } catch(err){stop('Could not start Python. '+err.message);}
}
function mount(el,lesson) {
  const source=el.querySelector('pre').textContent.trim()+'\n';
  const {id,title,controls,draw}=lesson;
  const tag='lab-'+id;
  el.innerHTML='<div class="lab-head"><strong>'+esc(title)+'</strong><button type="button" class="lab-reset">Reset</button></div>'+
    '<div class="lab-params"></div><div class="lab-body"><div class="lab-view">'+
    '<div class="lab-tools"><button type="button" class="lab-live">Live plot</button><button type="button" class="lab-result" disabled>Python output</button></div>'+
    '<div class="lab-graph"></div><div class="lab-output" hidden></div></div>'+
    '<div class="lab-editor"><div class="lab-tools"><label for="'+tag+'">Python source</label>'+
    '<button type="button" class="lab-download" title="Download the current Python source">Save .py</button>'+
    '<button type="button" class="lab-run" title="Run this code (Shift + Enter)">Run Python</button></div>'+
    '<textarea id="'+tag+'" wrap="off" spellcheck="false" autocorrect="off" autocapitalize="off"></textarea>'+
    '<div class="lab-status" role="status"></div></div></div>';
  const get=cl=>el.querySelector('.lab-'+cl);
  const graph=get('graph'),out=get('output'),live=get('live'),result=get('result');
  const code=el.querySelector('textarea'),btn=get('run'),status=get('status');
  const help='Shift + Enter runs the code. The first run downloads Python packages.';
  const values={}, fields=[];
  buttons.push(btn);
  function view(python) {
    graph.hidden=python;
    out.hidden=!python;
    live.setAttribute('aria-pressed',!python);
    result.setAttribute('aria-pressed',python);
  }
  live.onclick=()=>view(false);
  result.onclick=()=>view(true);
  let revision=0,submitted,frame;
  function repaint(){
    const plots=draw(values);
    graph.innerHTML=plots.map((g,i)=>chart(g,tag+'-clip-'+i,plots.length)).join('');
  }
  function changed() {
    ++revision;
    if(active!==runner)status.textContent='Run Python to see your changes.';
  }
  function update(key,v){
    values[key]=v;
    const re=new RegExp('^'+key+'[ \\t]*=.*# @param.*$','m');
    const linked=re.test(code.value);
    if(linked) {
      const start=code.selectionStart,end=code.selectionEnd,y=code.scrollTop,x=code.scrollLeft;
      code.value=code.value.replace(re, key+' = '+JSON.stringify(v)+' # @param');
      code.setSelectionRange(start,end);
      code.scrollTop=y;
      code.scrollLeft=x;
    }
    changed();
    if(!linked)status.textContent='The '+key+' assignment has no # @param marker. Only the live plot changed.';
    view(false);
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(repaint);
  }
  for(const param of controls){
    const {key,label,options,min,max,step,value}=param;
    const row=document.createElement('div');
    const fid=tag+'-'+key;
    row.innerHTML='<label for="'+fid+'">'+esc(label)+'</label>';
    get('params').append(row);
    if(options) {
      const select=document.createElement('select');
      select.id=fid;
      options.forEach(o=>select.add(new Option(o,o)));
      select.onchange=()=>update(key,select.value);
      fields.push(()=>{select.value=values[key]=value;});
      row.append(select);
    } else {
      const bar=document.createElement('input'),num=document.createElement('input');
      Object.assign(bar,{type:'range',id:fid,min,max,step});
      Object.assign(num,{type:'number',min,max,step});
      num.setAttribute('aria-label',label+' value');
      bar.oninput=()=>{num.value=bar.value;update(key,+bar.value);};
      num.oninput=()=>{if(num.value!==''&&num.validity.valid){bar.value=num.value;update(key,+bar.value);}};
      num.onchange=()=>{num.value=bar.value;};
      num.onblur=()=>{num.value=bar.value;};
      fields.push(()=>{num.value=bar.value=values[key]=value;});
      row.append(bar,num);
    }
  }
  const runner={btn,status,done(data){
    if(data.stopped){status.textContent=data.stopped;return;}
    const matches=submitted===revision;
    out.replaceChildren();
    for(const b64 of data.images||[]) {
      const img=new Image();
      img.alt=title+' · Python figure';
      img.src='data:image/png;base64,'+b64;
      out.append(img);
    }
    for(const str of [data.text,data.error])if(str) {
      const pre=document.createElement('pre');
      if(str===data.error)pre.className='lab-error';
      pre.textContent=str;out.append(pre);
    }
    if(!out.childElementCount)out.textContent='Code finished without a figure or printed output.';
    result.disabled=false;
    status.textContent=!matches?'Code changed since the last run.':data.error?'See the Python error. Edit the source and run again.':'Finished. Adjust a control to return to the live plot.';
    if(matches)view(true);
  }};
  btn.onclick=()=>{submitted=revision;run(runner,code.value);};
  code.oninput=changed;
  code.onkeydown=e=>{
    if(e.key==='Enter'&&e.shiftKey){e.preventDefault();if(!active)btn.click();}
    if(e.key==='Tab'&&!e.shiftKey&&(e.ctrlKey||e.metaKey)){e.preventDefault();code.setRangeText('    ',code.selectionStart,code.selectionEnd,'end');changed();}
  };
  get('download').onclick=()=>{
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([code.value],{type:'text/plain;charset=utf-8'}));
    a.download='tutorial-'+id+'.py';a.href=url;el.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  };
  function reset(){
    if(active===runner)stop('Reset');
    code.value=source;
    code.scrollTop=code.scrollLeft=0;
    status.textContent=help;
    fields.forEach(f=>f());
    result.disabled=true;
    out.replaceChildren();
    view(false);repaint();
  }
  get('reset').onclick=reset;
  reset();
}
document.querySelectorAll('.liu-lab[data-lab]').forEach(el=>{
  const lesson=lessons[el.dataset.lab];
  if(!lesson||!el.querySelector('pre.lab-source'))return;
  const html=el.innerHTML;
  try{mount(el,lesson);}
  catch(error){el.innerHTML=html;console.error(error);}
});

})();
