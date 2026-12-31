import { readBlockConfig } from '../../scripts/aem.js';
import {
  renderPrice,
  performCatalogServiceQuery,
  mapProductAcdl,
  encodeSkuForUrl,
} from './product-teaser-utils.js';
import { rootLink } from '../../scripts/commerce.js';

const productTeaserQuery = `query productTeaser($sku: String!) {
  products(skus: [$sku]) {
    sku
    urlKey
    name
    externalId
    addToCartAllowed
    __typename
    images(roles: []) {
      label
      url
    }
    ... on SimpleProductView {
      price {
        ...priceFields
      }
    }
    ... on ComplexProductView {
      priceRange {
        minimum {
          ...priceFields
        }
        maximum {
          ...priceFields
        }
      }
    }
  }
}
fragment priceFields on ProductViewPrice {
  regular {
    amount {
      currency
      value
    }
  }
  final {
    amount {
      currency
      value
    }
  }
}`;

function renderPlaceholder(config, block) {
  block.textContent = '';
  block.appendChild(document.createRange().createContextualFragment(`
    <div class="image">
      <div class="placeholder"></div>
    </div>
    <div class="details">
      <h1></h1>
      <div class="price"></div>
      <div class="actions">
        ${config['details-button'] ? '<a href="#" class="button primary disabled">Details</a>' : ''}
        ${config['cart-button'] ? '<button class="secondary" disabled>Add to Cart</button>' : ''}
      </div>
    </div>
  `));
}

function isAemAssetsUrl(url) {
  try {
    const parsedUrl = new URL(url, window.location);
    return parsedUrl.pathname.includes('/adobe/assets/');
  } catch {
    return false;
  }
}

function renderAemAssetsImage(product, imageUrl, label, size) {
  const { name } = product;

  const urlParts = imageUrl.split('/');
  const assetId = urlParts[urlParts.length - 1];

  const baseUrl = imageUrl.replace(`/${assetId}`, '');

  const createUrlForWidth = (url, w, format) => {
    const newUrl = new URL(url, window.location);

    const seoName = name.replace(' ', '-');
    newUrl.pathname = `${newUrl.pathname}/${assetId}/as/${seoName}.${format}`;
    newUrl.searchParams.set('width', w);
    newUrl.searchParams.set('quality', '95');
    newUrl.searchParams.delete('dpr');
    newUrl.searchParams.delete('bg-color');
    return newUrl.toString();
  };

  const createUrlForDpi = (url, w, format) => `${createUrlForWidth(url, w, format)} 1x, ${createUrlForWidth(url, w * 2, format)} 2x, ${createUrlForWidth(url, w * 3, format)} 3x`;

  const webpUrl = createUrlForDpi(baseUrl, size, 'webp');
  const jpgUrl = createUrlForDpi(baseUrl, size, 'jpg');

  return document.createRange().createContextualFragment(`<picture>
      <source srcset="${webpUrl}" />
      <source srcset="${jpgUrl}" />
      <img width="${size}" src="${createUrlForWidth(baseUrl, size, 'jpg')}" loading="eager" alt="${label}" />
    </picture>
  `);
}

function renderStandardImage(imageUrl, label, size) {
  const fullUrl = imageUrl.startsWith('//') ? `https:${imageUrl}` : imageUrl;

  return document.createRange().createContextualFragment(`<picture>
      <img width="${size}" src="${fullUrl}" loading="eager" alt="${label}" />
    </picture>
  `);
}

function renderUnavailable(block, sku, reason) {
  block.textContent = '';
  const card = document.createElement('div');
  card.className = 'product-teaser-unavailable';
  const title = document.createElement('h3');
  title.textContent = 'Product unavailable';
  const body = document.createElement('p');
  body.textContent = sku
    ? `“${sku}” was not found in the Adobe Commerce catalog. ${reason || 'Check the SKU, or seed the catalog data for this demo.'}`
    : 'Add a product SKU to this block so it can load from Adobe Commerce.';
  card.append(title, body);
  block.appendChild(card);
}

function renderImage(product, size = 250) {
  const [image] = product.images ?? [];
  if (!image?.url) {
    const placeholder = document.createElement('div');
    placeholder.className = 'image-placeholder';
    placeholder.setAttribute('role', 'img');
    placeholder.setAttribute('aria-label', product.name || 'Product image unavailable');
    return placeholder;
  }
  const { url: imageUrl, label } = image;

  if (isAemAssetsUrl(imageUrl)) {
    return renderAemAssetsImage(product, imageUrl, label, size);
  }
  return renderStandardImage(imageUrl, label, size);
}

function renderProduct(product, config, block) {
  const {
    name, urlKey, sku, price, priceRange, addToCartAllowed, __typename,
  } = product;

  const currency = price?.final?.amount?.currency || priceRange?.minimum?.final?.amount?.currency;
  const priceFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  });

  block.textContent = '';

  let addToCartButtonHtml = '';
  if (config['cart-button']) {
    if (__typename === 'SimpleProductView' && addToCartAllowed) {
      addToCartButtonHtml = '<button class="add-to-cart secondary">Add to Cart</button>';
    } else if (__typename === 'SimpleProductView' && !addToCartAllowed) {
      addToCartButtonHtml = '<button class="add-to-cart secondary" disabled>Add to Cart</button>';
    } else {
      addToCartButtonHtml = '<button class="add-to-cart secondary" disabled>Add to Cart</button>';
    }
  }

  const fragment = document.createRange().createContextualFragment(`
    <div class="image">
    </div>
    <div class="details">
      <h1>${name}</h1>
      <div class="price">${renderPrice(product, priceFormatter.format)}</div>
      <div class="actions">
        ${config['details-button'] ? `<a href="${rootLink(`/products/${urlKey}/${encodeSkuForUrl(sku)}`)}" class="button primary">Details</a>` : ''}
        ${addToCartButtonHtml}
      </div>
    </div>
  `);

  fragment.querySelector('.image').appendChild(renderImage(product, 250));

  const addToCartButton = fragment.querySelector('.add-to-cart');
  if (addToCartButton && !addToCartButton.disabled && __typename === 'SimpleProductView' && addToCartAllowed) {
    addToCartButton.addEventListener('click', async () => {
      const values = [{
        optionsUIDs: [],
        quantity: 1,
        sku: product.sku,
      }];
      const { addProductsToCart } = await import('@dropins/storefront-cart/api.js');
      window.adobeDataLayer.push({ productContext: mapProductAcdl(product) });
      console.debug('onAddToCart', values);
      addProductsToCart(values);
    });
  }

  block.appendChild(fragment);
}

export default async function decorate(block) {
  const config = readBlockConfig(block);

  config['details-button'] = config['details-button'] === true || config['details-button'] === 'true';
  config['cart-button'] = config['cart-button'] === true || config['cart-button'] === 'true';

  renderPlaceholder(config, block);

  let product;
  try {
    const response = await performCatalogServiceQuery(productTeaserQuery, { sku: config.sku });
    [product] = response?.products ?? [];
  } catch (error) {
    renderUnavailable(block, config.sku, 'The Adobe Commerce catalog could not be reached.');
    return;
  }

  if (!product?.sku) {
    renderUnavailable(block, config.sku);
    return;
  }

  product.images = (product.images ?? []).map((image) => ({ ...image, url: image.url.replace(/^https?:/, '') }));

  renderProduct(product, config, block);
}
