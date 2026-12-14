// Chat records use a separate namespace from PDFs, notes, ink and saved answers.
export function belongsTo(key,root){
 return key===root||key.startsWith(root+':')
}
function requireScope(root){
 if(root!=='discovery'&&!/^chat:pdfn-[a-f0-9-]{36}$/.test(root)&&!/^chat:(?:[a-zA-Z.-]+\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?$/.test(root)){
   throw Error('A paper or main-page history is required')
 }
}
export function historyKeys(storage,root){
 requireScope(root)
 return Object.keys(storage).filter(key=>belongsTo(key,root))
}
export function removeHistory(storage,root,thread,state){
 requireScope(root)
 if(thread===null){
   for(const key of historyKeys(storage,root))storage.removeItem(key)
   return
 }
 if(!thread||!state.keys.includes(thread)||!belongsTo(thread,root))throw Error('Unknown conversation')
 // A legacy first thread uses the root itself. Its sibling threads share that prefix.
 for(const suffix of ['',':papers',':draft'])storage.removeItem(thread+suffix)
 const keys=state.keys.filter(key=>key!==thread)
 if(!keys.length)storage.removeItem(root+':sessions')
 else storage.setItem(root+':sessions',JSON.stringify({
   keys,active:state.active===thread?keys[0]:state.active
 }))
}
