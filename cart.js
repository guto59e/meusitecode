const cart = new Map();
const cartToggle = document.querySelector("#cart-toggle");
const cartPanel = document.querySelector("#cart-panel");
const cartClose = document.querySelector("#cart-close");
const cartCount = document.querySelector("#cart-count");
const cartItems = document.querySelector("#cart-items");
const cartEmpty = document.querySelector("#cart-empty");
const cartTotal = document.querySelector("#cart-total");
const checkoutLink = document.querySelector("#checkout-link");
const phoneLink = document.querySelector('.business-info a[href^="tel:"]');
let lastOrder = null;

const formatPrice = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);

function setCartOpen(isOpen) {
  cartPanel.hidden = !isOpen;
  cartToggle.setAttribute("aria-expanded", String(isOpen));

  if (!isOpen) {
    cartToggle.focus();
  }
}

function changeQuantity(name, amount) {
  const item = cart.get(name);

  if (!item) {
    return;
  }

  item.quantity += amount;

  if (item.quantity <= 0) {
    cart.delete(name);
  }

  renderCart();
}

function createCartControl(label, className, onClick) {
  const button = document.createElement("button");
  button.className = className;
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderCart() {
  cartItems.replaceChildren();

  let totalQuantity = 0;
  let totalPrice = 0;

  for (const [name, item] of cart) {
    totalQuantity += item.quantity;
    totalPrice += item.price * item.quantity;

    const row = document.createElement("li");
    row.className = "cart-item";

    const details = document.createElement("div");
    details.className = "cart-item-details";

    const itemName = document.createElement("strong");
    itemName.textContent = name;

    const itemPrice = document.createElement("span");
    itemPrice.textContent = `${item.quantity} × ${formatPrice(item.price)}`;

    details.append(itemName, itemPrice);

    const controls = document.createElement("div");
    controls.className = "cart-item-controls";
    const decreaseButton = createCartControl("−", "quantity-button", () =>
      changeQuantity(name, -1),
    );
    decreaseButton.setAttribute("aria-label", `Diminuir ${name}`);

    const quantity = document.createElement("span");
    quantity.className = "cart-item-quantity";
    quantity.textContent = String(item.quantity);

    const increaseButton = createCartControl("+", "quantity-button", () =>
      changeQuantity(name, 1),
    );
    increaseButton.setAttribute("aria-label", `Adicionar mais ${name}`);

    const removeButton = createCartControl("Remover", "remove-item", () => {
      cart.delete(name);
      renderCart();
    });
    removeButton.setAttribute("aria-label", `Remover ${name} do carrinho`);

    controls.append(
      decreaseButton,
      quantity,
      increaseButton,
      removeButton,
    );

    row.append(details, controls);
    cartItems.append(row);
  }

  cartCount.textContent = String(totalQuantity);
  cartCount.setAttribute(
    "aria-label",
    `${totalQuantity} ${totalQuantity === 1 ? "item" : "itens"} no carrinho`,
  );
  cartTotal.textContent = formatPrice(totalPrice);
  cartEmpty.hidden = totalQuantity > 0;

  if (totalQuantity === 0) {
    checkoutLink.href = "#";
    checkoutLink.setAttribute("aria-disabled", "true");
    lastOrder = null;
    return;
  }

  if (!phoneLink) {
    console.error("O telefone para finalizar o pedido não foi encontrado.");
    checkoutLink.href = "#";
    checkoutLink.setAttribute("aria-disabled", "true");
    return;
  }

  const phone = phoneLink.getAttribute("href").replace(/\D/g, "");
  const order = Array.from(
    cart,
    ([name, item]) =>
      `${item.quantity} × ${name} — ${formatPrice(item.price * item.quantity)}`,
  );
  const message = [
    "Olá! Gostaria de fazer este pedido:",
    ...order,
    "",
    `Total: ${formatPrice(totalPrice)}`,
  ].join("\n");

  checkoutLink.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  checkoutLink.setAttribute("aria-disabled", "false");
  lastOrder = { total: totalPrice, message, phone };
}

document.querySelectorAll(".menu-item").forEach((menuItem) => {
  const addButton = document.createElement("button");
  addButton.className = "add-to-cart";
  addButton.type = "button";
  addButton.textContent = "Adicionar ao carrinho";
  addButton.setAttribute("aria-label", "Adicionar item ao carrinho");
  addButton.addEventListener("click", () => {
    const name = menuItem.querySelector("h4")?.textContent.trim();
    const priceText = menuItem.querySelector(".menu-price")?.textContent;
    const price = Number(priceText?.replace(/[^\d,]/g, "").replace(",", "."));

    if (!name || !Number.isFinite(price)) {
      console.error("Um item do cardápio está sem nome ou preço válido.", menuItem);
      return;
    }

    addButton.setAttribute("aria-label", `Adicionar ${name} ao carrinho`);
    const item = cart.get(name);

    if (item) {
      item.quantity += 1;
    } else {
      cart.set(name, { price, quantity: 1 });
    }

    renderCart();
    setCartOpen(true);
  });

  menuItem.append(addButton);
});

cartToggle.addEventListener("click", () => {
  setCartOpen(cartPanel.hidden);
});

cartClose.addEventListener("click", () => {
  setCartOpen(false);
});

checkoutLink.addEventListener("click", (event) => {
  if (checkoutLink.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }

  event.preventDefault();
  document.dispatchEvent(
    new CustomEvent("cafe-open-pix", {
      detail: lastOrder,
    }),
  );
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !cartPanel.hidden) {
    setCartOpen(false);
  }
});

document.addEventListener("cafe-menu-updated", () => {
  cart.clear();
  renderCart();
});

renderCart();
