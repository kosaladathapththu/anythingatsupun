import {wooCategorySlug} from '../config/categorySlugs';
import {fallbackCategories} from './fallback/catalog';
import type {Category,CategoryNode} from '../types/commerce';
export type {Category,CategoryNode,Product} from '../types/commerce';
export const categoryRecords=fallbackCategories;

export function buildCategoryTree(records:Category[]):CategoryNode[]{
 const visible=records.filter(item=>item.visible).sort((a,b)=>a.order-b.order);
 const nodes=new Map(visible.map(item=>[item.id,{...item,children:[]} as CategoryNode]));
 const roots:CategoryNode[]=[];
 nodes.forEach(node=>{if(node.parentId===null)roots.push(node);else nodes.get(node.parentId)?.children.push(node)});
 return roots;
}
export const categories=buildCategoryTree(categoryRecords);
export const categoryDescriptions=Object.fromEntries(categoryRecords.map(category=>[category.slug,category.description])) as Record<string,string>;
export const money=(value:number)=>`Rs. ${value.toLocaleString('en-LK',{minimumFractionDigits:2})}`;

// Preserve original navigation and artwork while staging categories are incomplete.
// Match live category metadata by slug; product data remains API-only.
export function storefrontCategories(remote:CategoryNode[]):CategoryNode[]{
 const merge=(original:CategoryNode[],live:CategoryNode[]):CategoryNode[]=>original.map(category=>{
  const match=live.find(item=>item.slug===wooCategorySlug(category.slug));
  return {...category,productCount:match?.productCount,
   children:match?match.children:category.children};
 });
 return merge(categories,remote);
}
