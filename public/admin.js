const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const statsGrid = document.getElementById("statsGrid");
const ordersTable = document.getElementById("ordersTable");
const refreshBtn = document.getElementById("refreshBtn");
const logoutBtn = document.getElementById("logoutBtn");

function statusClass(status) {
  if (status === "待确认") return "status-pending";
  if (status === "已预约") return "status-booked";
  if (status === "已完成") return "status-complete";
  return "status-cancel";
}

function setLoginMessage(message, isError = false) {
  loginMessage.textContent = message;
  loginMessage.style.color = isError ? "#b84848" : "#2d8a62";
}

function showDashboard() {
  loginView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
}

function showLogin() {
  dashboardView.classList.add("hidden");
  loginView.classList.remove("hidden");
}

function renderStats(stats) {
  const items = [
    { label: "总订单", value: stats.total },
    { label: "待确认", value: stats.pending },
    { label: "已预约", value: stats.confirmed },
    { label: "已完成收入", value: `¥${Number(stats.revenue).toFixed(0)}` }
  ];

  statsGrid.innerHTML = items
    .map(
      (item) => `
      <div class="stat-card">
        <p>${item.label}</p>
        <h3>${item.value}</h3>
      </div>
    `
    )
    .join("");
}

function renderOrders(orders) {
  if (!orders.length) {
    ordersTable.innerHTML = '<div class="stat-card"><p>还没有订单，前台提交后会显示在这里。</p></div>';
    return;
  }

  ordersTable.innerHTML = orders
    .map(
      (order) => `
      <article class="order-card">
        <div>
          <p><strong>${order.orderNumber}</strong> · ${order.customerName}</p>
          <p>${order.serviceName} / ${order.category} / ¥${order.price}</p>
          <p>预约时间：${order.appointmentDate} ${order.appointmentTime}</p>
          <p>联系方式：${order.customerPhone}</p>
          <p>备注：${order.notes || "无"}</p>
          ${
            order.referenceImage
              ? `<a class="thumb-link" href="${order.referenceImage}" target="_blank" rel="noreferrer">查看参考图</a>`
              : ""
          }
        </div>
        <div>
          <span class="status-badge ${statusClass(order.status)}">${order.status}</span>
          <p>创建时间：${new Date(order.createdAt).toLocaleString("zh-CN")}</p>
          <p>${order.updatedAt ? `最近更新：${new Date(order.updatedAt).toLocaleString("zh-CN")}` : ""}</p>
        </div>
        <div class="order-actions">
          <select data-id="${order.id}">
            <option value="待确认" ${order.status === "待确认" ? "selected" : ""}>待确认</option>
            <option value="已预约" ${order.status === "已预约" ? "selected" : ""}>已预约</option>
            <option value="已完成" ${order.status === "已完成" ? "selected" : ""}>已完成</option>
            <option value="已取消" ${order.status === "已取消" ? "selected" : ""}>已取消</option>
          </select>
          <button class="primary-btn" type="button" data-save-id="${order.id}">保存状态</button>
        </div>
      </article>
    `
    )
    .join("");

  document.querySelectorAll("[data-save-id]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.saveId;
      const select = document.querySelector(`select[data-id="${id}"]`);
      await updateOrderStatus(id, select.value, button);
    });
  });
}

async function loadOrders() {
  const response = await fetch("/api/admin/orders");
  if (response.status === 401) {
    showLogin();
    return;
  }

  const data = await response.json();
  if (!data.success) return;
  renderStats(data.stats);
  renderOrders(data.orders);
}

async function updateOrderStatus(id, status, button) {
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "保存中...";

  try {
    const response = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      alert(data.message || "更新失败");
      return;
    }

    await loadOrders();
  } catch (error) {
    alert("网络异常，更新失败");
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = loginForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "登录中...";

  try {
    const formData = new FormData(loginForm);
    const payload = Object.fromEntries(formData.entries());

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      setLoginMessage(data.message || "登录失败", true);
      return;
    }

    setLoginMessage("");
    showDashboard();
    await loadOrders();
  } catch (error) {
    setLoginMessage("网络异常，请稍后重试", true);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "登录后台";
  }
});

refreshBtn.addEventListener("click", loadOrders);

logoutBtn.addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  showLogin();
});

async function checkSession() {
  const response = await fetch("/api/admin/session");
  const data = await response.json();
  if (data.authenticated) {
    showDashboard();
    await loadOrders();
    return;
  }

  showLogin();
}

checkSession();
