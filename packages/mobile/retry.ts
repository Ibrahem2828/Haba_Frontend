// Timeouts and throttling can mask an earlier successful commit.
// Retain the original operation and replay it before allowing a new one.
export function definitiveFailure(status:number|undefined){
 return typeof status==='number' && status>=400 && status<500 &&
   ![401,408,425,429].includes(status)
}
