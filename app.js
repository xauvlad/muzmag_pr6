let products = [];

const categories = ["Все товары", "Гитары", "Клавишные", "Ударные", "Аксессуары"];
let profileOrders = [];
const initialCart = new Map([
  ["yamaha-pacifica-112v", 1],
  ["casio-ct-s300", 1],
  ["audio-technica-ath-m20x", 1],
]);
const state = {
  view: "catalog",
  category: "Все товары",
  query: "",
  sort: "featured",
  productId: "yamaha-pacifica-112v",
  productTab: "description",
  cart: initialCart,
  favorites: new Set(),
  profile: null,
};

const app = document.querySelector("#app");
const searchInput = document.querySelector("#site-search");
const cartCount = document.querySelector("#cart-count");
const favoriteCount = document.querySelector("#favorite-count");
const dialog = document.querySelector("#checkout-dialog");
const checkoutForm = document.querySelector("#checkout-form");
const toast = document.querySelector("#toast");
let toastTimer;

const money = (amount) => `${new Intl.NumberFormat("ru-RU").format(amount)} ₽`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character]);
const productById = (id) => products.find((product) => product.id === id);
const cartQuantity = () => [...state.cart.values()].reduce((sum, quantity) => sum + quantity, 0);
const cartSubtotal = () => [...state.cart.entries()].reduce((sum, [id, quantity]) => {
  const product = productById(id);
  return sum + (product ? product.price * quantity : 0);
}, 0);
const cartEntries = () => [...state.cart.entries()]
  .map(([id, quantity]) => ({ product: productById(id), quantity }))
  .filter((entry) => entry.product);

function iconHeart() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"></path></svg>';
}

function artMarkup(product, extraClass = "") {
  return `<div class="product-art tone-${product.tint} ${extraClass}">
    <img class="product-photo" src="/${product.image}" alt="${escapeHtml(product.name)}" loading="lazy">
    ${product.badge ? `<span class="cover-badge">${product.badge}</span>` : ""}
  </div>`;
}

function updateHeader() {
  cartCount.textContent = String(cartQuantity());
  favoriteCount.textContent = String(state.favorites.size);
  favoriteCount.hidden = state.favorites.size === 0;
  document.querySelectorAll(".category-link[data-category]").forEach((button) => {
    button.classList.toggle("is-active", state.view === "catalog" && button.dataset.category === state.category);
  });
  document.querySelector('[data-action="favorites"]')?.classList.toggle("is-active", state.view === "favorites");
  document.querySelector('[data-action="cart"]')?.classList.toggle("is-active", state.view === "cart");
  document.querySelector('[data-action="profile"]')?.classList.toggle("is-active", state.view === "profile");
}

function renderCatalog() {
  const isFavorites = state.view === "favorites";
  let visibleProducts = isFavorites
    ? products.filter((product) => state.favorites.has(product.id))
    : products.filter((product) => state.category === "Все товары" || product.category === state.category);

  if (state.query.trim()) {
    const query = state.query.trim().toLocaleLowerCase("ru");
    visibleProducts = visibleProducts.filter((product) => (
      `${product.name} ${product.type} ${product.category} ${product.brand}`.toLocaleLowerCase("ru").includes(query)
    ));
  }

  if (state.sort === "price-asc") visibleProducts.sort((a, b) => a.price - b.price);
  if (state.sort === "price-desc") visibleProducts.sort((a, b) => b.price - a.price);
  if (state.sort === "rating") visibleProducts.sort((a, b) => Number(b.rating.replace(",", ".")) - Number(a.rating.replace(",", ".")));

  const pageTitle = isFavorites ? "Избранное" : "Каталог инструментов";
  const pageSubtitle = isFavorites
    ? "Сохранённые инструменты и оборудование."
    : "Подберите инструмент под свой звук, стиль и бюджет.";
  const showHero = !isFavorites && !state.query && state.category === "Все товары";

  app.innerHTML = `
    <div class="breadcrumbs"><span>Главная</span><span>/</span><span>${isFavorites ? "Избранное" : "Каталог"}</span></div>
    ${showHero ? `
      <section class="catalog-hero">
        <div class="hero-copy">
          <span class="eyebrow">МУЗЫКАЛЬНЫЙ МАГАЗИН</span>
          <h1>Каталог инструментов</h1>
          <p>Найдите свой звук — от первой ноты до большой сцены.</p>
        </div>
        <div class="hero-wave" aria-hidden="true">${"<i></i>".repeat(11)}</div>
      </section>
      <div class="category-pills" aria-label="Быстрый выбор категории">
        ${categories.slice(1).map((category) => `<button type="button" class="category-pill ${state.category === category ? "is-active" : ""}" data-category="${category}">${category}</button>`).join("")}
      </div>
    ` : ""}
    <section class="catalog-section">
      <div class="catalog-toolbar">
        <div>
          <h2>${pageTitle}</h2>
          <p>${pageSubtitle}</p>
        </div>
        <div class="toolbar-controls">
          <span class="result-count">${visibleProducts.length} ${visibleProducts.length === 1 ? "товар" : "товаров"}</span>
          <label class="visually-hidden" for="sort-products">Сортировка товаров</label>
          <select id="sort-products" class="sort-select" data-action="sort">
            <option value="featured" ${state.sort === "featured" ? "selected" : ""}>Сначала популярные</option>
            <option value="price-asc" ${state.sort === "price-asc" ? "selected" : ""}>Сначала дешевле</option>
            <option value="price-desc" ${state.sort === "price-desc" ? "selected" : ""}>Сначала дороже</option>
            <option value="rating" ${state.sort === "rating" ? "selected" : ""}>По рейтингу</option>
          </select>
          <button class="filter-button" type="button" data-action="show-all-categories">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"></path><circle cx="8" cy="6" r="1.5"></circle><circle cx="15" cy="12" r="1.5"></circle><circle cx="12" cy="18" r="1.5"></circle></svg>
            Категории
          </button>
        </div>
      </div>
      ${visibleProducts.length ? `<div class="product-grid">${visibleProducts.map(renderProductCard).join("")}</div>` : renderEmptyCatalog(isFavorites)}
    </section>
  `;
}

function renderProductCard(product) {
  const isFavorite = state.favorites.has(product.id);
  return `<article class="product-card">
    <button class="product-cover-button" type="button" data-action="product" data-id="${product.id}" aria-label="Подробнее: ${product.name}">
      ${artMarkup(product)}
    </button>
    <button class="favorite-button ${isFavorite ? "is-favorite" : ""}" type="button" data-action="favorite" data-id="${product.id}" aria-label="${isFavorite ? "Убрать из избранного" : "В избранное"}">${iconHeart()}</button>
    <div class="product-card-body">
      <button class="product-title-button" type="button" data-action="product" data-id="${product.id}">${product.name}</button>
      <p class="product-type">${product.type}</p>
      <div class="product-card-bottom">
        <strong class="product-price">${money(product.price)}</strong>
        <button class="button button-primary" type="button" data-action="add" data-id="${product.id}">В корзину</button>
      </div>
    </div>
  </article>`;
}

function renderEmptyCatalog(isFavorites) {
  const heading = isFavorites ? "Здесь пока пусто" : "Ничего не нашлось";
  const message = isFavorites
    ? "Нажмите на сердечко у товара, чтобы сохранить его здесь."
    : "Попробуйте изменить запрос или выбрать другую категорию.";
  return `<div class="empty-state">
    <div>
      <span class="empty-symbol" aria-hidden="true">♫</span>
      <h2>${heading}</h2>
      <p>${message}</p>
      <button class="button button-primary" type="button" data-action="catalog">Перейти в каталог</button>
    </div>
  </div>`;
}

function renderProduct() {
  const product = productById(state.productId) || products[0];
  const tabs = [
    { id: "description", label: "Описание" },
    { id: "specs", label: "Характеристики" },
    { id: "reviews", label: `Отзывы (${product.reviews})` },
  ];
  const tabContent = state.productTab === "specs"
    ? `<ul class="spec-list">${product.specs.map((spec) => `<li>${spec}</li>`).join("")}</ul>`
    : state.productTab === "reviews"
      ? `<p>Покупатели отмечают качество сборки, удобство и выразительное звучание. Средняя оценка — ${product.rating} из 5.</p>`
      : `<p>${product.description}</p>`;

  app.innerHTML = `
    <div class="breadcrumbs">
      <button type="button" data-action="catalog">Каталог</button><span>/</span>
      <button type="button" data-category="${product.category}">${product.category}</button><span>/</span>
      <span>${product.name}</span>
    </div>
    <section class="product-layout">
      <div class="product-gallery">
        ${artMarkup(product, "product-art-large")}
      </div>
      <div class="product-info">
        <span class="eyebrow">${product.type} · ${product.brand}</span>
        <h1>${product.name}</h1>
        <div class="rating-row"><span class="rating-stars" aria-label="Оценка ${product.rating} из 5">★★★★★</span><strong>${product.rating}</strong><button type="button" data-action="tab" data-tab="reviews">${product.reviews} отзывов</button></div>
        <p class="product-description">${product.description}</p>
        <div class="feature-list">${product.features.map((feature) => `<span class="feature-chip">${feature}</span>`).join("")}</div>
        <div class="purchase-panel">
          <div class="purchase-top">
            <strong class="purchase-price">${money(product.price)}</strong>
            <span class="stock-status"><i class="stock-dot"></i>В наличии</span>
          </div>
          <div class="purchase-actions">
            <button class="button button-primary" type="button" data-action="add" data-id="${product.id}">Добавить в корзину</button>
            <button class="button-icon ${state.favorites.has(product.id) ? "is-favorite" : ""}" type="button" data-action="favorite" data-id="${product.id}" aria-label="Добавить в избранное">${iconHeart()}</button>
          </div>
          <div class="delivery-note"><span>🚚</span><span><strong>Бесплатная доставка</strong><br>Завтра или в удобный день</span></div>
        </div>
        <div class="product-tabs">
          <div class="tab-list" role="tablist">
            ${tabs.map((tab) => `<button class="tab-button ${state.productTab === tab.id ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.productTab === tab.id}" data-action="tab" data-tab="${tab.id}">${tab.label}</button>`).join("")}
          </div>
          <div class="tab-content" role="tabpanel">${tabContent}</div>
        </div>
      </div>
    </section>
  `;
}

function renderCart() {
  const entries = cartEntries();
  const subtotal = cartSubtotal();
  const delivery = subtotal === 0 || subtotal >= 10000 ? 0 : 490;

  if (!entries.length) {
    app.innerHTML = `
      <div class="breadcrumbs"><button type="button" data-action="catalog">Каталог</button><span>/</span><span>Корзина</span></div>
      <div class="empty-state">
        <div>
          <span class="empty-symbol" aria-hidden="true">♬</span>
          <h2>Корзина пока пуста</h2>
          <p>Добавьте инструмент — и скоро он будет у вас.</p>
          <button class="button button-primary" type="button" data-action="catalog">Перейти в каталог</button>
        </div>
      </div>`;
    return;
  }

  app.innerHTML = `
    <div class="breadcrumbs"><button type="button" data-action="catalog">Каталог</button><span>/</span><span>Корзина</span></div>
    <div class="cart-heading">
      <div>
        <h1>Корзина</h1>
        <p>${cartQuantity()} ${cartQuantity() === 1 ? "товар" : "товара"} в корзине</p>
      </div>
      <button class="remove-button" type="button" data-action="clear-cart">Очистить корзину</button>
    </div>
    <section class="cart-layout">
      <div class="cart-items">${entries.map(renderCartItem).join("")}</div>
      <aside class="summary-card">
        <h2>Ваш заказ</h2>
        <div class="summary-row"><span>Товары (${cartQuantity()})</span><strong>${money(subtotal)}</strong></div>
        <div class="summary-row"><span>Доставка</span><strong class="${delivery === 0 ? "free-delivery" : ""}">${delivery === 0 ? "Бесплатно" : money(delivery)}</strong></div>
        <div class="summary-divider"></div>
        <div class="summary-row summary-total"><span>Итого</span><strong>${money(subtotal + delivery)}</strong></div>
        <button class="button button-primary" type="button" data-action="checkout">Перейти к оформлению</button>
        <p class="summary-hint">Бесплатная доставка при заказе от 10 000 ₽</p>
      </aside>
    </section>`;
}

function renderCartItem({ product, quantity }) {
  return `<article class="cart-item">
    <div class="cart-art">${artMarkup(product)}</div>
    <div class="cart-item-info">
      <h2>${product.name}</h2>
      <p>${product.type} · ${product.brand}</p>
      <span class="stock-inline">● В наличии</span>
    </div>
    <div class="cart-item-controls">
      <strong class="cart-line-price">${money(product.price * quantity)}</strong>
      <div class="cart-control-row">
        <div class="quantity-control" aria-label="Количество: ${quantity}">
          <button type="button" data-action="quantity" data-id="${product.id}" data-delta="-1" aria-label="Уменьшить количество">−</button>
          <span class="quantity-value">${quantity}</span>
          <button type="button" data-action="quantity" data-id="${product.id}" data-delta="1" aria-label="Увеличить количество">+</button>
        </div>
        <button class="remove-button" type="button" data-action="remove" data-id="${product.id}">Удалить</button>
      </div>
    </div>
  </article>`;
}

function renderProfile() {
  const profile = state.profile || {};
  const safeName = escapeHtml(profile.name);
  const firstName = escapeHtml(profile.name.trim().split(/\s+/)[0] || "покупатель");
  const initials = escapeHtml(profile.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toLocaleUpperCase("ru") || "М");
  const orderRows = profileOrders.map((order) => {
    const product = productById(order.productId);
    return `<article class="order-row">
      <div class="order-product-image">${artMarkup(product)}</div>
      <div class="order-product-info">
        <span class="order-number">Заказ ${order.number} · ${order.date}</span>
        <strong>${escapeHtml(product.name)}</strong>
        <span>${money(product.price)}</span>
      </div>
      <span class="order-status ${order.statusClass}">${order.status}</span>
      <button class="button button-secondary order-repeat" type="button" data-action="reorder" data-id="${product.id}">Повторить заказ</button>
    </article>`;
  }).join("");

  app.innerHTML = `
    <div class="breadcrumbs"><span>Главная</span><span>/</span><span>Личный кабинет</span></div>
    <section class="profile-page">
      <div class="profile-heading">
        <div>
          <span class="eyebrow">ВАША МУЗЫКА — ВАШИ ПРАВИЛА</span>
          <h1>Личный кабинет</h1>
          <p>Здравствуйте, ${firstName}! Управляйте профилем и следите за заказами.</p>
        </div>
        <span class="profile-member-label">Покупатель МУЗМАГ</span>
      </div>
      <div class="profile-layout">
        <aside class="profile-sidebar">
          <div class="profile-user-card">
            <span class="profile-avatar" aria-hidden="true">${initials}</span>
            <strong>${safeName}</strong>
            <span>${escapeHtml(profile.email)}</span>
          </div>
          <nav class="profile-menu" aria-label="Разделы личного кабинета">
            <button type="button" class="is-active" data-action="profile"><span class="menu-icon">◉</span>Личные данные</button>
            <button type="button" data-action="favorites"><span class="menu-icon">♡</span>Избранное <b>${state.favorites.size}</b></button>
            <button type="button" data-action="cart"><span class="menu-icon">▱</span>Корзина <b>${cartQuantity()}</b></button>
          </nav>
          <div class="profile-help">
            <strong>Нужна помощь?</strong>
            <span>Мы на связи ежедневно с 10:00 до 22:00.</span>
            <a href="tel:+78005553535">8 800 555-35-35</a>
          </div>
        </aside>
        <div class="profile-content">
          <section class="profile-panel">
            <div class="profile-panel-heading">
              <div>
                <h2>Личные данные</h2>
                <p>Контакты для связи и доставки заказов.</p>
              </div>
              <span class="profile-edit-mark">Профиль</span>
            </div>
            <form id="profile-form" class="profile-form">
              <label class="profile-field">Имя и фамилия
                <input name="name" autocomplete="name" required value="${safeName}">
              </label>
              <label class="profile-field">Электронная почта
                <input name="email" type="email" autocomplete="email" required value="${escapeHtml(profile.email)}">
              </label>
              <label class="profile-field">Номер телефона
                <input name="phone" type="tel" autocomplete="tel" required value="${escapeHtml(profile.phone)}">
              </label>
              <label class="profile-field">Город
                <input name="city" autocomplete="address-level2" required value="${escapeHtml(profile.city)}">
              </label>
              <label class="profile-field profile-field-wide">Адрес доставки
                <input name="address" autocomplete="street-address" value="${escapeHtml(profile.address)}">
              </label>
              <div class="profile-form-footer">
                
                <button class="button button-primary" type="submit">Сохранить изменения</button>
              </div>
            </form>
          </section>
          <section class="profile-panel orders-panel">
            <div class="profile-panel-heading">
              <div>
                <h2>История заказов</h2>
                <p>Ваши недавние покупки и их статус.</p>
              </div>
              <span class="orders-count">${profileOrders.length} заказа</span>
            </div>
            <div class="order-list">${orderRows}</div>
          </section>
        </div>
      </div>
    </section>`;
}

    function renderContacts() {
      app.innerHTML = `
        <div class="breadcrumbs"><button type="button" data-action="catalog">Каталог</button><span>/</span><span>Контакты</span></div>
        <section class="contacts-page">
          <header class="contacts-heading">
            <span class="eyebrow">МЫ НА СВЯЗИ</span>
            <h1>Поможем найти свой звук</h1>
            <p>Подскажем по инструментам, заказам, доставке и выбору оборудования.</p>
          </header>
          <div class="contacts-layout">
            <div class="contact-cards">
              <article class="contact-card">
                <span class="contact-icon" aria-hidden="true">☎</span>
                <span class="eyebrow">ПОЗВОНИТЬ</span>
                <h2>8 800 555-35-35</h2>
                <p>Бесплатный звонок по России. Ежедневно с 10:00 до 22:00.</p>
                <a class="button button-primary" href="tel:+78005553535">Позвонить в магазин</a>
              </article>
              <article class="contact-card">
                <span class="contact-icon" aria-hidden="true">✉</span>
                <span class="eyebrow">НАПИСАТЬ</span>
                <h2>Мы ответим на вопросы</h2>
                <p>Расскажите, что ищете — поможем определиться с выбором.</p>
                <a class="button button-secondary" href="mailto:hello@muzmag.example">hello@muzmag.example</a>
              </article>
            </div>
            <aside class="contact-address">
              <div class="address-art" aria-hidden="true"><span>М</span><i></i><i></i><i></i></div>
              <span class="eyebrow">НАШ МАГАЗИН</span>
              <h2>Москва, ул. Музыкальная, 12</h2>
              <p>Заезжайте послушать инструменты и получить консультацию. Сейчас адрес демонстрационный.</p>
              <div class="address-divider"></div>
              <div class="contact-hours"><span>Понедельник — воскресенье</span><strong>10:00 — 22:00</strong></div>
              <button class="button button-primary" type="button" data-action="catalog">Перейти в каталог</button>
            </aside>
          </div>
        </section>`;
    }

    function routePath(view, options = {}) {
      const paths = {
        catalog: "/catalog",
        favorites: "/favorites",
        cart: "/cart",
        profile: "/profile",
        contacts: "/contacts",
      };
      if (view === "product") return `/product/${encodeURIComponent(options.id || state.productId)}`;
      const path = paths[view] || "/";
      if (view !== "catalog") return path;
      const query = new URLSearchParams();
      if (options.category && options.category !== categories[0]) query.set("category", options.category);
      if (options.query) query.set("q", options.query);
      if (options.sort && options.sort !== "featured") query.set("sort", options.sort);
      return query.size ? `${path}?${query.toString()}` : path;
    }

    function syncRouteFromLocation() {
      const url = new URL(window.location.href);
      const productMatch = url.pathname.match(/^\/product\/([^/]+)$/);
      state.category = categories.includes(url.searchParams.get("category"))
        ? url.searchParams.get("category")
        : categories[0];
      state.query = url.searchParams.get("q") || "";
      state.sort = ["featured", "price-asc", "price-desc", "rating"].includes(url.searchParams.get("sort"))
        ? url.searchParams.get("sort")
        : "featured";
      searchInput.value = state.query;

      if (url.pathname === "/" || url.pathname === "/catalog") state.view = "catalog";
      else if (url.pathname === "/favorites") state.view = "favorites";
      else if (url.pathname === "/cart") state.view = "cart";
      else if (url.pathname === "/profile") state.view = "profile";
      else if (url.pathname === "/contacts") state.view = "contacts";
      else if (productMatch) {
        state.view = "product";
        state.productId = decodeURIComponent(productMatch[1]);
      }
    }

    function renderLoadError(message) {
      app.innerHTML = `
        <section class="empty-state" role="alert">
          <div><span class="empty-symbol" aria-hidden="true">!</span>
            <h1>Не удалось загрузить данные</h1>
            <p>${escapeHtml(message)}</p>
            <button class="button button-primary" type="button" data-action="retry">Повторить загрузку</button>
          </div>
        </section>`;
    }

    async function loadApplicationData() {
      app.innerHTML = '<div class="loading-state" role="status">Загружаем каталог…</div>';
      try {
        const response = await fetch("/api/bootstrap");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Сервер не смог загрузить каталог.");
        if (!Array.isArray(payload.products) || !payload.profile || !Array.isArray(payload.orders)) {
          throw new Error("Сервер вернул неполные данные каталога.");
        }
        products = payload.products;
        state.profile = payload.profile;
        profileOrders = payload.orders;
        syncRouteFromLocation();
        render();
      } catch (error) {
        console.error("Не удалось загрузить данные приложения:", error);
        renderLoadError(error.message || "Проверьте соединение с локальным сервером.");
      }
    }

function render() {
  updateHeader();
  if (state.view === "product") renderProduct();
  else if (state.view === "cart") renderCart();
  else if (state.view === "profile") renderProfile();
      else if (state.view === "contacts") renderContacts();
  else renderCatalog();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function addToCart(id) {
  state.cart.set(id, (state.cart.get(id) || 0) + 1);
  render();
  const product = productById(id);
  showToast(`${product.name} добавлен в корзину`);
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  render();
  showToast(state.favorites.has(id) ? "Добавлено в избранное" : "Удалено из избранного");
}

function navigateTo(view, options = {}) {
  state.view = view;
  if (view === "catalog") {
    state.category = options.category || categories[0];
    if (options.category || !options.keepQuery) {
      state.query = "";
      searchInput.value = "";
    }
  }
  if (view === "product" && options.id) state.productId = options.id;
  window.history.pushState(null, "", routePath(view, {
    id: options.id,
    category: state.category,
    query: state.query,
    sort: state.sort,
  }));
  render();
  document.querySelector("#app").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleAction(button) {
  const { action, id, category, delta, tab } = button.dataset;
  if (action === "catalog") navigateTo("catalog");
  else if (action === "favorites") navigateTo("favorites");
  else if (action === "cart") navigateTo("cart");
  else if (action === "profile") navigateTo("profile");
  else if (action === "help" || action === "contacts") navigateTo("contacts");
  else if (action === "product") {
    state.productTab = "description";
    navigateTo("product", { id });
  } else if (action === "add") addToCart(id);
  else if (action === "favorite") toggleFavorite(id);
  else if (action === "quantity") {
    const nextQuantity = (state.cart.get(id) || 0) + Number(delta);
    if (nextQuantity <= 0) state.cart.delete(id);
    else state.cart.set(id, nextQuantity);
    render();
  } else if (action === "remove") {
    state.cart.delete(id);
    render();
    showToast("Товар удалён из корзины");
  } else if (action === "clear-cart") {
    state.cart.clear();
    render();
    showToast("Корзина очищена");
  } else if (action === "checkout") openCheckout();
  else if (action === "tab") {
    state.productTab = tab;
    render();
  } else if (action === "reorder") {
    const product = productById(id);
    if (!product) return;
    state.cart.set(id, (state.cart.get(id) || 0) + 1);
    navigateTo("cart");
    showToast(`${product.name} добавлен в корзину`);
  } else if (action === "show-all-categories") {
    navigateTo("catalog");
  } else if (action === "retry") {
    loadApplicationData();
  }
  if (category) {
    navigateTo("catalog", { category });
  }
}

function openCheckout() {
  if (dialog.showModal) {
    document.querySelector("#dialog-total").textContent = money(cartSubtotal());
    dialog.showModal();
  } else {
    showToast("Заказ можно оформить по телефону 8 800 555-35-35");
  }
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("[data-action], [data-category]");
  if (!button) return;
  if (button.matches("[data-category]")) {
    navigateTo("catalog", { category: button.dataset.category });
    return;
  }
  handleAction(button);
});

searchInput.addEventListener("input", () => {
  state.query = searchInput.value;
  state.view = "catalog";
  state.category = "Все товары";
  window.history.replaceState(null, "", routePath("catalog", {
    query: state.query,
    sort: state.sort,
  }));
  render();
});

app.addEventListener("change", (event) => {
  if (event.target instanceof HTMLSelectElement && event.target.dataset.action === "sort") {
    state.sort = event.target.value;
    window.history.replaceState(null, "", routePath("catalog", {
      category: state.category,
      query: state.query,
      sort: state.sort,
    }));
    render();
  }
});

window.addEventListener("popstate", () => {
  syncRouteFromLocation();
  render();
});

checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!checkoutForm.reportValidity()) return;
  const formData = new FormData(checkoutForm);
  const firstName = String(formData.get("name") || "").trim().split(/\s+/)[0];
  dialog.close();
  state.cart.clear();
  checkoutForm.reset();
  navigateTo("cart");
  showToast(`Спасибо, ${firstName}! Менеджер скоро свяжется с вами.`);
});

document.querySelector('[data-action="close-dialog"]').addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

app.addEventListener("submit", (event) => {
  if (!(event.target instanceof HTMLFormElement) || event.target.id !== "profile-form") return;
  event.preventDefault();
  if (!event.target.reportValidity()) return;
  const formData = new FormData(event.target);
  const profile = {
    name: String(formData.get("name") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
    city: String(formData.get("city") || "").trim(),
    address: String(formData.get("address") || "").trim(),
  };
  const submitButton = event.target.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  fetch("/api/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  }).then(async (response) => {
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Не удалось сохранить данные профиля.");
    state.profile = payload;
    render();
    showToast("Данные профиля сохранены");
  }).catch((error) => {
    console.error("Не удалось сохранить профиль:", error);
    showToast(error.message || "Ошибка сервера при сохранении профиля");
    submitButton.disabled = false;
  });
});

loadApplicationData();
