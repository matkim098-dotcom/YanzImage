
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
  limits: {
    fileSize: 8 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowed.includes(file.mimetype)) {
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
  rateLimit({
    windowMs: 60 * 1000,
    limit: 5
  }),
  upload.single("image"),
  async (req, res) => {
    try {
      if (!process.env.REPLICATE_API_TOKEN) {
        return res.status(500).json({
          error: "Replicate API token belum ditetapkan."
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

      console.log("Memulakan AI enhancement...");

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

      let imageUrl = output;

      if (Array.isArray(output)) {
        imageUrl = output[0];
      }

      if (imageUrl && typeof imageUrl.url === "function") {
        imageUrl = imageUrl.url();
      }

      if (imageUrl && typeof imageUrl.then === "function") {
        imageUrl = await imageUrl;
      }

      imageUrl = String(imageUrl);

      if (!imageUrl.startsWith("http")) {
        throw new Error("URL imej AI tidak sah.");
      }

      console.log("AI siap. Mengambil imej...");

      const imageResponse = await fetch(imageUrl);

      if (!imageResponse.ok) {
        throw new Error("Gagal mengambil imej hasil AI.");
      }

      const contentType =
        imageResponse.headers.get("content-type") || "";

      if (!contentType.startsWith("image/")) {
        throw new Error("Output AI bukan fail imej.");
      }

      const imageBuffer = Buffer.from(
        await imageResponse.arrayBuffer()
      );

      res.set("Content-Type", contentType);
      res.set("Cache-Control", "no-store");
      res.send(imageBuffer);

      console.log("Enhancement berjaya!");

    } catch (error) {
      console.error("ENHANCE ERROR:", error);

      res.status(500).json({
        error: "Gagal memproses gambar.",
        details: error.message
      });
    }
  }
);

app.use((err, req, res, next) => {
  console.error("SERVER ERROR:", err.message);

  res.status(400).json({
    error: err.message || "Permintaan tidak sah."
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(
    "NEON UHD STUDIO API is running on port " + PORT
  );
});
