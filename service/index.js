const http = require('node:http');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const express = require('express');
const uuid = require('uuid');
const DB = require('./database.js');
const PeerProxy = require('./peerProxy.js');
const isValidIsoDate = require('./isValidIsoDate.js');

const app = express();
const httpServer = http.createServer(app);
const port = process.argv.length > 2 ? process.argv[2] : 4000;
const authCookieName = 'token';
const authCookieOptions = {
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
};
const budgetCategories = ['Housing', 'Food', 'Bills', 'Transportation', 'Entertainment'];

app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

const apiRouter = express.Router();
app.use('/api', apiRouter);
const peerProxy = new PeerProxy(httpServer, (token) => DB.findUserByToken(token));

apiRouter.post('/auth/create', async (req, res) => {
  const credentials = getCredentials(req);
  if (!credentials) {
    res.status(400).send({ msg: 'Enter a valid email address and password' });
    return;
  }
  if (credentials.password.length < 8 || Buffer.byteLength(credentials.password, 'utf8') > 72) {
    res.status(400).send({ msg: 'Password must be at least 8 characters and no more than 72 bytes' });
    return;
  }

  const user = await createUser(credentials.email, credentials.password);
  try {
    await DB.addUser(user);
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.status(409).send({ msg: 'Existing user' });
    return;
  }

  setAuthCookie(res, user.token);
  res.send({ email: user.email });
});

apiRouter.post('/auth/login', async (req, res) => {
  const credentials = getCredentials(req);
  if (!credentials) {
    res.status(400).send({ msg: 'Email and password are required' });
    return;
  }

  const user = await DB.findUserByEmail(credentials.email);
  if (!user || !(await bcrypt.compare(credentials.password, user.password))) {
    res.status(401).send({ msg: 'Unauthorized' });
    return;
  }

  const token = uuid.v4();
  await DB.updateUserToken(user.email, token);
  setAuthCookie(res, token);
  res.send({ email: user.email });
});

apiRouter.delete('/auth/logout', async (req, res) => {
  const authToken = req.cookies[authCookieName];
  const user = await DB.findUserByToken(authToken);
  if (user) {
    await DB.removeUserToken(user.email);
    peerProxy.disconnectUser(user.email);
  }

  res.clearCookie(authCookieName, {
    secure: authCookieOptions.secure,
    httpOnly: authCookieOptions.httpOnly,
    sameSite: authCookieOptions.sameSite,
  });
  res.status(204).end();
});

apiRouter.get('/auth/me', verifyAuth, (_req, res) => {
  res.send({ email: res.locals.user.email });
});

apiRouter.get('/data', verifyAuth, async (_req, res) => {
  const email = res.locals.user.email;
  let userData = await DB.getUserData(email);
  if (!userData) {
    userData = createDefaultUserData();
    await DB.saveUserData(email, userData);
  }
  res.send(userData);
});

apiRouter.put('/data', verifyAuth, async (req, res) => {
  const userData = normalizeUserData(req.body);
  if (!userData) {
    res.status(400).send({ msg: 'Invalid user data' });
    return;
  }

  const email = res.locals.user.email;
  await DB.saveUserData(email, userData);
  peerProxy.notifyUserDataUpdated(email, req.get('x-client-id'));
  res.send(userData);
});

async function startService() {
  try {
    await DB.connectToDatabase();
  } catch (error) {
    console.error(`Unable to connect to MongoDB: ${error.message}`);
    process.exit(1);
  }

  httpServer.listen(port, () => {
    console.log(`Listening on port ${port}`);
  });
}

startService();

function getCredentials(req) {
  const email = req.body?.email;
  const password = req.body?.password;
  if (
    typeof email !== 'string'
    || typeof password !== 'string'
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    || !password
  ) {
    return null;
  }

  return { email: email.trim().toLowerCase(), password };
}

async function createUser(email, password) {
  return {
    email,
    password: await bcrypt.hash(password, 10),
    token: uuid.v4(),
  };
}

function createDefaultUserData() {
  return {
    schemaVersion: 1,
    profileName: '',
    monthlyIncomeCents: {
      primaryPaycheck: 0,
      otherIncome: 0,
    },
    categoryBudgetsCents: Object.fromEntries(budgetCategories.map((category) => [category, 0])),
    expenses: [],
    goals: [],
    recurringBills: [],
  };
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonNegativeSafeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function normalizeUserData(data) {
  if (!isRecord(data) || typeof data.profileName !== 'string') return null;
  if (!isRecord(data.monthlyIncomeCents) || !isRecord(data.categoryBudgetsCents)) return null;
  if (!Array.isArray(data.expenses) || !Array.isArray(data.goals)) return null;
  const recurringBills = data.recurringBills ?? [];
  if (!Array.isArray(recurringBills)) return null;

  const { primaryPaycheck, otherIncome } = data.monthlyIncomeCents;
  if (!isNonNegativeSafeInteger(primaryPaycheck) || !isNonNegativeSafeInteger(otherIncome)) return null;

  const categoryBudgetsCents = Object.fromEntries(budgetCategories.map((category) => [
    category,
    data.categoryBudgetsCents[category],
  ]));
  if (!Object.values(categoryBudgetsCents).every(isNonNegativeSafeInteger)) return null;
  if (!data.expenses.every(isValidExpense) || !data.goals.every(isValidGoal)) return null;
  if (!recurringBills.every(isValidRecurringBill)) return null;

  return {
    schemaVersion: 1,
    profileName: data.profileName,
    monthlyIncomeCents: { primaryPaycheck, otherIncome },
    categoryBudgetsCents,
    expenses: data.expenses,
    goals: data.goals.map((goal) => ({
      ...goal,
      contributions: goal.contributions ?? [],
    })),
    recurringBills: recurringBills.map((bill) => ({
      id: bill.id,
      name: bill.name,
      amountCents: bill.amountCents,
      category: bill.category,
      dueDay: bill.dueDay,
    })),
  };
}

function isValidExpense(expense) {
  return isRecord(expense)
    && typeof expense.id === 'string'
    && expense.id.length > 0
    && typeof expense.description === 'string'
    && isNonNegativeSafeInteger(expense.amountCents)
    && budgetCategories.includes(expense.category)
    && typeof expense.date === 'string';
}

function isValidGoal(goal) {
  return isRecord(goal)
    && typeof goal.id === 'string'
    && goal.id.length > 0
    && typeof goal.name === 'string'
    && Number.isSafeInteger(goal.targetCents)
    && goal.targetCents > 0
    && isNonNegativeSafeInteger(goal.savedCents)
    && (goal.targetDate === undefined || isValidDateString(goal.targetDate))
    && (goal.contributions === undefined || (
      Array.isArray(goal.contributions) && goal.contributions.every(isValidContribution)
    ));
}

function isValidRecurringBill(bill) {
  return isRecord(bill)
    && typeof bill.id === 'string'
    && bill.id.length > 0
    && typeof bill.name === 'string'
    && bill.name.trim().length > 0
    && bill.name.length <= 80
    && Number.isSafeInteger(bill.amountCents)
    && bill.amountCents > 0
    && budgetCategories.includes(bill.category)
    && Number.isInteger(bill.dueDay)
    && bill.dueDay >= 1
    && bill.dueDay <= 31;
}

function isValidContribution(contribution) {
  return isRecord(contribution)
    && typeof contribution.id === 'string'
    && contribution.id.length > 0
    && isNonNegativeSafeInteger(contribution.amountCents)
    && typeof contribution.date === 'string';
}

function setAuthCookie(res, authToken) {
  res.cookie(authCookieName, authToken, authCookieOptions);
}

async function verifyAuth(req, res, next) {
  const authToken = req.cookies[authCookieName];
  const user = await DB.findUserByToken(authToken);
  if (!user) {
    res.status(401).send({ msg: 'Unauthorized' });
    return;
  }

  res.locals.user = user;
  next();
}
