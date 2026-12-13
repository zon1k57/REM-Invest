const API_BASE = `${window.location.protocol}//${window.location.hostname}:8000`;

async function request(path) {
  const response = await fetch(API_BASE + path, {
    headers: { Accept: "application/json" },
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`The property service returned an invalid response (${response.status})`);
  }
  if (!response.ok) {
    const detail = payload.detail;
    const message = typeof detail === "string" ? detail : detail?.message;
    throw new Error(message || `Property request failed (${response.status})`);
  }
  return payload;
}

export function getProjects(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value !== undefined && value !== null && value !== "") {
      query.set(key, value);
    }
  });
  return request(`/api/projects?${query}`);
}

export function getProject(projectId) {
  return request(`/api/projects/${encodeURIComponent(projectId)}`);
}

export function getProperties(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value !== undefined && value !== null && value !== "") {
      query.set(key, value);
    }
  });
  return request(`/api/properties?${query}`);
}

export function getProperty(propertyId) {
  return request(`/api/properties/${encodeURIComponent(propertyId)}`);
}
