import {QueryClient} from '@tanstack/react-query';
export const catalogQueryClient=new QueryClient({defaultOptions:{queries:{staleTime:5*60_000,gcTime:15*60_000,refetchOnWindowFocus:false,retry:(count,error)=>count<1&&!(error instanceof DOMException&&error.name==='AbortError')&&!/\(4\d\d\)/.test(error.message),retryDelay:500}}});
