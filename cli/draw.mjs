import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

// Single-use, loopback-only pad. No PDF bytes or file paths are served.
export async function draw(){
 const html=await readFile(new URL('ink.html',import.meta.url))
 return new Promise((resolve,reject)=>{
   const path='/'+crypto.randomUUID()
   let host,done=false
   const server=createServer(async(req,res)=>{
     res.setHeader('Cache-Control','no-store')
     res.setHeader('X-Frame-Options','DENY')
     res.setHeader('Referrer-Policy','no-referrer')
     if(done||req.headers.host!==host||req.url!==path)return res.writeHead(404).end()
     if(req.method==='GET')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
     if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
     try{
       const parts=[]
       let size=0
       for await(const part of req){
         if((size+=part.length)>16000000)return res.writeHead(413).end()
         parts.push(part)
       }
       const body=Buffer.concat(parts).toString('utf8')
       if(done||!JSON.parse(body).strokes?.length)return res.writeHead(400).end()
       done=true
       res.end('ok')
       clearTimeout(timer)
       server.close()
       resolve(body)
     }catch{res.writeHead(400).end()}
   })
   const timer=setTimeout(()=>{server.close();reject(Error('Ink pad expired'))},1800000)
   server.on('error',err=>{clearTimeout(timer);reject(err)})
   server.listen(0,'127.0.0.1',()=>{
     host='127.0.0.1:'+server.address().port
     console.error('Open this local writing pad within 30 minutes')
     console.error('http://'+host+path)
   })
 })
}
