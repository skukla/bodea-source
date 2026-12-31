import { events } from '@dropins/tools/event-bus.js';
import {
  getPersonalizationData,
  savePersonalizationData,
} from '@dropins/storefront-personalization/api.js';
import {
  CS_FETCH_GRAPHQL,
  checkIsAuthenticated,
  commerceEndpointWithQueryParams,
  // eslint-disable-next-line import/no-unresolved, import/no-absolute-path
} from '/scripts/commerce.js';

const CUSTOMER_GROUP_UID_QUERY = `
  query customerGroupContext {
    customerGroup {
      uid
    }
  }
`;

const CUSTOMER_GROUP_UID_SESSION_KEY = 'DROPINS_CUSTOMER_GROUP_UID';
const CUSTOMER_GROUP_HEADER = 'Magento-Customer-Group';
const CUSTOMER_GROUP_CHANGED_EVENT = 'bodea/customer-group-changed';
const DEFAULT_GUEST_CUSTOMER_GROUP_UID = 'MA==';

let customerGroupUidPromise = null;

async function hashCustomerGroupUid(customerGroupUid) {
  if (!customerGroupUid) return null;

  try {
    const decodedUid = Uint8Array.from(atob(customerGroupUid), (char) => char.charCodeAt(0));
    const digest = await crypto.subtle.digest('SHA-1', decodedUid);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

function getStoredCustomerGroupUid() {
  try {
    return window.sessionStorage.getItem(CUSTOMER_GROUP_UID_SESSION_KEY);
  } catch {
    return null;
  }
}

function storeCustomerGroupUid(customerGroupUid) {
  try {
    if (customerGroupUid) {
      window.sessionStorage.setItem(CUSTOMER_GROUP_UID_SESSION_KEY, customerGroupUid);
    } else {
      window.sessionStorage.removeItem(CUSTOMER_GROUP_UID_SESSION_KEY);
    }
  } catch {
  }
}

async function refreshCatalogServiceEndpoint(customHeaders = {}) {
  try {
    CS_FETCH_GRAPHQL.setEndpoint(await commerceEndpointWithQueryParams(customHeaders));
  } catch {
  }
}

function fetchCustomerGroupUid() {
  if (customerGroupUidPromise) return customerGroupUidPromise;

  customerGroupUidPromise = CS_FETCH_GRAPHQL.fetchGraphQl(CUSTOMER_GROUP_UID_QUERY, {
    method: 'GET',
  })
    .then(({ data, errors }) => {
      if (errors?.length) return null;
      return data?.customerGroup?.uid || null;
    })
    .catch(() => null)
    .finally(() => {
      customerGroupUidPromise = null;
    });

  return customerGroupUidPromise;
}

async function refreshCustomerGroupHeader({ force = false } = {}) {
  const previousUid = getStoredCustomerGroupUid();
  const cachedUid = !force && previousUid;
  const customerGroupUid = cachedUid || await fetchCustomerGroupUid();
  const normalizedUid = customerGroupUid || DEFAULT_GUEST_CUSTOMER_GROUP_UID;
  const customerGroupHeader = await hashCustomerGroupUid(normalizedUid);

  if (!customerGroupHeader) {
    storeCustomerGroupUid(null);
    CS_FETCH_GRAPHQL.removeFetchGraphQlHeader(CUSTOMER_GROUP_HEADER);
    await refreshCatalogServiceEndpoint();
    return;
  }

  storeCustomerGroupUid(normalizedUid);
  CS_FETCH_GRAPHQL.setFetchGraphQlHeader(CUSTOMER_GROUP_HEADER, customerGroupHeader);
  await refreshCatalogServiceEndpoint({ [CUSTOMER_GROUP_HEADER]: customerGroupHeader });

  if (previousUid && previousUid !== normalizedUid) {
    events.emit(CUSTOMER_GROUP_CHANGED_EVENT, { customerGroupUid: normalizedUid });
  }
}

async function onAuthChange() {
  try {
    await refreshCustomerGroupHeader({ force: true });
  } catch {
  }
}

async function seedGuestPersonalizationGroup() {
  try {
    if (checkIsAuthenticated()) return;
    const data = getPersonalizationData();
    if (data.groups?.length) return;
    await savePersonalizationData({ ...data, groups: [DEFAULT_GUEST_CUSTOMER_GROUP_UID] });
  } catch {
  }
}

events.on('personalization/updated', seedGuestPersonalizationGroup);
seedGuestPersonalizationGroup();

events.on('authenticated', onAuthChange, { eager: true });

refreshCustomerGroupHeader().catch(() => {
});
