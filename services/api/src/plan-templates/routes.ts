import { Hono } from 'hono';
import { planTemplates, type PlanTemplate } from './templates.js';

/**
 * Read-only list of starter programs. Mount it behind the session middleware: it adds no account scope,
 * entitlement check or write route, and returns the same list to every account.
 */
export function createPlanTemplateRoutes(templates: readonly PlanTemplate[] = planTemplates) {
  const routes = new Hono();
  routes.get('/', c => c.json({ items: templates }));
  return routes;
}
