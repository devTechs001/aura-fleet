/* Engine firing Campbell map review chart.
 * Orders (exact kinematics) vs the measured bus bands from
 * docs/research/engine_firing_frequency.md. Regenerate: node tools/engine_firing_review.js
 */
'use strict';
const fs=require('fs'),path=require('path'),zlib=require('zlib');
function crc32(buf){let c,t=crc32.table;if(!t){t=crc32.table=new Int32Array(256);for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c;}let r=-1;for(let i=0;i<buf.length;i++)r=t[(r^buf[i])&0xff]^(r>>>8);return (r^-1)>>>0;}}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type,'ascii'),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc]);}
function writePNG(file,w,h,px){const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;px.copy(raw,y*(w*3+1)+1,y*w*3,(y+1)*w*3);}const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;fs.writeFileSync(file,Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));}
const F={'0':['.###.','#...#','#..##','#.#.#','##..#','#...#','.###.'],'1':['..#..','.##..','..#..','..#..','..#..','..#..','.###.'],'2':['.###.','#...#','....#','...#.','..#..','.#...','#####'],'3':['.###.','#...#','....#','..##.','....#','#...#','.###.'],'4':['...#.','..##.','.#.#.','#..#.','#####','...#.','...#.'],'5':['#####','#....','####.','....#','....#','#...#','.###.'],'6':['.###.','#....','####.','#...#','#...#','#...#','.###.'],'7':['#####','....#','...#.','..#..','.#...','.#...','.#...'],'8':['.###.','#...#','#...#','.###.','#...#','#...#','.###.'],'9':['.###.','#...#','#...#','.####','....#','....#','.###.'],
'A':['.###.','#...#','#...#','#####','#...#','#...#','#...#'],'B':['####.','#...#','#...#','####.','#...#','#...#','####.'],'C':['.###.','#...#','#....','#....','#....','#...#','.###.'],'D':['####.','#...#','#...#','#...#','#...#','#...#','####.'],'E':['#####','#....','#....','####.','#....','#....','#####'],'F':['#####','#....','#....','####.','#....','#....','#....'],'G':['.###.','#...#','#....','#.###','#...#','#...#','.###.'],'H':['#...#','#...#','#...#','#####','#...#','#...#','#...#'],'I':['.###.','..#..','..#..','..#..','..#..','..#..','.###.'],'J':['..##.','...#.','...#.','...#.','...#.','#..#.','.##..'],'K':['#...#','#..#.','#.#..','##...','#.#..','#..#.','#...#'],'L':['#....','#....','#....','#....','#....','#....','#####'],'M':['#...#','##.##','#.#.#','#.#.#','#...#','#...#','#...#'],'N':['#...#','##..#','#.#.#','#..##','#...#','#...#','#...#'],'O':['.###.','#...#','#...#','#...#','#...#','#...#','.###.'],'P':['####.','#...#','#...#','####.','#....','#....','#....'],'Q':['.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#'],'R':['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],'S':['.####','#....','#....','.###.','....#','....#','####.'],'T':['#####','..#..','..#..','..#..','..#..','..#..','..#..'],'U':['#...#','#...#','#...#','#...#','#...#','#...#','.###.'],'V':['#...#','#...#','#...#','#...#','#...#','.#.#.','..#..'],'W':['#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#'],'X':['#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#'],'Y':['#...#','#...#','.#.#.','..#..','..#..','..#..','..#..'],'Z':['#####','....#','...#.','..#..','.#...','#....','#####'],
'#':['.#.#.','#####','.#.#.','#####','.#.#.','#####','.#.#.'],'x':['.....','.....','#.#.#','.#.#.','#.#.#','.....','.....'],'-':['.....','.....','.....','#####','.....','.....','.....'],',':['.....','.....','.....','.....','..#..','..#..','.#...'],'/':['....#','....#','...#.','..#..','.#...','#....','#....'],'_':['.....','.....','.....','.....','.....','.....','#####'],'(':['..#..','.#...','.#...','.#...','.#...','.#...','..#..'],')':['..#..','...#.','...#.','...#.','...#.','...#.','..#..'],':':['.....','..#..','..#..','.....','..#..','..#..','.....'],'.':['.....','.....','.....','.....','.....','..#..','..#..'],' ':['.....','.....','.....','.....','.....','.....','.....']};
function text(px,W,H,str,x,y,s,rgb){let cx=x;for(const ch of str){const g=F[ch]||F[' '];for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(g[r][c]==='#')for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){const pxX=cx+c*s+dx,pxY=y+r*s+dy;if(pxX>=0&&pxX<W&&pxY>=0&&pxY<H){const i=(pxY*W+pxX)*3;px[i]=rgb[0];px[i+1]=rgb[1];px[i+2]=rgb[2];}}cx+=6*s;}}
function setPx(px,W,H,x,y,c){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*3;px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2];}
function line(px,W,H,x0,y0,x1,y1,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++)setPx(px,W,H,x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,c);}
function dash(px,W,H,x0,y0,x1,y1,c,dashLen=6){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++){if(Math.floor(i/dashLen)%2===0)setPx(px,W,H,x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,c);}}

// ---- layout: RPM 500..2200 (x), 0..145 Hz (y) -----------------------------
const W=1180,H=780,px=Buffer.alloc(W*H*3);
for(let i=0;i<px.length;i+=3){px[i]=24;px[i+1]=28;px[i+2]=34;}
const L=110,R=W-40,T=110,B=H-64;
const rpmX=r=>L+(r-500)/(2200-500)*(R-L);
const hzY=f=>B-f/145*(B-T);
text(px,W,H,'ENGINE FIRING CAMPBELL MAP',24,18,4,[235,238,242]);
text(px,W,H,'ORDER LINES (EXACT) VS MEASURED BUS BANDS - DOCS/RESEARCH/ENGINE_FIRING_FREQUENCY.MD',24,62,2,[150,168,180]);
// axes
line(px,W,H,L,B,R,B,[90,102,114]);line(px,W,H,L,T,L,B,[90,102,114]);
for(let r=600;r<=2200;r+=200){line(px,W,H,rpmX(r),B,rpmX(r),B+6,[90,102,114]);text(px,W,H,String(r),rpmX(r)-18,B+12,2,[140,158,172]);}
for(let f=0;f<=140;f+=20){line(px,W,H,L-6,hzY(f),L,hzY(f),[90,102,114]);text(px,W,H,String(f),L-52,hzY(f)-7,2,[140,158,172]);}
text(px,W,H,'RPM',R-46,B+32,2,[170,186,198]);text(px,W,H,'HZ',L-52,T-26,2,[170,186,198]);
// measured bus bands (user brief + corroborated)
const bands=[35,45,55,80,118,130];
for(const f of bands){dash(px,W,H,L,hzY(f),R,hzY(f),[255,190,80],10);text(px,W,H,'BAND '+f,R-132,hzY(f)-16,2,[255,190,80]);}
// order lines (6-cyl reference + 5-cyl 2.5); labels staggered along each line
const orders=[[0.5,'0.5',560],[1,'1',620],[1.5,'1.5',700],[2,'2',790],[2.5,'2.5 DC09',900],[3,'3 FIRING I6',1050],[4,'4',1250],[4.5,'4.5',1330],[6,'6 X FIRING',1380]];
for(const [o,label,anchor] of orders){
 const col=o===3?[120,230,160]:o===6?[120,200,255]:o===2.5?[230,140,255]:[110,128,142];
 const x0=rpmX(500),y0=hzY(500/60*o),x1=rpmX(2200),y1=hzY(2200/60*o);
 if(y1>=T-2)line(px,W,H,x0,y0,x1,Math.max(T-2,y1),col);
 const lx=rpmX(anchor),ly=hzY(anchor/60*o);
 text(px,W,H,label,lx+6,ly-22,2,col);
}
// idle anchors
setPx(px,W,H,rpmX(600),hzY(30),[255,255,255]);text(px,W,H,'IDLE 600 RPM = 30 HZ',rpmX(600)+10,hzY(30)+14,2,[235,238,242]);
text(px,W,H,'700 RPM = 35 HZ BAND',rpmX(700)+10,hzY(35)-24,2,[255,190,80]);
text(px,W,H,'CROSSINGS = RESONANCE PEAKS: 45 HZ AT 900 RPM, 118 HZ AT 1180 RPM (6TH)',24,H-32,2,[150,168,180]);
const out=path.join(__dirname,'..','docs','review','engine_firing_campbell.png');
writePNG(out,W,H,px);console.log('wrote',out);
