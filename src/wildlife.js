// Crop edges and paw baselines in the 1254 px source. Shorter animals
// have a faster cadence and cover less ground on each stride.
const wildlifeFrames=[
  {top:76,base:275,edges:[0,326,636,953,1254],height:17,stride:22},
  {top:388,base:573,edges:[0,324,632,945,1254],height:14,stride:17},
  {top:699,base:864,edges:[0,317,631,944,1254],height:11,stride:13},
  {top:995,base:1190,edges:[0,344,645,957,1254],height:10,stride:14}
];
function wildlifeVisit(card){
  const {kind,wind}=card.model;
  if(Math.abs(wind)>=12||['blizzard','hail','lightning','lightning-rainy','pouring'].includes(kind))return null;
  if(card.isPreview){
    return card.previewAnimal==null?null:{id:card.previewAnimal,age:wrap(card.t,14)};
  }
  // Use active viewing time, so a hidden dashboard cannot skip a visit.
  const elapsed=card.t-12;
  if(elapsed<0||elapsed%97>=14)return null;
  const visit=Math.floor(elapsed/97);
  return {id:(Math.floor(card.points[0][0]*4)+visit)%4,age:elapsed%97};
}
function winterWildlife(c,card){
  const visit=wildlifeVisit(card);
  if(!visit)return;
  const atlas=loadPlate(card,'wild');
  if(!atlas.naturalWidth)return;
  const {id,age}=visit,animal=wildlifeFrames[id];
  const {top,base,edges,height,stride}=animal;
  const walk=Math.min(age,14-age,5.5);
  const distance=walk*16;
  const phase=wrap(distance/stride,1);
  const rest=walk>=5.5,returning=age>7.5;
  const hare=id===3;
  const frame=rest?(hare?2:1):Math.floor(phase*4);
  const hop=hare&&!rest?Math.max(0,Math.sin(tau*(phase+.14))):0;
  const x=61+distance,y=287+9*Math.sin(walk*.285);
  const k=atlas.naturalWidth/1254;
  const sx=edges[frame],sw=edges[frame+1]-sx;
  const h=base-top,w=sw*height/h;
  const fade=clamp(walk/1.5);
  c.save();c.translate(x,y);
  c.globalAlpha=fade;
  oval(c,0,0,w*.45,1.3,'#10233a65');
  if(returning)c.scale(-1,1);
  c.globalAlpha=fade*(.54+.46*card.light.day);
  c.shadowColor='#081222aa';c.shadowBlur=1.6;c.shadowOffsetY=.7;
  const lift=hop*3+(rest?0:.28*Math.sin(phase*2*tau));
  c.drawImage(atlas,sx*k,top*k,sw*k,h*k,-w/2,-height-lift,w,height);
  c.restore();
}
