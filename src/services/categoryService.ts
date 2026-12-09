import {buildCategoryTree} from '../data/catalog';
import type {Category,CategoryNode} from '../types/commerce';
import {getCategoryTerms} from './productService';
import {resolveStoreImage} from '../config/api';
export interface CategoryRepository {getPublishedCategories():Promise<CategoryNode[]>}
const categoryRepository:CategoryRepository={async getPublishedCategories(){
 const categories=await getCategoryTerms();
 return buildCategoryTree(categories.map((category,index)=>({id:category.id,name:category.name,slug:category.slug,parentId:category.parent||null,description:category.description,image:resolveStoreImage(category.image?.src),productCount:category.count,order:index,visible:true})));
}};
export const getPublishedCategories=()=>categoryRepository.getPublishedCategories();
export function flattenCategories(categories:CategoryNode[]):Category[]{return categories.flatMap(category=>[category,...flattenCategories(category.children)])}
