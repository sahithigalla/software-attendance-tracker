const express = require("express");
const fs = require("fs");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

const DATA_PATH = path.join(__dirname, "data.json");

function readData() {
  return JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
}

function writeData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

// ---- LOGIN ----
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  const data = readData();
  const user = data.users.find(
    (u) => u.email === email && u.password === password
  );
  if (!user)
    return res.status(401).json({ message: "Invalid email or password" });
  res.json({ message: "Login successful", user });
});

// ---- GET ATTENDANCE ----
app.get("/api/attendance", (req, res) => {
  const data = readData();
  res.json(data.attendance);
});

// ---- MARK ATTENDANCE ----
app.post("/api/attendance", (req, res) => {
  const { date, student, status } = req.body;
  if (!date || !student || !status)
    return res.status(400).json({ message: "Missing fields" });

  const data = readData();
  data.attendance.push({ date, student, status });
  writeData(data);
  res.json({ message: "Attendance marked successfully" });
});

app.get("/", (req, res) => {
  res.send("Attendance Tracker Backend Running");
});

const PORT = 4000;
app.listen(PORT, () =>
  console.log(`✅ Backend running at http://localhost:${PORT}`)
);
// ---- DOWNLOAD ATTENDANCE REPORT (CSV) ----
app.get("/api/report/download", (req, res) => {
  const data = readData();
  const attendance = data.attendance;

  // Convert attendance JSON to CSV
  const header = "Date,Student,Status\n";
  const rows = attendance.map(a => `${a.date},${a.student},${a.status}`).join("\n");
  const csv = header + rows;

  // Send as downloadable file
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=attendance_report.csv");
  res.send(csv);
});
