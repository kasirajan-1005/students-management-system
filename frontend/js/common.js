const ADMIN_TOKEN_KEY = "sms_admin_token";
const STUDENT_TOKEN_KEY = "sms_student_token";

async function apiFetch(url, options = {}, token) {
  const config = {
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  };

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (!(config.body instanceof FormData) && !config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, config);
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const errorMessage =
      (payload && payload.message) || "Something went wrong. Please try again.";
    throw new Error(errorMessage);
  }

  return payload;
}

function getToken(key) {
  return localStorage.getItem(key);
}

function getActiveSession() {
  const adminToken = getToken(ADMIN_TOKEN_KEY);

  if (adminToken) {
    return {
      role: "admin",
      token: adminToken,
      dashboardPath: "/admin-dashboard.html",
      loginPath: "/admin-login.html",
    };
  }

  const studentToken = getToken(STUDENT_TOKEN_KEY);

  if (studentToken) {
    return {
      role: "student",
      token: studentToken,
      dashboardPath: "/student-dashboard.html",
      loginPath: "/student-login.html",
    };
  }

  return null;
}

function setToken(key, token) {
  localStorage.setItem(key, token);
}

function clearToken(key) {
  localStorage.removeItem(key);
}

function showMessage(elementId, message, type = "") {
  const element = document.getElementById(elementId);

  if (!element) {
    return;
  }

  element.textContent = message;
  element.className = "status-message";

  if (type) {
    element.classList.add(type);
  }
}

function ensureAuth(key, loginPath) {
  const token = getToken(key);

  if (!token) {
    window.location.href = loginPath;
    return null;
  }

  return token;
}

function logoutUser(key, redirectPath) {
  clearToken(key);
  window.location.href = redirectPath;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function emptyState(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function createAvatarPlaceholder(label, size = 112) {
  const safeLabel = escapeHtml(label || "Student");
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" rx="20" fill="#d7f0ee"></rect>
      <rect y="${size / 2}" width="${size}" height="${size / 2}" fill="#fde9bf"></rect>
      <text
        x="50%"
        y="50%"
        dominant-baseline="middle"
        text-anchor="middle"
        fill="#115e59"
        font-family="Trebuchet MS, Gill Sans, sans-serif"
        font-size="${Math.max(16, size / 8)}"
        font-weight="700"
      >
        ${safeLabel}
      </text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    svg.replace(/\n\s*/g, "")
  )}`;
}

function renderAnnouncementMedia(announcement) {
  if (!announcement.media_path || !announcement.media_type) {
    return "";
  }

  const mediaPath = escapeHtml(announcement.media_path);

  if (announcement.media_type === "video") {
    return `
      <video class="announcement-media" controls preload="metadata">
        <source src="${mediaPath}" />
        Your browser does not support video playback.
      </video>
    `;
  }

  return `
    <img
      class="announcement-media"
      src="${mediaPath}"
      alt="${escapeHtml(announcement.title)} media"
    />
  `;
}

function renderAnnouncementItem(announcement) {
  return `
    <article class="announcement-item">
      <span class="announcement-date">${escapeHtml(announcement.date)}</span>
      <h3>${escapeHtml(announcement.title)}</h3>
      <p>${escapeHtml(announcement.message)}</p>
      ${renderAnnouncementMedia(announcement)}
    </article>
  `;
}

function renderStaffCard(staff) {
  const detailParts = [
    staff.designation ? `<p><strong>Role:</strong> ${escapeHtml(staff.designation)}</p>` : "",
    staff.department ? `<p><strong>Department:</strong> ${escapeHtml(staff.department)}</p>` : "",
    staff.email ? `<p><strong>Email:</strong> ${escapeHtml(staff.email)}</p>` : "",
  ]
    .filter(Boolean)
    .join("");

  return `
    <article class="staff-card">
      <div class="staff-avatar">${escapeHtml((staff.name || "S").slice(0, 1).toUpperCase())}</div>
      <div class="staff-meta">
        <h3>${escapeHtml(staff.name)}</h3>
        ${detailParts}
      </div>
    </article>
  `;
}
