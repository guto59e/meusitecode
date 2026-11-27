const ADMIN_OVERRIDES_KEY = "cafeBomMenuOverrides";
const ADMIN_PIX_KEY = "cafeBomPixConfig";

const adminToggle = document.querySelector("#admin-toggle");
const adminPanel = document.querySelector("#admin-panel");
const adminClose = document.querySelector("#admin-close");
const adminForm = document.querySelector("#admin-form");
const adminProducts = document.querySelector("#admin-products");
const adminStatus = document.querySelector("#admin-status");
const adminReset = document.querySelector("#admin-reset");
const pixModal = document.querySelector("#pix-modal");
const pixClose = document.querySelector("#pix-close");
const pixKeyDisplay = document.querySelector("#pix-key-display");
const pixCopy = document.querySelector("#pix-copy");
const pixCopyButton = document.querySelector("#pix-copy-button");
const pixConfirm = document.querySelector("#pix-confirm");
const pixTotal = document.querySelector("#pix-total");
const pixKeyInput = document.querySelector("#pix-key");
const pixMerchantInput = document.querySelector("#pix-merchant");
const pixCityInput = document.querySelector("#pix-city");

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Não foi possível ler ${key}.`, error);
    return fallback;
  }
}

const defaultPixConfig = {
  key: "gutolxs@outlook.com",
  merchant: "CAFE BOM",
  city: "SUA CIDADE",
};

let pixConfig = {
  ...defaultPixConfig,
  ...readJson(ADMIN_PIX_KEY, {}),
};

function setPanelOpen(isOpen) {
  adminPanel.hidden = !isOpen;
  adminToggle.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) {
    renderProductFields();
  } else {
    adminToggle.focus();
  }
}

function getDefaultMenu() {
  return Array.from(document.querySelectorAll(".menu-item")).map((item) => ({
    name: item.querySelector("h4")?.textContent.trim() || "",
    price: item.querySelector(".menu-price")?.textContent.trim() || "",
  }));
}

const defaultMenu = getDefaultMenu();
const overrides = readJson(ADMIN_OVERRIDES_KEY, {});

function applyOverrides() {
  document.querySelectorAll(".menu-item").forEach((item, index) => {
    const override = overrides[index];

    if (!override) {
      return;
    }

    const name = item.querySelector("h4");
    const price = item.querySelector(".menu-price");

    if (name && override.name) {
      name.textContent = override.name;
    }

    if (price && override.price) {
      price.textContent = override.price;
    }
  });
}

applyOverrides();

function renderProductFields() {
  adminProducts.replaceChildren();

  document.querySelectorAll(".menu-item").forEach((item, index) => {
    const nameInput = item.querySelector("h4")?.textContent.trim() || "";
    const priceInput = item.querySelector(".menu-price")?.textContent.trim() || "";
    const row = document.createElement("div");
    row.className = "admin-product-row";

    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Produto";
    const nameField = document.createElement("input");
    nameField.name = `name-${index}`;
    nameField.value = nameInput;
    nameField.required = true;
    nameLabel.append(nameField);

    const priceLabel = document.createElement("label");
    priceLabel.textContent = "Preço";
    const priceField = document.createElement("input");
    priceField.name = `price-${index}`;
    priceField.value = priceInput;
    priceField.required = true;
    priceLabel.append(priceField);

    row.append(nameLabel, priceLabel);
    adminProducts.append(row);
  });

  pixKeyInput.value = pixConfig.key;
  pixMerchantInput.value = pixConfig.merchant;
  pixCityInput.value = pixConfig.city;
}

function formatNumber(value) {
  return value.toFixed(2);
}

function tlv(id, value) {
  const length = String(value.length).padStart(2, "0");
  return `${id}${length}${value}`;
}

function crc16(payload) {
  let crc = 0xffff;

  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? (crc << 5) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function normalizePixText(value, length) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .slice(0, length);
}

function createPixPayload(amount) {
  const key = pixConfig.key.trim();
  const merchant = normalizePixText(pixConfig.merchant || "CAFE BOM", 25);
  const city = normalizePixText(pixConfig.city || "SUA CIDADE", 15);
  const merchantAccount = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", key);
  const transactionId = `CFE${Date.now().toString().slice(-8)}`;

  let payload =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", formatNumber(amount)) +
    tlv("58", "BR") +
    tlv("59", merchant) +
    tlv("60", city) +
    tlv("62", tlv("05", transactionId));

  payload += "6304";
  payload += crc16(payload);
  return payload;
}

adminToggle.addEventListener("click", () => {
  setPanelOpen(adminPanel.hidden);
});

adminClose.addEventListener("click", () => {
  setPanelOpen(false);
});

adminForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const nextOverrides = {};

  document.querySelectorAll(".menu-item").forEach((item, index) => {
    const nameField = adminForm.querySelector(`[name="name-${index}"]`);
    const priceField = adminForm.querySelector(`[name="price-${index}"]`);

    if (nameField && priceField) {
      const name = nameField.value.trim();
      const price = priceField.value.trim();
      const nameElement = item.querySelector("h4");
      const priceElement = item.querySelector(".menu-price");

      if (nameElement) {
        nameElement.textContent = name;
      }

      if (priceElement) {
        priceElement.textContent = price;
      }

      nextOverrides[index] = { name, price };
    }
  });

  pixConfig = {
    key: pixKeyInput.value.trim(),
    merchant: pixMerchantInput.value.trim(),
    city: pixCityInput.value.trim(),
  };

  localStorage.setItem(ADMIN_OVERRIDES_KEY, JSON.stringify(nextOverrides));
  localStorage.setItem(ADMIN_PIX_KEY, JSON.stringify(pixConfig));
  adminStatus.textContent = "Alterações salvas neste navegador.";
  document.dispatchEvent(new CustomEvent("cafe-menu-updated"));
});

adminReset.addEventListener("click", () => {
  localStorage.removeItem(ADMIN_OVERRIDES_KEY);
  localStorage.removeItem(ADMIN_PIX_KEY);

  document.querySelectorAll(".menu-item").forEach((item, index) => {
    const nameElement = item.querySelector("h4");
    const priceElement = item.querySelector(".menu-price");

    if (nameElement) {
      nameElement.textContent = defaultMenu[index].name;
    }

    if (priceElement) {
      priceElement.textContent = defaultMenu[index].price;
    }
  });

  pixConfig = { ...defaultPixConfig };
  renderProductFields();
  adminStatus.textContent = "Valores padrão restaurados.";
  document.dispatchEvent(new CustomEvent("cafe-menu-updated"));
});

document.addEventListener("cafe-open-pix", (event) => {
  const order = event.detail;

  if (!order) {
    return;
  }

  const formattedTotal = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(order.total);

  pixConfig = {
    ...defaultPixConfig,
    ...readJson(ADMIN_PIX_KEY, {}),
  };
  pixKeyDisplay.textContent = pixConfig.key;
  pixTotal.textContent = formattedTotal;
  pixCopy.value = createPixPayload(order.total);
  pixConfirm.href = `https://wa.me/${order.phone}?text=${encodeURIComponent(
    `${order.message}\n\nJá realizei o pagamento por Pix.`,
  )}`;
  pixModal.hidden = false;
});

pixClose.addEventListener("click", () => {
  pixModal.hidden = true;
});

pixModal.addEventListener("click", (event) => {
  if (event.target === pixModal) {
    pixModal.hidden = true;
  }
});

pixCopyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(pixCopy.value);
    pixCopyButton.textContent = "Código copiado";
  } catch (error) {
    pixCopy.select();
    document.execCommand("copy");
    pixCopyButton.textContent = "Código copiado";
  }

  window.setTimeout(() => {
    pixCopyButton.textContent = "Copiar código Pix";
  }, 1800);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !pixModal.hidden) {
    pixModal.hidden = true;
  }

  if (event.key === "Escape" && !adminPanel.hidden) {
    setPanelOpen(false);
  }
});

renderProductFields();
