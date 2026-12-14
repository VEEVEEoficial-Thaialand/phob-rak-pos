
const MENU=[
["americano","Americano",40,"Coffee"],["esyen","Es-Yen",45,"Coffee"],["latte","Iced Latte",50,"Coffee"],["cappuccino","Cappuccino",55,"Coffee"],["mocha","Mocha",60,"Coffee"],["macchiato","Caramel Macchiato",55,"Coffee"],["coconutamericano","Coconut Americano",45,"Coffee"],["orangeamericano","Orange Americano",50,"Coffee"],["honeyamericano","Honey Americano",45,"Coffee"],["honeylemon","Honey Lemon co.",50,"Coffee"],["yuzuamericano","Yuzu Americano",45,"Coffee"],["clearmatcha","Clear Matcha",40,"Matcha"],["matchalatte","Matcha Latte",50,"Matcha"],["coconutmatcha","Coconut Matcha",45,"Matcha"],["orangematcha","Orange Matcha",45,"Matcha"],["yuzumatcha","Yuzu Matcha",45,"Matcha"],["strawberrymatcha","Strawberry Matcha",55,"Matcha"],["cloudmatcha","Cloud Matcha",60,"Matcha"],["thai","Cha Thai",35,"Non Coffee"],["cocoa","Iced Cocoa",40,"Non Coffee"],["caramelmilky","Caramel Milky",40,"Non Coffee"],["espressoshot","Espresso Shot",20,"Extra"],["matchextra","Matcha Extra",10,"Extra"],["americanomedium","Americano คั่วกลาง",40,"Coffee"]
].map(([id,name,price,category])=>({id,name,price,category}));
const REC={
americano:{dark:20,water:100,ice:1,pack:1},esyen:{dark:20,milk:50,cream:30,condensed:10,ice:1,pack:1},latte:{dark:20,milk:50,cream:40,condensed:10,ice:1,pack:1},cappuccino:{dark:20,milk:80,cream:30,ice:1,pack:1},mocha:{dark:20,cocoa:6,milk:50,cream:20,ice:1,pack:1},coconutamericano:{dark:20,coconut:100,ice:1,pack:1},orangeamericano:{dark:20,orange:100,ice:1,pack:1},honeyamericano:{dark:20,water:100,honey:12,ice:1,pack:1},yuzuamericano:{dark:20,water:100,yuzu:10,ice:1,pack:1},clearmatcha:{matcha:8,water:100,ice:1,pack:1},matchalatte:{matcha:8,milk:50,cream:40,condensed:10,ice:1,pack:1},coconutmatcha:{matcha:8,coconut:100,ice:1,pack:1},orangematcha:{matcha:8,orange:100,ice:1,pack:1},yuzumatcha:{matcha:8,water:100,yuzu:10,ice:1,pack:1},thai:{thai:1,ice:1,pack:1},cocoa:{cocoa:10,milk:50,cream:30,condensed:10,ice:1,pack:1},americanomedium:{medium:20,water:100,ice:1,pack:1}};
const CORS={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const reply=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:CORS});
const parse=async req=>{try{return await req.json()}catch{return null}};
const err=(message,status=400)=>reply({error:message},status);
const money=n=>Math.round((n+Number.EPSILON)*100)/100;
async function inventory(env){const r=await env.DB.prepare("SELECT code,label,price,pack_qty,unit,stock_qty,alert_qty FROM ingredients ORDER BY label").all();return r.results||[]}
async function loadState(env){
 const [ing,ord,mem]=await Promise.all([
 inventory(env),
 env.DB.prepare("SELECT id,created_at,total,cost,method,phone,item_count FROM orders ORDER BY created_at DESC LIMIT 300").all(),
 env.DB.prepare("SELECT phone,points,total_spend,visits,created_at FROM members ORDER BY total_spend DESC LIMIT 500").all()
 ]);
 return {menu:MENU,recipes:REC,ingredients:ing,orders:ord.results||[],members:mem.results||[],serverTime:new Date().toISOString()};
}
function costFor(id,stock){let recipe=REC[id];if(!recipe)return null;let total=0;for(const [code,qty] of Object.entries(recipe)){const x=stock.get(code);if(!x||!x.pack_qty)return null;total+=x.price/x.pack_qty*qty}return money(total*1.05)}
async function sale(req,env){
 const data=await parse(req);if(!data||!Array.isArray(data.items)||!data.items.length||data.items.length>50)return err("รายการไม่ถูกต้อง");
 let qtys=new Map();
 for(const item of data.items){
  const product=MENU.find(x=>x.id===item.id),qty=Number(item.qty);
  if(!product||!Number.isInteger(qty)||qty<1||qty>100)return err("สินค้า/จำนวนไม่ถูกต้อง");
  qtys.set(product.id,(qtys.get(product.id)||0)+qty);
 }
 const method=data.method;
 if(!["Cash","PromptPay"].includes(method))return err("วิธีชำระเงินไม่ถูกต้อง");
 const phone=data.phone?String(data.phone).trim():"";
 if(phone&&!/^0\d{9}$/.test(phone))return err("เบอร์สมาชิกต้องมี 10 หลัก");
 const items=MENU.filter(x=>qtys.has(x.id)).map(x=>({...x,qty:qtys.get(x.id)}));
 const ing=await inventory(env),rate=new Map(ing.map(x=>[x.code,x]));
 const total=items.reduce((s,x)=>s+x.price*x.qty,0);
 const known=items.filter(x=>costFor(x.id,rate)!==null);
 const cost=money(known.reduce((s,x)=>s+costFor(x.id,rate)*x.qty,0));
 const unknown=items.some(x=>costFor(x.id,rate)===null)?1:0;
 const id=crypto.randomUUID(),date=new Date().toISOString(),points=Math.floor(total/10);
 const stmts=[env.DB.prepare("INSERT INTO orders(id,created_at,total,cost,cost_incomplete,method,phone,item_count) VALUES(?,?,?,?,?,?,?,?)").bind(id,date,total,cost,unknown,method,phone||null,items.reduce((s,x)=>s+x.qty,0))];
 for(const item of items){
  stmts.push(env.DB.prepare("INSERT INTO order_items(order_id,sku,name,qty,unit_price,unit_cost) VALUES(?,?,?,?,?,?)").bind(id,item.id,item.name,item.qty,item.price,costFor(item.id,rate)));
  if(REC[item.id])for(const [code,q] of Object.entries(REC[item.id])){
   stmts.push(env.DB.prepare("UPDATE ingredients SET stock_qty=stock_qty-?,updated_at=? WHERE code=?").bind(q*item.qty,date,code));
  }
 }
 if(phone)stmts.push(env.DB.prepare("INSERT INTO members(phone,points,total_spend,visits,created_at) VALUES(?,?,?,?,?) ON CONFLICT(phone) DO UPDATE SET points=points+excluded.points,total_spend=total_spend+excluded.total_spend,visits=visits+1").bind(phone,points,total,1,date));
 try{await env.DB.batch(stmts);return reply({ok:true,id,total,cost,costIncomplete:!!unknown,pointsAdded:phone?points:0},201)}
 catch(ex){console.error(ex);return err("ไม่สามารถบันทึกการขายได้",500)}
}
async function updateIngredient(req,env){
 const d=await parse(req);if(!d||!/^[-a-zA-Z0-9_]{1,40}$/.test(String(d.code||"")))return err("รหัสไม่ถูกต้อง");
 const price=Number(d.price),pack=Number(d.pack_qty),alert=Number(d.alert_qty);
 if(!Number.isFinite(price)||price<0||!Number.isFinite(pack)||pack<=0||!Number.isFinite(alert)||alert<0)return err("กรุณาระบุราคา ปริมาณซื้อ และจุดแจ้งเตือนที่ถูกต้อง");
 const r=await env.DB.prepare("UPDATE ingredients SET price=?,pack_qty=?,alert_qty=?,updated_at=? WHERE code=?").bind(price,pack,alert,new Date().toISOString(),d.code).run();
 if(!r.meta.changes)return err("ไม่พบวัตถุดิบ",404);return reply({ok:true});
}
async function adjustStock(req,env){
 const d=await parse(req),qty=Number(d?.delta),code=String(d?.code||"");
 if(!/^[-a-zA-Z0-9_]{1,40}$/.test(code)||!Number.isFinite(qty)||qty===0||Math.abs(qty)>1000000)return err("จำนวนสต๊อกไม่ถูกต้อง");
 const id=crypto.randomUUID(),date=new Date().toISOString();
 const record=await env.DB.prepare("SELECT code FROM ingredients WHERE code=?").bind(code).first();
 if(!record)return err("ไม่พบวัตถุดิบ",404);
 await env.DB.batch([
 env.DB.prepare("UPDATE ingredients SET stock_qty=stock_qty+?,updated_at=? WHERE code=?").bind(qty,date,code),
 env.DB.prepare("INSERT INTO stock_movements(id,code,delta,note,created_at) VALUES(?,?,?,?,?)").bind(id,code,String(d.note||"manual").slice(0,120),date)
 ]);return reply({ok:true});
}
export default {
 async fetch(request,env){
  const u=new URL(request.url);
  if(!u.pathname.startsWith("/api/"))return env.ASSETS.fetch(request);
  if(!env.DB)return err("Database D1 ยังไม่เชื่อม กรุณาตั้งค่า DB binding",503);
  if(!env.POS_API_TOKEN)return err("ยังไม่ได้ตั้งค่า POS_API_TOKEN ปิด API เพื่อความปลอดภัย",503);
  const token=request.headers.get("Authorization")?.replace(/^Bearer\s+/,"");
  if(!token||token!==env.POS_API_TOKEN)return err("ต้องเข้าสู่ระบบ",401);
  try{
   if(request.method==="GET"&&u.pathname==="/api/state")return reply(await loadState(env));
   if(request.method==="POST"&&u.pathname==="/api/sales")return await sale(request,env);
   if(request.method==="POST"&&u.pathname==="/api/ingredients")return await updateIngredient(request,env);
   if(request.method==="POST"&&u.pathname==="/api/stock")return await adjustStock(request,env);
   return err("ไม่พบ API",404);
  }catch(e){console.error(e);return err("ฐานข้อมูลยังไม่ได้เริ่มต้นหรือเซิร์ฟเวอร์มีปัญหา",500)}
 }
};
