const activeSession = getActiveSession();
const staffDirectoryList = document.getElementById("staffDirectoryList");
const staffBackLink = document.getElementById("staffBackLink");
const staffLogoutButton = document.getElementById("staffLogoutButton");

if (!activeSession) {
  window.location.href = "/index.html";
}

if (staffBackLink && activeSession) {
  staffBackLink.href = activeSession.dashboardPath;
  staffBackLink.textContent =
    activeSession.role === "admin" ? "Back to Admin Dashboard" : "Back to Student Dashboard";
}

staffLogoutButton?.addEventListener("click", () => {
  if (!activeSession) {
    window.location.href = "/index.html";
    return;
  }

  const tokenKey =
    activeSession.role === "admin" ? ADMIN_TOKEN_KEY : STUDENT_TOKEN_KEY;
  logoutUser(tokenKey, activeSession.loginPath);
});

async function loadStaffDirectory() {
  if (!activeSession || !staffDirectoryList) {
    return;
  }

  try {
    const data = await apiFetch("/staffs", {}, activeSession.token);
    const staffs = data.staffs || [];

    if (!staffs.length) {
      staffDirectoryList.innerHTML = emptyState("No staff members have been added yet.");
      return;
    }

    staffDirectoryList.innerHTML = staffs.map(renderStaffCard).join("");
  } catch (error) {
    if (error.message.includes("token")) {
      const tokenKey =
        activeSession.role === "admin" ? ADMIN_TOKEN_KEY : STUDENT_TOKEN_KEY;
      logoutUser(tokenKey, activeSession.loginPath);
      return;
    }

    staffDirectoryList.innerHTML = emptyState(error.message);
  }
}

loadStaffDirectory();
