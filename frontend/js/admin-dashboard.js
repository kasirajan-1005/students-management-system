const adminToken = ensureAuth(ADMIN_TOKEN_KEY, "/admin-login.html");

const createStudentForm = document.getElementById("createStudentForm");
const announcementForm = document.getElementById("announcementForm");
const attendanceForm = document.getElementById("attendanceForm");
const staffForm = document.getElementById("staffForm");
const studentList = document.getElementById("studentList");
const announcementList = document.getElementById("announcementList");
const staffList = document.getElementById("staffList");
const attendanceStudentSelect = document.getElementById("attendanceStudentSelect");
const attendanceDateInput = document.getElementById("attendanceDateInput");
const adminLogoutButton = document.getElementById("adminLogoutButton");

if (attendanceDateInput) {
  attendanceDateInput.value = new Date().toISOString().slice(0, 10);
}

adminLogoutButton?.addEventListener("click", () => {
  logoutUser(ADMIN_TOKEN_KEY, "/admin-login.html");
});

async function loadStudents() {
  const data = await apiFetch("/admin/students", {}, adminToken);
  const students = data.students || [];

  if (attendanceStudentSelect) {
    const options = students
      .map(
        (student) =>
          `<option value="${student.id}">${escapeHtml(student.name)} (${escapeHtml(
            student.email
          )})</option>`
      )
      .join("");

    attendanceStudentSelect.innerHTML =
      `<option value="">Select a student</option>${options}`;
  }

  if (!studentList) {
    return;
  }

  if (!students.length) {
    studentList.innerHTML = emptyState("No students have been created yet.");
    return;
  }

  studentList.innerHTML = students
    .map(
      (student) => `
        <article class="student-item">
          <img
            class="profile-thumb"
            src="${student.profile_pic || createAvatarPlaceholder(student.name, 96)}"
            alt="${escapeHtml(student.name)} profile picture"
          />
          <div class="student-meta">
            <div>
              <h3>${escapeHtml(student.name)}</h3>
              <p>${escapeHtml(student.email)}</p>
            </div>
            <form class="inline-upload-form" data-student-id="${student.id}">
              <label>
                <span>Update profile picture</span>
                <input type="file" name="profilePic" accept="image/*" required />
              </label>
              <button class="button secondary" type="submit">Upload new picture</button>
            </form>
          </div>
        </article>
      `
    )
    .join("");
}

async function loadAnnouncements() {
  const data = await apiFetch("/announcements", {}, adminToken);
  const announcements = data.announcements || [];

  if (!announcementList) {
    return;
  }

  if (!announcements.length) {
    announcementList.innerHTML = emptyState("No announcements have been posted yet.");
    return;
  }

  announcementList.innerHTML = announcements.map(renderAnnouncementItem).join("");
}

async function loadStaffs() {
  const data = await apiFetch("/staffs", {}, adminToken);
  const staffs = data.staffs || [];

  if (!staffList) {
    return;
  }

  if (!staffs.length) {
    staffList.innerHTML = emptyState("No staff members have been added yet.");
    return;
  }

  staffList.innerHTML = staffs.map(renderStaffCard).join("");
}

async function initializeDashboard() {
  if (!adminToken) {
    return;
  }

  try {
    await Promise.all([loadStudents(), loadAnnouncements(), loadStaffs()]);
  } catch (error) {
    if (error.message.includes("token")) {
      logoutUser(ADMIN_TOKEN_KEY, "/admin-login.html");
      return;
    }

    showMessage("createStudentMessage", error.message, "error");
  }
}

createStudentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("createStudentMessage", "Creating student account...");

  const formData = new FormData(createStudentForm);

  try {
    const data = await apiFetch(
      "/admin/create-student",
      {
        method: "POST",
        body: formData,
      },
      adminToken
    );

    createStudentForm.reset();
    showMessage("createStudentMessage", data.message, "success");
    await loadStudents();
  } catch (error) {
    showMessage("createStudentMessage", error.message, "error");
  }
});

announcementForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("announcementMessage", "Publishing announcement...");

  const formData = new FormData(announcementForm);

  try {
    const data = await apiFetch(
      "/admin/announcement",
      {
        method: "POST",
        body: formData,
      },
      adminToken
    );

    announcementForm.reset();
    showMessage("announcementMessage", data.message, "success");
    await loadAnnouncements();
  } catch (error) {
    showMessage("announcementMessage", error.message, "error");
  }
});

attendanceForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("attendanceMessage", "Saving attendance...");

  const formData = new FormData(attendanceForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await apiFetch(
      "/admin/attendance",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      adminToken
    );

    showMessage("attendanceMessage", data.message, "success");
  } catch (error) {
    showMessage("attendanceMessage", error.message, "error");
  }
});

staffForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("staffMessage", "Adding staff member...");

  const formData = new FormData(staffForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await apiFetch(
      "/admin/staffs",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      adminToken
    );

    staffForm.reset();
    showMessage("staffMessage", data.message, "success");
    await loadStaffs();
  } catch (error) {
    showMessage("staffMessage", error.message, "error");
  }
});

studentList?.addEventListener("submit", async (event) => {
  const form = event.target;

  if (!(form instanceof HTMLFormElement) || !form.matches(".inline-upload-form")) {
    return;
  }

  event.preventDefault();

  const studentId = form.dataset.studentId;
  const formData = new FormData(form);

  try {
    await apiFetch(
      `/admin/student/${studentId}/profile-picture`,
      {
        method: "POST",
        body: formData,
      },
      adminToken
    );

    await loadStudents();
  } catch (error) {
    showMessage("createStudentMessage", error.message, "error");
  }
});

initializeDashboard();
