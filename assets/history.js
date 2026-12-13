// Chat records use a separate namespace from PDFs, notes, ink and saved answers.
export function belongsTo(key,root){
 return key===root||key.startsWith(root+':')
}
export function historyKeys(storage,root){
 return Object.keys(storage).filter(key=>root?belongsTo(key,root):
   key.startsWith('chat:')||belongsTo(key,'discovery'))
}
export function removeHistory(storage,root,thread,state){
 if(!thread){
   for(const key of historyKeys(storage,root))storage.removeItem(key)
   return
 }
 if(!root||!state.keys.includes(thread)||!belongsTo(thread,root))throw Error('Unknown conversation')
 // A legacy first thread uses the root itself. Its sibling threads share that prefix.
 for(const suffix of ['',':papers',':draft'])storage.removeItem(thread+suffix)
 const keys=state.keys.filter(key=>key!==thread)
 if(!keys.length)storage.removeItem(root+':sessions')
 else storage.setItem(root+':sessions',JSON.stringify({
   keys,active:state.active===thread?keys[0]:state.active
 }))
}
