import {getValidAccessToken} from './authSession';
const BASE=import.meta.env.VITE_API_URL||window.location.origin;
async function req(path,{method='GET',body}={}){
 const token=await getValidAccessToken();
 const headers=token?{Authorization:`Bearer ${token}`}:{ };
 if(body && !(body instanceof FormData)) headers['Content-Type']='application/json';
 const res=await fetch(`${BASE}/api/provider-showcase${path}`,{method,headers,body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(typeof data.detail==='string'?data.detail:'Request failed');
 return data;
}
export const showcaseApi={mine:()=>req('/mine'),create:body=>req('/items',{method:'POST',body}),update:(id,body)=>req(`/items/${id}`,{method:'PATCH',body}),remove:id=>req(`/items/${id}`,{method:'DELETE'}),images:id=>req(`/items/${id}/images`),upload:(id,file)=>{const f=new FormData();f.append('file',file);return req(`/items/${id}/images`,{method:'POST',body:f})},removeImage:id=>req(`/images/${id}`,{method:'DELETE'}),public:id=>req(`/public/${id}`)};
