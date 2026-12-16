function glassRain(c,w,h,card,heavy){
  const t=card.t,dt=Math.min(.12,Math.max(0,t-(card.lastRain??t)));
  card.lastRain=t;
  const count=heavy?68:36;
  if(!card.drops||card.drops.length!==count){
    card.drops=card.points.slice(0,count).map(([x,y,z])=>({x:x*620,y:y*365,r:.75+z*2.7,age:0}));
  }
  c.save();c.scale(w/620,h/365);
  for(const [i,d] of card.drops.entries()){
    d.age+=dt;
    d.r+=dt*(heavy?.52:.29);
    const fall=Math.min(118,Math.max(0,d.r-2.8)**2*13);
    d.y+=dt*fall;d.x+=dt*fall*.045*Math.sin(i+d.y*.12);
    if(d.y>375||d.r>8){
      d.x=Math.random()*620;d.y=Math.random()*100;d.r=.55;d.age=0;
    }
    for(let j=0;j<i;j++){
      const other=card.drops[j];
      if(Math.hypot(d.x-other.x,d.y-other.y)<d.r+other.r){
        d.r=Math.hypot(d.r,other.r);other.y=-12;other.x=Math.random()*620;other.r=.65;
      }
    }
    const {x,y,r}=d;
    if(fall>2)stroke(c,'#d7efff38',r*.68,x,y-r,x-1,y-r-Math.min(38,fall*.26));
    const g=c.createLinearGradient(x,y-r,x,y+r);
    g.addColorStop(0,'#061b35a6');g.addColorStop(.48,'#40638219');g.addColorStop(1,'#e1f6ffa6');
    oval(c,x,y,r,r*(1+fall*.003),g);
    disc(c,x-r*.28,y-r*.46,r*.23,'#ffffffca');
  }
  c.restore();
}
function lightning(c,w,h,card){
  const t=card.t,age=t%11-6;
  if(age<0||age>.62||card.motion.matches||card.cfg.animate===false)return 0;
  const seed=Math.floor(t/11)%200;
  const x=w*(.42+.38*card.points[seed][0]),y=h*.07;
  const energy=Math.min(1,age*18)*Math.exp(-age*5);
  c.save();c.globalAlpha=energy;
  flare(c,x,y,w*.55,'#c7cfff');
  c.shadowBlur=10;c.shadowColor='#b3cbff';
  let px=x,py=y;
  for(let i=1;i<=27;i++){
    const [a,b,z]=card.points[seed+i];
    const nx=px+(a-.56)*w*.049,ny=py+h*(.013+.011*b);
    stroke(c,'#f8faff',1.8-i*.035,px,py,nx,ny);
    if(i%4===0){
      let bx=px,by=py;
      for(let j=0;j<7;j++){
        const ex=bx+(z>.5?1:-1)*card.points[seed+i+j][0]*w*.027;
        const ey=by+card.points[seed+i+j][1]*h*.04;
        stroke(c,'#dce8ffbf',.85-j*.09,bx,by,ex,ey);bx=ex;by=ey;
      }
    }
    px=nx;py=ny;
  }
  c.restore();return energy;
}
// Flexible foreground stems and evergreen boughs, rooted at the shoreline.
function vegetation(c,w,h,card){
  const {wind}=card.model,t=card.t;
  const bend=clamp(Math.abs(wind)/14)*Math.sign(wind);
  const day=card.light.day,snow=card.surface.snow;
  const tint={summer:[52,81,48],autumn:[177,81,21],spring:[99,142,58],winter:[44,69,67]}[card.season];
  c.save();c.scale(w/620,h/365);c.lineCap='round';
  for(const [base,ground,length,side] of [[-5,177,49,1],[-5,208,83,1],[-5,226,60,1],[624,215,42,-1],[624,245,65,-1],[624,260,47,-1]]){
    const gust=bend*(.72+.35*Math.sin(2*t+ground)+.19*Math.sin(t*4.2));
    const flex=side*gust*length*.18;
    const dark=rgb(mix([6,20,37],tint,day*.5));
    const y=u=>ground+length*u*(.47-.28*u)+flex*u*u;
    c.beginPath();c.moveTo(base,ground);c.quadraticCurveTo(base+side*length*.5,ground+length*.235,base+side*length,y(1));
    c.lineWidth=1.6;c.strokeStyle=dark;c.stroke();
    for(let i=0;i<25;i++){
      const [u,v,z]=card.points[i+ground],x=base+side*u*length;
      const len=(.09+.21*v)*length*(1.15-.7*u);
      const dx=side*len*(.5+z*.5),dy=len*(v-.28)+flex*.24*u;
      const leaf=rgb(mix([9,23,39],tint,day*(.56+.42*z)));
      stroke(c,dark,1.3,x,y(u),x+dx,y(u)+dy);
      for(let j=1;j<=6;j++){
        const f=j/7,xx=x+dx*f,yy=y(u)+dy*f;
        const needle=card.points[i*6+j][0]*5;
        stroke(c,leaf,1.3,xx,yy,xx+side*(2+needle),yy+needle*1.6);
        if(snow>.05){
          c.globalAlpha=snow*.78;
          oval(c,xx,yy-1,2+needle*.5,1+needle*.25,rgb(mix([39,56,85],[222,234,244],day)));
          c.globalAlpha=1;
        }
      }
    }
  }
  for(let i=0;i<38;i++){
    const [u,v,z]=card.points[i],x=u*127,y=329+u*30+v*7;
    const length=6+z*18,b=length*bend*(.65+.32*Math.sin(3*t+u*5));
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y-length*.6,x+b+v*9-4,y-length);
    c.lineWidth=1;c.strokeStyle=rgb(mix([10,24,39],mix(tint,[198,214,228],snow),day));c.stroke();
  }
  c.restore();
}

function isHoliday(date,timeZone){
  const parts=new Intl.DateTimeFormat('en',{timeZone,month:'numeric',day:'numeric'}).formatToParts(date);
  const number=type=>Number(parts.find(p=>p.type===type).value);
  return (number('month')===12&&number('day')>=15)||(number('month')===1&&number('day')<=14);
}
function holidayTree(c,w,h,card){
  const {day}=card.light;
  const t=card.cfg.effects===false?0:card.t;
  c.save();
  c.scale(w/620,h/365);
  c.translate(432,207);
  const bulbs=['#ff5051','#ffd269','#5edfff','#fff2ab','#78ffb4'];
  for(let row=0;row<5;row++){
    const half=5+row*3.3,y=10+row*11.5,n=3+row*2;
    const curve=u=>y+3.4*(1-u*u)+u*(row%2?2:-2);
    c.beginPath();
    for(let i=0;i<=16;i++){
      const u=i/8-1;c.lineTo(half*u,curve(u));
    }
    c.lineWidth=.72;c.strokeStyle='#523614af';c.stroke();
    for(let j=0;j<n;j++){
      const u=2*j/(n-1)-1,x=half*u,v=curve(u);
      const color=bulbs[(row*2+j)%bulbs.length];
      const pulse=.72+.28*Math.sin(t*2.7+j*1.6+row*2);
      c.globalAlpha=pulse*(1-day*.67);flare(c,x,v,5.6,color);
      c.globalAlpha=.95;disc(c,x,v,1.3,color);
      c.globalAlpha=pulse;disc(c,x,v,.74,'#fff7dd');
      c.globalAlpha=1;
    }
    for(const side of [-1,1]){
      const x=half*side*.66,yBall=curve(.66*side)+3.6;
      disc(c,x,yBall,1.88,(side===1)===(row%2===0)?'#d92530':'#f6b337');
      disc(c,x-.55,yBall-.63,.61,'#fff3c9');
    }
  }
  c.globalAlpha=.86-day*.42;
  flare(c,0,-1,15,'#ffb937');
  c.globalAlpha=1;
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=tau*i/10-Math.PI/2,r=i%2?2.45:6.4;
    c.lineTo(r*Math.cos(a),r*Math.sin(a)-1);
  }
  c.closePath();c.fillStyle='#ffdf69';c.fill();
  c.lineWidth=.7;c.strokeStyle='#ffad25';c.stroke();
  disc(c,0,-1,1.55,'#fffbe6');
  c.restore();
}
