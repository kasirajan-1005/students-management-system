const studentLoginForm = document.getElementById("studentLoginForm");

studentLoginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("studentLoginMessage", "Signing in...");

  const formData = new FormData(studentLoginForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await apiFetch("/student/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    clearToken(ADMIN_TOKEN_KEY);
    setToken(STUDENT_TOKEN_KEY, data.token);
    showMessage("studentLoginMessage", data.message, "success");
    window.location.href = "/student-dashboard.html";
  } catch (error) {
    showMessage("studentLoginMessage", error.message, "error");
  }
});
