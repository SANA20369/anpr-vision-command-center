const express = require("express");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 5000;
const PYTHON_API = process.env.PYTHON_API || "http://127.0.0.1:8000";

const upload = multer({
  dest: path.join(__dirname, "temp_uploads"),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/jpg"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Only JPG and PNG images are allowed."), allowed.includes(file.mimetype));
  }
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", async (req, res) => {
  try {
    const response = await axios.get(`${PYTHON_API}/health`, { timeout: 5000 });
    res.json({ node: "ok", python: response.data });
  } catch (error) {
    res.status(503).json({ node: "ok", python: "unavailable", message: "Start the Python service on port 8000." });
  }
});

app.post("/api/recognize", upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Please select a JPG or PNG image." });
  }

  try {
    const form = new FormData();
    form.append("file", fs.createReadStream(req.file.path), {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });

    const response = await axios.post(`${PYTHON_API}/recognize`, form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      timeout: 120000
    });

    res.json(response.data);
  } catch (error) {
    const detail = error.response?.data?.detail || error.message;
    res.status(502).json({
      error: "Could not process the image. Check that the Python service and model are ready.",
      detail
    });
  } finally {
    fs.promises.unlink(req.file.path).catch(() => {});
  }
});

app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message || "Upload failed." });
});

app.listen(PORT, () => {
  console.log(`ANPR website running at http://localhost:${PORT}`);
  console.log(`Python service expected at ${PYTHON_API}`);
});
