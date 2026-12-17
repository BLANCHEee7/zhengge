// All coordinates are relative to the image centre. Transpose for vertical lines.
function analyseDisplay({data, width:w, height:h}) {
  const grey = new Float32Array(w*h)
  for(let i=0;i<grey.length;i++) grey[i]=(data[i*4]+data[i*4+1]*2+data[i*4+2])/4
  const rad=Math.PI/180
  const sum=(a,fn)=>a.reduce((s,v)=>s+fn(v),0)
  const cap=(x,n)=>Math.max(-n,Math.min(x,n))

  function detect(transpose){
    const W=transpose?h:w, H=transpose?w:h
    const along=transpose?w:1, across=transpose?1:w
    const sets=[[],[]]
    for(let y=2;y<H-2;y++) for(let x=2;x<W-2;x++){
      const i=y*across+x*along
      const main=grey[i+across]-grey[i-across], other=grey[i+along]-grey[i-along]
      const mag=Math.abs(main)
      if(mag<18 || mag<1.75*Math.abs(other))continue
      if(mag<=Math.abs(grey[i]-grey[i-2*across]) || mag<Math.abs(grey[i+2*across]-grey[i]))continue
      sets[main>0?1:0].push({x:x-W/2,y:y-H/2,v:Math.min(1,mag/65)})
    }
    const candidates=[], offset=Math.ceil(W*.09+H/2)+3
    for(const edges of sets){
      if(edges.length<W*.1)continue
      const bins=new Float32Array(2*offset)
      for(let j=-40;j<=40;j++){
        const slope=Math.tan(j*.2*rad)
        bins.fill(0)
        for(const p of edges){
          const t=p.y-slope*p.x+offset, i=Math.floor(t)
          bins[i]+=p.v*(1-t+i)
          bins[i+1]+=p.v*(t-i)
        }
        for(let i=1;i<bins.length-1;i++){
          if(bins[i]>.055*W && bins[i]>=bins[i-1] && bins[i]>bins[i+1])
            candidates.push({a:slope,b:i-offset,edges,v:bins[i]})
        }
      }
    }
    candidates.sort((a,b)=>b.v-a.v)
    const lines=[],seen=[]
    for(const row of candidates){
      if(seen.length>=105 || lines.length>=32) break
      if(seen.some(l=>Math.abs(l.b-row.b)<2.8 && Math.abs(l.a-row.a)*W<6))continue
      seen.push(row)
      // Verify contiguous edge support and refine the angle below the voting resolution.
      const cells=new Map()
      for(const p of row.edges){
        const d=Math.abs(p.y-row.a*p.x-row.b)
        if(d>1.65)continue
        const score=p.v/(1+d*d)
        if(score>(cells.get(p.x)?.score||0))cells.set(p.x,{...p,score})
      }
      if(cells.size<W*.1)continue
      const ordered=[...cells.values()].sort((a,b)=>a.x-b.x)
      let run=[],longest=[]
      for(const p of ordered){
        if(run.length && p.x-run[run.length-1].x>W*.046)run=[]
        run.push(p)
        if(run.length>longest.length)longest=run
      }
      const left=longest[0].x, right=longest[longest.length-1].x, span=(right-left)/W
      if(span<.15 || longest.length<.48*(right-left))continue
      const weight=sum(longest,p=>p.score)
      const cx=sum(longest,p=>p.x*p.score)/weight, cy=sum(longest,p=>p.y*p.score)/weight
      const a=sum(longest,p=>(p.x-cx)*(p.y-cy)*p.score)/sum(longest,p=>(p.x-cx)**2*p.score)
      const b=cy-a*cx
      if(lines.some(l=>Math.abs(l.b-b)<Math.max(4,.022*H) && Math.abs(l.a-a)<.025 && Math.min(l.hi,right/W+.5)-Math.max(l.lo,left/W+.5)>.06))continue
      lines.push({a,b,pos:b/H+.5,lo:left/W+.5,hi:right/W+.5,span,mid:(left+right)/2/W+.5,
                  v:Math.sqrt(span*weight/W)})
    }
    return lines.sort((a,b)=>b.v-a.v)
  }

  const H=detect(false), V=detect(true)
  const wide=H.filter(l=>l.span>.49)
  const shelves=wide.filter(l=>l.pos>.1 && l.pos<.94)
  const posts=V.filter(l=>l.span>.36)
  const upper=wide.filter(l=>l.pos<.36)
  const inner=V.filter(l=>l.pos>.19 && l.pos<.81 && l.hi>.74 && l.span>.15)
  const bottom=H.filter(l=>l.pos>.69 && Math.abs(l.mid-.5)<.18)
  const stand=bottom.filter(l=>l.span<.49 && l.span>.19 && l.pos>.76)
  const separated=(lines,delta)=>lines.some(l=>lines.some(r=>Math.abs(l.pos-r.pos)>delta))
  const frame=upper.some(t=>posts.some(l=>l.span>.59 && l.pos<.26 && Math.abs(l.lo-t.pos)<.09 &&
    Math.abs(l.pos-t.lo)<.11) && posts.some(r=>r.span>.59 && r.pos>.74 &&
    Math.abs(r.lo-t.pos)<.09 && Math.abs(r.pos-t.hi)<.11))
  const podium=stand.some(l=>stand.some(r=>Math.abs(l.pos-r.pos)>.026 &&
    Math.abs(l.pos-r.pos)<.2 && Math.abs(l.mid-r.mid)<.07 && Math.abs(l.span-r.span)<.13 &&
    Math.abs(l.a-r.a)<.022))
  const legs=inner.filter(l=>l.lo>.29 && l.hi>.73 && l.hi<.94)
  const onStand=stand.some(l=>l.pos<.95 && l.span<.46 &&
    legs.filter(leg=>leg.pos>=l.lo-.03 && leg.pos<=l.hi+.03 && Math.abs(leg.hi-l.pos)<.05).length>=2)
  const rack=bottom.some(l=>l.span>.29 && l.span<.86 && l.pos>.77 &&
    separated(legs.filter(p=>p.pos>l.lo-.14 && p.pos<l.hi+.09 && Math.abs(l.pos-p.hi)<.19),.16))
  const garments=H.some(l=>l.pos>.29 && l.pos<.58 && l.span>.42)
  const pillars=posts.filter(l=>l.pos>.12 && l.pos<.88)
  const wings=H.some(l=>l.pos>.59&&l.mid<.32&&l.span>.23) &&
    H.some(l=>l.pos>.59&&l.mid>.68&&l.span>.23)
  // A clustered plinth, parallel support legs, or a pair of side bays are
  // stronger clues than the long ceiling line shared by most shops.
  function infer(){
    if(frame)return 'window'
    if(shelves.length>=3 && !posts.length && separated(shelves,.32))return 'shelf'
    if((podium||onStand) && !garments)return 'stand'
    if(rack && garments)return 'island'
    if(upper.length && separated(pillars,.16) && wings)return 'room'
    if(pillars.length>=3 && separated(pillars,.32) && upper.length && bottom.length)return 'room'
    if(upper.length && posts.length>=2 && separated(posts,.38) && wide.length>=2)return 'wall'
    if(rack)return 'island'
    if(podium)return 'stand'
    if(wide.length>=2 && separated(wide,.21) && posts.length && shelves.length>=2)return 'wall'
    if(upper.length && separated(posts,.3) && posts.length>=3)return 'room'
    return 'general'
  }
  function importance(key,l,vertical){
    const p=l.pos,center=Math.abs(l.mid-.5)
    if(key==='stand')return !vertical && p>.68 && center<.21 && l.span<.66 ? (p>.95 ? 0.55:1) : 0
    if(key==='island')return vertical?(p>.12&&p<.88&&l.hi>.7?1:0):
      p>.55&&center<.26&&l.span<.9?1:p>.32&&p<.63&&center<.24 ? 0.38:0
    if(key==='shelf')return vertical?0:p>.11?1:.25
    if(key==='window')return vertical?(Math.abs(p-.5)>.23?1:.12):(p<.33||p>.79?1:.22)
    if(key==='room')return !vertical&&p>.76 ? 0.18:1
    if(key==='wall')return vertical||p>.03&&p<.95?1:.35
    return l.span>.35?1:0
  }
  // Fit a robust family of lines. Perspective requires widely spaced support.
  function fit(key,lines,vertical){
    const L=lines.map(l=>({...l,v:l.v*importance(key,l,vertical)})).filter(l=>l.v>.085)
    const size=vertical?h:w
    let best=0,result=null
    for(const l of L)for(const r of L){
      if(l!==r && (Math.abs(r.pos-l.pos)<.26 || key==='general' || key==='stand' || key==='shelf'))continue
      const k=l===r?0:(r.a-l.a)/(r.b-l.b), b=l.a-k*l.b
      if(Math.abs(k*size)>.135 || Math.abs(b)>.075)continue
      const support=L.filter(t=>Math.abs(t.a-b-k*t.b)<.012)
      if(k && support.length<3 && !(l.span>.45 && r.span>.45))continue
      const score=sum(support,t=>t.v*(1-((t.a-b-k*t.b)/.012)**2))/(1+Math.abs(k*size)*2)
      if(score>best){
        best=score
        const reliable=separated(support,key==="stand" ? 0.05:.085) && sum(support,t=>t.v)>.49*sum(L,t=>t.v)
        result={slope:b,perspective:-k*size*50,reliable,
          single:support.some(t=>t.span>.25&&t.v>.18),spread:separated(support,.24)}
      }
    }
    return result||{slope:0,perspective:0,reliable:false}
  }
  function suggest(key){
    const x=fit(key,H,false),y=fit(key,V,true)
    if(key==='stand'){
      const ref=fit('general',H,false)
      if(ref.reliable && Math.abs(ref.slope-x.slope)<.012) x.slope=(ref.slope*2+x.slope)/3
    }
    const both=x.reliable&&y.reliable
    const loose=key==='general'
    const singleAllowed=!loose && ['stand','shelf','island'].includes(key) && x.single && Math.abs(x.slope)<.022
    if((!x.reliable&&!y.reliable&&!singleAllowed) ||
       (both&&Math.abs(x.slope+y.slope)>(loose ? 0.016:.067)))return [0,0,0,0]
    const tilt=x.reliable||singleAllowed?x.slope:-y.slope
    const maxRoll={wall:1.8,window:1.4,island:1.2,room:1.4,shelf:1.5,stand:.85,general:.65}
    const change=[cap(-Math.atan(tilt)/rad,maxRoll[key]),0,0,0]
    if(both&&!loose&&key!=='island'&&x.spread&&y.spread){
      if(key==='wall'||key==='window')change[1]=cap(x.perspective,2)
      change[2]=cap(y.perspective,{island:.8,room:1.4,window:2,wall:2.5}[key]||0)
      change[3]=cap(-Math.atan(y.slope+x.slope)/rad,key==='wall'?1.25:.6)
    }
    return change.map((v,i)=>Math.abs(v)<[.065,.4,.4,.19][i]?0:v)
  }
  return {choice:infer(),suggest}
}
