const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");

const { all, get, initializeDatabase, run } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "student-management-secret";

const ADMIN_CONFIG = {
  name: "System Admin",
  email: "kasikasi1005@gmail.com",
  password: "jothilk",
};

const rootDir = path.join(__dirname, "..");
const frontendDir = path.join(rootDir, "frontend");
const uploadsDir = path.join(rootDir, "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, uploadsDir);
  },
  filename(req, file, callback) {
    const safeName = file.originalname.replace(/\s+/g, "-").toLowerCase();
    callback(null, `${Date.now()}-${safeName}`);
  },
});

const profileUpload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter(req, file, callback) {
    if (!file.mimetype.startsWith("image/")) {
      callback(new Error("Only image uploads are allowed."));
      return;
    }

    callback(null, true);
  },
});

const announcementUpload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
  fileFilter(req, file, callback) {
    if (
      !file.mimetype.startsWith("image/") &&
      !file.mimetype.startsWith("video/")
    ) {
      callback(new Error("Only image or video uploads are allowed for announcements."));
      return;
    }

    callback(null, true);
  },
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(uploadsDir));
app.use(express.static(frontendDir));

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "8h" }
  );
}

function removeUploadedFile(file) {
  if (file && fs.existsSync(file.path)) {
    fs.unlinkSync(file.path);
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Authentication token is required." });
    return;
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    res.status(401).json({ message: "Invalid or expired token." });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      res.status(403).json({ message: "You are not authorized for this action." });
      return;
    }

    next();
  };
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    profile_pic: user.profile_pic,
  };
}

function isValidDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

app.post("/admin/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required." });
      return;
    }

    const adminUser = await get(
      "SELECT * FROM users WHERE email = ? AND role = 'admin'",
      [email.trim().toLowerCase()]
    );

    if (!adminUser) {
      res.status(401).json({ message: "Invalid admin credentials." });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, adminUser.password);

    if (!passwordMatches) {
      res.status(401).json({ message: "Invalid admin credentials." });
      return;
    }

    res.json({
      message: "Admin login successful.",
      token: createToken(adminUser),
      user: sanitizeUser(adminUser),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/student/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required." });
      return;
    }

    const studentUser = await get(
      "SELECT * FROM users WHERE email = ? AND role = 'student'",
      [email.trim().toLowerCase()]
    );

    if (!studentUser) {
      res.status(401).json({ message: "Invalid student credentials." });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, studentUser.password);

    if (!passwordMatches) {
      res.status(401).json({ message: "Invalid student credentials." });
      return;
    }

    res.json({
      message: "Student login successful.",
      token: createToken(studentUser),
      user: sanitizeUser(studentUser),
    });
  } catch (error) {
    next(error);
  }
});

app.post(
  "/admin/create-student",
  authMiddleware,
  requireRole("admin"),
  profileUpload.single("profilePic"),
  async (req, res, next) => {
    try {
      const { name, email, password } = req.body;

      if (!name || !email || !password) {
        removeUploadedFile(req.file);
        res.status(400).json({ message: "Name, email, and password are required." });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await get("SELECT id FROM users WHERE email = ?", [
        normalizedEmail,
      ]);

      if (existingUser) {
        removeUploadedFile(req.file);
        res.status(409).json({ message: "A user with that email already exists." });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const profilePath = req.file ? `/uploads/${req.file.filename}` : null;

      const result = await run(
        `
          INSERT INTO users (name, email, password, role, profile_pic)
          VALUES (?, ?, ?, 'student', ?)
        `,
        [name.trim(), normalizedEmail, passwordHash, profilePath]
      );

      const createdStudent = await get(
        "SELECT id, name, email, role, profile_pic FROM users WHERE id = ?",
        [result.id]
      );

      res.status(201).json({
        message: "Student account created successfully.",
        student: createdStudent,
      });
    } catch (error) {
      removeUploadedFile(req.file);
      next(error);
    }
  }
);

app.get("/admin/students", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const students = await all(
      `
        SELECT id, name, email, role, profile_pic
        FROM users
        WHERE role = 'student'
        ORDER BY id DESC
      `
    );

    res.json({ students });
  } catch (error) {
    next(error);
  }
});

app.post(
  "/admin/announcement",
  authMiddleware,
  requireRole("admin"),
  announcementUpload.single("media"),
  async (req, res, next) => {
    try {
      const { title, message } = req.body;

      if (!title || !message) {
        removeUploadedFile(req.file);
        res.status(400).json({ message: "Title and message are required." });
        return;
      }

      const date = new Date().toISOString().slice(0, 10);
      const mediaPath = req.file ? `/uploads/${req.file.filename}` : null;
      const mediaType = req.file
        ? req.file.mimetype.startsWith("video/")
          ? "video"
          : "image"
        : null;

      const result = await run(
        `
          INSERT INTO announcements (title, message, date, media_path, media_type)
          VALUES (?, ?, ?, ?, ?)
        `,
        [title.trim(), message.trim(), date, mediaPath, mediaType]
      );

      const announcement = await get("SELECT * FROM announcements WHERE id = ?", [
        result.id,
      ]);

      res.status(201).json({
        message: "Announcement published successfully.",
        announcement,
      });
    } catch (error) {
      removeUploadedFile(req.file);
      next(error);
    }
  }
);

app.get("/announcements", authMiddleware, async (req, res, next) => {
  try {
    const announcements = await all(
      "SELECT * FROM announcements ORDER BY date DESC, id DESC"
    );

    res.json({ announcements });
  } catch (error) {
    next(error);
  }
});

app.post("/admin/staffs", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const { name, designation, department, email } = req.body;

    if (!name || !designation) {
      res.status(400).json({ message: "Staff name and designation are required." });
      return;
    }

    const result = await run(
      `
        INSERT INTO staffs (name, designation, department, email)
        VALUES (?, ?, ?, ?)
      `,
      [
        name.trim(),
        designation.trim(),
        department ? department.trim() : null,
        email ? email.trim().toLowerCase() : null,
      ]
    );

    const staff = await get("SELECT * FROM staffs WHERE id = ?", [result.id]);

    res.status(201).json({
      message: "Staff member added successfully.",
      staff,
    });
  } catch (error) {
    next(error);
  }
});

app.get("/staffs", authMiddleware, async (req, res, next) => {
  try {
    const staffs = await all(
      `
        SELECT id, name, designation, department, email
        FROM staffs
        ORDER BY name COLLATE NOCASE ASC, id DESC
      `
    );

    res.json({ staffs });
  } catch (error) {
    next(error);
  }
});

app.post("/admin/attendance", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const { studentId, date, status } = req.body;

    if (!studentId || !date || !status) {
      res.status(400).json({ message: "Student, date, and status are required." });
      return;
    }

    if (!isValidDate(date)) {
      res.status(400).json({ message: "Date must be in YYYY-MM-DD format." });
      return;
    }

    if (!["present", "absent"].includes(status)) {
      res.status(400).json({ message: "Status must be present or absent." });
      return;
    }

    const student = await get(
      "SELECT id FROM users WHERE id = ? AND role = 'student'",
      [studentId]
    );

    if (!student) {
      res.status(404).json({ message: "Student not found." });
      return;
    }

    await run(
      `
        INSERT INTO attendance (student_id, date, status)
        VALUES (?, ?, ?)
        ON CONFLICT(student_id, date)
        DO UPDATE SET status = excluded.status
      `,
      [studentId, date, status]
    );

    const attendanceRecord = await get(
      "SELECT * FROM attendance WHERE student_id = ? AND date = ?",
      [studentId, date]
    );

    res.status(201).json({
      message: "Attendance saved successfully.",
      attendance: attendanceRecord,
    });
  } catch (error) {
    next(error);
  }
});

app.post(
  "/admin/student/:id/profile-picture",
  authMiddleware,
  requireRole("admin"),
  profileUpload.single("profilePic"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ message: "Profile picture is required." });
        return;
      }

      const studentId = Number(req.params.id);
      const student = await get(
        "SELECT id FROM users WHERE id = ? AND role = 'student'",
        [studentId]
      );

      if (!student) {
        removeUploadedFile(req.file);
        res.status(404).json({ message: "Student not found." });
        return;
      }

      const profilePath = `/uploads/${req.file.filename}`;
      await run("UPDATE users SET profile_pic = ? WHERE id = ?", [
        profilePath,
        studentId,
      ]);

      const updatedStudent = await get(
        "SELECT id, name, email, role, profile_pic FROM users WHERE id = ?",
        [studentId]
      );

      res.json({
        message: "Profile picture updated successfully.",
        student: updatedStudent,
      });
    } catch (error) {
      removeUploadedFile(req.file);
      next(error);
    }
  }
);

app.get("/student/profile", authMiddleware, requireRole("student"), async (req, res, next) => {
  try {
    const student = await get(
      "SELECT id, name, email, role, profile_pic FROM users WHERE id = ?",
      [req.user.id]
    );

    if (!student) {
      res.status(404).json({ message: "Student profile not found." });
      return;
    }

    res.json({ profile: student });
  } catch (error) {
    next(error);
  }
});

app.get(
  "/student/attendance",
  authMiddleware,
  requireRole("student"),
  async (req, res, next) => {
    try {
      const attendance = await all(
        `
          SELECT id, student_id, date, status
          FROM attendance
          WHERE student_id = ?
          ORDER BY date DESC, id DESC
        `,
        [req.user.id]
      );

      res.json({ attendance });
    } catch (error) {
      next(error);
    }
  }
);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/", (req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    res.status(400).json({ message: error.message });
    return;
  }

  if (
    error.message === "Only image uploads are allowed." ||
    error.message === "Only image or video uploads are allowed for announcements."
  ) {
    res.status(400).json({ message: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ message: "Internal server error." });
});

initializeDatabase(ADMIN_CONFIG)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Student Management System running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize database:", error);
    process.exit(1);
  });
