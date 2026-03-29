const adminLoginForm = document.getElementById("adminLoginForm");

adminLoginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("adminLoginMessage", "Signing in...");

  const formData = new FormData(adminLoginForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await apiFetch("/admin/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    clearToken(STUDENT_TOKEN_KEY);
    setToken(ADMIN_TOKEN_KEY, data.token);
    showMessage("adminLoginMessage", data.message, "success");
    window.location.href = "/admin-dashboard.html";
  } catch (error) {
    showMessage("adminLoginMessage", error.message, "error");
  }
});
