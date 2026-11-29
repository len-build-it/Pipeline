export const DEVELOPMENT_JWT_SECRET = 'dev-jwt-secret-do-not-use-in-production-min-32-chars-long';
export const DEVELOPMENT_COOKIE_SECRET = 'dev-cookie-secret-min-32-chars-long-do-not-use-in-production';

function isLocalhostDatabaseUrl(databaseUrl) {
  try {
    const parsed = new URL(databaseUrl);
    const hostname = parsed.hostname.toLowerCase();
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1';
  } catch {
    return true;
  }
}

export function assertRuntimeConfig(appConfig) {
  if (appConfig.isProd !== true && appConfig.nodeEnv !== 'production') return;

  const secret = appConfig.jwtSecret;
  if (typeof secret !== 'string' || secret.length < 32 || secret === DEVELOPMENT_JWT_SECRET) {
    throw new Error('Production requires a unique JWT_SECRET with at least 32 characters.');
  }

  const cookieSecret = appConfig.cookieSecret;
  if (typeof cookieSecret !== 'string' || cookieSecret.length < 32 || cookieSecret === DEVELOPMENT_COOKIE_SECRET) {
    throw new Error('Production requires a unique COOKIE_SECRET with at least 32 characters.');
  }

  const databaseUrl = appConfig.databaseUrl;
  if (typeof databaseUrl !== 'string' || databaseUrl.trim().length === 0 || isLocalhostDatabaseUrl(databaseUrl)) {
    throw new Error('Production requires a non-local DATABASE_URL.');
  }

  const publicAppUrl = appConfig.publicAppUrl;
  if (typeof publicAppUrl !== 'string' || !publicAppUrl.startsWith('https://')) {
    throw new Error('Production requires PUBLIC_APP_URL starting with https://.');
  }

  const smtpUrl = appConfig.smtpUrl;
  if (typeof smtpUrl !== 'string' || smtpUrl.trim().length === 0) {
    throw new Error('Production requires SMTP_URL to be configured.');
  }
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '127.0.0.1',
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:5433/pipeline_dev',
  jwtSecret: process.env.JWT_SECRET || DEVELOPMENT_JWT_SECRET,
  cookieSecret: process.env.COOKIE_SECRET || DEVELOPMENT_COOKIE_SECRET,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  sessionExpiryDays: 7,
  accessTokenExpiry: '15m',
  // Requests allowed per client address per minute, static assets included.
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '200', 10),
  publicAppUrl: (process.env.PUBLIC_APP_URL || 'http://127.0.0.1:3000').replace(/\/+$/, ''),
  pgPoolMax: parseInt(process.env.PG_POOL_MAX || '10', 10),
  trustProxy: process.env.TRUST_PROXY === 'true',
  serveStatic: process.env.SERVE_STATIC !== 'false',
  smtpUrl: process.env.SMTP_URL || '',
  mailFrom: process.env.MAIL_FROM || 'Pipeline <no-reply@pipeline-orgs.local>',
};
