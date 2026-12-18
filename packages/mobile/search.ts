export type Snapshot={id:string,name:string,code:string,status:string,items:{sku:string,details:string,price:string,location:string}[]}
export function lookup(rows:Snapshot[],query:string){
 const parts=query.trim().toLowerCase().split(/\s+/)
 const matches=(value:string)=>parts.every(x=>value.toLowerCase().includes(x))
 return rows.map(p=>{
   const title=p.name+' '+p.code
   return {...p,items:p.items.filter(i=>matches([title,i.sku,i.details,i.location].join(' ')))}
 }).filter(p=>p.items.length||matches(p.name+' '+p.code))
}
