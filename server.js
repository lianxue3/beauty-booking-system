require("dotenv").config();

const express = require("express");
const session = require("express-session");
const multer = require("multer");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SHOP_NAME = process.env.SHOP_NAME || "MIU Beauty Studio";
const SHOP_PHONE = process.env.SHOP_PHONE || "+86 138 0000 0000";
const SHOP_WECHAT = process.env.SHOP_WECHAT || "miu-beauty";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMe123!";
const SESSION_SECRET = process.env.SESSION_SECRET || "replace-this-before-deploy";

const ROOT_DIR = __dirname;
const STORAGE_DIR = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : ROOT_DIR;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(STORAGE_DIR, "data");
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(STORAGE_DIR, "uploads");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const SERVICES_FILE = path.join(DATA_DIR, "services.json");
const META_FILE = path.join(DATA_DIR, "meta.json");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function ensureFile(filePath, fallbackValue) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallbackValue, null, 2));
  }
}

ensureDir(DATA_DIR);
ensureDir(UPLOAD_DIR);
ensureFile(ORDERS_FILE, []);
ensureFile(SERVICES_FILE, [
  {
    id: "nail-premium",
    name: "轻奢美甲",
    category: "美甲",
    durationMinutes: 90,
    price: 198,
    description: "适合新客下单的热门款，含基础修型和单色跳色设计。"
  },
  {
    id: "skin-care",
    name: "深层补水护理",
    category: "护理",
    durationMinutes: 60,
    price: 268,
    description: "适合缺水和熬夜肌，含清洁、补水导入和舒缓修护。"
  },
  {
    id: "brow-design",
    name: "雾眉设计咨询",
    category: "纹眉",
    durationMinutes: 120,
    price: 699,
    description: "含术前沟通、脸型评估和设计方案确认。"
  }
]);
ensureFile(META_FILE, {
  counter: 1000
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 12
    }
  })
);

app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(path.join(ROOT_DIR, "public")));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
    const safeBase = path
      .basename(file.originalname || "reference", ext)
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 40);
    cb(null, `${Date.now()}-${safeBase}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (_, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error("仅支持 JPG、PNG、WEBP 图片"));
      return;
    }
    cb(null, true);
  }
});

async function readJson(filePath, fallbackValue) {
  try {
    const content = await fsp.readFile(filePath, "utf8");
    return JSON.parse(content);
  } catch (error) {
    return fallbackValue;
  }
}

async function writeJson(filePath, value) {
  await fsp.writeFile(filePath, JSON.stringify(value, null, 2));
}

function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    res.status(401).json({ success: false, message: "请先登录后台" });
    return;
  }
  next();
}

function formatOrderNumber(counter) {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `MB${year}${month}${day}-${String(counter).padStart(4, "0")}`;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function getDashboardStats(orders) {
  const total = orders.length;
  const pending = orders.filter((item) => item.status === "待确认").length;
  const confirmed = orders.filter((item) => item.status === "已预约").length;
  const completed = orders.filter((item) => item.status === "已完成").length;
  const revenue = orders
    .filter((item) => item.status === "已完成")
    .reduce((sum, item) => sum + Number(item.price || 0), 0);

  return {
    total,
    pending,
    confirmed,
    completed,
    revenue
  };
}

app.get("/api/config", (_, res) => {
  res.json({
    success: true,
    config: {
      shopName: SHOP_NAME,
      shopPhone: SHOP_PHONE,
      shopWechat: SHOP_WECHAT
    }
  });
});

app.get("/health", (_, res) => {
  res.json({
    success: true,
    status: "ok",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/services", async (_, res) => {
  const services = await readJson(SERVICES_FILE, []);
  res.json({ success: true, services });
});

app.post("/api/orders", upload.single("referenceImage"), async (req, res) => {
  const services = await readJson(SERVICES_FILE, []);
  const orders = await readJson(ORDERS_FILE, []);
  const meta = await readJson(META_FILE, { counter: 1000 });

  const customerName = normalizeText(req.body.customerName);
  const customerPhone = normalizeText(req.body.customerPhone);
  const serviceId = normalizeText(req.body.serviceId);
  const appointmentDate = normalizeText(req.body.appointmentDate);
  const appointmentTime = normalizeText(req.body.appointmentTime);
  const notes = normalizeText(req.body.notes);

  const selectedService = services.find((item) => item.id === serviceId);

  if (!customerName || !customerPhone || !serviceId || !appointmentDate || !appointmentTime) {
    res.status(400).json({ success: false, message: "请完整填写姓名、手机号、项目和预约时间" });
    return;
  }

  if (!selectedService) {
    res.status(400).json({ success: false, message: "选择的服务项目无效" });
    return;
  }

  meta.counter += 1;
  const orderNumber = formatOrderNumber(meta.counter);

  const order = {
    id: meta.counter,
    orderNumber,
    customerName,
    customerPhone,
    serviceId: selectedService.id,
    serviceName: selectedService.name,
    category: selectedService.category,
    price: selectedService.price,
    durationMinutes: selectedService.durationMinutes,
    appointmentDate,
    appointmentTime,
    notes,
    status: "待确认",
    referenceImage: req.file ? `/uploads/${req.file.filename}` : "",
    createdAt: new Date().toISOString()
  };

  orders.unshift(order);
  await Promise.all([writeJson(ORDERS_FILE, orders), writeJson(META_FILE, meta)]);

  res.json({
    success: true,
    message: "预约已提交",
    order
  });
});

app.post("/api/admin/login", (req, res) => {
  const username = normalizeText(req.body.username);
  const password = normalizeText(req.body.password);

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    res.status(401).json({ success: false, message: "账号或密码错误" });
    return;
  }

  req.session.admin = {
    username: ADMIN_USERNAME,
    loggedInAt: new Date().toISOString()
  };
  res.json({ success: true, username: ADMIN_USERNAME });
});

app.get("/api/admin/session", (req, res) => {
  res.json({
    success: true,
    authenticated: Boolean(req.session.admin),
    username: req.session.admin?.username || ""
  });
});

app.post("/api/admin/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get("/api/admin/orders", requireAdmin, async (_, res) => {
  const orders = await readJson(ORDERS_FILE, []);
  const stats = await getDashboardStats(orders);
  res.json({ success: true, orders, stats });
});

app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const status = normalizeText(req.body.status);
  const allowedStatuses = ["待确认", "已预约", "已完成", "已取消"];

  if (!allowedStatuses.includes(status)) {
    res.status(400).json({ success: false, message: "状态不合法" });
    return;
  }

  const orders = await readJson(ORDERS_FILE, []);
  const index = orders.findIndex((item) => item.id === id);

  if (index === -1) {
    res.status(404).json({ success: false, message: "订单不存在" });
    return;
  }

  orders[index] = {
    ...orders[index],
    status,
    updatedAt: new Date().toISOString()
  };

  await writeJson(ORDERS_FILE, orders);
  res.json({ success: true, order: orders[index] });
});

app.use((error, _, res, __) => {
  if (error instanceof multer.MulterError || error.message) {
    res.status(400).json({
      success: false,
      message: error.message || "请求失败"
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: "服务器异常，请稍后重试"
  });
});

app.listen(PORT, () => {
  console.log(`Beauty booking system running on http://localhost:${PORT}`);
});
