// Compare low-resolution colour grids in memory. No server or persistent storage.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 10;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  function grid(image, aspect) {
    const w=image.naturalWidth, h=image.naturalHeight;
    const width=aspect?Math.min(w,h*aspect):w, height=aspect?Math.min(h,w/aspect):h;
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,10,10);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height,0,0,10,10);
    const rgba=ctx.getImageData(0,0,10,10).data;
    const result=[];
    for(let i=0;i<rgba.length;i+=4) result.push((rgba[i]>>5)*32+(rgba[i+1]>>5)*4+(rgba[i+2]>>6));
    return btoa(String.fromCharCode(...result));
  }
  function features(img) {
    return [...new Set([grid(img),grid(img,1),grid(img,1.57)])];
  }
  function unpack(value){
    const bytes=atob(value),vector=[];
    for(let i=0;i<bytes.length;i++){
      const c=bytes.charCodeAt(i);
      vector.push((c>>5)*32,((c>>2)&7)*32,(c&3)*64);
    }
    return vector;
  }
  function distance(a,b){
    let sum=0;
    for(let i=0;i<a.length;i++) sum+=(a[i]-b[i])**2;
    return Math.sqrt(sum/a.length);
  }
  function score(queries,targets){
    const source=targets.map(unpack);
    // Compare like crops, including a square tile against a full photograph.
    return Math.min(...queries.map((a,i)=>Math.min(...source.map((b,j)=>distance(a,b)+(i===0&&j===0?0:3)))));
  }
  window.mediaMatch={features,unpack,score};
})();
