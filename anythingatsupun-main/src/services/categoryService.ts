import {buildCategoryTree} from '../data/catalog';
import type {Category,CategoryNode} from '../types/commerce';
import {storeCollection} from './productService';
import {resolveStoreImage} from '../config/api';
export interface CategoryRepository {getPublishedCategories():Promise<CategoryNode[]>}
interface WooCategory {id:number;name:string;slug:string;parent:number;description:string;count:number;image:{src:string}|null}
const categoryRepository:CategoryRepository={async getPublishedCategories(){
 const categories=await storeCollection<WooCategory>('products/categories');
 return buildCategoryTree(categories.map((category,index)=>({id:category.id,name:category.name,slug:category.slug,parentId:category.parent||null,description:category.description,image:resolveStoreImage(category.image?.src),productCount:category.count,order:index,visible:true})));
}};
export const getPublishedCategories=()=>categoryRepository.getPublishedCategories();
export function flattenCategories(categories:CategoryNode[]):Category[]{return categories.flatMap(category=>[category,...flattenCategories(category.children)])}
