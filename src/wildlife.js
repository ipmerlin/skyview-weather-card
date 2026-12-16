// Crop edges and paw baselines in the 1254 px source. Shorter animals
// have a faster cadence and cover less ground on each stride.
const wildlifeFrames=[
  {top:76,base:275,edges:[0,326,636,953,1254],height:14,stride:20},
  {top:388,base:573,edges:[0,324,632,945,1254],height:10,stride:15},
  {top:699,base:864,edges:[0,317,631,944,1254],height:7,stride:11},
  {top:995,base:1190,edges:[0,344,645,957,1254],height:5.5,stride:12}
];
function wildlifeVisit(card){
  const {kind,wind}=card.model;
  if(Math.abs(wind)>=12||['blizzard','hail','lightning','lightning-rainy','pouring'].includes(kind))return null;
  if(card.isPreview){
    return card.previewAnimal==null?null:{id:card.previewAnimal,age:wrap(card.t,14)};
  }
  // Use active viewing time, so a hidden dashboard cannot skip a visit.
  const interval=card.cfg?eventInterval(card,'wildlife'):97;
  const elapsed=card.t-12;
  if(elapsed<0||elapsed%interval>=24)return null;
  const visit=Math.floor(elapsed/interval);
  return {id:(Math.floor(card.points[0][0]*4)+visit)%4,age:elapsed%interval};
}
// Cross at a vertex of the water mask. Leave room for the leading paws.
function wildlifePose({id,age},ice,preview){
  const start=61, crossing=ice>=1, v=6/36;
  const margin=wildlifeFrames[id].height*.91+1;
  const stop=ice<.25?141-margin:channelEdge(v,ice,-1)-margin;
  const f=age/(preview?14:24);
  const returning=!crossing&&f>.5;
  const progress=crossing?f:Math.min(1,Math.min(f,1-f)/.44);
  // After the crossing follow the right bank toward the viewer. Accelerate
  // in screen space as the animal gets closer, keeping the stride in scale.
  const near=clamp((f-.62)/.38);
  const x=crossing?start+548*f+63*near*near:start+(stop-start)*progress;
  const approach=clamp((x-start)/80),bank=clamp((x-372)/74);
  const y=287+(298+68*v-287)*Math.sin(approach*Math.PI/2)
    -10*bank*bank*(3-2*bank)+66*Math.pow(near,4.6);
  const size=.82+.18*clamp((y-287)/22)+1.55*near*near;
  return {x,y,size,returning,rest:!crossing&&progress===1,
    fade:clamp((crossing?f:Math.min(f,1-f))*12),
    distance:crossing?548*f-37*near*near:x-start};
}
function winterWildlife(c,card,visit){
  const atlas=loadPlate(card,'wild');
  if(!atlas.naturalWidth)return;
  const {id}=visit,animal=wildlifeFrames[id];
  const {top,base,edges,height,stride}=animal;
  const {x,y,fade,size,distance,rest,returning}=wildlifePose(visit,card.surface.ice,card.isPreview);
  const phase=wrap((returning?-distance:distance)/stride,1);
  const hare=id===3;
  const frame=rest?(hare?2:1):Math.floor(phase*4);
  const hop=hare&&!rest?Math.max(0,Math.sin(tau*(phase+.14))):0;
  const k=atlas.naturalWidth/1254;
  const sx=edges[frame],sw=edges[frame+1]-sx;
  const h=base-top,w=sw*height/h;
  c.save();c.translate(x,y);c.scale(size,size);
  c.globalAlpha=fade;
  oval(c,0,0,w*.45,1.3,'#10233a65');
  if(returning)c.scale(-1,1);
  c.globalAlpha=fade*(.54+.46*card.light.day);
  c.shadowColor='#081222aa';c.shadowBlur=1.6;c.shadowOffsetY=.7;
  const lift=hop*1.6+(rest?0:.28*Math.sin(phase*2*tau));
  c.drawImage(atlas,sx*k,top*k,sw*k,h*k,-w/2,-height-lift,w,height);
  c.restore();
}
