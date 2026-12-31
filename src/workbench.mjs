export function ingredients(slots,cost){
 return Object.entries(cost).map(([name,need])=>{
   const have=slots.reduce((sum,item)=>item?.name===name?sum+item.count:sum,0);
   return {name,have,need,missing:Math.max(0,need-have)};
 });
}
export function transfer(from,number,revision){
 if(!Number.isInteger(from)||from<0||from>=36||!Number.isInteger(number)||number<1||number>9||from===26+number)return null;
 return {action:'swap',from,to:26+number,revision};
}
export function swing(){
 const b=document.getElementById('strike');
 b.getAnimations?.().forEach(a=>a.cancel());
 b.animate?.([{backgroundPosition:'100% 0'},{backgroundPosition:'0% 0'}],{duration:650,easing:'linear'});
}
