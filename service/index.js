const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const express = require('express');
const uuid = require('uuid');
const DB = require('./database.js');

const app = express();
const port = process.argv.length > 2 ? process.argv[2] : 4000;
const authCookieName = 'token';
const authCookieOptions = {
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
};
const budgetCategories = ['Housing', 'Food', 'Bills', 'Transportation', 'Entertainment'];
const users = [];

app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

const apiRouter = express.Router();
app.use('/api', apiRouter);

apiRouter.post('/auth/create', async (req, res) => {
  const credentials = getCredentials(req);
  if (!credentials) {
    res.status(400).send({ msg: 'Email and password are required' });
    return;
  }

  if (users.some((user) => user.email === credentials.email)) {
    res.status(409).send({ msg: 'Existing user' });
    return;
  }

  const user = await createUser(credentials.email, credentials.password);
  if (users.some((existingUser) => existingUser.email === user.email)) {
    res.status(409).send({ msg: 'Existing user' });
    return;
  }

  users.push(user);
  setAuthCookie(res, user.token);
  res.send({ email: user.email });
});

apiRouter.post('/auth/login', async (req, res) => {
  const credentials = getCredentials(req);
  if (!credentials) {
    res.status(400).send({ msg: 'Email and password are required' });
    return;
  }

  const user = users.find((candidate) => candidate.email === credentials.email);
  if (!user || !(await bcrypt.compare(credentials.password, user.password))) {
    res.status(401).send({ msg: 'Unauthorized' });
    return;
  }

  user.token = uuid.v4();
  setAuthCookie(res, user.token);
  res.send({ email: user.email });
});

apiRouter.delete('/auth/logout', (req, res) => {
  const authToken = req.cookies[authCookieName];
  const user = authToken && users.find((candidate) => candidate.token === authToken);
  if (user) {
    delete user.token;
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

apiRouter.get('/data', verifyAuth, (_req, res) => {
  const user = res.locals.user;
  user.data ??= createDefaultUserData();
  res.send(user.data);
});

apiRouter.put('/data', verifyAuth, (req, res) => {
  const userData = normalizeUserData(req.body);
  if (!userData) {
    res.status(400).send({ msg: 'Invalid user data' });
    return;
  }

  res.locals.user.data = userData;
  res.send(userData);
});

async function startService() {
  try {
    await DB.connectToDatabase();
  } catch (error) {
    console.error(`Unable to connect to MongoDB: ${error.message}`);
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`Listening on port ${port}`);
  });
}

startService();

function getCredentials(req) {
  const email = req.body?.email;
  const password = req.body?.password;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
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

  const { primaryPaycheck, otherIncome } = data.monthlyIncomeCents;
  if (!isNonNegativeSafeInteger(primaryPaycheck) || !isNonNegativeSafeInteger(otherIncome)) return null;

  const categoryBudgetsCents = Object.fromEntries(budgetCategories.map((category) => [
    category,
    data.categoryBudgetsCents[category],
  ]));
  if (!Object.values(categoryBudgetsCents).every(isNonNegativeSafeInteger)) return null;
  if (!data.expenses.every(isValidExpense) || !data.goals.every(isValidGoal)) return null;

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
    && (goal.contributions === undefined || (
      Array.isArray(goal.contributions) && goal.contributions.every(isValidContribution)
    ));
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

function verifyAuth(req, res, next) {
  const authToken = req.cookies[authCookieName];
  const user = authToken && users.find((candidate) => candidate.token === authToken);
  if (!user) {
    res.status(401).send({ msg: 'Unauthorized' });
    return;
  }

  res.locals.user = user;
  next();
}
