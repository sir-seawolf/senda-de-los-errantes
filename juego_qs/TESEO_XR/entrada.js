// Adaptadores de exploración. El pilotaje vive en su página independiente.
function entradaUniversal(){
 const bar=$('xrbar'),ui=document.createElement('div')
 ui.id='a3bar'
 bar.before(ui)
 const style=document.createElement('style')
 style.textContent=`body>#a3bar{display:flex!important;position:fixed;top:10px;left:10px;z-index:100001;align-items:center;gap:8px;color:#b5eee9;font:12px system-ui}
 #a3bar button,#xrbar button,#xrbar select{background:#122931;color:#a6eee4;border:1px solid #477579;border-radius:4px;padding:8px;cursor:pointer}
 #a3bar button{background:#16353bee;min-height:40px}
 #xrbar{top:58px;max-height:68vh;width:min(380px,86vw);overflow:auto;border:1px solid #558487;border-left:3px solid #65ddd0;border-radius:6px;box-shadow:0 6px 26px #0008}
 #xrbar[hidden]{display:none!important} #xrbar button:focus,#xrbar select:focus{outline:2px solid #ffca91}
 #xrbar button:disabled{opacity:.55} #xrbar fieldset{margin:8px 0;border:1px solid #467079}
 #xrbar input[type=range]{width:115px;vertical-align:middle} #xrbar section{background:#173942}
 #a3bar #joy{position:fixed;bottom:24px;left:20px;touch-action:none;width:92px;height:92px;border-radius:50%;background:#10232b99;font-size:22px}
 #a3bar #joy[hidden]{display:none} #a3bar output{background:#0d2028dd;padding:5px;border-radius:4px}
 @media(max-width:600px){#a3bar output{max-width:48vw;font-size:11px}}
 `
 document.body.append(style)
 ui.innerHTML='<button id="wbtn">◈ Brazal · I</button><output id="device"></output><button hidden id="joy" aria-label="Desplazamiento">✥</button>'
 const settings=document.createElement('fieldset')
 settings.innerHTML='<legend>Exploración · mandos</legend><label>Sensibilidad <input id="sens" type="range" min=".3" max="2" step=".1" value="1"></label><br><label>Zona muerta <input id="dz" type="range" min=".05" max=".45" step=".01" value=".18"></label><br><label><input id="invX" type="checkbox">Invertir X</label> <label><input id="invY" type="checkbox">Invertir Y</label><br><button id="mapa">Mapa</button> <a href="a3/creditos.txt" target="_blank" rel="noopener">Créditos</a>'
 bar.append(settings)
 const key='teseo.entrada.1'
 const options=['sens','dz','invX','invY']
 for(const id of options){
  const el=$(id),prop=el.type==='checkbox'?'checked':'value'
  try{const val=JSON.parse(localStorage.getItem(key+'.'+id));if(val!==null)el[prop]=val}catch{}
  el.oninput=()=>{try{localStorage.setItem(key+'.'+id,JSON.stringify(el[prop]))}catch{}}
 }
 const gain=axis=>Number($('sens').value)*($('inv'+axis).checked?-1:1)
 const axis=v=>Math.sign(v)*Math.max(0,Math.abs(v)-Number($('dz').value))/(1-Number($('dz').value))
 let device='',lastButtons=[],touch=[0,0],stickId=null,armed=true,raise=0,brace,fade
 const labels={key:'WASD / flechas · I',mouse:'Arrastrar · mirar',touch:'Palanca · arrastrar',pad:'Mando · A usar · ☰ brazal',xr:'XR · gatillo y agarre'}
 function input(id){
  if(device===id)return
  device=id;$('device').textContent=labels[id]
  clearTimeout(fade);$('device').hidden=false
  fade=setTimeout(()=>$('device').hidden=true,4200)
  $('joy').hidden=id!=='touch'
 }
 input(matchMedia('(pointer:coarse)').matches?'touch':'key')
 const button=$('wbtn')
 bar.hidden=true
 function display(v){
  if(session){setMenu(v);return}
  bar.hidden=!v;button.textContent=v?'× Cerrar · I':'◈ Brazal · I'
  if(!v){mapOpen=false;wrist.visible=false;document.activeElement?.blur()}
  else bar.scrollTop=0
 }
 button.onclick=()=>display(bar.hidden)
 $('mapa').onclick=()=>{mapOpen=!mapOpen;drawMenu();wrist.visible=mapOpen}
 new MutationObserver(changes=>{if(!session&&changes.some(c=>c.target.tagName==='SECTION'&&!c.target.hidden))display(true)}).observe(bar,{subtree:true,attributes:true,attributeFilter:['hidden']})
 window.addEventListener('keydown',e=>{
  if(session||e.repeat)return
  input('key')
  if(e.code==='KeyI'||e.code==='Escape')display(e.code!=='Escape'&&bar.hidden)
  if(e.code==='KeyF'&&bar.hidden)use()
  if(e.code==='KeyI')e.preventDefault()
  if(e.code.startsWith('Arrow')&&bar.hidden)e.preventDefault()
 })
 window.addEventListener('pointerdown',e=>input(e.pointerType==='touch'?'touch':'mouse'),true)
 const joy=$('joy')
 function steer(e){
  if(stickId!==e.pointerId)return
  const b=joy.getBoundingClientRect()
  touch=[(e.clientX-b.left-46)/38,(b.top+46-e.clientY)/38]
 }
 joy.onpointerdown=e=>{stickId=e.pointerId;joy.setPointerCapture(stickId);steer(e)}
 joy.onpointermove=steer
 joy.onlostpointercapture=()=>{touch=[0,0];stickId=null}
 window.addEventListener('blur',()=>{lastButtons=[];touch=[0,0]})
 function use(){
  if(ruta.boarding.perfil==='ep7')return ruta.boarding.launch()
  ray.setFromCamera({x:0,y:0},cam)
  const item=comedorA1?.pick(ray)
  if(item)contexto?.mostrar(item.id)
  else select(hit())
 }
 function menuStep(step,confirm){
  const buttons=[...bar.querySelectorAll('button:not(:disabled),select,input,a')].filter(b=>b.getClientRects().length)
  if(!buttons.length)return
  const n=buttons.indexOf(document.activeElement)
  const el=buttons[n<0?0:(n+step+buttons.length)%buttons.length]
  el.focus()
  if(confirm){
   if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change'))}
   else el.click()
  }
 }
 function readPad(g,dt){
  if(!g||!document.hasFocus()){lastButtons=[];return [0,0]}
  const bits=g.buttons.map(b=>b.pressed),down=i=>bits[i]&&!lastButtons[i]
  const [x,z,u,v]=g.axes.slice(0,4).map(axis)
  if(bits.some(Boolean)||x||z||u||v)input('pad')
  if(down(9))display(bar.hidden)
  else if(down(1))display(false)
  else if(!bar.hidden){
   if(down(12)||down(13)||down(0))menuStep(down(12)?-1:down(13)?1:0,down(0))
   if(down(14)||down(15)){
    const el=document.activeElement
    if(el.type==='range'){down(14)?el.stepDown():el.stepUp();el.dispatchEvent(new Event('input'))}
   }
  }else{
   if(down(0))use()
   if(down(2)&&ruta.boarding.perfil!=='ep7'){
    ray.setFromCamera({x:0,y:0},cam)
    const item=comedorA1?.active||comedorA1?.pick(ray)
    if(item){comedorA1.toggle(item.id);display(false)}
   }
   if(comedorA1?.active&&device==='pad')comedorA1.follow()
   cam.rotation.y-=u*dt*2*gain('X')
   cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-v*dt*1.6*gain('Y'),-1.48,1.48)
  }
  lastButtons=bits
  return bar.hidden?[x,-z]:[0,0]
 }
 const ready=new T.GLTFLoader().loadAsync('a3/brazal.gltf').then(({scene:s})=>{
  const center=s.getObjectByName('brazal')
  const origin=center.position.clone(),q=center.quaternion.clone().invert()
  s.children.forEach(o=>{
   o.position.sub(origin).applyQuaternion(q);o.quaternion.premultiply(q)
   o.material=new T.MeshStandardMaterial(o===center?{color:0x684b39,roughness:.65}:{color:0x7affed,emissive:0x21baa8})
  })
  s.scale.setScalar(.52);s.rotation.x=Math.PI/2
  brace=new T.Group();brace.add(s);scene.add(brace);brace.visible=false
 })
 ready.catch(()=>console.warn('Brazal sin malla · se mantiene el panel'))
 function tick(dt){
  const left=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
  if(brace)brace.visible=false
  if(session){
   input('xr')
   if(left){
    const p=left.getWorldPosition(new T.Vector3()),eye=head()
    const offset=p.clone().sub(eye),front=cam.getWorldDirection(new T.Vector3())
    const raised=offset.y>-.25&&offset.y<.14&&offset.length()<.75&&offset.dot(front)>.22
    if(offset.y<-.38){armed=true;raise=0}
    raise=raised?raise+dt:0
    if(armed&&raise>.45&&!menuOpen&&!comedorA1?.active){armed=false;setMenu(true)}
    if(brace){
     brace.visible=true;brace.quaternion.copy(left.getWorldQuaternion(new T.Quaternion()))
     brace.position.copy(p).add(new T.Vector3(0,0,.135).applyQuaternion(brace.quaternion))
    }
   }
   return [0,0]
  }
  if(!bar.hidden){
   if(brace){
    brace.visible=true;brace.position.copy(cam.localToWorld(new T.Vector3(.105,-.148,-.48)))
    brace.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion())).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,1.24,.23))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2))
   }
   if(mapOpen){
    wrist.scale.setScalar(.67)
    wrist.position.copy(cam.localToWorld(new T.Vector3(.15,.024,-.7)))
    wrist.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion()))
   }
  }
  const pad=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard'&&g.axes.length>=4)
  if(!pad&&device==='pad'){input('key');if(comedorA1?.active)comedorA1.cancelCarry()}
  const [x,z]=readPad(pad,dt)
  return [x+touch[0],z+touch[1]]
 }
 r.xr.addEventListener('sessionend',()=>{display(false);input('key')})
 return {axis,gain,tick,ready,readPad,display,get device(){return device},get brace(){return brace}}
}
