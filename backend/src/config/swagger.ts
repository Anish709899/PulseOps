import { env } from './env';

const paths: Record<string, Record<string, unknown>> = {};
const monitorBody = {
  type: 'object',
  properties: {
    name: { type: 'string', example: 'Store API' },
    url: { type: 'string', format: 'uri', example: 'https://example.com/health' },
    method: { type: 'string', enum: ['GET', 'HEAD'] },
    intervalSec: { type: 'integer', default: 60 },
    timeoutMs: { type: 'integer', default: 10000 },
    expectedStatusCode: { type: 'integer', default: 200 },
  },
};
const credentials = {
  email: { type: 'string', format: 'email' },
  password: { type: 'string', format: 'password' },
};
const hours = { name: 'hours', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 168, default: 24 } };
const page = ['page', 'limit'].map((name) => ({ name, in: 'query', schema: { type: 'integer', minimum: 1 } }));

function operation(path: string, method: string, tag: string, summary: string, options: {
  anonymous?: boolean;
  status?: number;
  body?: object;
  query?: object[];
} = {}) {
  const parameters = [
    ...Array.from(path.matchAll(/\{(\w+)\}/g), ([, name]) => (
      { name, in: 'path', required: true, schema: { type: 'string' } }
    )),
    ...(options.query ?? []),
  ];

  (paths[path] ??= {})[method] = {
    tags: [tag],
    summary,
    ...(options.anonymous ? { security: [] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(options.body ? {
      requestBody: { required: true, content: { 'application/json': { schema: options.body } } },
    } : {}),
    responses: {
      [options.status ?? 200]: { description: 'Success' },
      400: { description: 'Invalid request' },
      ...(!options.anonymous ? { 401: { description: 'Authentication required' } } : {}),
      ...(path.includes('{') ? { 404: { description: 'Resource unavailable' } } : {}),
    },
  };
}

operation('/api/auth/register', 'post', 'Auth', 'Create an account', {
  anonymous: true, status: 201,
  body: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, ...credentials } },
});
operation('/api/auth/login', 'post', 'Auth', 'Sign in', {
  anonymous: true,
  body: { type: 'object', required: ['email', 'password'], properties: credentials },
});
operation('/api/auth/me', 'get', 'Auth', 'Get the signed-in account');
operation('/api/monitors', 'get', 'Monitors', 'List monitors', { query: page });
operation('/api/monitors', 'post', 'Monitors', 'Create a monitor', {
  status: 201, body: { ...monitorBody, required: ['name', 'url'] },
});
operation('/api/monitors/{id}', 'get', 'Monitors', 'Get a monitor');
operation('/api/monitors/{id}', 'put', 'Monitors', 'Update monitor settings', { body: monitorBody });
operation('/api/monitors/{id}', 'delete', 'Monitors', 'Delete a monitor');
operation('/api/monitors/{id}/pause', 'patch', 'Monitors', 'Pause monitoring');
operation('/api/monitors/{id}/resume', 'patch', 'Monitors', 'Resume monitoring');
operation('/api/monitors/{id}/checks', 'get', 'Monitors', 'List check results', { query: page });
operation('/api/analytics/overview', 'get', 'Analytics', 'Get endpoint health and incident totals');
operation('/api/analytics/uptime', 'get', 'Analytics', 'Get hourly uptime', { query: [hours] });
operation('/api/analytics/response-time', 'get', 'Analytics', 'Get response times in 15-minute buckets', {
  query: [hours, { name: 'monitorId', in: 'query', schema: { type: 'string' } }],
});
operation('/api/incidents', 'get', 'Incidents', 'List incidents', { query: page });
operation('/api/incidents/{id}', 'get', 'Incidents', 'Get incident details');
operation('/api/notifications', 'get', 'Notifications', 'List notifications', { query: page });
operation('/api/notifications/{id}/read', 'patch', 'Notifications', 'Mark a notification as read');
operation('/api/public/status/{slug}', 'get', 'Public status', 'Get the public service status', { anonymous: true });

export const swaggerSpec = {
  openapi: '3.0.3',
  info: { title: 'PulseOps API', version: '1.0.0' },
  servers: [{ url: env.API_URL }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
  paths,
};
