// Abstract maintenance accounting for a fictional, noncombat sporting league.
// Integer milli-credits avoid rounding and repeated spending.
export function initInventory(supplies=0){
 if(!Number.isSafeInteger(supplies)||supplies<0)throw Error("invalid inventory");
 return {supplies,initialSupplies:supplies,usedSupplies:0,service:0,serviceEarned:0,serviceSpent:0};
}
export function redeemMaintenance(h){
 if(h.supplies===0)return false;
 if(h.role!=="support")throw Error("not a support inventory");
 const count=k=>h.parts.filter(x=>x===k).length;
 const earned=1000+250*count("service")+100*count("cabin");
 h.supplies--;h.usedSupplies++;h.serviceEarned+=earned;h.service+=earned;
 return true;
}
export function debitMaintenance(h,requested){
 if(!Number.isSafeInteger(requested)||requested<0)throw Error("invalid debit");
 const debit=Math.min(requested,h.service);
 h.service-=debit;h.serviceSpent+=debit;
 return debit;
}
export function inventoryConserved(h){
 return [h.supplies,h.initialSupplies,h.usedSupplies,h.service,h.serviceEarned,h.serviceSpent].every(x=>Number.isSafeInteger(x)&&x>=0)
 &&h.supplies+h.usedSupplies===h.initialSupplies&&h.service+h.serviceSpent===h.serviceEarned;
}
