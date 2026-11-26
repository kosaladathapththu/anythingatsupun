import {useStore} from '../context/StoreContext';
export function CartStatus(){
 const store=useStore();
 if(!store.cartApiEnabled)return null;
 return <>{store.cartLoading&&<p role="status">Updating cart...</p>}{store.cartError&&<div role="alert"><p>{store.cartError}</p><button type="button" onClick={store.reloadCart} disabled={store.cartLoading}>Reload cart</button></div>}</>;
}
