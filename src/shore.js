// The shore and roof use the same reference frame as the landscape.
function shoreDetails(c,w,h,card){
  const {cabin,festive,season,t,light:{day}}=card;
  const camp=season==='summer'&&card.cfg.effects!==false;
  c.save();c.scale(w/620,h/365);c.lineCap='round';c.lineJoin='round';
  if(festive){
    let n=0;
    for(const [x,y,u,v,count] of [[476,257,495,241,6],[495,241,514,258,6],[514,258,559,260,11]]){
      for(let i=0;i<count;i++,n++){
        const f=i/count,a=x+(u-x)*f,b=y+(v-y)*f+1+1.6*Math.sin(f*Math.PI);
        const color=['#ffba43','#ff5353','#70eece','#fff4ba','#73bfff'][n%5];
        c.globalAlpha=.62+.26*Math.sin(t*2+n*.8)-.25*day;
        flare(c,a,b,4.6,color);c.globalAlpha=.96;
        disc(c,a,b,1.05,color);disc(c,a,b,.46,'#fffada');
      }
    }
  }
  c.globalAlpha=1;
  for(const x of [461,580]){
    const rim=day>.45?'#bbc5c8':'#768ba4';
    oval(c,x,282,4,1,'#080d1777');
    stroke(c,'#10151d',2.4,x,282,x,265);
    stroke(c,rim,.8,x-.6,280,x-.6,266);
    stroke(c,'#151921',4,x,281,x,279);
    stroke(c,'#10151d',6,x,264,x,261);
    c.fillStyle=day>.45?'#bfd1da':'#788fa9';
    c.fillRect(x-2,260,4,5);
    stroke(c,'#1c2531',.7,x,260,x,265);
    stroke(c,'#111720',2,x-3.5,259.5,x,257,x+3.5,259.5,x-3.5,259.5);
    stroke(c,rim,.8,x-3.5,259,x,256.5,x+3.5,259);
    if(cabin.outdoor){
      flare(c,x,263,18-day*10,'#ffb03bbb');
      flare(c,x,263,7,'#ffb635');
      oval(c,x,262.5,2,2.6,'#fffada');
      c.save();c.translate(x,282);c.scale(1,.32);
      flare(c,0,0,18,'#ffba526e');c.restore();
    }
  }
  if(cabin.present){
    c.save();c.translate(550,287);
    oval(c,0,0,22,2.7,'#080d17aa');
    const paint=c.createLinearGradient(0,-15,0,0);
    paint.addColorStop(0,day>.4?'#dce4ef':'#8291a3');
    paint.addColorStop(.38,'#526377');paint.addColorStop(.5,'#a1afbb');paint.addColorStop(1,'#172029');
    stroke(c,paint,5,-16,-5,-11,-6,-4,-12,10,-12,16,-7,16,-4,-16,-4);
    stroke(c,'#122339',4,-7,-8.6,-4,-10,8,-10,11,-8.6,-6,-8.6);
    stroke(c,'#8192a3',1,1,-12,1,-7);
    stroke(c,'#ffffcd',1.7,-18,-5,-15,-5.7);
    stroke(c,'#f85739',2,17,-7,17,-5);
    for(const x of [-11,11]){
      disc(c,x,-2.7,3.55,'#10151d');disc(c,x,-2.7,1.85,'#8894a3');disc(c,x,-2.7,.7,'#212935');
    }
    c.restore();
  }
  if(camp){
    // Keep the campsite centred on the bank as it recedes behind the boat.
    c.translate(145,296);c.scale(.52,.52);c.translate(-145,-296);
    summerCamp(c,card,day,t);
  }
  c.restore();
}

function summerCamp(c,card,day,t){
  const {kind,wind}=card.model;
  const fire=Math.abs(wind)<10&&['sunny','clear-night','partlycloudy','cloudy','fog','windy','windy-variant'].includes(kind);
  oval(c,130,296,36,3,'#060d18aa');
  const cloth=c.createLinearGradient(117,271,122,297);
  cloth.addColorStop(0,day>.45?'#e4ad55':'#925025');
  cloth.addColorStop(.72,day>.45?'#af541c':'#d98027');
  cloth.addColorStop(1,'#49241a');
  stroke(c,'#ebd3a18a',.6,94,296,114,276,132,274,151,296);
  c.fillStyle=cloth;c.beginPath();c.moveTo(101,295);
  c.quadraticCurveTo(108,271,117,272);c.lineTo(133,273);
  c.quadraticCurveTo(142,274,146,295);c.lineTo(125,297);c.fill();
  c.strokeStyle='#321e18';c.lineWidth=.9;c.stroke();
  c.beginPath();c.moveTo(125,297);c.quadraticCurveTo(127,254,146,295);
  c.fillStyle='#ffae48';c.fill();c.stroke();
  stroke(c,'#311e1c',3,130,294,135,280,142,294,130,294,135,286,138,293,134,293);
  flare(c,135,290,14,'#ffac4477');
  if(!fire)return;
  const pulse=.83+.11*Math.sin(13*t)+.06*Math.sin(21*t);
  c.globalAlpha=pulse*(1-.5*day);
  flare(c,174,291,31,'#ff832895');
  c.save();c.translate(174,296);c.scale(1,.22);flare(c,0,0,33,'#ff9b35ce');c.restore();
  c.globalAlpha=1;
  for(const side of [-1,1]){
    c.save();c.translate(174+side*15,296);c.scale(-side*.82,.82);
    stroke(c,'#432a20',4,-5,-2,2,-2);
    stroke(c,'#111a25',3,0,-6,6,-6,8,-1,10,-1);
    const sway=.55*Math.sin(t*1.6+side);
    stroke(c,side===1?'#335676':'#9e3820',5,0,-6,1+sway,-13);
    stroke(c,'#dc8750',1.6,2+sway,-13,4,-9,8,-8+sway);
    disc(c,2+sway,-16,2.55,'#eda366');disc(c,1+sway,-17,2.55,'#291c19');
    c.restore();
  }
  stroke(c,'#482019',2,168,296,179,294,170,294,178,297);
  for(let i=0;i<3;i++){
    const r=5-i*1.55,y=295-(13-i*3)*pulse;
    c.fillStyle=['#e95113','#ffab23','#fff4ad'][i];
    c.beginPath();c.moveTo(174-r,295);
    c.bezierCurveTo(169,292,175,290,174+Math.sin(9*t+i)*2+wind*.35,y);
    c.quadraticCurveTo(174+r*1.4,292,174+r,295);c.fill();
  }
  for(let i=0;i<7;i++){
    const f=(t*.75+i*.39)%1;
    c.globalAlpha=1-f;
    disc(c,174+Math.sin(i*12+t*4)*3+wind*f,290-16*f,.55,'#ffcd56');
    c.globalAlpha=(1-day)*.48*pulse;
    const x=174+Math.sin(i*16+t*3)*3;
    const waterY=313+i*2;
    stroke(c,'#ffab49',1.25,x-i*.55,waterY,x+2+i*.55,waterY);
  }
}
