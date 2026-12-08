/** Store the finished vector drawing as a lossless, supersampled image.
 * This changes storage representation, never the ink renderer or source motion.
 * The same drawing remains usable even for hundreds of animation frames. */
export async function rasterizeInkSvg(svgUrl: string, width: number, height: number): Promise<string> {
  const image=await loadInkImage(svgUrl);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable for ink frame packing');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return encodeInkCanvas(canvas);
}


export function packInkFrame(svgUrl:string,width:number,height:number):Promise<string>{
  return rasterizeInkSvg(svgUrl,Math.ceil(width*2),Math.ceil(height*2));
}


export async function loadInkImage(svgUrl:string):Promise<HTMLImageElement>{
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (error) reject(error); else resolve();
    };
    const timer = setTimeout(() => { finish(new Error('Rendered ink frame timed out')); },5000);
    image.onload = () => { finish(); };
    image.onerror = () => { finish(new Error('Rendered ink frame could not be loaded')); };
    image.src = svgUrl;
  });
  return image;
}

export async function encodeInkCanvas(canvas:HTMLCanvasElement):Promise<string>{
  // Keep browser raster acceleration available; defer lossless PNG encoding
  // instead of blocking the chat thread with canvas.toDataURL().
  const blob=await new Promise<Blob>((resolve,reject)=>{
    const timer=setTimeout(()=>{reject(new Error('Ink frame encoding timed out'));},5000);
    canvas.toBlob(value=>{
      clearTimeout(timer);
      if(value===null) reject(new Error('Ink frame encoding failed'));
      else resolve(value);
    },'image/png');
  });
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>{
      if(typeof reader.result==='string')resolve(reader.result);
      else reject(new Error('Invalid encoded ink frame'));
    };
    reader.onerror=()=>{reject(reader.error??new Error('Ink frame reading failed'));};
    reader.readAsDataURL(blob);
  });
}
