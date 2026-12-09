import {useState} from 'react';
import type {Product} from '../types/commerce';
import {productImagePlaceholder} from '../config/api';
export function ProductImage({product,priority=false}:{product:Product;priority?:boolean}){
 const [failure,setFailure]=useState(0);
 return <img src={failure===0?(product.thumbnail||product.image):failure===1?product.image:productImagePlaceholder} srcSet={failure===0?product.imageSrcSet:undefined} sizes="(max-width: 600px) 45vw, (max-width: 1000px) 30vw, 320px" alt={product.name} width="320" height="320" loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'} decoding="async" onError={()=>setFailure(current=>Math.min(2,current+1))}/>;
}
