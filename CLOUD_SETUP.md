# PHOB RAK POS — Cloud Edition (development branch)

พัฒนาเพื่อตอบปัญหาของ Local Edition: ไม่มีฐานข้อมูลร่วม ไม่ซิงก์ข้าม iPad ไม่มีการบันทึกสต๊อกและ dashboard ที่ใช้ข้อมูลจริง

## สถานะ

**โค้ดอยู่บน feature branch — ยังไม่ใช่ระบบพร้อมใช้จริง** และยังไม่เปลี่ยนการ Deploy ที่ production. ต้องทำขั้นตอนการติดตั้งฐานข้อมูล Cloudflare D1 ก่อน

### มีอะไรแล้ว

- หน้าใหม่สำหรับจอสัมผัส iPad: แยกตะกร้า เมนูตามหมวด ค้นหา และเลือกจำนวน
- Cloudflare Worker API สำหรับยอดขายจริงที่บันทึกใน D1, สมาชิก, กำไรขั้นต้น, วัตถุดิบ/สต๊อก
- บันทึกเป็นธุรกรรม (D1 batch) พร้อม snapshot ต้นทุน/ราคา ณ วันที่ขาย
- เมื่อขาย หักวัตถุดิบจากสูตรที่ทราบ และเพิ่มคะแนนสมาชิก
- Poll ข้อมูลออเดอร์/สมาชิก/ภาพรวมทุก 5 วินาที (near real-time, ไม่ใช่ WebSocket)
- ปฏิเสธ API หากยังไม่มี DB binding หรือไม่มี POS_API_TOKEN เพื่อไม่ให้ระบบเปิดข้อมูลโดยไม่ตั้งค่า
- สูตรต้นทุนยังไม่ครบสำหรับ Caramel Macchiato, Strawberry Matcha, Cloud Matcha, Caramel Milky, Honey Lemon, Extras

### ตั้งค่า Cloudflare (ทำบนบัญชีเจ้าของร้าน)

1. ใน Cloudflare **Storage & databases → D1 SQL database → Create** ตั้งชื่อ `phob-rak-pos-db` แล้วจด **Database ID**.
2. ที่เครื่องหรือ Cloudflare CLI ที่ล็อกอินบัญชีนี้: นำ `wrangler.example.jsonc` คัดลอกเป็น `wrangler.jsonc` และแทน `REPLACE_WITH_YOUR_CLOUDFLARE_D1_DATABASE_ID` ด้วย ID จริง (Database ID ไม่ใช่ความลับ).
3. เริ่มสร้างตารางหนึ่งครั้ง: `npx wrangler d1 execute phob-rak-pos-db --remote --file=migrations/0001_init.sql`
4. ตั้ง Secret ใน Workers ของ `phob-rak-pos` ชื่อ `POS_API_TOKEN` เป็นรหัสสุ่มยาวและเก็บให้ปลอดภัย ไม่ใส่ค่า secret ลงใน GitHub.
   - ถ้า Cloudflare UI ไม่รองรับการใส่ secret ขณะเป็น Static Asset-only Worker ให้ใช้ CLI `npx wrangler secret put POS_API_TOKEN` หลังสร้าง Worker configuration + deploy ที่มี `main` ตาม `wrangler.jsonc`.
5. ต้องสร้าง/ตรวจสอบ `wrangler.jsonc` ตัวจริงบน branch นี้ก่อน Merge แล้วตั้ง GitHub-connected deploy ของ Worker ให้ใช้ `npx wrangler deploy`. หาก Cloudflare ขัดข้อง ให้คง main เวอร์ชันเดิมไปก่อน.
6. ทดสอบข้อมูลสมมติบน Preview/Development ก่อน Merge: รับออเดอร์ → โหลดหน้าซ้ำ → ดูออเดอร์/สมาชิก/สต๊อก → เปิดจากอุปกรณ์ที่สอง → ตรวจสอบจำนวนตรงกัน.
7. เมื่อผ่าน จึง Merge Pull Request ไป `main` (จะ Deploy อัตโนมัติหากตั้ง Auto Deploy ไว้).

> อย่าใช้ข้อมูลลูกค้าจริงก่อนตั้งค่าความปลอดภัย/การจำกัดสิทธิ์เพิ่มเติมและแจ้งประกาศความเป็นส่วนตัวสำหรับ PDPA. POS_API_TOKEN เป็นรหัสร่วมของพนักงาน ไม่รองรับการแยกบัญชี/บทบาท/บันทึกคนทำรายการ จึงเหมาะกับ Pilot ที่จำกัดผู้เข้าถึงเท่านั้น. ควรเพิ่มบัญชีพนักงานและ role-based access ก่อนเริ่มใช้จริง.

### ข้อควรระวัง
- ต้นทุนชาไทย 16 บาทยังตั้งสมมติว่าไม่รวมแก้วหลอด/น้ำแข็ง
- ค่าคงเหลือเริ่ม 0 ต้องลงยอดรับเข้าครั้งแรก และอาจติดลบถ้ายอดยังไม่ครบ
- สูตรที่ไม่มีข้อมูลจะไม่ตัดสต๊อก และไม่ถูกนำไปคิดกำไรขั้นต้น
- ภาพรวมแสดง 300 บิลล่าสุดเพื่อไม่ให้โหลดข้อมูลหนัก **ไม่ใช่รายงานรวมทั้งหมด/รายได้ทั้งปี**
- การชำระเงินถูกบันทึกหลังพนักงานกดรับเงินแล้วเท่านั้น ไม่เชื่อมตรวจเงินเข้า/PromptPay อัตโนมัติ
- การซิงก์เป็น polling ไม่ใช่ push-based realtime
- ก่อนใช้จริง ต้องทดสอบหน้าจอ iPad, การหมดอายุ/หมุน token, ความพร้อมใช้งานของฐานข้อมูล และการสำรอง/กู้คืน D1.
