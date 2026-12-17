function e(e,t,n){let r=e.getContext(`2d`);if(!r)return 0;let{width:i,height:a}=e,{lines:o,matrix:s,date:c,author:l}=n,u=t+8,d=i-8,f=d-u,p=s.length+2,m=Math.floor(Math.min(a*.67,f*.42)/p),h=m*p;if(r.fillStyle=`#fff`,r.fillRect(0,0,i,a),m<1)return 0;let g=d-h,_=Math.floor((a-h)/2),v=g+h/2,y=Math.max(0,g-u-8);r.fillStyle=`#000`,r.textBaseline=`middle`;let b=(e,t,n,i,a,o)=>{if(!e||i<=0)return;let s=Math.max(1,Math.floor(a));for(r.font=`${o} ${s}px "JetBrains Mono", monospace`;s>1&&r.measureText(e).width>i;)r.font=`${o} ${--s}px "JetBrains Mono", monospace`;r.fillText(e,t,n,i)};return r.textAlign=`left`,o.forEach((e,t)=>{let n=(t===1?.25:.22)*a;b(e,u,(t+.5)*a/3,y,n,t===0?700:400)}),s.forEach((e,t)=>e.forEach((e,n)=>{e&&r.fillRect(g+(n+1)*m,_+(t+1)*m,m,m)})),r.textAlign=`center`,b(c,v,_/2,h,Math.min(17,_-4),400),b(l,v,(_+h+a)/2,h,Math.min(17,_-4),400),(g-4)/i*100}function t(e,t){let{width:n,height:r}=e,i=e.getContext(`2d`);if(!i)return;let a=i.getImageData(0,0,n,r).data,o=Array.from({length:256},(e,t)=>t.toString(16).padStart(2,`0`)),s=Array.from({length:n*r},(e,t)=>o[a[t*4]]).join(``)+`>`,c=(t*72/25.4).toFixed(4),l=(864/25.4).toFixed(4),u=`q ${c} 0 0 ${l} 0 0 cm /Label Do Q
`,d=[`<< /Type /Catalog /Pages 2 0 R >>`,`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${c} ${l}] /Resources << /XObject << /Label 5 0 R >> >> /Contents 4 0 R >>`,`<< /Length ${u.length} >>
stream
${u}endstream`,`<< /Type /XObject /Subtype /Image /Width ${n} /Height ${r} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${s.length} >>
stream
${s}
endstream`],f=`%PDF-1.4
`,p=d.map((e,t)=>{let n=f.length;return f+=`${t+1} 0 obj
${e}
endobj
`,n}),m=f.length;f+=`xref
0 6
0000000000 65535 f \n${p.map(e=>`${String(e).padStart(10,`0`)} 00000 n \n`).join(``)}trailer
<< /Size 6 /Root 1 0 R >>
startxref
${m}
%%EOF
`;let h=URL.createObjectURL(new Blob([f],{type:`application/pdf`})),g=document.createElement(`a`);g.href=h,g.download=`mysample-test-label.pdf`,g.click(),window.setTimeout(()=>URL.revokeObjectURL(h),1e3)}export{e as n,t};