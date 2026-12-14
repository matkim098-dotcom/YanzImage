
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const Replicate = require("replicate");

const app = express();

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

// Upload gambar
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new Error("Format gambar tidak disokong."));
    }
    cb(null, true);
  }
});

// Asas keselamatan
app.use(cors());

app.use("/enhance", rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  message: {
    error: "Terlalu banyak permintaan. Cuba sebentar lagi."
  }
}));

app.get("/", (req, res) => {
  res.send("NEON UHD STUDIO API is running!");
});

// AI IMAGE ENHANCER
app.post("/enhance", upload.single("image"), async (req, res) => {
  try {
    if (!process.env.REPLICATE_API_TOKEN) {
      return res.status(500).json({
        error: "API token belum ditetapkan."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: "Sila pilih gambar."
      });
    }

    const base64 = req.file.buffer.toString("base64");

    const imageData =
      `data:${req.file.mimetype};base64,${base64}`;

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

    const result = Array.isArray(output) ? output[0] : output;

    const imageUrl = typeof result === "string"
      ? result
      : typeof result?.url === "function"
        ? result.url().toString()
        : null;

    if (!imageUrl) {
      throw new Error("Output imej tidak dapat dibaca.");
    }

    res.json({
      success: true,
      image: imageUrl
    });

  } catch (error) {
    console.error("Enhancement error:", error.message);

    res.status(500).json({
      error: "Gagal memproses gambar. Cuba lagi."
    });
  }
});

app.use((err, req, res, next) => {
  res.status(400).json({
    error: err.message || "Permintaan tidak sah."
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("NEON UHD STUDIO API is running on port " + PORT);
});
