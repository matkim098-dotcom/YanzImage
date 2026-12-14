
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const Replicate = require("replicate");

const app = express();

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

app.use(cors());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new Error("Format gambar tidak disokong."));
    }
    cb(null, true);
  }
});

app.get("/", (req, res) => {
  res.send("NEON UHD STUDIO API is running!");
});

app.post(
  "/enhance",
  rateLimit({ windowMs: 60000, limit: 5 }),
  upload.single("image"),
  async (req, res) => {
    try {
      if (!process.env.REPLICATE_API_TOKEN) {
        throw new Error("API token belum ditetapkan.");
      }

      if (!req.file) {
        throw new Error("Gambar tidak diterima.");
      }

      const base64 = req.file.buffer.toString("base64");
      const imageData = `data:${req.file.mimetype};base64,${base64}`;

      console.log("Menghantar gambar kepada Replicate...");

      const output = await replicate.run(
        "nightmareai/real-esrgan",
        {
          input: {
            image: imageData,
            scale: 2,
            face_enhance: false
          }
        }
      );

      let outputFile = Array.isArray(output) ? output[0] : output;

      if (outputFile && typeof outputFile.url === "function") {
        outputFile = outputFile.url();
      }

      if (outputFile && typeof outputFile.then === "function") {
        outputFile = await outputFile;
      }

      const imageUrl = String(outputFile);

      if (!imageUrl.startsWith("http")) {
        throw new Error("Output AI tidak sah.");
      }

      const imageResponse = await fetch(imageUrl);

      if (!imageResponse.ok) {
        throw new Error("Tidak dapat mengambil hasil imej AI.");
      }

      const contentType = imageResponse.headers.get("content-type") || "";

      if (!contentType.startsWith("image/")) {
        throw new Error("AI tidak memulangkan fail imej.");
      }

      const buffer = Buffer.from(await imageResponse.arrayBuffer());

      res.set("Content-Type", contentType);
      res.set("Cache-Control", "no-store");
      res.send(buffer);

      console.log("Enhancement berjaya.");

    } catch (error) {
      console.error("ENHANCE ERROR:", error);

      res.status(500).json({
        success: false,
        error: error.message || "Gagal memproses gambar."
      });
    }
  }
);

app.use((err, req, res, next) => {
  console.error("UPLOAD ERROR:", err.message);

  res.status(400).json({
    success: false,
    error: err.message
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("NEON UHD STUDIO API running on port " + PORT);
});
