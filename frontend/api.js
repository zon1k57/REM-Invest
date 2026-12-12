const API_BASE = `${window.location.protocol}//${window.location.hostname}:8000`;

async function request(path, options = {}) {
  const headers = { Accept: "application/json", ...options.headers };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(API_BASE + path, {
    ...options,
    headers,
    credentials: "include",
  });
  if (response.status === 204) return null;

  const payload = await response.json();
  if (!response.ok) {
    const detail = payload.detail;
    const message = typeof detail === "string" ? detail : detail?.message || JSON.stringify(detail);
    const error = new Error(message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function getCurrentUser() {
  try {
    return await request("/api/auth/me");
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

export function login(credentials) {
  return request("/api/auth/login", { method: "POST", body: JSON.stringify(credentials) });
}

export function register(details) {
  return request("/api/auth/register", { method: "POST", body: JSON.stringify(details) });
}

export function logout() {
  return request("/api/auth/logout", { method: "POST" });
}

export function getPortal() {
  return request("/api/portal");
}

export function saveProfile(profile) {
  return request("/api/me/profile", { method: "PUT", body: JSON.stringify(profile) });
}

export function savePlan(plan) {
  return request("/api/me/plan", { method: "PUT", body: JSON.stringify(plan) });
}

export function saveInvestmentSettings(investablePercent) {
  return request("/api/me/investment-settings", {
    method: "PUT",
    body: JSON.stringify({ investable_percent: investablePercent }),
  });
}

export function investInProject(projectId, amount) {
  return request(`/api/projects/${projectId}/investments`, {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

export function saveProjectSplits(projectId, allocations) {
  return request(`/api/projects/${projectId}/splits`, {
    method: "PUT",
    body: JSON.stringify({ allocations }),
  });
}

export function getAdminSummary() {
  return request("/api/admin/summary");
}

export function updateUserAccess(userId, isActive) {
  return request(`/api/admin/users/${userId}/access`, {
    method: "PATCH",
    body: JSON.stringify({ is_active: isActive }),
  });
}

export function updateUserCapital(userId, capital) {
  return request(`/api/admin/users/${userId}/capital`, {
    method: "PATCH",
    body: JSON.stringify({ capital }),
  });
}

export function reviewPlan(planId, status) {
  return request(`/api/admin/plans/${planId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
