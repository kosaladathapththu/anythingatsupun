import {useMemo} from 'react';
import DOMPurify from 'dompurify';
// Backend HTML is content, never an application template or executable markup.
export function sanitizeProductHtml(html:string){
 const safe=DOMPurify.sanitize(html,{USE_PROFILES:{html:true},FORBID_TAGS:['style','link','meta','template','form','input','button','iframe','video','audio','img'],FORBID_ATTR:['id','class','srcset','src','background']});
 const template=document.createElement('template');template.innerHTML=safe;
 template.content.querySelectorAll<HTMLElement>('[style]').forEach(element=>{
  const size=element.style.fontSize;const weight=element.style.fontWeight;const align=element.style.textAlign;
  element.removeAttribute('style');
  if(/^(?:1[0-9]|[2-6][0-9]|7[0-2])px$|^(?:0\.[89]|1(?:\.\d+)?|2)rem$|^(?:0\.[89]|1(?:\.\d+)?|2)em$/.test(size))element.style.fontSize=size;
  if(/^(bold|[1-9]00)$/.test(weight))element.style.fontWeight=weight;
  if(/^(left|right|center|justify)$/.test(align))element.style.textAlign=align;
 });
 template.content.querySelectorAll('a').forEach(link=>{link.removeAttribute('target');link.setAttribute('rel','noopener noreferrer')});
 return DOMPurify.sanitize(template.innerHTML,{USE_PROFILES:{html:true}});
}
export function ProductRichText({html}:{html:string}){const clean=useMemo(()=>sanitizeProductHtml(html),[html]);return <div className="product-rich-text" dangerouslySetInnerHTML={{__html:clean}}/>}
