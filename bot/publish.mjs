import {mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import {crc32,deflateRawSync} from 'node:zlib'

function dosDateTime(date){
 const year=date.getFullYear()
 return {
  time:((date.getHours()&31)<<11)|((date.getMinutes()&63)<<5)|((date.getSeconds()>>1)&31),
  date:(((year-1980)&127)<<9)|(((date.getMonth()+1)&15)<<5)|(date.getDate()&31)
 }
}

// Zeplao accepts a normal ZIP container. Building it in-process avoids a
// hidden deploy dependency on the system `zip` binary (the server only runs
// the polling bot, so it may not have that package installed).
function zip(files,root){
 const localParts=[],centralParts=[]
 let offset=0,centralSize=0
 for(const name of files){
  const data=readFileSync(root+'/'+name)
  const nameBytes=Buffer.from(name,'utf8')
  const deflated=deflateRawSync(data,{level:6})
  const method=deflated.length<data.length?8:0
  const body=method?deflated:data
  const sum=crc32(data)>>>0
  const stamp=dosDateTime(statSync(root+'/'+name).mtime)
  const local=Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50,0)
  local.writeUInt16LE(20,4)
  local.writeUInt16LE(0x0800,6) // UTF-8 file names
  local.writeUInt16LE(method,8)
  local.writeUInt16LE(stamp.time,10)
  local.writeUInt16LE(stamp.date,12)
  local.writeUInt32LE(sum,14)
  local.writeUInt32LE(body.length,18)
  local.writeUInt32LE(data.length,22)
  local.writeUInt16LE(nameBytes.length,26)
  local.writeUInt16LE(0,28)
  localParts.push(local,nameBytes,body)
  const central=Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50,0)
  central.writeUInt16LE((3<<8)|20,4)
  central.writeUInt16LE(20,6)
  central.writeUInt16LE(0x0800,8)
  central.writeUInt16LE(method,10)
  central.writeUInt16LE(stamp.time,12)
  central.writeUInt16LE(stamp.date,14)
  central.writeUInt32LE(sum,16)
  central.writeUInt32LE(body.length,20)
  central.writeUInt32LE(data.length,24)
  central.writeUInt16LE(nameBytes.length,28)
  central.writeUInt16LE(0,30)
  central.writeUInt16LE(0,32)
  central.writeUInt16LE(0,34)
  central.writeUInt16LE(0,36)
  central.writeUInt32LE(((0o100644<<16)>>>0),38)
  central.writeUInt32LE(offset,42)
  centralParts.push(central,nameBytes)
  offset+=local.length+nameBytes.length+body.length
  centralSize+=central.length+nameBytes.length
 }
 const end=Buffer.alloc(22)
 end.writeUInt32LE(0x06054b50,0)
 end.writeUInt16LE(0,4);end.writeUInt16LE(0,6)
 end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10)
 end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16)
 end.writeUInt16LE(0,20)
 return Buffer.concat([...localParts,...centralParts,end])
}

const files=readdirSync('widget',{recursive:true}).filter(f=>!f.startsWith('.')&&statSync('widget/'+f).isFile())
const sizes=files.map(f=>statSync('widget/'+f).size)
const total=sizes.reduce((a,b)=>a+b,0)
if(files.length>200||total>5242880||Math.max(...sizes)>2097152)throw Error('Widget vượt giới hạn Zeplao')
mkdirSync('data',{recursive:true})
const file='data/kfarm.zip'
writeFileSync(file,zip(files,'widget'))
console.log(file,files.length,'files',total,'bytes unpacked')
if(process.argv.includes('--upload')){
 const token=process.env.ZEPLAO_BOT_TOKEN
 if(!token)throw Error('Thiếu ZEPLAO_BOT_TOKEN')
 const headers={Authorization:'Bearer '+token}
 const api=process.env.ZEPLAO_WIDGET_API||'https://kuku.vn/api/bot'
 const me=await fetch(api+'/getMe',{headers})
 if(!me.ok||(await me.json()).username!==(process.env.KFARM_USERNAME||'kfarmbot'))throw Error('Kiểm tra tài khoản bot KFarm')
 const result=await fetch(api+'/setWidget',{method:'POST',headers:{...headers,'Content-Type':'application/zip'},body:readFileSync(file)})
 if(!result.ok)throw Error('setWidget HTTP '+result.status)
 console.log('Widget version',(await result.json()).version)
}
