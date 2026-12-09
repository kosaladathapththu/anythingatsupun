export type ProductId = number;
export type CategoryId = number;
export interface Product { id:ProductId; permalink?:string; currencyCode?:string; currencyMinorUnit?:number; variations?:Array<{id:number;attributes:Array<{name:string;value:string}>}>; name:string; thumbnail?:string; imageSrcSet?:string; descriptionHtml?:string; shortDescriptionHtml?:string; sku?:string; images?:string[]; categories?:Array<{id:number;name:string;slug:string}>; category:string; subcategory?:string; brand:string; price:number; originalPrice?:number; image:string; stock:boolean; rating:number; options?:boolean; description:string }
export interface Category { id:CategoryId; name:string; slug:string; parentId:CategoryId|null; image:string; productCount?:number; order:number; visible:boolean; showWhenEmpty?:boolean; description:string }
export type CategoryNode=Category&{children:CategoryNode[]};
export interface CartLine { classicCheckoutEligible?:boolean; product:Product; qty:number; key?:string; lineSubtotal?:number; lineTotal?:number }
export interface CartTotals { subtotal:number; discount:number; shipping:number|null; tax:number; fees:number; total:number; currencyCode:string; currencyMinorUnit:number }
export interface ShippingRate {packageId:number;id:string;name:string;price:number;tax:number;currencyCode:string;selected:boolean}
export interface StoreCart { needsShipping?:boolean; items:CartLine[]; itemCount:number; shippingRates?:ShippingRate[]; couponCodes?:string[]; totals:CartTotals }
export interface PersistedCartLine { productId:ProductId; quantity:number }
export interface CheckoutAddress { firstName:string; lastName:string; email:string; phone:string; address1:string; city:string; province:string; postalCode:string; country:string }
export interface CheckoutDraft { billing:CheckoutAddress; shipping?:CheckoutAddress; notes?:string; paymentMethod:string; lines:PersistedCartLine[] }
export interface ProductReview { id:number; productId:ProductId; author:string; rating:number; content:string; createdAt:string; verified?:boolean }
export type ResourceStatus='idle'|'loading'|'ready'|'empty'|'error';
export interface ResourceState<T> { status:ResourceStatus; data:T; error:string|null }
