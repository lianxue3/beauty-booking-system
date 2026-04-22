# Beauty Booking System

一个可直接交付给美容店、美甲店、纹绣工作室使用的预约系统，包含顾客端和商家后台。

## 功能

- 顾客端在线选择项目、自动显示报价和项目时长
- 支持上传参考图片
- 顾客提交姓名、联系方式、预约日期时间和备注
- 后台账号密码登录
- 商家查看订单列表、预约状态、联系方式和参考图
- 自动生成订单编号
- 订单和计数器持久化到本地 `data` 目录

## 技术栈

- Node.js
- Express
- Multer
- Express Session

## 本地运行

```bash
npm install
npm start
```

打开：

- 前台预约页: `http://localhost:3000`
- 商家后台: `http://localhost:3000/admin.html`

默认后台账号：

- 账号: `admin`
- 密码: `ChangeMe123!`

正式上线前请复制 `.env.example` 为 `.env`，并修改后台账号密码和 `SESSION_SECRET`。

## 可直接改的店铺信息

- `SHOP_NAME`
- `SHOP_PHONE`
- `SHOP_WECHAT`
- `data/services.json`
- `STORAGE_DIR` / `DATA_DIR` / `UPLOAD_DIR`

## 部署建议

可以部署到 Railway、Render、Zeabur 或自己的云服务器。

部署时建议：

1. 设置环境变量中的后台账号、密码和 Session Secret。
2. 将 `data` 和 `uploads` 放到持久化存储，避免重启后订单和图片丢失。
3. 如果后续要多门店或多人协作，建议把 `data/*.json` 升级成 MySQL 或 PostgreSQL。

## Render 部署

这个项目已经包含 `render.yaml`，可以直接用 Blueprint 部署。

推荐设置：

1. 把项目上传到 GitHub。
2. 在 Render 里选择 `New +` -> `Blueprint`，连接你的仓库。
3. 首次部署后，在服务里补上 `ADMIN_PASSWORD`。
4. 给服务添加 Persistent Disk，并把挂载目录设为 `/opt/render/project/src/storage`。
5. 因为 `STORAGE_DIR` 已经指向上面的目录，订单和上传图片会保存在持久化磁盘里。

## Railway 部署

1. 把项目上传到 GitHub。
2. 在 Railway 新建项目并选择该仓库。
3. 设置环境变量：
   - `SESSION_SECRET`
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SHOP_NAME`
   - `SHOP_PHONE`
   - `SHOP_WECHAT`
4. 如果要持久化订单和图片，添加 Volume，并把 `STORAGE_DIR` 设置成该 Volume 的挂载路径。

## 上线前检查

1. 后台默认密码必须改掉。
2. 提交一笔测试订单，确认后台能看到。
3. 上传一张参考图，确认后台能打开。
4. 重启服务后再次确认订单和图片还在。
