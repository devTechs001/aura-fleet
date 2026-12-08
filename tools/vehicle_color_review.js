#!/usr/bin/env node
/* Review chart for the vehicle colour pipeline: each authored sRGB paint next
 * to what the old r128 pipeline displayed (wash toward white) and what the
 * decoded pipeline displays (true colour). Pure node, no canvas — same software
 * PNG writer as render_review.js. Output: docs/review/vehicle_color_pipeline.png
 * Numbers per docs/research/vehicle_color_pipeline.md (IEC 61966-2-1). */
'use strict';
const fs=require('fs'),zlib=require('zlib'),path=require('path');

function crc32(buf){let c,t=crc32.table;if(!t){t=crc32.table=new Int32Array(256);for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c;}}let r=-1;for(let i=0;i<buf.length;i++)r=t[(r^buf[i])&0xff]^(r>>>8);return (r^-1)>>>0;}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type,'ascii'),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc]);}
function writePNG(file,w,h,px){const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;px.copy(raw,y*(w*3+1)+1,y*w*3,(y+1)*w*3);}const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;fs.writeFileSync(file,Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));}

/* sRGB <-> linear (IEC 61966-2-1), matching three's convertSRGBToLinear. */
const enc=l=>l<=0.0031308?12.92*l:1.055*Math.pow(l,1/2.4)-0.055;
const dec=s=>s<=0.04045?s/12.92:Math.pow((s+0.055)/1.055,2.4);
const wash=(r,g,b)=>[enc(r/255),enc(g/255),enc(b/255)].map(v=>Math.round(v*255)); // old pipeline: hex read as linear, re-encoded
const decode=(r,g,b)=>[dec(r/255),dec(g/255),dec(b/255)].map(v=>Math.round(enc(v)*255)); // new: round trip = identity

/* 5x7 bitmap font: 0-9 A-F X # - ( ) : . space + a few words for headers. */
const F={'0':['.###.','#...#','#..##','#.#.#','##..#','#...#','.###.'],'1':['..#..','.##..','..#..','..#..','..#..','..#..','.###.'],'2':['.###.','#...#','....#','...#.','..#..','.#...','#####'],'3':['.###.','#...#','....#','..##.','....#','#...#','.###.'],'4':['...#.','..##.','.#.#.','#..#.','#####','...#.','...#.'],'5':['#####','#....','####.','....#','....#','#...#','.###.'],'6':['.###.','#....','####.','#...#','#...#','#...#','.###.'],'7':['#####','....#','...#.','..#..','.#...','.#...','.#...'],'8':['.###.','#...#','#...#','.###.','#...#','#...#','.###.'],'9':['.###.','#...#','#...#','.####','....#','....#','.###.'],
'A':['.###.','#...#','#...#','#####','#...#','#...#','#...#'],'B':['####.','#...#','#...#','####.','#...#','#...#','####.'],'C':['.###.','#...#','#....','#....','#....','#...#','.###.'],'D':['####.','#...#','#...#','#...#','#...#','#...#','####.'],'E':['#####','#....','#....','####.','#....','#....','#####'],'F':['#####','#....','#....','####.','#....','#....','#....'],'G':['.###.','#...#','#....','#.###','#...#','#...#','.###.'],'H':['#...#','#...#','#...#','#####','#...#','#...#','#...#'],'I':['.###.','..#..','..#..','..#..','..#..','..#..','.###.'],'L':['#....','#....','#....','#....','#....','#....','#####'],'M':['#...#','##.##','#.#.#','#.#.#','#...#','#...#','#...#'],'N':['#...#','##..#','#.#.#','#..##','#...#','#...#','#...#'],'O':['.###.','#...#','#...#','#...#','#...#','#...#','.###.'],'P':['####.','#...#','#...#','####.','#....','#....','#....'],'R':['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],'S':['.####','#....','#....','.###.','....#','....#','####.'],'T':['#####','..#..','..#..','..#..','..#..','..#..','..#..'],'U':['#...#','#...#','#...#','#...#','#...#','#...#','.###.'],'V':['#...#','#...#','#...#','#...#','#...#','.#.#.','..#..'],'W':['#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#'],'X':['#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#'],'Y':['#...#','#...#','.#.#.','..#..','..#..','..#..','..#..'],
'#':['.#.#.','#####','.#.#.','#####','.#.#.','#####','.#.#.'],'x':['.....','.....','#.#.#','.#.#.','#.#.#','.....','.....'],'-':['.....','.....','.....','#####','.....','.....','.....'],',':['.....','.....','.....','.....','..#..','..#..','.#...'],'/':['....#','....#','...#.','..#..','.#...','#....','#....'],'_':['.....','.....','.....','.....','.....','.....','#####'],'(':['..#..','.#...','.#...','.#...','.#...','.#...','..#..'],')':['..#..','...#.','...#.','...#.','...#.','...#.','..#..'],':':['.....','..#..','..#..','.....','..#..','..#..','.....'],'.':['.....','.....','.....','.....','.....','..#..','..#..'],' ':['.....','.....','.....','.....','.....','.....','.....']};
function text(px,W,H,str,x,y,s,rgb){let cx=x;for(const ch of str){const g=F[ch]||F[' '];for(let r=0;r<7;r++)for(let c=0;c<5;c++)if(g[r][c]==='#')for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){const pxX=cx+c*s+dx,pxY=y+r*s+dy;if(pxX>=0&&pxX<W&&pxY>=0&&pxY<H){const i=(pxY*W+pxX)*3;px[i]=rgb[0];px[i+1]=rgb[1];px[i+2]=rgb[2];}}cx+=6*s;}}

const PAINTS=[
 ['AURA OBSIDIAN #343B43',[52,59,67]],['POLAR WHITE #EEF0F2',[238,240,242]],['SILVER ARROW #B0B5BA',[176,181,186]],
 ['BASF BLACK #111318',[17,19,24]],['BASF GRAY #6F747B',[111,116,123]],['BASF SILVER #B7BCC2',[183,188,194]],
 ['BASF BLUE #1D3F76',[29,63,118]],['BASF RED #8F1D22',[143,29,34]],['BASF GREEN #20493A',[32,73,58]],
 ['MAN COBALT #184E9E',[24,78,158]],['FLIX LIME #73D700',[115,215,0]],['BASF YELLOW #D8B428',[216,180,40]]
];
const W=1180,rowH=54,top=108,H=top+PAINTS.length*rowH+56;
const px=Buffer.alloc(W*H*3);for(let i=0;i<px.length;i+=3){px[i]=28;px[i+1]=32;px[i+2]=38;}
text(px,W,H,'VEHICLE COLOUR PIPELINE',24,18,4,[235,238,242]);
text(px,W,H,'R128 WASH (OLD) VS DECODED (NEW) - DOCS/RESEARCH/VEHICLE_COLOR_PIPELINE.MD',24,58,2,[150,168,180]);
const colX=[24,520,660,800,930];
text(px,W,H,'PAINT',colX[0],top-24,2,[190,205,215]);
text(px,W,H,'AUTHORED',colX[1],top-24,2,[190,205,215]);
text(px,W,H,'OLD (WASH)',colX[2],top-24,2,[190,205,215]);
text(px,W,H,'NEW (TRUE)',colX[3],top-24,2,[190,205,215]);
text(px,W,H,'WASH RGB',colX[4],top-24,2,[190,205,215]);
PAINTS.forEach(([name,rgb],i)=>{
 const y=top+i*rowH;
 text(px,W,H,name,24,y+16,2,[225,230,235]);
 const sw=(x,c)=>{for(let yy=y+4;yy<y+40;yy++)for(let xx=x;xx<x+110;xx++){const k=(yy*W+xx)*3;px[k]=c[0];px[k+1]=c[1];px[k+2]=c[2];}};
 sw(colX[1],rgb);sw(colX[2],wash(...rgb));sw(colX[3],decode(...rgb));
 const w=wash(...rgb);
 text(px,W,H,`(${w[0]},${w[1]},${w[2]})`,colX[4],y+16,2,[150,168,180]);
});
text(px,W,H,'OLD = SRGB HEX MISREAD AS LINEAR THEN RE-ENCODED (NEUTRAL LIGHT). NEW = CONVERTSRGBTOLINEAR AT BUILD.',24,H-32,2,[150,168,180]);
const out=path.join(__dirname,'..','docs','review','vehicle_color_pipeline.png');
writePNG(out,W,H,px);
console.log('wrote',out);
