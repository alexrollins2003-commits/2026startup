const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const express = require('express');
const uuid = require('uuid');

const app = express();
const port = process.argv.length > 2 ? process.argv[2] : 4000;
const authCookieName = 'token';
const authCookieOptions = {
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
};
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

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});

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
