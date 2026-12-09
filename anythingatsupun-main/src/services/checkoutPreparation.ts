import {wooSriLankanDistricts} from '../data/wooDistricts';
import type {GuestCartAddresses,GuestCartAddress} from './storeCartService';
import {sriLankanProvinces} from '../data/locations';
export const CHECKOUT_SUBMISSIONS_ENABLED=false;
// Staging activation is separate from checkout/order/payment restrictions.
export const SHIPPING_PREPARATION_ENABLED=import.meta.env.VITE_WOOCOMMERCE_SHIPPING_PREPARATION_ENABLED==='true';
export const STAGING_CHECKOUT_MESSAGE='Checkout is unavailable in staging. No order will be created and no payment will be requested.';
export const preparedPaymentMethods=[{id:'cod',name:'Cash on Delivery'},{id:'mpgs',name:'Card Payment (MPGS)'},{id:'koko',name:'KOKO'},{id:'payzy',name:'Payzy'}] as const;
export function validateGuestDetails(values:Record<string,string>,differentShipping=false):Record<string,string>{
 const errors:Record<string,string>={};
 const required=(name:string,label:string,max=100)=>{const value=(values[name]||'').trim();if(!value)errors[name]='Please enter '+label+'.';else if(value.length>max)errors[name]='Please use at most '+max+' characters.';return value};
 required('firstName','your first name');required('lastName','your last name');
 const email=required('email','your email address',254);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))errors.email='Please enter a valid email address.';
 const phone=(name:string)=>{const value=required(name,'a phone number',30).replace(/[()\s-]/g,'');if(value&&!/^(?:\+94|0)\d{9}$/.test(value))errors[name]='Use a Sri Lankan phone number, such as 0 followed by 9 digits or +94 followed by 9 digits.'};
 phone('phone');
 const address=(prefix:string)=>{const key=(base:string)=>prefix?prefix+base[0].toUpperCase()+base.slice(1):base;required(key('address'),'a street address',250);required(key('city'),'a city');const province=required(key('district'),'a province');if(province&&!sriLankanProvinces.some(item=>item===province))errors[key('district')]='Please select a listed province.';const state=required(key('state'),'your district');if(state&&!Object.prototype.hasOwnProperty.call(wooSriLankanDistricts,state))errors[key('state')]='Please select a listed district.';const postal=required(key('postalCode'),'a 5-digit postal code',5);if(postal&&!/^\d{5}$/.test(postal))errors[key('postalCode')]='Please enter a 5-digit postal code.'};
 address('');if(differentShipping){required('shippingFirstName','the recipient first name');required('shippingLastName','the recipient last name');phone('shippingPhone');address('shipping');}
 if((values.notes||'').length>1000)errors.notes='Please keep order notes within 1000 characters.';
 if((values.coupon||'').length>100)errors.coupon='Please keep the coupon within 100 characters.';
 return errors;
}

export function guestCartAddresses(values:Record<string,string>,differentShipping=false):GuestCartAddresses {
 if(Object.keys(validateGuestDetails(values,differentShipping)).length)throw new Error('Please correct the highlighted delivery details.');
 const address=(shipping:boolean):GuestCartAddress=>{
  const get=(key:string)=>(values[shipping?'shipping'+key[0].toUpperCase()+key.slice(1):key]||'').trim();
  const phone=get('phone').replace(/[()\s-]/g,'');
  // The custom WooCommerce LK state is a DISTRICT code, not the province label.
  return {first_name:get('firstName'),last_name:get('lastName'),company:'',address_1:get('address'),address_2:'',city:get('city'),state:get('state'),postcode:get('postalCode'),country:'LK',phone:phone.startsWith('0')?'+94'+phone.slice(1):phone};
 };
 return {billing_address:{...address(false),email:values.email.trim()},shipping_address:address(differentShipping)};
}
