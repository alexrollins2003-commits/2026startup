import { getLiveUpdateClientId } from './liveUpdates';

export const budgetCategories = [
  'Housing',
  'Food',
  'Bills',
  'Transportation',
  'Entertainment',
];

const storagePrefix = 'spend-horizon.user.';
const migrationSuffix = '.service-migrated';
const schemaVersion = 1;

function getStorageKey(userName) {
  const normalizedName = userName?.trim().toLowerCase();
  return normalizedName ? `${storagePrefix}${encodeURIComponent(normalizedName)}` : null;
}

function getMigrationStorageKey(userName) {
  const key = getStorageKey(userName);
  return key ? `${key}${migrationSuffix}` : null;
}

export function createDefaultUserData() {
  return {
    schemaVersion,
    profileName: '',
    monthlyIncomeCents: {
      primaryPaycheck: 0,
      otherIncome: 0,
    },
    categoryBudgetsCents: Object.fromEntries(
      budgetCategories.map((category) => [category, 0]),
    ),
    expenses: [],
    goals: [],
    recurringBills: [],
  };
}

function normalizeUserData(data) {
  const defaults = createDefaultUserData();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return defaults;

  return {
    ...defaults,
    ...data,
    schemaVersion,
    profileName: typeof data.profileName === 'string' ? data.profileName : '',
    monthlyIncomeCents: {
      ...defaults.monthlyIncomeCents,
      ...(data.monthlyIncomeCents || {}),
    },
    categoryBudgetsCents: {
      ...defaults.categoryBudgetsCents,
      ...(data.categoryBudgetsCents || {}),
    },
    expenses: Array.isArray(data.expenses) ? data.expenses : [],
    goals: Array.isArray(data.goals) ? data.goals : [],
    recurringBills: Array.isArray(data.recurringBills) ? data.recurringBills : [],
  };
}

function isUserDataDocument(data) {
  return data !== null
    && typeof data === 'object'
    && !Array.isArray(data)
    && typeof data.profileName === 'string'
    && data.monthlyIncomeCents !== null
    && typeof data.monthlyIncomeCents === 'object'
    && !Array.isArray(data.monthlyIncomeCents)
    && data.categoryBudgetsCents !== null
    && typeof data.categoryBudgetsCents === 'object'
    && !Array.isArray(data.categoryBudgetsCents)
    && Array.isArray(data.expenses)
    && Array.isArray(data.goals)
    && (data.recurringBills === undefined || Array.isArray(data.recurringBills));
}

function hasFinancialData(data) {
  const income = Object.values(data.monthlyIncomeCents).some((amount) => Number(amount) > 0);
  const budgets = Object.values(data.categoryBudgetsCents).some((amount) => Number(amount) > 0);
  return income || budgets || data.expenses.length > 0 || data.goals.length > 0 || data.recurringBills.length > 0;
}

async function ensureSuccessfulResponse(response, message) {
  if (response.ok) return;

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const body = await response.json();
    throw new Error(body.msg || `${message} (${response.status}).`);
  }

  throw new Error(`${message} (${response.status}).`);
}

export function readUserData(userName, storage = globalThis.localStorage) {
  const key = getStorageKey(userName);
  if (!key || !storage) return createDefaultUserData();

  try {
    const savedData = storage.getItem(key);
    return savedData ? normalizeUserData(JSON.parse(savedData)) : createDefaultUserData();
  } catch {
    return createDefaultUserData();
  }
}

export async function loadUserData(userName) {
  const response = await fetch('/api/data');
  await ensureSuccessfulResponse(response, 'Unable to load account data');

  const serverData = await response.json();
  if (!isUserDataDocument(serverData)) {
    throw new Error('The service returned invalid account data.');
  }

  const normalizedServerData = normalizeUserData(serverData);
  const storage = globalThis.localStorage;
  const migrationKey = getMigrationStorageKey(userName);
  if (!storage || !migrationKey) return normalizedServerData;
  if (storage.getItem(migrationKey) === 'true') return normalizedServerData;

  const legacyData = readUserData(userName, storage);
  let userData = normalizedServerData;
  if (!hasFinancialData(normalizedServerData) && hasFinancialData(legacyData)) {
    userData = await saveUserData({
      ...legacyData,
      profileName: normalizedServerData.profileName || legacyData.profileName,
    });
  }

  storage.setItem(migrationKey, 'true');
  return userData;
}

export async function saveUserData(data) {
  if (!isUserDataDocument(data)) {
    throw new Error('Account data has an invalid structure.');
  }

  const response = await fetch('/api/data', {
    method: 'put',
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Id': getLiveUpdateClientId(),
    },
    body: JSON.stringify(normalizeUserData(data)),
  });
  await ensureSuccessfulResponse(response, 'Unable to save account data');

  const savedData = await response.json();
  if (!isUserDataDocument(savedData)) {
    throw new Error('The service returned invalid account data.');
  }

  return normalizeUserData(savedData);
}