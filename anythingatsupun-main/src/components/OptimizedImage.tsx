import {useState,type ImgHTMLAttributes} from 'react';
import {optimizedImages} from '../config/optimizedImages';
export const responsiveImageSource=(source:string)=>optimizedImages[source]?.srcSet||source;
// Only known artwork is substituted. Unlisted WooCommerce URLs stay live.
export function OptimizedImage({src='',sizes,width,height,onError,...props}:ImgHTMLAttributes<HTMLImageElement>){
 const [failedSource,setFailedSource]=useState<string|null>(null);
 const optimized=failedSource===src?undefined:optimizedImages[src];
 return <img {...props} src={optimized?.src||src} srcSet={optimized?.srcSet} sizes={optimized?sizes:undefined} width={width??optimized?.width} height={height??optimized?.height} onError={event=>{if(optimized){setFailedSource(src);event.currentTarget.removeAttribute('srcset');event.currentTarget.closest('picture')?.querySelectorAll('source').forEach(source=>source.removeAttribute('srcset'));event.currentTarget.src=src}else onError?.(event)}}/>;
}
