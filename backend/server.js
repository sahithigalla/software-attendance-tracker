const express = require("express");
const fs = require("fs");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
require("dotenv").config();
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

// ---- AI Screenshot to CSV ----
const multer = require("multer");
const upload = multer({ dest: "uploads/" });
const OpenAI = require("openai");

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post("/api/ai/extract-names", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const imagePath = req.file.path;
    const imageBase64 = fs.readFileSync(imagePath, { encoding: "base64" });

    // --- Corrected API call ---
    const result = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an assistant that extracts student names from screenshots and returns them as a CSV file (one name per line, header: Name).",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract all visible participant names and return as a CSV with one column: Name" },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
    });

    const csv = result.choices[0].message.content.trim();

    const csvPath = path.join(__dirname, "uploads", `extracted_names_${Date.now()}.csv`);
    fs.writeFileSync(csvPath, csv, "utf8");

    res.json({ message: "Extraction complete", csvFile: path.basename(csvPath) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error processing image" });
  }
});


// ---- Serve generated CSVs ----
app.get("/api/ai/download/:filename", (req, res) => {
  const filePath = path.join(__dirname, "uploads", req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: "File not found" });
  res.download(filePath);
});

const PORT = 4000;
app.listen(PORT, () =>
  console.log(`✅ Backend running at http://localhost:${PORT}`)
);

