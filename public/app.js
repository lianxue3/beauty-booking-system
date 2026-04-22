const servicesContainer = document.getElementById("services");
const selectedPrice = document.getElementById("selectedPrice");
const selectedDuration = document.getElementById("selectedDuration");
const serviceIdInput = document.getElementById("serviceId");
const bookingForm = document.getElementById("bookingForm");
const formMessage = document.getElementById("formMessage");

let services = [];
let activeServiceId = "";

function formatPrice(price) {
  return `¥${Number(price).toFixed(0)}`;
}

function setFormMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.style.color = isError ? "#b84848" : "#2d8a62";
}

function renderServices() {
  servicesContainer.innerHTML = services
    .map(
      (service) => `
      <button type="button" class="service-option ${service.id === activeServiceId ? "active" : ""}" data-id="${service.id}">
        <div class="tag">${service.category}</div>
        <h3>${service.name}</h3>
        <p>${service.description}</p>
        <div class="service-meta">
          <span>${formatPrice(service.price)}</span>
          <span>${service.durationMinutes} 分钟</span>
        </div>
      </button>
    `
    )
    .join("");

  document.querySelectorAll(".service-option").forEach((button) => {
    button.addEventListener("click", () => {
      selectService(button.dataset.id);
    });
  });
}

function selectService(serviceId) {
  const service = services.find((item) => item.id === serviceId);
  if (!service) return;

  activeServiceId = service.id;
  serviceIdInput.value = service.id;
  selectedPrice.textContent = formatPrice(service.price);
  selectedDuration.textContent = `${service.durationMinutes} 分钟`;
  renderServices();
}

async function loadConfig() {
  const response = await fetch("/api/config");
  const data = await response.json();
  if (!data.success) return;

  document.getElementById("shopName").textContent = data.config.shopName;
  document.getElementById("shopPhone").textContent = data.config.shopPhone;
  document.getElementById("shopWechat").textContent = `微信：${data.config.shopWechat}`;
}

async function loadServices() {
  const response = await fetch("/api/services");
  const data = await response.json();

  if (!data.success || !Array.isArray(data.services) || !data.services.length) {
    setFormMessage("服务项目加载失败，请刷新页面重试", true);
    return;
  }

  services = data.services;
  selectService(services[0].id);
}

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!activeServiceId) {
    setFormMessage("请先选择一个服务项目", true);
    return;
  }

  const submitButton = bookingForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "提交中...";
  setFormMessage("正在提交预约，请稍候...");

  try {
    const formData = new FormData(bookingForm);
    const response = await fetch("/api/orders", {
      method: "POST",
      body: formData
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      setFormMessage(data.message || "提交失败，请稍后重试", true);
      return;
    }

    bookingForm.reset();
    selectService(activeServiceId);
    setFormMessage(`预约成功，订单号：${data.order.orderNumber}`);
  } catch (error) {
    setFormMessage("网络异常，提交失败，请稍后再试", true);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "提交预约";
  }
});

loadConfig();
loadServices();
