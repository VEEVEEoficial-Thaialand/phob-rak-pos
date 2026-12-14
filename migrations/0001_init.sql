-- PHOB RAK POS • Cloudflare D1 schema (run once)
CREATE TABLE IF NOT EXISTS ingredients (
 code TEXT PRIMARY KEY,
 label TEXT NOT NULL,
 price REAL NOT NULL CHECK(price>=0),
 pack_qty REAL NOT NULL CHECK(pack_qty>0),
 unit TEXT NOT NULL,
 stock_qty REAL NOT NULL DEFAULT 0,
 alert_qty REAL NOT NULL DEFAULT 0,
 updated_at TEXT
);
CREATE TABLE IF NOT EXISTS members (
 phone TEXT PRIMARY KEY,
 points INTEGER NOT NULL DEFAULT 0,
 total_spend REAL NOT NULL DEFAULT 0,
 visits INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 total REAL NOT NULL,
 cost REAL NOT NULL,
 cost_incomplete INTEGER NOT NULL DEFAULT 0,
 method TEXT NOT NULL,
 phone TEXT,
 item_count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE TABLE IF NOT EXISTS order_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 order_id TEXT NOT NULL REFERENCES orders(id),
 sku TEXT NOT NULL,
 name TEXT NOT NULL,
 qty INTEGER NOT NULL,
 unit_price REAL NOT NULL,
 unit_cost REAL
);
CREATE TABLE IF NOT EXISTS stock_movements (
 id TEXT PRIMARY KEY,
 code TEXT NOT NULL REFERENCES ingredients(code),
 delta REAL NOT NULL,
 note TEXT,
 created_at TEXT NOT NULL
);
INSERT OR IGNORE INTO ingredients(code,label,price,pack_qty,unit,alert_qty) VALUES
 ('dark','เมล็ดกาแฟคั่วเข้ม',500,1000,'g',1000),
 ('medium','เมล็ดกาแฟคั่วกลาง',800,1000,'g',1000),
 ('milk','นมสด / นมท็อป',99,2000,'ml',2000),
 ('cream','ครีมเหลว',95,1000,'ml',1000),
 ('condensed','นมข้น',30,1000,'ml',1000),
 ('water','น้ำเปล่า',20,7200,'ml',1000),
 ('ice','น้ำแข็ง',40,50,'แก้ว',20),
 ('pack','แก้วพร้อมหลอด',3.8,1,'ชุด',50),
 ('matcha','ผงมัทฉะ',350,250,'g',250),
 ('cocoa','ผงโกโก้',190,400,'g',200),
 ('coconut','น้ำมะพร้าว',70,1200,'ml',500),
 ('orange','น้ำส้ม',72,1000,'ml',500),
 ('yuzu','ยูซุ',224,750,'ml',200),
 ('honey','น้ำผึ้ง',130,1000,'g',300),
 ('thai','ต้นทุนชงชาไทย',16,1,'แก้ว',10);
