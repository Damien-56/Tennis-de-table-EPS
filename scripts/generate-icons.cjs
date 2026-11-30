/* Deterministic rasterization of the original TT-PWA-v02 icon. No redesign. */
const fs=require('node:fs'),path=require('node:path');
const {Resvg}=require('@resvg/resvg-js');
const root=path.resolve(__dirname,'..'),out=path.join(root,'icons');fs.mkdirSync(out,{recursive:true});
const svg=fs.readFileSync(path.join(root,'icon.svg'),'utf8');
for(const [name,size] of [['icon-192.png',192],['icon-512.png',512],['apple-touch-icon.png',180]]){
  fs.writeFileSync(path.join(out,name),new Resvg(svg,{fitTo:{mode:'width',value:size}}).render().asPng());
}
const inner=svg.replace(/<svg[^>]*>/,'').replace('</svg>','');
const maskable=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#25334d"/><g transform="translate(96,96) scale(1.666666667)">${inner}</g></svg>`;
fs.writeFileSync(path.join(out,'maskable-512.png'),new Resvg(maskable).render().asPng());
