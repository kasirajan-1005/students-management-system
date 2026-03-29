const studentToken = ensureAuth(STUDENT_TOKEN_KEY, "/student-login.html");
const studentLogoutButton = document.getElementById("studentLogoutButton");
const studentProfile = document.getElementById("studentProfile");
const studentAnnouncementList = document.getElementById("studentAnnouncementList");
const attendanceTableWrapper = document.getElementById("attendanceTableWrapper");

studentLogoutButton?.addEventListener("click", () => {
  logoutUser(STUDENT_TOKEN_KEY, "/student-login.html");
});

function renderProfile(profile) {
  if (!studentProfile) {
    return;
  }

  studentProfile.innerHTML = `
    <article class="profile-card-inner">
      <img
        class="profile-avatar"
        src="${profile.profile_pic || createAvatarPlaceholder(profile.name, 112)}"
        alt="${escapeHtml(profile.name)} profile picture"
      />
      <div class="profile-meta">
        <h2>${escapeHtml(profile.name)}</h2>
        <p><strong>Email:</strong> ${escapeHtml(profile.email)}</p>
        <p><strong>Role:</strong> ${escapeHtml(profile.role)}</p>
      </div>
    </article>
  `;
}

function renderAnnouncements(announcements) {
  if (!studentAnnouncementList) {
    return;
  }

  if (!announcements.length) {
    studentAnnouncementList.innerHTML = emptyState("No announcements available.");
    return;
  }

  studentAnnouncementList.innerHTML = announcements.map(renderAnnouncementItem).join("");
}

function renderAttendance(attendance) {
  if (!attendanceTableWrapper) {
    return;
  }

  if (!attendance.length) {
    attendanceTableWrapper.innerHTML = emptyState(
      "No attendance records have been added yet."
    );
    return;
  }

  attendanceTableWrapper.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${attendance
          .map(
            (item) => `
              <tr>
                <td>${escapeHtml(item.date)}</td>
                <td>
                  <span class="badge ${escapeHtml(item.status)}">
                    ${escapeHtml(item.status)}
                  </span>
                </td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

async function initializeStudentDashboard() {
  if (!studentToken) {
    return;
  }

  try {
    const [profileData, announcementData, attendanceData] = await Promise.all([
      apiFetch("/student/profile", {}, studentToken),
      apiFetch("/announcements", {}, studentToken),
      apiFetch("/student/attendance", {}, studentToken),
    ]);

    renderProfile(profileData.profile);
    renderAnnouncements(announcementData.announcements || []);
    renderAttendance(attendanceData.attendance || []);
  } catch (error) {
    if (error.message.includes("token")) {
      logoutUser(STUDENT_TOKEN_KEY, "/student-login.html");
      return;
    }

    attendanceTableWrapper.innerHTML = emptyState(error.message);
  }
}

initializeStudentDashboard();
